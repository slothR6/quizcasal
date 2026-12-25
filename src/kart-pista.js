// Kart: pista e regras, sem nada de tela. A pista é uma fila de trechos de 5 m, cada um com curva e altura, e sai
// igual nos dois celulares a partir da semente. `d` é a distância total andada; `x` vai de -1 a 1 dentro do asfalto.
import { sorteio } from './subida-mapa.js'
export const SEG = 5, VOLTAS = 2, LARGO = 5.4, VMAX = 46, VTURBO = 62
export const TEMAS = ['Praia', 'Serra nevada', 'Cidade à noite']
const suave = (k) => (1 - Math.cos(Math.PI * k)) / 2

export function montarPista(semente, fase) {
  const r = sorteio(semente), segs = [], forte = [0.2, 0.25, 0.29][fase % 3]
  let h = 0
  const trecho = (n, c, sobe) => {
    const h0 = h
    for (let k = 0; k < n; k++) { const e = Math.min(1, k / (n * 0.3), (n - k) / (n * 0.3)); segs.push({ c: c * suave(e), h: h0 + sobe * suave((k + 1) / n) }) }
    h = h0 + sobe
  }
  trecho(14, 0, 0)
  let lado = r() < 0.5 ? -1 : 1
  for (let k = 0; k < 6; k++) {
    trecho(18 + Math.floor(r() * 9), lado * forte * (0.6 + r() * 0.4), (r() - 0.5) * 13)
    if (r() < 0.6) lado = -lado
    trecho(5 + Math.floor(r() * 7), 0, (r() - 0.5) * 10)
  }
  trecho(12, 0, 0)
  // a chegada encosta na largada: tira a diferença de altura aos poucos
  segs.forEach((s, k) => { s.h -= (h * (k + 1)) / segs.length })
  const N = segs.length, volta = N * SEG, turbos = [], caixas = [], cones = [], onde = (k) => Math.floor(N * k) * SEG
  for (const k of [0.2, 0.52, 0.8]) turbos.push({ d: onde(k + r() * 0.05), x: (r() - 0.5) * 1.1 })
  for (const k of [0.12, 0.42, 0.7]) for (const x of [-0.6, 0, 0.6]) caixas.push({ d: onde(k), x })
  for (let k = 0; k < 5 + fase * 2; k++) cones.push({ d: onde(0.16 + ((k + r() * 0.6) / (5 + fase * 2)) * 0.8), x: (r() - 0.5) * 1.5 })
  // cenário dos dois lados
  segs.forEach((s, k) => { if (k % 3 === 0) s.beira = [-1, 1].filter(() => r() < 0.75).map((l) => ({ x: l * (1.55 + r() * 1.7), q: Math.floor(r() * 3), t: 0.8 + r() * 0.5 })) })
  return { segs, volta, total: volta * VOLTAS, turbos, caixas, cones, nome: TEMAS[fase % 3] }
}
export const trechoEm = (p, d) => p.segs[((Math.floor(d / SEG) % p.segs.length) + p.segs.length) % p.segs.length]
export function alturaEm(p, d) { const N = p.segs.length, k = ((Math.floor(d / SEG) % N) + N) % N, f = d / SEG - Math.floor(d / SEG), a = p.segs[(k + N - 1) % N].h; return a + (p.segs[k].h - a) * f }
export const cruzou = (p, antes, d, alvo) => Math.floor((d - alvo) / p.volta) > Math.floor((antes - alvo) / p.volta)

// um passo do kart. e = { d, x, v, turbo, roda, item }; dirige de -1 a 1; rival = { d, x, v } ou null
export function passoKart(p, e, dirige, dt, rival, manchas = []) {
  const antes = e.d, fatos = [], fora = Math.abs(e.x) > 1.02
  e.turbo = Math.max(0, e.turbo - dt); e.roda = Math.max(0, e.roda - dt); e.lento = Math.max(0, (e.lento || 0) - dt)
  const dif = rival ? rival.d - e.d : 1e9, lado = rival ? rival.x - e.x : 9
  e.vacuo = dif > 3 && dif < 24 && Math.abs(lado) < 0.3 // na cola do outro o ar empurra
  let teto = e.turbo ? VTURBO : VMAX * (e.vacuo ? 1.12 : 1) * (dif > 60 && dif < 1e8 ? 1.05 : 1)
  if (fora) teto = Math.min(teto, e.turbo ? 34 : 19)
  if (e.roda) teto = 12
  if (e.lento) teto *= 0.55
  e.v += e.v < teto ? (e.turbo ? 60 : 19 * (1.15 - e.v / VTURBO)) * dt : -Math.min(e.v - teto, 46 * dt)
  const pega = Math.min(1, e.v / 20)
  e.x += ((e.roda ? 0 : dirige) * 15.5 * pega - trechoEm(p, e.d).c * e.v * 0.72) * (dt / LARGO)
  e.x = Math.max(-1.75, Math.min(1.75, e.x))
  e.d += e.v * dt
  if (rival && Math.abs(dif) < 3 && Math.abs(lado) < 0.34) {
    e.x -= Math.sign(lado || 1) * 1.6 * dt
    if (dif > 0 && e.v > rival.v) e.v = Math.max(8, rival.v * 0.94)
    fatos.push('encosta')
  }
  for (const t of p.turbos) if (cruzou(p, antes, e.d, t.d) && Math.abs(e.x - t.x) < 0.34) { e.turbo = 1.1; fatos.push('turbo') }
  for (const c of p.caixas) if (cruzou(p, antes, e.d, c.d) && Math.abs(e.x - c.x) < 0.27) fatos.push('caixa')
  if (!e.roda) {
    for (const c of p.cones) if (cruzou(p, antes, e.d, c.d) && Math.abs(e.x - c.x) < 0.2) { e.v *= 0.5; fatos.push('cone') }
    for (const m of manchas) if (!m.usada && antes < m.d && e.d >= m.d && Math.abs(e.x - m.x) < 0.3) { m.usada = true; e.roda = 1; fatos.push('oleo') }
  }
  return fatos
}
