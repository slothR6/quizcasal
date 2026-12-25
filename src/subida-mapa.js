// Subida: o mapa e as regras, sem nada de tela. Os dois celulares montam o mesmo mapa a partir da semente, e o
// desenho dos obstáculos depende só do relógio da partida, então os dois veem tudo no mesmo lugar.
// A bolinha anda só pra cima e pra baixo, em x = 0. Medidas em "metros"; ela tem 30 cm de raio.
export const BOLA = 0.3, PULO = 8.2, PESO = 24
const FOLGA = 0.05 // encostar de raspão não conta

export function sorteio(semente) {
  let s = semente >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// altura de cada obstáculo, do pé ao topo
const ALTURA = { anel: 4.7, duplo: 6.6, porta: 0.9, helice: 3.9, laser: 3.2, serra: 1.7, prensa: 1.5, trem: 0.8, pendulo: 3.4 }
const FASES = [
  { nome: 'Jardim', quer: ['serra', 'anel', 'porta', 'helice', 'trem', 'anel', 'laser', 'porta', 'pendulo', 'trem', 'prensa'], ritmo: 0.75 },
  { nome: 'Nuvens', quer: ['trem', 'laser', 'anel', 'pendulo', 'prensa', 'helice', 'serra', 'anel', 'laser', 'porta', 'pendulo', 'helice'], ritmo: 0.85 },
  { nome: 'Espaço', quer: ['prensa', 'helice', 'duplo', 'laser', 'pendulo', 'anel', 'trem', 'prensa', 'serra', 'laser', 'helice', 'porta', 'anel'], ritmo: 0.95 },
]
export function mapaSubida(semente, fase) {
  const r = sorteio(semente), F = FASES[fase % FASES.length], obs = [], pisos = [0], itens = []
  // embaralha, mas o primeiro da lista fica no começo por ser o mais fácil
  const lista = F.quer.slice(1)
  for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]] }
  let y = 2.6
  ;[F.quer[0], ...lista].forEach((tipo, k, l) => {
    const h = ALTURA[tipo], lado = r() < 0.5 ? -1 : 1, v = F.ritmo * (0.9 + r() * 0.25)
    obs.push({ tipo, y: y + h / 2, h, lado, v, fase: r() * 6.28, dif: fase })
    y += h
    if (k === l.length - 1) return
    if (k % 2 || tipo === 'duplo') { y += 1.5; pisos.push(y); y += 2.5 } // checkpoint a cada dois obstáculos
    else { if (k >= 2 && k < 11 && itens.length < 3) itens.push({ y: y + 1.1, tipo: itens.length % 2 ? 'escudo' : 'tinta' }); y += 2.3 }
  })
  return { nome: F.nome, obs, pisos, itens, topo: y + 1.6 }
}

// ---------- onde cada peça está no tempo t (segundos)
const TAU = Math.PI * 2
export const giro = (o, t, dir = 1) => o.fase + o.lado * dir * o.v * t
// quanto a porta está aberta, de 0 a 1: abre rápido, espera, fecha
const vaivem = (p) => { p = ((p % 1) + 1) % 1; return p < 0.18 ? p / 0.18 : p < 0.56 ? 1 : p < 0.74 ? 1 - (p - 0.56) / 0.18 : 0 }
export const abertura = (o, t) => vaivem((t * o.v) / 2.5 + o.fase / TAU) * 1.7
export const prensa = (o, t) => { const p = (((t * o.v) / 2.7 + o.fase / TAU) % 1 + 1) % 1; return p < 0.55 ? Math.min(1, p / 0.3) * 1.9 : p < 0.63 ? 1.9 * (1 - (p - 0.55) / 0.08) : 0 }
export const laserLigado = (o, t, n) => { const p = (((t * o.v) / 2.4 + o.fase / TAU + n * 0.42) % 1 + 1) % 1; return p < 0.4 ? 1 : p > 0.82 ? 0.5 : 0 } // 0.5 = avisando
export const LASERS = [-1.15, 1.15]
export const serraX = (o, t) => Math.sin(o.fase + t * o.v * 1.55) * 2.6 * o.lado
export const TREM = { bloco: 1.5, vao: 2.2 }
export const tremX = (o, t) => o.lado * t * o.v * 1.75 + o.fase
export const penduloAng = (o, t) => Math.sin(o.fase + t * o.v * 1.75) * 0.95 * o.lado
export const vaos = (o) => (o.dif === 0 ? 0.76 : o.dif === 1 ? 0.69 : 0.64)
export const DUPLO = [0.8, 0.95] // vãos do anel de fora e do de dentro
export const ARMS = 2

