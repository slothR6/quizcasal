// Subida: o mapa e as regras, sem nada de tela. Os dois celulares montam o mesmo mapa a partir da semente, e o
// desenho dos obstáculos depende só do relógio da partida, então os dois veem tudo no mesmo lugar.
// O boneco anda só pra cima e pra baixo, em x = 0, dentro de uma bolha colorida. Ele atravessa o que for da cor da
// bolha e estoura no resto; a estrela entre um obstáculo e outro troca a cor. Medidas em "metros".
export const BOLA = 0.3, PULO = 8.2, PESO = 24
const FOLGA = 0.07 // encostar de raspão não conta
export const NCORES = 4

export function sorteio(semente) {
  let s = semente >>> 0
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

// altura de cada obstáculo, do pé ao topo
const ALTURA = { roda: 5.2, contas: 5.8, duplo: 7, oito: 7.6, gemeos: 4, cruz: 4.2, trem: 0.9, trens: 4.5, porta: 3.5, laser: 3.9, serra: 1.7, prensa: 1.5, pendulo: 3.4 }
export const RAIO = { roda: 2.4, contas: 2.65, duplo: [3.2, 2.2], oito: 1.75, gemeos: 1.75, cruz: 1.85 }
// o primeiro de cada fase é o mais fácil; os outros são embaralhados
const FASES = [
  { nome: 'Jardim', quer: ['roda', 'trem', 'roda', 'porta', 'contas', 'cruz', 'trem', 'gemeos', 'serra', 'contas', 'trens'], ritmo: 1.1 },
  { nome: 'Nuvens', quer: ['contas', 'cruz', 'oito', 'trens', 'laser', 'roda', 'gemeos', 'porta', 'pendulo', 'duplo', 'trens', 'cruz', 'prensa'], ritmo: 1.22 },
  { nome: 'Espaço', quer: ['trens', 'duplo', 'cruz', 'oito', 'laser', 'gemeos', 'porta', 'prensa', 'roda', 'trens', 'pendulo', 'duplo', 'cruz', 'serra', 'contas'], ritmo: 1.34 },
]
export function mapaSubida(semente, fase) {
  const r = sorteio(semente), F = FASES[fase % FASES.length], obs = [], pisos = [0], itens = [], estrelas = []
  const cores = [Math.floor(r() * NCORES)], estrelasAte = [0] // cor da bolha depois de cada estrela; quantas já passaram em cada piso
  const lista = F.quer.slice(1)
  for (let i = lista.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [lista[i], lista[j]] = [lista[j], lista[i]] }
  let y = 4.2
  ;[F.quer[0], ...lista].forEach((tipo, k, l) => {
    const h = ALTURA[tipo], lado = r() < 0.5 ? -1 : 1, v = F.ritmo * (0.88 + r() * 0.26)
    obs.push({ tipo, y: y + h / 2, h, lado, v, fase: r() * 6.28, sorte: Math.floor(r() * 4) })
    y += h
    if (k === l.length - 1) return
    estrelas.push(y + 1.5); cores.push((cores.at(-1) + 1 + Math.floor(r() * (NCORES - 1))) % NCORES)
    if (k % 2) { y += 3; pisos.push(y); estrelasAte.push(estrelas.length); y += 3.4 } // checkpoint a cada dois obstáculos
    else { if (k >= 2 && itens.length < 4 && r() < 0.75) itens.push({ y: y + 2.7, tipo: itens.length % 2 ? 'escudo' : 'tinta' }); y += 4.2 }
  })
  return { nome: F.nome, obs, pisos, itens, estrelas, cores, estrelasAte, topo: y + 2.4 }
}

// ---------- onde cada peça está no tempo t (segundos)
const TAU = Math.PI * 2, volta = (v, n) => ((v % n) + n) % n
export const giro = (o, t, dir = 1) => o.fase + o.lado * dir * o.v * t
// cor de um anel de quatro fatias no ângulo `a` (0 = direita, sobe no sentido contrário ao relógio)
export const corNoAnel = (a, g) => Math.floor(volta(a - g, TAU) / (TAU / NCORES)) % NCORES
export const DUPLO = 0.35 // o anel de dentro vai um pouco atrasado
export const TREM = { bloco: 2.1, vao: 0.3 }
export const tremX = (o, t, n = 0) => (n ? -1 : 1) * o.lado * t * o.v * 2.1 + o.fase * (n ? 1.7 : 1)
export const TRENS = [-1.8, 1.8]
// três pares de pistões, um de cada cor, que abrem e fecham em onda
export const PISTOES = [-1.35, 0, 1.35]
export const pistao = (o, t, n) => 0.32 + 1.15 * (0.5 - 0.5 * Math.cos(o.fase + t * o.v * 1.35 - n * 0.75 * o.lado))
export const corPistao = (o, n) => (o.sorte + n) % NCORES
export const prensa = (o, t) => { const p = volta((t * o.v) / 4 + o.fase / TAU, 1); return p < 0.55 ? Math.min(1, p / 0.3) * 1.9 : p < 0.63 ? 1.9 * (1 - (p - 0.55) / 0.08) : 0 }
export const laserLigado = (o, t, n) => { const p = volta((t * o.v) / 3.9 + o.fase / TAU + n * 0.42, 1); return p < 0.36 ? 1 : p > 0.8 ? 0.5 : 0 } // 0.5 = avisando
export const LASERS = [-1.45, 1.45]
export const serraX = (o, t) => Math.sin(o.fase + t * o.v * 1.15) * 2.6 * o.lado
export const penduloAng = (o, t) => Math.sin(o.fase + t * o.v * 1.25) * 0.95 * o.lado
export const CRUZ = { x: 1.5, larg: 0.24 }

const perto = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, k = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - ax - k * dx, py - ay - k * dy) }
const caixa = (py, x0, x1, y0, y1) => Math.hypot(Math.max(x0, -x1, 0), Math.max(y0 - py, py - y1, 0)) // x0..x1 à direita ou esquerda de 0
// d = altura da bolha em relação ao meio do anel
const noAnel = (d, R, g, cor, grosso = 0.17) => Math.abs(Math.abs(d) - R) < grosso + BOLA - FOLGA && corNoAnel(d < 0 ? -Math.PI / 2 : Math.PI / 2, g) !== cor
export function bateu(o, y, t, cor) {
  const d = y - o.y, r = BOLA - FOLGA
  if (Math.abs(d) > o.h / 2 + BOLA) return false
  if (o.tipo === 'roda') return noAnel(d, RAIO.roda, giro(o, t), cor)
  if (o.tipo === 'contas') return noAnel(d, RAIO.contas, giro(o, t), cor, 0.2)
  if (o.tipo === 'duplo') return noAnel(d, RAIO.duplo[0], giro(o, t, 0.85), cor) || noAnel(d, RAIO.duplo[1], giro(o, t, 0.85) - DUPLO * o.lado, cor)
  if (o.tipo === 'oito') return noAnel(d - RAIO.oito - 0.1, RAIO.oito, giro(o, t), cor) || noAnel(-(d + RAIO.oito + 0.1), RAIO.oito, giro(o, t), cor) // o de baixo é o espelho do de cima, então no encontro a cor é a mesma
  if (o.tipo === 'gemeos') return Math.abs(d) < 0.55 + r && corNoAnel(0, giro(o, t)) !== cor // o anel da esquerda e o seu espelho se tocam no meio
  if (o.tipo === 'cruz') {
    const cx = CRUZ.x * o.lado
    for (let n = 0; n < NCORES; n++) { if (n === cor) continue; const a = giro(o, t) + (n / NCORES) * TAU; if (perto(0, d, cx + Math.cos(a) * 0.3, Math.sin(a) * 0.3, cx + Math.cos(a) * RAIO.cruz, Math.sin(a) * RAIO.cruz) < CRUZ.larg + r) return true }
    return false
  }
  if (o.tipo === 'trem') return noTrem(d, tremX(o, t), cor)
  if (o.tipo === 'trens') return TRENS.some((k, n) => noTrem(d - k, tremX(o, t, n), cor))
  if (o.tipo === 'porta') return PISTOES.some((k, n) => corPistao(o, n) !== cor && Math.abs(d - k) < 0.5 + r && pistao(o, t, n) - 0.3 < r + 0.02)
  if (o.tipo === 'prensa') return prensa(o, t) < r + 0.04 && Math.abs(d) < 0.6 + r
  if (o.tipo === 'laser') return LASERS.some((k, n) => laserLigado(o, t, n) === 1 && Math.abs(d - k) < 0.07 + r)
  if (o.tipo === 'serra') return Math.hypot(serraX(o, t), d) < 0.78 + r
  if (o.tipo === 'pendulo') { const a = penduloAng(o, t); return Math.hypot(Math.sin(a) * 2.9, d - (1.7 - Math.cos(a) * 2.9 + 0.55)) < 0.6 + r }
  return false
}
// fila de blocos: o bloco n começa em x + n * passo e tem a cor n % 4
function noTrem(d, x, cor) {
  const passo = TREM.bloco + TREM.vao, r = BOLA - FOLGA, n0 = Math.floor(-x / passo)
  for (const n of [n0 - 1, n0, n0 + 1]) if (volta(n, NCORES) !== cor && caixa(d, x + n * passo, x + n * passo + TREM.bloco, -0.26, 0.26) < r) return true
  return false
}

export const corDaBolha = (mapa, e) => mapa.cores[e.est]
// um passo do boneco. e = { y, v, piso, est }, devolve 'bateu', 'estrela', 'piso', 'topo' ou null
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
  if (e.est < mapa.estrelas.length && e.y >= mapa.estrelas[e.est] - 0.45) { e.est++; return 'estrela' }
  const cor = corDaBolha(mapa, e)
  return mapa.obs.some((o) => bateu(o, e.y, t, cor)) ? 'bateu' : null
}
// põe o boneco de volta num checkpoint
export const renasce = (mapa, piso) => ({ y: mapa.pisos[piso] + BOLA, v: 0, piso, est: mapa.estrelasAte[piso] })
