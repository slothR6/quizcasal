// Kart: pista e regras, sem nada de tela. A pista é uma fila de trechos de 5 m, cada um com curva e altura, e sai
// igual nos dois aparelhos a partir da semente. `d` é a distância total andada; `x` vai de -1 a 1 dentro do asfalto.
import { sorteio } from './subida-mapa.js'
export const SEG = 5, VOLTAS = 2, LARGO = 5, VMAX = 46, VTURBO = 60, MURO = 1.8
const VOLANTE = 16 // força do volante, em metros por segundo pro lado
export const JOGA = 0.0205 // o quanto a curva joga pra fora: cresce com o quadrado da velocidade, por isso frear resolve
export const FECHADA = 0.4 // daqui pra cima a curva ganha placa de aviso
const suave = (k) => (1 - Math.cos(Math.PI * k)) / 2

export function montarPista(semente, fase) {
  const r = sorteio(semente), segs = [], coisas = [], entre = (a, b) => a + r() * (b - a), int = (a, b) => Math.floor(entre(a, b + 1))
  let h = 0
  const trecho = (n, c, sobe = 0) => {
    const h0 = h
    for (let k = 0; k < n; k++) { const e = Math.min(1, (k + 0.5) / (n * 0.3), (n - k - 0.5) / (n * 0.3)); segs.push({ c: c * suave(e), h: h0 + sobe * suave((k + 1) / n) }) }
    h = h0 + sobe
  }
  const mais = [0, 0.02, 0.05][fase % 3]
  const CURVAS = {
    longa: (l) => trecho(int(20, 28), l * (entre(0.24, 0.33) + mais), entre(-7, 7)),
    esse: (l) => { trecho(int(12, 15), l * (entre(0.34, 0.41) + mais), entre(-4, 4)); trecho(int(12, 15), -l * (entre(0.34, 0.41) + mais), entre(-4, 4)) },
    cotovelo: (l) => trecho(int(14, 17), l * (entre(0.53, 0.59) + mais), entre(-3, 3)),
    chicane: (l) => { for (let k = 0; k < 3; k++) { trecho(int(8, 9), l * (entre(0.4, 0.47) + mais)); l = -l } },
  }
  // quase não tem reta: uma curva emenda na outra
  const lista = ['longa', 'esse', 'cotovelo', 'chicane', 'longa', 'esse', fase % 3 ? 'cotovelo' : 'longa', 'chicane']
  for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]] }
  if (lista[0] === 'cotovelo') lista.push(lista.shift())
  trecho(13, 0)
  for (const q of lista) { CURVAS[q](r() < 0.5 ? -1 : 1); trecho(int(3, 7), 0, entre(-5, 5)) }
  trecho(8, 0)
  // a chegada encosta na largada: tira a diferença de altura aos poucos
  segs.forEach((s, k) => { s.h -= (h * (k + 1)) / segs.length })
  const N = segs.length, volta = N * SEG, total = volta * VOLTAS

  // o que tem na pista muda de uma volta pra outra
  const sorteia = (pesos) => { let s = r() * pesos.reduce((a, [, p]) => a + p, 0); for (const [q, p] of pesos) if ((s -= p) < 0) return q; return pesos[0][0] }
  let antes = null
  for (let d = 95; d < total - 45; d += entre(40, 62) - fase * 3) {
    if (d % volta < 40 || d % volta > volta - 25) continue
    const c = segs[Math.floor(d / SEG) % N].c
    let q = sorteia([['caixa', 2.6], ['turbo', 1.6], ['cone', 1.5], ['oleo', 1.5], ['gelo', fase % 3 === 1 ? 2 : 0], ['bicho', 1.4]])
    if (q === antes) q = q === 'caixa' ? 'cone' : 'caixa'
    antes = q
    const lado = r() < 0.5 ? -1 : 1
    if (q === 'caixa') { // duas ou três: uma costuma ser armadilha, e às vezes elas andam
      const n = r() < 0.5 ? 2 : 3, ruim = r() < 0.7 ? Math.floor(r() * n) : -1, anda = r() < 0.4 ? 0.22 : 0
      for (let k = 0; k < n; k++) coisas.push({ que: k === ruim ? 'ruim' : 'caixa', d, x: (k - (n - 1) / 2) * 0.62, amp: anda, w: 1.6, fase: 0 })
    } else if (q === 'turbo') { // na beirada, e às vezes com um cone de guarda
      const x = lado * entre(0.5, 0.78); coisas.push({ que: 'turbo', d, x })
      if (r() < 0.5) coisas.push({ que: 'cone', d: d - 9, x: x - lado * 0.12 })
    } else if (q === 'cone') { const x = entre(-0.7, 0.7); coisas.push({ que: 'cone', d, x }); if (r() < 0.6) coisas.push({ que: 'cone', d: d + entre(0, 11), x: x > 0 ? x - entre(0.5, 0.8) : x + entre(0.5, 0.8) }) }
    else if (q === 'bicho') coisas.push({ que: 'bicho', d, x: 0, amp: 0.8, w: entre(0.9, 1.4), fase: r() * 6.28 })
    else coisas.push({ que: q, d, x: entre(-0.65, 0.65) - Math.sign(c) * 0.1 })
  }
  // cenário dos dois lados, atrás do muro
  segs.forEach((s, k) => { if (k % 3 === 0) s.beira = [-1, 1].filter(() => r() < 0.75).map((l) => ({ x: l * (2.45 + r() * 1.6), q: Math.floor(r() * 3), t: 0.8 + r() * 0.5 })) })
  return { segs, volta, total, coisas }
}
export const trechoEm = (p, d) => p.segs[((Math.floor(d / SEG) % p.segs.length) + p.segs.length) % p.segs.length]
export function alturaEm(p, d) { const N = p.segs.length, k = ((Math.floor(d / SEG) % N) + N) % N, f = d / SEG - Math.floor(d / SEG), a = p.segs[(k + N - 1) % N].h; return a + (p.segs[k].h - a) * f }
// onde a coisa está agora: algumas atravessam a pista, iguais nos dois aparelhos
export const lugarDe = (o, t) => (o.amp ? o.x + Math.sin(o.fase + t * o.w) * o.amp : o.x)
const PEGA = { caixa: 0.27, ruim: 0.27, turbo: 0.24, cone: 0.23, oleo: 0.29, gelo: 0.36, bicho: 0.27 }

