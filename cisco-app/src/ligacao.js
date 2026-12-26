// Quem liga para quem: chamar, tocar, atender, recusar. Depois de atender, entra a call (sala.js).
// O "ligar" é repetido a cada 3 s com o mesmo id, então toca mesmo se o app do outro acabou de abrir.
// Se um sai, o outro continua na ligação por um tempo e repete "esperando": quem saiu ganha o botão de voltar.
import { tocar, parar, bip } from './toque.js'
import { mostrarAviso, fecharAviso, fecharRecado } from './nativo.js'

const TEMPO_MAX = 45000
export const ESPERA = 5 * 60000

export function criarLigacao({ eu, enviar, mudou, avisar, corDe, nomeDe, aoOutroSair, aoPoderVoltar }) {
  let atual = null // { id, com, fase: 'chamando' | 'tocando' | 'call' }
  let repete = null
  let limite = null
  let ultimoToque = 0
  let volta = null // { id, com } da ligação em que o outro ficou esperando
  let some = null
  const encerradas = new Set() // ids que já acabaram: ignora repetição atrasada

  function trocar(nova) {
    clearInterval(repete)
    clearTimeout(limite)
    parar()
    fecharAviso()
    if (atual && atual.id !== nova?.id) encerradas.add(atual.id)
    atual = nova
    if (atual) podeVoltar(null)
    mudou(atual)
  }
  const manda = (tipo, l = atual) => enviar({ tipo, id: l.id, para: l.com })

  function podeVoltar(l) {
    clearTimeout(some)
    if (l) some = setTimeout(() => podeVoltar(null), 10000) // o outro parou de esperar
    if (l?.id === volta?.id) return
    volta = l
    aoPoderVoltar(volta)
  }
  // Entra de novo na ligação em que o outro ficou. Também é assim que o programa volta sozinho depois de atualizar
  function voltar(l = volta) {
    if (!l || atual) return
    encerradas.delete(l.id)
    trocar({ id: l.id, com: l.com, fase: 'call' })
  }
  // A sala avisa: o outro saiu (true) ou chegou (false)
  function esperar(sim) {
    if (atual?.fase !== 'call' || !!atual.sozinho === sim) return
    clearInterval(repete)
    clearTimeout(limite)
    atual.sozinho = sim
    if (!sim) return
    manda('esperando')
    repete = setInterval(() => manda('esperando'), 3000)
    limite = setTimeout(() => {
      const nome = nomeDe(atual.com)
      encerrar()
      avisar(`${nome} não voltou. A ligação foi encerrada.`, 15000)
    }, ESPERA)
  }

  function ligar(com) {
    if (atual) return
    if (volta?.com === com) return voltar()
    trocar({ id: crypto.randomUUID(), com, fase: 'chamando' })
    manda('ligar')
    repete = setInterval(() => manda('ligar'), 3000)
    limite = setTimeout(() => {
      manda('cancelar')
      trocar(null)
      avisar(`${nomeDe(com)} não atendeu.`)
    }, TEMPO_MAX)
    tocar('chamando')
  }

  function atender() {
    if (atual?.fase !== 'tocando') return
    manda('aceitar')
    trocar({ ...atual, fase: 'call' })
    bip(true)
  }

  // Recusar, cancelar ou desligar, conforme a fase
  function encerrar() {
    if (!atual) return
    manda(atual.fase === 'tocando' ? 'recusar' : atual.fase === 'chamando' ? 'cancelar' : 'desligar')
    if (atual.fase === 'call') bip(false)
    trocar(null)
  }

  function receber(m) {
    // Outro aparelho meu atendeu ou recusou: para de tocar aqui
    if (m.de === eu) {
      if (atual?.fase === 'tocando' && atual.id === m.id && (m.tipo === 'aceitar' || m.tipo === 'recusar')) trocar(null)
      return
    }
    if (m.para !== eu) return
    if (m.tipo === 'ligar') {
      if (encerradas.has(m.id)) return
      if (atual?.id === m.id) {
        ultimoToque = Date.now()
        // a resposta pode ter se perdido no caminho
        if (atual.fase === 'call') manda('aceitar')
        return
      }
      // Eu esperava essa pessoa e ela ligou de novo: vale a ligação nova
      if (atual?.sozinho && atual.com === m.de) trocar(null)
      // Os dois ligaram ao mesmo tempo: vale a chamada de quem tem o id menor, sem tocar para ninguém
      if (atual?.fase === 'chamando' && atual.com === m.de) {
        if (m.de < eu) {
          trocar({ id: m.id, com: m.de, fase: 'call' })
          manda('aceitar')
          bip(true)
        }
        return
      }
      if (atual) return enviar({ tipo: 'ocupado', id: m.id, para: m.de })
      trocar({ id: m.id, com: m.de, fase: 'tocando' })
      ultimoToque = Date.now()
      // Se o outro app fechou no meio, os toques param de chegar
      repete = setInterval(() => Date.now() - ultimoToque > 12000 && trocar(null), 2000)
      tocar('recebendo')
      fecharRecado()
      if (!document.hasFocus()) mostrarAviso(nomeDe(m.de), corDe(m.de))
      return
    }
    if (m.tipo === 'esperando') {
      if (!atual) podeVoltar({ id: m.id, com: m.de })
      return
    }
    if (m.tipo === 'desligar' && volta?.id === m.id) return podeVoltar(null)
    if (atual?.id !== m.id) return
    if (m.tipo === 'aceitar' && atual.fase === 'chamando') {
      trocar({ ...atual, fase: 'call' })
      bip(true)
    } else if (m.tipo === 'recusar') {
      trocar(null)
      avisar(`${nomeDe(m.de)} não pode atender agora.`)
    } else if (m.tipo === 'ocupado') {
      trocar(null)
      avisar(`${nomeDe(m.de)} já está em outra ligação.`)
    } else if (m.tipo === 'cancelar' && atual.fase === 'tocando') {
      trocar(null)
      avisar(`Ligação perdida de ${nomeDe(m.de)}.`, 15000)
    } else if (m.tipo === 'desligar' && atual.fase === 'call') {
      aoOutroSair()
    }
  }

  function caiu() {
    if (atual?.fase !== 'call') return
    bip(false)
    trocar(null)
    avisar('A ligação caiu.')
  }

  return { ligar, atender, encerrar, receber, caiu, voltar, esperar, get atual() { return atual }, get volta() { return volta } }
}
