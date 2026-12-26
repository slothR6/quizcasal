// Sinalização de uma call: só serve para os dois aplicativos se acharem.
// Depois que conecta, voz e tela não passam mais por aqui: vão de um PC para o outro, já cifradas pelo WebRTC.
// Os recados vão lacrados (cofre.js): neles está a impressão digital da conexão, e sem isso o servidor poderia ficar no meio.
import { sb } from './nuvem.js'
import { lacrar, abrir } from './cofre.js'
import { prepararRotas } from './rota.js'

// eu: { id sorteado para esta call, desde }. conta e amigo: as contas dos dois
export function conectarSinal(canalDaCall, eu, { conta, amigo }, { onPresenca, onMsg, onStatus }) {
  let canal = null
  let morto = false
  // lacrar e abrir demoram um instante: em fila, para não trocar a ordem
  let saida = Promise.resolve()
  let entrada = Promise.resolve()
  const receber = async (p) => {
    const { o } = await abrir({ id: p.id, de: amigo, para: conta, cifra: p.cifra, chaves: p.chaves, aparelho: p.aparelho })
    if (!morto && o?.canal === canalDaCall && o.para === eu.id) onMsg(o)
  }
  // O caminho de apoio quase sempre já chegou. Se demorar, começa sem ele
  const comRotas = Promise.race([prepararRotas(), new Promise((r) => setTimeout(r, 2500))])
  Promise.all([sb.realtime.setAuth(), comRotas]).then(() => {
    if (morto) return
    canal = sb.channel(canalDaCall, { config: { private: true, broadcast: { self: false }, presence: { key: eu.id } } })
    canal
      .on('presence', { event: 'sync' }, () =>
        onPresenca(Object.entries(canal.presenceState()).map(([id, m]) => ({ id, desde: m[0]?.desde, conta: m[0]?.conta }))),
      )
      .on('broadcast', { event: 'sinal' }, ({ payload }) => {
        if (payload?.para === eu.id) entrada = entrada.then(() => receber(payload)).catch(() => {})
      })
      .subscribe((status) => {
        if (morto) return
        onStatus?.(status)
        if (status === 'SUBSCRIBED') canal.track({ desde: eu.desde, conta })
      })
  })
  return {
    enviar(o) {
      saida = saida.then(async () => {
        const id = crypto.randomUUID()
        const pacote = await lacrar(id, amigo, { ...o, de: eu.id, canal: canalDaCall })
        if (!morto) canal?.send({ type: 'broadcast', event: 'sinal', payload: { para: o.para, id, ...pacote } })
      }).catch(() => {})
    },
    sair() {
      morto = true
      if (canal) sb.removeChannel(canal)
    },
  }
}