// um passo do kart. e = { d, x, v, vx, ... }; `dirige` de -1 a 1; `freia` sim ou não; `t` relógio da partida.
// Devolve o que aconteceu, pra tela mostrar.
export function passoKart(p, e, dirige, freia, dt, t, rival, manchas = []) {
  const antes = e.d, fatos = [], c = trechoEm(p, e.d).c, fora = Math.abs(e.x) > 1.04
  for (const k of ['turbo', 'roda', 'lento', 'liso', 'troca', 'zonzo', 'bateu', 'tocou']) e[k] = Math.max(0, (e[k] || 0) - dt)
  if (e.troca) dirige = -dirige
  if (e.roda) dirige = 0

  // derrapagem: segurar a curva junta faísca; soltar o volante vira turbo
  if (!fora && !freia && e.v > 25 && Math.abs(dirige) > 0.85 && c * dirige > 0.12) { e.carga = (e.carga || 0) + dt; e.lado = Math.sign(dirige) }
  else if (e.carga && (fora || e.roda)) e.carga = 0
  else if (e.carga && Math.abs(dirige) < 0.45) { if (e.carga > 0.95) { e.turbo = Math.max(e.turbo, e.carga > 1.7 ? 0.8 : 0.4); fatos.push('derrapou') } e.carga = 0 }

  const dif = rival ? rival.d - e.d : 1e9, lado = rival ? rival.x - e.x : 9
  e.vacuo = dif > 3 && dif < 24 && Math.abs(lado) < 0.3 // na cola do outro o ar empurra
  let teto = e.turbo ? VTURBO : VMAX * (e.vacuo ? 1.1 : 1) * (dif > 60 && dif < 1e8 ? 1.05 : 1)
  if (!e.turbo) teto *= 1 - 0.07 * Math.abs(dirige)
  if (fora) teto = Math.min(teto, e.turbo ? 32 : 17)
  if (e.roda) teto = Math.min(teto, 14)
  if (e.lento) teto *= 0.55
  if (freia) e.v = Math.max(9, e.v - 40 * dt)
  else e.v += e.v < teto ? Math.min(teto - e.v, (e.turbo ? 50 : 20 * (1.15 - e.v / VTURBO)) * dt) : -Math.min(e.v - teto, (fora ? 30 : 24) * dt)

  // o volante responde com um pouco de peso; no gelo quase não responde
  const alvo = dirige * VOLANTE * Math.min(1, e.v / 18)
  e.vx = (e.vx || 0) + (alvo - (e.vx || 0)) * Math.min(1, dt * (e.liso ? 1 : 5.5))
  e.x += (e.vx - c * e.v * e.v * JOGA) * (dt / LARGO)
  if (Math.abs(e.x) > MURO) {
    const s = Math.sign(e.x); e.x = s * MURO; e.vx = -s * 7
    if (!e.bateu) { e.bateu = 0.7; e.v = Math.max(9, e.v * 0.5); e.turbo = 0; fatos.push('muro') }
  }
  e.d += e.v * dt

  if (rival && Math.abs(dif) < 2.6 && Math.abs(lado) < 0.36) {
    e.vx -= Math.sign(lado || 1) * 26 * dt // vão se afastando, sem travar um no outro
    if (!e.tocou) { e.tocou = 0.8; if (dif > 0.6 && e.v > rival.v) e.v *= 0.93; fatos.push('encosta') }
  }
  for (const o of p.coisas) {
    if (o.d <= antes || o.d > e.d || Math.abs(e.x - lugarDe(o, t)) > PEGA[o.que]) continue
    if (o.que === 'turbo') { e.turbo = 1; fatos.push('turbo') }
    else if (o.que === 'caixa' || o.que === 'ruim') fatos.push(o.que)
    else if (!e.roda) fatos.push(...sofre(e, o.que))
  }
  for (const m of manchas) if (!m.usada && antes < m.d && e.d >= m.d && Math.abs(e.x - m.x) < PEGA.oleo) { m.usada = true; if (!e.roda) fatos.push(...sofre(e, 'oleo')) }
  return fatos
}
// alguma coisa ruim pegou o kart; o escudo aguenta uma
export function sofre(e, que) {
  if (e.escudo) { e.escudo = false; return ['escudo'] }
  if (que === 'cone') e.v *= 0.6
  if (que === 'oleo' || que === 'bicho') { e.roda = que === 'oleo' ? 0.95 : 0.7; e.turbo = 0; if (que === 'bicho') e.v *= 0.6 }
  if (que === 'gelo') e.liso = 1.3
  if (que === 'raio' || que === 'furado') { e.lento = 1.7; e.turbo = 0 }
  if (que === 'troca') e.troca = 2.8
  if (que === 'tinta') e.zonzo = 2.8
  return [que]
}
