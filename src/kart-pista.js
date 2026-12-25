// Kart: pista e regras, sem nada de tela. A pista é um circuito fechado de verdade, no plano, e sai igual nos dois
// aparelhos a partir da semente. O kart anda livre: tem posição (x, z), direção (ang) e velocidade; `d` é o quanto já
// avançou ao longo da pista e `lado` a distância do meio dela (positivo = direita). Ângulo 0 olha pra +z.
import { sorteio } from './subida-mapa.js'
export const VOLTAS = 3, LARGO = 7, MURO = 11, VMAX = 30, VTURBO = 41, PASSO_PISTA = 2
export const CARGAS = [0.65, 1.35, 2.2], EMPURRA = [0.55, 1, 1.6] // segundos de derrapagem e o turbo que cada nível solta
const limita = (v, a, b) => Math.max(a, Math.min(b, v))
export const volta360 = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

// linha fechada e suave que passa perto dos pontos, cortada em pedaços iguais
function curvaFechada(pts) {
  const fino = [], n = pts.length
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [0, 1, 2, 3].map((k) => pts[(i + k) % n])
    for (let j = 0; j < 40; j++) { const t = j / 40, u = 1 - t, w = [u * u * u, 3 * t * t * t - 6 * t * t + 4, -3 * t * t * t + 3 * t * t + 3 * t + 1, t * t * t]; fino.push([0, 1].map((e) => (w[0] * a[e] + w[1] * b[e] + w[2] * c[e] + w[3] * d[e]) / 6)) }
  }
  const soma = [0]; for (let i = 1; i <= fino.length; i++) { const a = fino[i - 1], b = fino[i % fino.length]; soma.push(soma[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])) }
  const total = soma.at(-1), N = Math.round(total / PASSO_PISTA), saida = []
  let q = 0
  for (let k = 0; k < N; k++) { const s = (k / N) * total; while (soma[q + 1] < s) q++; const f = (s - soma[q]) / (soma[q + 1] - soma[q]), a = fino[q], b = fino[(q + 1) % fino.length]; saida.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]) }
  return { pts: saida, total }
}
function tracado(r) {
  // tenta desenhos até achar um com curva fechada, mas que o kart faz, e sem um trecho encostar no outro
  for (let tenta = 0; ; tenta++) {
    const n = 11 + Math.floor(r() * 3), pts = [], gira = r() * 6.283, sentido = r() < 0.5 ? -1 : 1
    let dentro = r() < 0.5
    for (let k = 0; k < n; k++) { const a = gira + sentido * ((k + (r() - 0.5) * 0.5) / n) * 6.283, R = (dentro ? 62 + r() * 42 : 128 + r() * 50); dentro = r() < 0.25 ? dentro : !dentro; pts.push([Math.sin(a) * R * 1.12, Math.cos(a) * R]) }
    const { pts: l, total } = curvaFechada(pts), N = l.length
    if (total < 640 || total > 900) continue
    const am = l.map(([x, z], k) => { const [x1, z1] = l[(k + 1) % N], [x0, z0] = l[(k + N - 1) % N]; return { x, z, ang: Math.atan2(x1 - x0, z1 - z0) } })
    am.forEach((s, k) => { s.c = -volta360(am[(k + 2) % N].ang - am[(k + N - 2) % N].ang) / (4 * total / N) }) // curva: positivo vira pra direita
    const mais = Math.max(...am.map((s) => Math.abs(s.c)))
    if (mais > 1 / 15 || mais < 1 / 24) continue
    let perto = false
    for (let a = 0; a < N && !perto; a += 3) for (let b = a + 24; b < N; b += 3) { if (N - b + a < 24) break; if ((am[a].x - am[b].x) ** 2 + (am[a].z - am[b].z) ** 2 < 31 ** 2) { perto = true; break } }
    if (perto) continue
    // a largada vai pro meio do trecho mais reto
    let melhor = 0, menos = 1e9
    for (let k = 0; k < N; k++) { let s = 0; for (let q = -9; q < 14; q++) s += Math.abs(am[(k + q + N) % N].c); if (s < menos) { menos = s; melhor = k } }
    return { am: [...am.slice(melhor), ...am.slice(0, melhor)], volta: total }
  }
}

