// Toques feitos na hora com WebAudio: nenhum arquivo de som para baixar ou carregar.
let ctx = null
let timer = null
let saida = null

function nota(freq, inicio, dur, vol) {
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = 'triangle'
  o.frequency.value = freq
  g.gain.setValueAtTime(0, inicio)
  g.gain.linearRampToValueAtTime(vol, inicio + 0.02)
  g.gain.exponentialRampToValueAtTime(0.001, inicio + dur)
  o.connect(g).connect(saida)
  o.start(inicio)
  o.stop(inicio + dur + 0.05)
}
function tocarNotas(notas, vol) {
  ctx ??= new AudioContext()
  ctx.resume()
  saida ??= ctx.destination
  const t = ctx.currentTime + 0.03
  for (const [f, q, d] of notas) nota(f, t + q, d, vol)
}
const RECEBENDO = [[659, 0, 0.3], [784, 0.16, 0.3], [988, 0.32, 0.5], [784, 0.62, 0.3], [988, 0.78, 0.6]]
const CHAMANDO = [[440, 0, 0.7]]

export function tocar(qual) {
  parar()
  const f = () => tocarNotas(qual === 'recebendo' ? RECEBENDO : CHAMANDO, qual === 'recebendo' ? 0.28 : 0.09)
  f()
  timer = setInterval(f, qual === 'recebendo' ? 2200 : 3000)
}
export function parar() {
  clearInterval(timer)
  timer = null
}
export const clique = (ligou) => tocarNotas(ligou ? [[520, 0, 0.06], [780, 0.06, 0.1]] : [[520, 0, 0.06], [340, 0.06, 0.12]], 0.07) // microfone ligado ou desligado
export const lembrete = () => tocarNotas([[392, 0, 0.09], [392, 0.15, 0.12]], 0.12) // falando com o microfone desligado
export const plim = () => tocarNotas([[880, 0, 0.09], [1175, 0.07, 0.22]], 0.1) // mensagem nova
export function bip(entrou) {
  tocarNotas(entrou ? [[587, 0, 0.12], [880, 0.1, 0.2]] : [[587, 0, 0.12], [392, 0.1, 0.2]], 0.14)
}
