// Subida e Kart: os dois jogam ao mesmo tempo, na mesma pista, cada um no próprio celular.
// - o mapa sai da semente da rodada e os obstáculos seguem o relógio da partida, iguais dos dois lados;
// - a posição do outro chega umas dez vezes por segundo pela transmissão direta, sem passar pelo banco;
// - no banco ficam só o avanço { p: 0..1000 } (pra voltar de onde parou se recarregar) e o tempo de chegada { t }.
import { placarCorrida } from './aovivo.js'
import { Subida, testeSubida } from './subida.js'
import { Kart, buscar3d } from './kart.js'
import { curvaDe, lugarDe, ponto, volta360 } from './kart-pista.js'
export { placarCorrida }

const cenas = new WeakMap()
let atual = null
export function corrida(el, tipo) {
  let c = cenas.get(el)
  if (!c) cenas.set(el, (c = tipo === 'subida' ? new Subida(el) : new Kart(el)))
  if (import.meta.env.MODE === 'teste') Object.assign(window, { __cena: c, ...testeSubida, __pista: { curvaDe, lugarDe, ponto, volta360 } }) // robô dos testes
  return (atual = c)
}
// adianta o pedaço do 3D enquanto a pessoa lê as regras
export const preparaKart = () => buscar3d().then((m) => m.adianta()).catch(() => {})
export const chegouCorrida = (m) => { if (atual?.cv.isConnected && m?.i === atual.i) atual.chegou(m) }
addEventListener('keydown', (ev) => { if (atual?.cv.isConnected && !ev.target.closest?.('input, textarea, dialog') && atual.tecla(ev.code, true, ev.repeat)) ev.preventDefault() })
addEventListener('keyup', (ev) => { if (atual?.cv.isConnected) atual.tecla(ev.code, false) })