export function montarPista(semente, fase) {
  const r = sorteio(semente), entre = (a, b) => a + r() * (b - a), { am, volta } = tracado(r), N = am.length
  // o relevo é uma função só, pra pista e pro chão em volta
  const ondas = [3.4, 4.6, 1.8][fase % 3], fs = [0, 1, 2, 3].map(() => r() * 6.283)
  const altura = (x, z) => ondas * (Math.sin(x / 38 + fs[0]) * 0.55 + Math.sin(z / 44 + fs[1]) * 0.6 + Math.sin((x + z) / 62 + fs[2]) * 0.8 + Math.sin((x - z) / 55 + fs[3]) * 0.5)
  for (const s of am) s.h = altura(s.x, s.z)
  const p = { am, N, volta, total: volta * VOLTAS, passo: volta / N, altura, coisas: [], fase }

  // ---------- o que tem na pista
  const poe = (o) => { const q = ponto(p, o.s, 0); p.coisas.push({ ...o, id: p.coisas.length, base: q }) }
  const curvaEm = (s) => { let c = 0; for (let k = -3; k < 6; k++) c += Math.abs(noTrecho(p, s + k * 4).c); return c / 9 }
  const filas = Math.max(4, Math.round(volta / 170)) // fileiras de caixa, sempre com alguma pra pegar
  for (let k = 0; k < filas; k++) { const s = ((k + 0.45) / filas) * volta, ruim = r() < 0.65 ? Math.floor(r() * 4) : -1; for (let q = 0; q < 4; q++) poe({ que: q === ruim ? 'ruim' : 'caixa', s, lado: (q - 1.5) * 3.1 }) }
  let antes = null
  for (let s = 45; s < volta - 35; s += entre(24, 38)) {
    if (p.coisas.some((o) => (o.que === 'caixa') && Math.abs(o.s - s) < 13)) continue
    const c = noTrecho(p, s).c, reta = curvaEm(s) < 0.016, l = [['turbo', 2], ['cone', 1.6], ['oleo', 1.2], ['bicho', 1.1]]
    if (reta) l.push(['rampa', 3]); if (fase % 3 === 1) l.push(['gelo', 2])
    let q, v = r() * l.reduce((a, [, w]) => a + w, 0); for (const [nome, w] of l) if ((v -= w) < 0) { q = nome; break }
    q ||= 'turbo'; if (q === antes) q = q === 'cone' ? 'turbo' : 'cone'
    antes = q
    const dentro = Math.sign(c) || 1
    if (q === 'turbo') poe({ que: q, s, lado: dentro * entre(-1, 4.6) })
    else if (q === 'rampa') poe({ que: q, s, lado: entre(-2.6, 2.6) })
    else if (q === 'cone') { const l0 = entre(-4.8, 4.8); poe({ que: q, s, lado: l0 }); poe({ que: q, s: s + 3, lado: l0 > 0 ? l0 - entre(3.6, 6) : l0 + entre(3.6, 6) }) }
    else if (q === 'bicho') poe({ que: q, s, lado: 0, amp: 5.4, w: entre(0.8, 1.25), fase: r() * 6.28 })
    else poe({ que: q, s, lado: entre(-4.5, 4.5) })
  }
  return p
}
const noTrecho = (p, s) => p.am[(((Math.round(s / p.passo)) % p.N) + p.N) % p.N]
export const curvaDe = (p, s) => noTrecho(p, s).c
// posição no mundo de quem está a `s` metros da largada e `lado` metros pra direita do meio
export function ponto(p, s, lado = 0) {
  const f = ((s / p.passo) % p.N + p.N) % p.N, k = Math.floor(f), u = f - k, a = p.am[k], b = p.am[(k + 1) % p.N], ang = a.ang + volta360(b.ang - a.ang) * u
  return { x: a.x + (b.x - a.x) * u - Math.cos(ang) * lado, z: a.z + (b.z - a.z) * u + Math.sin(ang) * lado, ang }
}
// onde a coisa está agora: algumas atravessam a pista, iguais nos dois aparelhos
export function lugarDe(o, t) { const l = o.amp ? o.lado + Math.sin(o.fase + t * o.w) * o.amp : o.lado, b = o.base; return { x: b.x - Math.cos(b.ang) * l, z: b.z + Math.sin(b.ang) * l, lado: l } }

export function novoKart(p, d, lado) {
  const q = ponto(p, d, lado), e = { ...q, v: 0, d, lado, k: Math.round((((d % p.volta) + p.volta) % p.volta) / p.passo) % p.N, y: 0, vy: 0, deriva: 0, carga: 0, desvio: 0, item: null, pegou: {} }
  return e
}
// acha o pedaço da pista mais perto, procurando só em volta de onde o kart estava
function localiza(p, e) {
  let k = e.k, menor = 1e9
  for (let q = -4; q <= 5; q++) { const i = (e.k + q + p.N) % p.N, s = p.am[i], m = (s.x - e.x) ** 2 + (s.z - e.z) ** 2; if (m < menor) { menor = m; k = i } }
  const s = p.am[k], fx = Math.sin(s.ang), fz = Math.cos(s.ang), dx = e.x - s.x, dz = e.z - s.z, frente = dx * fx + dz * fz
  let anda = k * p.passo + frente - (((e.d % p.volta) + p.volta) % p.volta)
  if (anda > p.volta / 2) anda -= p.volta; if (anda < -p.volta / 2) anda += p.volta
  e.k = k; e.d += anda; e.lado = -dx * fz + dz * fx; e.rumo = s.ang - s.c * frente
}
const RAIO = { caixa: 1.7, ruim: 1.7, turbo: 1.9, cone: 1.35, oleo: 1.75, gelo: 2.6, bicho: 1.75, rampa: 2.5 }