const perto = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - k * dx, py - ay - k * dy) }
const caixa = (py, x0, x1, y0, y1) => Math.hypot(Math.max(x0, -x1, 0), Math.max(y0 - py, py - y1, 0)) // x0..x1 à direita ou esquerda de 0
// anel com dois vãos opostos: bate se a parede estiver em cima da bolinha
function noAnel(d, R, ang, vao) {
  if (Math.abs(Math.abs(d) - R) > 0.17 + BOLA - FOLGA) return false
  const aqui = d < 0 ? -Math.PI / 2 : Math.PI / 2
  const dif = Math.abs(((((aqui - ang) % Math.PI) + Math.PI * 1.5) % Math.PI) - Math.PI / 2) // distância até o meio do vão mais perto
  return dif > vao - Math.asin(Math.min(1, (BOLA - FOLGA) / R))
}
export function bateu(o, y, t) {
  const d = y - o.y, r = BOLA - FOLGA
  if (Math.abs(d) > o.h / 2 + BOLA) return false
  if (o.tipo === 'anel') return noAnel(d, 2.05, giro(o, t), vaos(o))
  if (o.tipo === 'duplo') return noAnel(d, 3, giro(o, t, 0.6), DUPLO[0]) || noAnel(d, 1.75, giro(o, t, -0.7), DUPLO[1])
  if (o.tipo === 'porta') return abertura(o, t) < r + 0.06 && Math.abs(d) < 0.25 + r
  if (o.tipo === 'prensa') return prensa(o, t) < r + 0.04 && Math.abs(d) < 0.6 + r
  if (o.tipo === 'laser') return LASERS.some((k, n) => laserLigado(o, t, n) === 1 && Math.abs(d - k) < 0.07 + r)
  if (o.tipo === 'serra') return Math.hypot(serraX(o, t), d) < 0.78 + r
  if (o.tipo === 'pendulo') { const a = penduloAng(o, t); return Math.hypot(Math.sin(a) * 2.9, d - (1.7 - Math.cos(a) * 2.9 + 0.55)) < 0.6 + r }
  if (o.tipo === 'helice') {
    const cx = 1.45 * o.lado
    for (let n = 0; n < ARMS; n++) { const a = giro(o, t, 0.82) + (n / ARMS) * TAU; if (perto(0, d, cx, 0, cx + Math.cos(a) * 2.25, Math.sin(a) * 2.25) < 0.16 + r) return true }
    return false
  }
  if (o.tipo === 'trem') {
    const passo = TREM.bloco + TREM.vao, x = ((tremX(o, t) % passo) + passo) % passo // começo do bloco mais à direita de 0
    return [x - passo, x].some((a) => caixa(d, a, a + TREM.bloco, -0.3, 0.3) < r)
  }
  return false
}

// um passo da bolinha. e = { y, v, piso, preso }, devolve 'bateu', 'piso', 'topo' ou null
export function passoBola(mapa, e, t, dt) {
  const antes = e.y
  e.v -= PESO * dt
  if (e.v < -11) e.v = -11
  e.y += e.v * dt
  for (let n = mapa.pisos.length - 1; n >= 0; n--) {
    const p = mapa.pisos[n] + BOLA
    if (n > e.piso && e.y >= p + 0.1 && antes < p + 0.1) { e.piso = n; return 'piso' }
    if (n <= e.piso && e.v <= 0 && antes >= p - 1e-6 && e.y <= p) { e.y = p; e.v = 0; break }
  }
  if (e.y >= mapa.topo + BOLA) return 'topo'
  return mapa.obs.some((o) => bateu(o, e.y, t)) ? 'bateu' : null
}