// um passo do kart. `m` = { dirige: -1..1, deriva: botão de derrapar, freia }. Devolve o que aconteceu, pra tela mostrar.
export function passoKart(p, e, m, dt, t, rival, manchas = []) {
  const fatos = []
  let { dirige } = m
  for (const k of ['turbo', 'roda', 'lento', 'liso', 'troca', 'zonzo', 'bateu', 'tocou']) e[k] = Math.max(0, (e[k] || 0) - dt)
  if (e.troca) dirige = -dirige
  if (e.roda) dirige = 0
  const noAr = e.y > 0, fora = Math.abs(e.lado) > LARGO + 0.3 && !noAr

  // derrapagem: segura o botão numa curva, junta faísca, solta e sai com turbo
  if (!e.deriva) {
    if (m.deriva && !e.jaTentou && Math.abs(dirige) > 0.2 && e.v > 15 && !e.roda && !noAr) { e.deriva = Math.sign(dirige); e.carga = 0; e.nivel = 0; e.vy = 3.2; e.y = 0.01; fatos.push('saltinho') }
  } else if (!m.deriva || e.roda || e.v < 12 || e.bateu) {
    if (e.nivel && !m.deriva && !e.roda && !e.bateu) { e.turbo = Math.max(e.turbo, EMPURRA[e.nivel - 1]); fatos.push('solta' + e.nivel) }
    e.jaTentou = !!m.deriva; e.deriva = 0; e.carga = 0; e.nivel = 0
  } else {
    if (!fora) e.carga += dt * (0.75 + 0.5 * Math.max(0, dirige * e.deriva)) // fechar a curva carrega mais rápido
    const n = CARGAS.filter((c) => e.carga > c).length; if (n > e.nivel) { e.nivel = n; fatos.push('faisca' + n) }
  }
  if (!m.deriva) e.jaTentou = false

  const dif = rival ? rival.d - e.d : 1e9
  let teto = e.turbo ? VTURBO : VMAX * (dif > 45 && dif < 1e8 ? 1.05 : 1)
  if (rival && !e.turbo && dif > 3 && dif < 18 && Math.abs(rival.lado - e.lado) < 1.6) { teto *= 1.08; e.vacuo = true } else e.vacuo = false // na cola do outro o ar empurra
  if (!e.turbo) teto *= 1 - (e.deriva ? 0.05 : 0.13 * dirige * dirige)
  if (fora) teto = Math.min(teto, e.turbo ? 27 : 15)
  if (e.roda) teto = 7
  if (e.lento) teto *= 0.55
  if (m.freia) e.v = Math.max(0, e.v - 34 * dt)
  else e.v += e.v < teto ? Math.min(teto - e.v, (e.turbo ? 46 : 17 * (1.12 - e.v / VTURBO)) * dt) : -Math.min(e.v - teto, (fora || e.roda ? 26 : 13) * dt)

  // direção: derrapando o kart fecha muito mais; soltando o volante ele procura a pista de leve
  const firme = Math.min(1, e.v / 9) * (noAr ? 0.35 : 1) * (e.liso ? 0.3 : 1)
  const quer = e.deriva ? e.deriva * limita(1.02 + 0.92 * dirige * e.deriva, 0.22, 1.94) : dirige * 1.32
  e.gira = (e.gira || 0) + (quer - (e.gira || 0)) * Math.min(1, dt * (e.liso ? 2 : 9))
  e.ang -= e.gira * firme * dt
  const torto = volta360(e.rumo == null ? 0 : e.rumo - e.ang)
  if (!e.deriva && Math.abs(dirige) < 0.1 && !e.roda) e.ang += limita(torto, -0.6, 0.6) * 1.5 * firme * dt
  if (Math.abs(torto) > 1.9) { e.perdido = (e.perdido || 0) + dt; if (e.perdido > 0.9) e.ang += Math.sign(torto) * 3.2 * dt } else e.perdido = 0
  e.desvio += ((e.deriva ? e.deriva * (0.42 + 0.16 * dirige * e.deriva) : dirige * 0.07) - e.desvio) * Math.min(1, dt * 8)

  // na derrapagem ele escorrega um pouco pra fora da curva
  const an = e.ang + e.deriva * 0.13
  e.x += Math.sin(an) * e.v * dt; e.z += Math.cos(an) * e.v * dt
  if (e.y > 0 || e.vy > 0) { e.vy -= 21 * dt; e.y += e.vy * dt; if (e.y <= 0) { const forte = e.vy < -6; e.y = 0; e.vy = 0; if (e.voou) { e.voou = false; e.turbo = Math.max(e.turbo, 0.5) } fatos.push(forte ? 'pousa' : 'toca') } }

  if (rival) { // encosta no outro: um empurra o outro, sem travar
    const dx = e.x - rival.x, dz = e.z - rival.z, q = Math.hypot(dx, dz) || 0.01
    if (q < 2.3 && e.y < 1.2) { const f = (2.3 - q) * 7 * dt; e.x += (dx / q) * f * 2; e.z += (dz / q) * f * 2; if (!e.tocou) { e.tocou = 0.7; if (dif > 0.5 && e.v > rival.v) e.v *= 0.93; fatos.push('encosta') } }
  }
  localiza(p, e)
  if (Math.abs(e.lado) > MURO - 1) {
    const s = Math.sign(e.lado), sobra = Math.abs(e.lado) - (MURO - 1), bate = Math.sin(volta360(e.rumo - an)) * s // > 0: indo pra cima do muro
    e.x += Math.cos(e.rumo) * s * sobra; e.z -= Math.sin(e.rumo) * s * sobra; e.lado = s * (MURO - 1)
    if (bate > 0.02) {
      e.ang += limita(volta360(e.rumo - e.ang), -1, 1) * Math.min(1, dt * 14)
      if (!e.bateu && bate > 0.3) { e.bateu = 0.5; e.v *= 1 - 0.75 * Math.min(1, bate); e.turbo = 0; e.ang = e.rumo + s * 0.16; fatos.push('muro') }
      else { e.v -= e.v * bate * 3 * dt; if (!e.bateu) { e.bateu = 0.18; fatos.push('raspa') } }
    }
  }

  const s = ((e.d % p.volta) + p.volta) % p.volta
  for (const o of p.coisas) {
    if (Math.abs(o.s - s) > 6 || (e.pegou[o.id] || -9) > t) continue
    const l = lugarDe(o, t); if (Math.hypot(l.x - e.x, l.z - e.z) > RAIO[o.que] || e.y > 1.3) continue
    e.pegou[o.id] = t + (o.que === 'caixa' || o.que === 'ruim' ? 3 : 1.6)
    if (o.que === 'turbo') { e.turbo = Math.max(e.turbo, 0.95); fatos.push('turbo') }
    else if (o.que === 'rampa') { if (!noAr || e.vy < 4) { e.vy = 6 + e.v * 0.12; e.y = 0.05; e.voou = true; fatos.push('rampa') } }
    else if (o.que === 'caixa' || o.que === 'ruim') fatos.push(o.que)
    else if (!e.roda) fatos.push(...sofre(e, o.que))
  }
  for (const q of manchas) if (!q.usada && t > q.t && Math.hypot(q.x - e.x, q.z - e.z) < RAIO.oleo && e.y < 0.8) { q.usada = true; if (!e.roda) fatos.push(...sofre(e, 'oleo')) }
  return fatos
}
// alguma coisa ruim pegou o kart; o escudo aguenta uma
export function sofre(e, que) {
  if (e.escudo) { e.escudo = false; return ['escudo'] }
  if (que === 'cone') e.v *= 0.55
  if (que === 'oleo' || que === 'bicho') { e.roda = que === 'oleo' ? 0.95 : 0.7; e.turbo = 0; if (que === 'bicho') e.v *= 0.5 }
  if (que === 'gelo') e.liso = 1.1
  if (que === 'raio' || que === 'furado') { e.lento = 1.7; e.turbo = 0 }
  if (que === 'troca') e.troca = 2.6
  if (que === 'tinta') e.zonzo = 2.8
  return [que]
}
// a mancha de óleo cai logo atrás
export const atrasDe = (e) => ({ x: +(e.x - Math.sin(e.ang) * 3.4).toFixed(2), z: +(e.z - Math.cos(e.ang) * 3.4).toFixed(2) })
// o que vai pro outro aparelho umas dez vezes por segundo
export const recado = (e, mira, t) => ({ x: +e.x.toFixed(2), z: +e.z.toFixed(2), ang: +volta360(e.ang).toFixed(3), w: +(-(e.gira || 0)).toFixed(2), d: +e.d.toFixed(1), lado: +e.lado.toFixed(1), v: +e.v.toFixed(1), s: +mira.toFixed(1), q: +e.desvio.toFixed(2), n: e.nivel || 0, y: +e.y.toFixed(1), g: e.roda ? 1 : 0, b: e.turbo ? 1 : 0, e: e.escudo ? 1 : 0, t: +t.toFixed(3) })
