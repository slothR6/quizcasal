// Dardos e arco e flecha: jogos de pontaria, desenhados em canvas.
// Cada um guarda só onde os próprios tiros caíram, { m: [[x, y], ...] }, em milésimos do raio do alvo e contando do
// centro. Os pontos saem daí, iguais nos dois celulares, e o voo é animado dos dois lados.
import { som } from './som.js'

const contra = (j) => (j === 1 ? 2 : 1)
export const POR_VEZ = 3 // dardos seguidos de cada um
export const VISITAS = 3
export const FLECHAS = 5
const DISTANCIAS = [10, 14, 19, 25, 32] // metros até o alvo em cada flecha

// ------------------------------------------------------------ pontos
const SETORES = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
// raios de cada faixa; as faixas de dobro e triplo são mais largas que as de verdade, pra caberem no dedo
const R = { mosca: 0.075, meia: 0.165, t0: 0.55, t1: 0.65, d0: 0.89, d1: 1 }
export function valorDardo([x, y]) {
  const d = Math.hypot(x, y) / 1000
  if (d <= R.mosca) return { v: 50, nome: 'Na mosca!', alto: true }
  if (d <= R.meia) return { v: 25, nome: 'Quase mosca', alto: true }
  if (d > R.d1) return { v: 0, nome: 'Fora' }
  const s = SETORES[Math.round((Math.atan2(x, -y) / (Math.PI * 2)) * 20 + 20) % 20]
  if (d >= R.d0) return { v: s * 2, nome: `Dobro de ${s}`, alto: s >= 15 }
  if (d >= R.t0 && d <= R.t1) return { v: s * 3, nome: `Triplo de ${s}!`, alto: true }
  return { v: s, nome: String(s) }
}
export function valorFlecha([x, y]) {
  const d = Math.hypot(x, y) / 1000
  if (d > 1) return { v: 0, nome: 'Fora' }
  const v = Math.min(10, 10 - Math.floor(d * 10))
  return { v, nome: d < 0.05 ? 'Na mosca!' : String(v), alto: v >= 9 }
}
const valido = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite)

function jogo(valor, seguidos, total) {
  return (f, a) => {
    const m = { 1: a?.[1]?.m || [], 2: a?.[2]?.m || [] }, k = { 1: 0, 2: 0 }, pontos = { 1: 0, 2: 0 }, lances = []
    let vez = f.comeca, fim = false
    while (!fim && k[vez] < m[vez].length) {
      const p = m[vez][k[vez]]
      if (!valido(p)) break
      const r = valor(p)
      lances.push({ j: vez, p, n: k[vez], ...r })
      pontos[vez] += r.v
      k[vez]++
      fim = lances.length === total * 2
      if (!fim && k[vez] % seguidos === 0) vez = contra(vez)
    }
    return { vez, total: lances.length, fim, lances, feitos: k, pontos, venceu: fim || lances.length ? (pontos[1] === pontos[2] ? null : pontos[1] > pontos[2] ? 1 : 2) : null }
  }
}
export const dardos = jogo(valorDardo, POR_VEZ, POR_VEZ * VISITAS)
export const arco = jogo(valorFlecha, 1, FLECHAS)

// ------------------------------------------------------------ cena
const cenas = new WeakMap()
const limita = (v, a, b) => Math.max(a, Math.min(b, v))
const CORES = { meu: '#2f6fb0', get dele() { return document.documentElement.dataset.modo === 'amigos' ? '#d2571c' : '#a02a3c' } }

export function cena(el, tipo) {
  let c = cenas.get(el)
  if (!c) cenas.set(el, (c = tipo === 'dardos' ? new Dardos(el) : new Arco(el)))
  if (import.meta.env.MODE === 'teste') window.__mira = c // pro robô dos testes
  return c
}

class Cena {
  constructor(el) {
    this.el = el
    this.cv = el.querySelector('canvas')
    this.g = this.cv.getContext('2d')
    this.lances = []   // os que já apareceram
    this.voo = null    // { lance, t0, dur, de }
    this.fila = []
    this.ate = 0       // até quando a tela segura a vez, pra dar tempo de ver
    this.gritos = []
    this.vento = 0
    this.cv.addEventListener('pointerdown', (ev) => this.desce(ev))
    this.cv.addEventListener('pointermove', (ev) => this.dedo === ev.pointerId && this.move(ev))
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.cv.addEventListener(t, (ev) => this.dedo === ev.pointerId && this.solta(ev, t === 'pointerup'))
    this.medir()
    const quadro = () => { if (!this.cv.isConnected) return; requestAnimationFrame(quadro); const t = performance.now(); this.medir(); this.passo(t); this.desenha(t) }
    requestAnimationFrame(quadro)
  }
  medir() {
    const W = this.el.clientWidth, H = this.el.clientHeight, z = Math.min(2, devicePixelRatio || 1)
    if (W === this.W && H === this.H) return
    this.W = W; this.H = H; this.z = z
    this.cv.width = Math.round(W * z); this.cv.height = Math.round(H * z)
    this.fundo = null
  }
  // chega o estado novo da partida; o que for tiro novo entra na fila pra voar
  recebe(f, t, viu, info) {
    Object.assign(this, info, { f, t })
    const jaTem = this.lances.length + (this.voo ? 1 : 0) + this.fila.length
    if (jaTem > t.lances.length) { this.lances = t.lances.slice(); this.voo = null; this.fila = [] }
    const novos = t.lances.slice(jaTem)
    if (!novos.length) return
    this.esperando = false
    if (!viu) { this.lances.push(...novos); return }
    this.fila.push(...novos)
    this.ate = performance.now() + 1e4 // acerta quando o voo terminar
  }
  minhaVez() { return this.t && !this.t.fim && this.t.vez === this.eu && !this.voo && !this.fila.length && !this.esperando && performance.now() >= this.ate }
  lugar(ev) { const r = this.cv.getBoundingClientRect(); return { x: ((ev.clientX - r.left) / r.width) * this.W, y: ((ev.clientY - r.top) / r.height) * this.H, t: performance.now() } }
  desce(ev) {
    if (!this.minhaVez() || ev.button || this.dedo != null) return
    ev.preventDefault()
    this.dedo = ev.pointerId
    try { this.cv.setPointerCapture(ev.pointerId) } catch {}
    this.pega(this.lugar(ev))
  }
  manda(x, y, de) {
    this.de = de
    this.esperando = true
    const p = [x, y].map((v) => Math.round(limita(v, -4, 4) * 1000))
    if (this.jogar(p) === false) this.esperando = false
  }
  passo(t) {
    if (!this.voo && this.fila.length) {
      const lance = this.fila.shift(), meu = lance.j === this.eu
      this.voo = { lance, t0: t, dur: this.duracao(lance), de: (meu && this.de) || null }
      this.de = null
      this.partiu(lance)
    }
    if (this.voo && t - this.voo.t0 >= this.voo.dur) {
      const { lance } = this.voo
      this.voo = null
      this.lances.push(lance)
      this.chegou(lance, t)
      if (!this.fila.length) this.ate = performance.now() + this.depois(lance)
    }
  }
  grita(texto, x, y, alto, t) { this.gritos.push({ texto, x, y, alto, t }) }
  desenhaGritos(t) {
    const g = this.g
    this.gritos = this.gritos.filter((s) => t - s.t < 1300)
    for (const s of this.gritos) {
      const p = (t - s.t) / 1300, e = Math.min(1, p * 6), tam = (s.alto ? 46 : 34) * (s.alto ? 1.5 - 0.5 * e : 0.6 + 0.4 * e) * limita(this.W / 390, 0.85, 1.5)
      g.save()
      g.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : e
      g.font = `italic 600 ${tam}px Fraunces, Georgia, serif`
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
      const x = limita(s.x, g.measureText(s.texto).width / 2 + 8, this.W - g.measureText(s.texto).width / 2 - 8), y = Math.max(tam * 0.7, s.y - 34 * p)
      g.lineWidth = 7; g.strokeStyle = 'rgb(20 16 14 / 0.75)'; g.strokeText(s.texto, x, y)
      g.fillStyle = s.alto ? '#ffd166' : '#fff'; g.fillText(s.texto, x, y)
      g.restore()
    }
  }
}
const caminho = (g, pts) => { g.beginPath(); pts.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath() }
const disco = (g, x, y, r, cor) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fillStyle = cor; g.fill() }

// ------------------------------------------------------------ dardos
// Um toque só: segurar e arrastar leva a mira, e um peteleco pra cima joga. O dardo vai pra onde a mira estava quando
// o peteleco começou. Nada é sorteado: o que desvia é a mão que balança (dá pra ver na mira), peteleco fraco demais,
// forte demais ou torto, e o jogo diz qual foi.
// O mundo é em raios do alvo: a parede fica em z = PAREDE, a câmera em z = 0, e y cresce pra baixo.
const PAREDE = 6, MAO = 3.2, COMPRIDO = 0.86
const PARTIDA = { x: 0, y: 0.42 } // onde a mira começa em cada dardo
const GANHO = 1.5 // a mira anda mais que o dedo, pra mão não cobrir o alvo
const PETELECO = 380, FIRME = [620, 3400] // px/s num alvo de 146 px de raio; dentro da faixa não desvia nada
class Dardos extends Cena {
  constructor(el) { super(el); this.alvo = { ...PARTIDA }; this.zoom = 0 }
  duracao() { return 720 }
  get c() { const r = Math.min(this.W * 0.375, this.H * 0.325); return { x: this.W / 2, y: Math.max(r * 1.3 + 4, this.H * 0.38), r } }
  get mao() { return { x: this.W / 2, y: this.H - Math.min(this.H * 0.12, 80) } }
  ponto(x, y, z) { const { x: cx, y: cy, r } = this.c, e = (r * PAREDE) / z; return { x: cx + x * e, y: cy + y * e, e } }
  // balanço da mão: calmo no começo, cresce depois de três segundos segurando e um pouco a cada rodada
  balanco(t) {
    const s = t / 1000, preso = this.segurou ? (t - this.segurou) / 1000 : 0, mao = Math.floor((this.t?.feitos[this.eu] || 0) / POR_VEZ)
    const a = Math.min(0.17, 0.058 * (1 + mao * 0.2) + Math.max(0, preso - 3) * 0.022)
    return { x: a * (Math.sin(s * 2.1) * 0.75 + Math.sin(s * 4.7 + 1) * 0.25), y: a * (Math.sin(s * 2.9 + 2) * 0.75 + Math.sin(s * 5.3) * 0.25) }
  }
  miraEm(t, a = this.alvo) { const b = this.balanco(t); return { x: a.x + b.x, y: a.y + b.y } }
  pega(p) { this.segurou = p.t; this.base = { p, alvo: { ...this.alvo } }; this.trilha = [{ ...p, alvo: { ...this.alvo } }]; som('toque') }
  move(ev) {
    const { r } = this.c, { p: p0, alvo: a0 } = this.base
    const lista = ev.getCoalescedEvents?.() || []
    for (const e of lista.length ? lista : [ev]) {
      const p = { ...this.lugar(e), t: e.timeStamp || performance.now() }
      this.alvo = { x: limita(a0.x + ((p.x - p0.x) / r) * GANHO, -1.25, 1.25), y: limita(a0.y + ((p.y - p0.y) / r) * GANHO, -1.25, 1.25) }
      this.trilha.push({ ...p, alvo: this.alvo })
    }
    this.trilha = this.trilha.slice(-120)
  }
  // acha o peteleco no fim do gesto: anda pra trás enquanto o dedo ainda subia rápido
  peteleco(agora) {
    const l = this.trilha, fim = l.at(-1)
    if (l.length < 2 || agora - fim.t > 120) return null
    const perto = (i, ms) => { let k = i; while (k > 0 && l[i].t - l[k].t < ms) k--; return k }
    const vel = (i) => { const k = perto(i, 28); return i === k ? 0 : (l[k].y - l[i].y) / Math.max(8, l[i].t - l[k].t) * 1000 }
    let pico = 0
    for (let i = l.length - 1; i > 0 && fim.t - l[i].t < 110; i--) pico = Math.max(pico, vel(i))
    if (pico < PETELECO * this.escala) return null
    let ini = l.length - 1
    while (ini > 0 && fim.t - l[ini].t < 240 && (vel(ini) > pico * 0.3 || fim.t - l[ini].t < 30)) ini--
    if (ini > 0 && l[ini - 1].y - l[ini].y > 3) ini-- // o ponto parado antes do primeiro salto
    const a = l[ini], sobe = a.y - fim.y
    if (sobe < 14) return null
    return { v: pico / this.escala, torto: (fim.x - a.x) / sobe, alvo: a.alvo, t: a.t }
  }
  get escala() { return limita(this.c.r / 146, 0.75, 1.6) }
  solta(ev, valeu) {
    this.dedo = null
    const t = performance.now(), p = valeu && this.peteleco(ev.timeStamp || t)
    if (!p) { // só soltou: a mira fica onde está
      if (valeu && this.trilha.length > 1) this.alvo = this.trilha.at(-1).alvo
      this.segurou = null
      if (valeu) this.avisa = t
      return
    }
    const m = this.miraEm(p.t, p.alvo)
    this.segurou = null
    const lado = Math.sign(p.torto) * limita((Math.abs(p.torto) - 0.2) * 0.7, 0, 0.8)
    const alt = p.v < FIRME[0] ? limita(Math.log2(FIRME[0] / p.v) * 0.8, 0, 0.9) : p.v > FIRME[1] ? -limita(Math.log2(p.v / FIRME[1]) * 0.5, 0, 0.6) : 0
    this.marca = { ...m, t }
    this.nota = Math.abs(lado) > 0.03 && Math.abs(lado) >= Math.abs(alt) ? `Saiu torto pra ${lado < 0 ? 'esquerda' : 'direita'}` : alt > 0.03 ? 'Fraco, caiu antes' : alt < -0.03 ? 'Forte demais, subiu' : 'Firme, foi na mira'
    this.manda(m.x + lado, m.y + alt, this.deMao)
    if (this.esperando) this.alvo = { ...PARTIDA }
  }
  partiu() { som('lanca'); navigator.vibrate?.(10) }
  chegou(l, t) {
    const { x, y, r } = this.c
    som(l.v ? 'crava' : 'erro'); if (l.alto) setTimeout(() => som('certo'), 90)
    navigator.vibrate?.(l.alto ? [20, 30, 40] : 15)
    this.tremor = t
    this.brilho = l.v ? { l, t } : null
    this.poeira = Array.from({ length: 9 }, (_, n) => ({ a: n * 0.7 + l.p[0], v: 0.25 + ((n * 37) % 10) / 18 }))
    this.grita(l.nome === String(l.v) ? `+${l.v}` : l.alto || !l.v ? l.nome : `${l.nome} +${l.v}`, x + (l.p[0] / 1000) * r, y + (l.p[1] / 1000) * r - r * 0.42, l.alto, t)
  }
  depois(l) { return (l.n + 1) % POR_VEZ === 0 ? 1500 : 420 }
  // os dardos da mão que está sendo jogada
  naParede() { const u = this.lances.at(-1); if (!u) return []; const mao = Math.floor(u.n / POR_VEZ); return this.lances.filter((l) => l.j === u.j && Math.floor(l.n / POR_VEZ) === mao) }
  pintaFundo() {
    const o = document.createElement('canvas'); o.width = this.cv.width; o.height = this.cv.height
    const g = o.getContext('2d'), { W, H } = this, { x, y, r } = this.c
    g.scale(this.z, this.z)
    // parede de tábuas com a luz em cima do alvo
    g.fillStyle = '#3d2a22'; g.fillRect(0, 0, W, H)
    const larg = Math.max(46, W / 9)
    for (let k = 0; k * larg < W; k++) {
      g.fillStyle = ['#46312a', '#402c25', '#4a342b', '#3c2922'][(k * 7) % 4]; g.fillRect(k * larg, 0, larg - 2, H)
      g.strokeStyle = 'rgb(0 0 0 / 0.13)'; g.lineWidth = 1.5
      for (let n = 0; n < 3; n++) { const px = k * larg + larg * (0.22 + n * 0.27); g.beginPath(); g.moveTo(px, 0); g.bezierCurveTo(px + 7, H * 0.3, px - 8, H * 0.6, px + 4, H); g.stroke() }
    }
    const luz = g.createRadialGradient(x, y, r * 0.3, x, y, Math.max(W, H) * 0.75)
    luz.addColorStop(0, 'rgb(255 214 150 / 0.34)'); luz.addColorStop(0.45, 'rgb(120 70 40 / 0.05)'); luz.addColorStop(1, 'rgb(0 0 0 / 0.6)')
    g.fillStyle = luz; g.fillRect(0, 0, W, H)
    // alvo
    g.save(); g.shadowColor = 'rgb(0 0 0 / 0.65)'; g.shadowBlur = r * 0.18; g.shadowOffsetY = r * 0.09; disco(g, x, y, r * 1.27, '#17120f'); g.restore()
    disco(g, x, y, r * 1.27, '#17120f'); g.strokeStyle = '#4c4038'; g.lineWidth = r * 0.022; g.beginPath(); g.arc(x, y, r * 1.255, 0, 7); g.stroke()
    const fatia = (n, a, b, cor) => { const m = (n / 20) * Math.PI * 2 - Math.PI / 2, q = Math.PI / 20; g.beginPath(); g.arc(x, y, r * b, m - q, m + q); g.arc(x, y, r * a, m + q, m - q, true); g.closePath(); g.fillStyle = cor; g.fill() }
    for (let n = 0; n < 20; n++) {
      const par = n % 2 === 0
      fatia(n, R.meia, R.d1, par ? '#231d1a' : '#efe0c0')
      fatia(n, R.t0, R.t1, par ? '#b3303a' : '#2c7a53'); fatia(n, R.d0, R.d1, par ? '#b3303a' : '#2c7a53')
    }
    disco(g, x, y, r * R.meia, '#2c7a53'); disco(g, x, y, r * R.mosca, '#b3303a')
    g.strokeStyle = 'rgb(215 210 200 / 0.75)'; g.lineWidth = Math.max(1, r * 0.008)
    for (const k of Object.values(R)) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke() }
    for (let n = 0; n < 20; n++) { const a = ((n + 0.5) / 20) * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * r * R.meia, y + Math.sin(a) * r * R.meia); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke() }
    g.fillStyle = '#f3ece0'; g.font = `600 ${r * 0.145}px "Instrument Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
    SETORES.forEach((s, n) => { const a = (n / 20) * Math.PI * 2 - Math.PI / 2; g.fillText(s, x + Math.cos(a) * r * 1.13, y + Math.sin(a) * r * 1.13 + 1) })
    this.fundo = o
  }
  // dardo em 3D: `p` é a ponta, `d` a direção pra onde ela aponta, `giro` a volta das penas
  dardo(p, d, giro, classe) {
    const g = this.g, em = (k) => this.ponto(p.x - d.x * COMPRIDO * k, p.y - d.y * COMPRIDO * k, Math.max(0.6, p.z - d.z * COMPRIDO * k))
    const tubo = (a, b, ra, rb, cor) => {
      const A = em(a), B = em(b), dx = B.x - A.x, dy = B.y - A.y, c = Math.hypot(dx, dy) || 1, nx = -dy / c, ny = dx / c, wa = ra * A.e, wb = rb * B.e
      const pinta = (k, tinta) => { caminho(g, [[A.x + nx * wa * k, A.y + ny * wa * k], [B.x + nx * wb * k, B.y + ny * wb * k], [B.x - nx * wb, B.y - ny * wb], [A.x - nx * wa, A.y - ny * wa]]); g.fillStyle = tinta; g.fill() }
      disco(g, A.x, A.y, wa, cor[1]); pinta(1, cor[1]); pinta(0.1, cor[0]); disco(g, B.x, B.y, wb, cor[2])
    }
    const aco = ['#f4f6f7', '#a9b0b5', '#c9ced2'], latao = ['#f5dc95', '#a8782a', '#d3a648'], haste = ['#55484a', '#231c1e', '#3a3032']
    tubo(0, 0.26, 0.004, 0.012, aco); tubo(0.24, 0.3, 0.014, 0.034, latao); tubo(0.3, 0.56, 0.036, 0.036, latao)
    g.strokeStyle = 'rgb(70 42 10 / 0.6)'
    for (let n = 0; n < 5; n++) { const A = em(0.34 + n * 0.045), B = em(0.35 + n * 0.045), c = Math.hypot(B.x - A.x, B.y - A.y) || 1, w = 0.034 * A.e; g.lineWidth = Math.max(0.6, 0.008 * A.e); g.beginPath(); g.moveTo(A.x - ((B.y - A.y) / c) * w, A.y + ((B.x - A.x) / c) * w); g.lineTo(A.x + ((B.y - A.y) / c) * w, A.y - ((B.x - A.x) / c) * w); g.stroke() }
    tubo(0.56, 0.78, 0.018, 0.016, haste)
    // quatro penas em volta da haste, a de trás primeiro
    const h = Math.hypot(d.x, d.z) || 1, u = { x: d.z / h, y: 0, z: -d.x / h }, w = { x: d.y * u.z, y: d.z * u.x - d.x * u.z, z: -d.y * u.x }
    const pena = (k, raio, an) => { const cs = Math.cos(an) * raio, sn = Math.sin(an) * raio; return this.ponto(p.x - d.x * COMPRIDO * k + u.x * cs + w.x * sn, p.y - d.y * COMPRIDO * k + w.y * sn, Math.max(0.6, p.z - d.z * COMPRIDO * k + u.z * cs + w.z * sn)) }
    const cor = CORES[classe]
    ;[0, 1, 2, 3].map((n) => giro + (n * Math.PI) / 2).sort((a, b) => Math.sin(a) - Math.sin(b)).forEach((an) => {
      caminho(g, [[0.7, 0.01], [0.78, 0.135], [0.98, 0.15], [1, 0.01]].map(([k, raio]) => { const q = pena(k, raio, an); return [q.x, q.y] }))
      g.fillStyle = cor; g.fill(); g.fillStyle = `rgb(255 255 255 / ${0.06 + 0.2 * Math.abs(Math.cos(an))})`; g.fill(); g.strokeStyle = 'rgb(255 255 255 / 0.55)'; g.lineWidth = Math.max(0.7, em(1).e * 0.01); g.stroke()
    })
    const f = em(1); disco(g, f.x, f.y, 0.02 * f.e, '#e9dfd0')
  }
  // sombra do dardo na parede: some de longe e encosta na ponta quando crava
  sombra(p, d, forca) {
    const g = this.g, na = (k) => { const z = Math.min(PAREDE, p.z - d.z * COMPRIDO * k), h = PAREDE - z; return this.ponto(p.x - d.x * COMPRIDO * k + h * 0.12, p.y - d.y * COMPRIDO * k + h * 0.26, PAREDE) }, a = na(0), b = na(0.72), f = na(1), r = this.c.r
    g.save(); g.globalAlpha = forca; g.strokeStyle = g.fillStyle = '#0c0706'; g.lineCap = 'round'; g.lineWidth = r * 0.05
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(f.x, f.y); g.stroke(); g.lineWidth = r * 0.17; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(f.x, f.y); g.stroke(); g.restore()
  }
  // cada dardo crava num ângulo seu; sai da posição do lance, então é igual nos dois aparelhos
  pousado(l) {
    const a = Math.sin(l.p[0] * 12.9 + l.p[1] * 78.2 + l.n) * 43758.5, s = a - Math.floor(a), b = a * 7.3 - Math.floor(a * 7.3), x = -(l.p[0] / 1000) * 0.12 + (s - 0.5) * 0.5, y = 0.3 + b * 0.24
    const c = Math.hypot(x, y, 0.85)
    return { x: x / c, y: y / c, z: 0.85 / c }
  }
  cravado(l, t) {
    const d = { ...this.pousado(l) }, q = t - (this.tremor || -1e9)
    if (l === this.lances.at(-1) && q < 520) { const k = Math.sin(q / 19) * Math.exp(-q / 130); d.y += k * 0.16; d.x += k * 0.05 }
    const p = { x: l.p[0] / 1000, y: l.p[1] / 1000, z: PAREDE }
    this.sombra(p, d, 0.34); this.dardo(p, d, 0.6 + l.n, l.j === this.eu ? 'meu' : 'dele')
  }
  // na mão a ponta fica pra cima e pro fundo
  naMao(pos) { const { x, y, r } = this.c, e = (r * PAREDE) / MAO; return { x: (pos.x - x) / e, y: (pos.y - y) / e, z: MAO } }
  // o voo é um arremesso de verdade: anda reto pra frente e sobe e cai com a gravidade
  voa(v, p) {
    const l = v.lance, a = v.de || this.naMao({ x: this.mao.x, y: this.mao.y - this.c.r * 0.9 }), x = l.p[0] / 1000, y = l.p[1] / 1000
    const arco = limita(0.86 + y * 0.27, 0.6, 1.1), em = (s) => ({ x: a.x + (x - a.x) * s, y: a.y + (y - a.y) * s - 4 * arco * s * (1 - s), z: a.z + (PAREDE - a.z) * s })
    const q = em(p), vx = x - a.x, vy = y - a.y - 4 * arco * (1 - 2 * p), vz = PAREDE - a.z, c = Math.hypot(vx, vy, vz)
    const reto = { x: vx / c, y: vy / c, z: vz / c }, chega = this.pousado(l), m0 = this.pontaMao, k0 = limita(p / 0.18, 0, 1), k1 = limita((p - 0.82) / 0.18, 0, 1)
    let d = { x: m0.x + (reto.x - m0.x) * k0, y: m0.y + (reto.y - m0.y) * k0, z: m0.z + (reto.z - m0.z) * k0 }
    d = { x: d.x + (chega.x - d.x) * k1, y: d.y + (chega.y - d.y) * k1, z: d.z + (chega.z - d.z) * k1 }
    const n = Math.hypot(d.x, d.y, d.z); d.x /= n; d.y /= n; d.z /= n
    return { q, d, em }
  }
  pontaMao = { x: 0, y: -0.72, z: 0.69 }
  pintaMira(t) {
    const g = this.g, m = this.miraEm(t), { r } = this.c, p = this.ponto(m.x, m.y, PAREDE), preso = this.dedo != null, R0 = r * (preso ? 0.1 : 0.12)
    for (const [cor, w] of [['rgb(10 8 8 / 0.75)', 5], [preso ? '#ffd166' : '#fff', 2.4]]) {
      g.strokeStyle = cor; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(p.x, p.y, R0, 0, 7); g.stroke()
      g.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(p.x + x * R0 * 0.65, p.y + y * R0 * 0.65); g.lineTo(p.x + x * R0 * 1.45, p.y + y * R0 * 1.45) } g.stroke()
    }
    disco(g, p.x, p.y, 2.6, '#fff')
    // o que essa mira vale
    const v = valorDardo([this.alvo.x * 1000, this.alvo.y * 1000]), s = v.v ? `${v.nome.replace(/!$/, '')}${v.nome === String(v.v) ? '' : ` = ${v.v}`}` : 'Fora'
    g.font = '600 13px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = g.measureText(s).width + 18, q = this.ponto(this.alvo.x, this.alvo.y, PAREDE), x = limita(q.x, w / 2 + 6, this.W - w / 2 - 6), y = q.y - r * 0.33 < 16 ? q.y + r * 0.36 : q.y - r * 0.33
    g.fillStyle = 'rgb(20 16 14 / 0.86)'; g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 24, 12); g.fill(); g.fillStyle = v.alto ? '#ffd166' : '#fff'; g.fillText(s, x, y + 1)
  }
  desenha(t) {
    if (!this.W || !this.H) return
    if (!this.fundo) this.pintaFundo()
    const g = this.g, { x, y, r } = this.c, m = this.mao, voo = this.voo, z = this.z
    // a câmera chega perto junto com o dardo e volta devagar
    const p = voo ? limita((t - voo.t0) / voo.dur, 0, 1) : 0, ultimo = voo?.lance || this.lances.at(-1), q = t - (this.tremor || -1e9)
    const quer = voo ? p * p * (3 - 2 * p) : q < 420 ? 1 : 0
    this.zoom = voo ? Math.max(this.zoom, quer) : this.zoom + (quer - this.zoom) * 0.1
    if (this.zoom < 0.002) this.zoom = 0
    const k = 1 + this.zoom * 0.16, fx = ultimo ? x + (limita(ultimo.p[0] / 1000, -1, 1)) * r : x, fy = ultimo ? y + (limita(ultimo.p[1] / 1000, -1, 1)) * r : y
    const treme = q < 160 ? Math.sin((q / 160) * Math.PI * 2) * 2.5 * (1 - q / 160) : 0
    g.setTransform(k * z, 0, 0, k * z, fx * (1 - k) * z, (fy * (1 - k) + treme) * z)
    g.drawImage(this.fundo, 0, 0, this.W, this.H)
    // a casa acertada acende
    if (this.brilho && t - this.brilho.t < 700) {
      const [px, py] = this.brilho.l.p, d = Math.hypot(px, py) / 1000, n = Math.round((Math.atan2(px, -py) / (Math.PI * 2)) * 20), a = (n / 20) * Math.PI * 2 - Math.PI / 2, zz = Math.PI / 20
      const [i, o] = d <= R.mosca ? [0, R.mosca] : d <= R.meia ? [R.mosca, R.meia] : d >= R.d0 ? [R.d0, R.d1] : d >= R.t0 && d <= R.t1 ? [R.t0, R.t1] : d < R.t0 ? [R.meia, R.t0] : [R.t1, R.d0]
      g.globalAlpha = 0.75 * (1 - (t - this.brilho.t) / 700); g.fillStyle = '#ffe08a'; g.beginPath()
      if (d <= R.meia) { g.arc(x, y, r * o, 0, 7); g.arc(x, y, r * i, 7, 0, true) } else { g.arc(x, y, r * o, a - zz, a + zz); g.arc(x, y, r * i, a + zz, a - zz, true) }
      g.fill(); g.globalAlpha = 1
    }
    const some = voo && voo.lance.n % POR_VEZ === 0 ? 0 : 1 // mão nova: os dardos de antes saem da parede
    if (some) for (const l of this.naParede()) this.cravado(l, t)
    // onde a mira estava na hora do arremesso, pra dar pra comparar
    if (this.marca && t - this.marca.t < 1900) {
      const a = 1 - limita((t - this.marca.t - 1400) / 500, 0, 1), c = this.ponto(this.marca.x, this.marca.y, PAREDE)
      g.globalAlpha = a * 0.9; g.strokeStyle = '#ffd166'; g.lineWidth = 2; g.setLineDash([4, 4]); g.beginPath(); g.arc(c.x, c.y, r * 0.1, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1
    }
    if (this.poeira && q < 380 && ultimo && !voo) for (const s of this.poeira) { const f = q / 380, c = this.ponto(ultimo.p[0] / 1000 + Math.cos(s.a) * s.v * f, ultimo.p[1] / 1000 + Math.sin(s.a) * s.v * f + f * f * 0.3, PAREDE); g.globalAlpha = 1 - f; disco(g, c.x, c.y, r * 0.018, '#f3d9a4') } g.globalAlpha = 1
    if (voo) {
      const { q: pt, d, em } = this.voa(voo, p), classe = voo.lance.j === this.eu ? 'meu' : 'dele'
      this.sombra(pt, d, 0.08 + 0.26 * p * p)
      for (let n = 1; n < 9; n++) { const s = p - n * 0.018; if (s <= 0.04) break; const a = em(s), b = em(s - 0.018), A = this.ponto(a.x, a.y, a.z), B = this.ponto(b.x, b.y, b.z); g.strokeStyle = `rgb(255 244 220 / ${0.3 * (1 - n / 9)})`; g.lineWidth = A.e * 0.045 * (1 - n / 11); g.lineCap = 'round'; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke() }
      this.dardo(pt, d, 0.6 + voo.lance.n - (1 - p) * 5, classe)
    } else if (this.minhaVez()) {
      const preso = this.dedo != null, b = this.balanco(t)
      this.pintaMira(t)
      // a mão acompanha a mira e recua um pouco quando segura, armando o braço
      this.arma = (this.arma || 0) + ((preso ? 1 : 0) - (this.arma || 0)) * 0.18
      const l = this.trilha, sobe = preso && l?.length > 2 ? limita((l.at(-3).y - l.at(-1).y) / 60, 0, 1) : 0
      const pos = { x: m.x + this.alvo.x * r * 0.42 + b.x * r * 0.9, y: m.y - r * 0.9 + this.arma * r * 0.16 - sobe * r * 0.3 + b.y * r * 0.6 }
      this.deMao = this.naMao(pos)
      this.dardo(this.deMao, this.pontaMao, 0.6, 'meu')
      if (!preso && !this.lances.some((s) => s.j === this.eu)) this.dica(t, m, r)
      if (this.avisa && t - this.avisa < 1600) this.legenda('Mirou. Agora jogue: um toque rápido pra cima', t - this.avisa, 1600)
    }
    g.setTransform(z, 0, 0, z, 0, 0)
    if (this.nota && this.marca && !voo && q < 1300 && ultimo?.j === this.eu) this.legenda(this.nota, q, 1300)
    this.desenhaGritos(t)
  }
  legenda(s, q, dur) {
    const g = this.g; g.font = '600 14px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = Math.min(this.W - 12, g.measureText(s).width + 26), y = Math.min(this.H - 22, this.c.y + this.c.r * 1.27 + 24)
    g.globalAlpha = Math.min(1, q / 120, (dur - q) / 250); g.fillStyle = 'rgb(20 16 14 / 0.86)'; g.beginPath(); g.roundRect(this.W / 2 - w / 2, y - 15, w, 30, 15); g.fill(); g.fillStyle = '#fff'; g.fillText(s, this.W / 2, y + 1); g.globalAlpha = 1
  }
  // antes do primeiro arremesso, mostra o gesto: arrasta devagar, para, e dispara pra cima
  dica(t, m, r) {
    const g = this.g, p = (t % 2600) / 2600, x0 = m.x + r * 0.62, y0 = m.y + 6
    const k = p < 0.45 ? p / 0.45 : 1, f = p < 0.62 ? 0 : limita((p - 0.62) / 0.1, 0, 1), a = p > 0.85 ? (1 - p) / 0.15 : 1
    const x = x0 + Math.sin(k * Math.PI) * r * 0.14, y = y0 - k * r * 0.3 - f * r * 0.6
    g.globalAlpha = 0.9 * a; g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'
    if (f > 0) { g.beginPath(); g.moveTo(x, y0 - r * 0.3); g.lineTo(x, y); g.stroke() }
    disco(g, x, y, 14, 'rgb(255 255 255 / 0.95)'); g.font = '600 13px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgb(20 16 14 / 0.8)'
    const s = p < 0.55 ? 'Mire' : 'Jogue'; g.strokeText(s, x, y + 28); g.fillStyle = '#fff'; g.fillText(s, x, y + 28); g.globalAlpha = 1
  }
}

// ------------------------------------------------------------ arco e flecha
// Cena em 3D de verdade: tudo tem posição em metros e a tela mostra a projeção. A pessoa puxa a corda pra baixo; o
// quanto puxou é a força (decide a altura) e o lado é o contrário do dedo, como num estilingue.
// O alvo tem raio 1, e o lance guarda onde a flecha passou no plano do alvo.
const OLHO = 2, CENTRO = 1.3, SAIDA = { y: 1.35, z: 2.6 }
const FORCA_CERTA = [0.42, 0.54, 0.65, 0.76, 0.86] // força que acerta o meio em cada distância
const SENTE = 4 // quanto a flecha muda de lugar entre a força zero e a força toda
const GUIA = [1, 0.75, 0.62, 0.5, 0.42] // até onde vai o pontilhado: na primeira flecha ele mostra tudo
const ventoEmMetros = (v, n) => v * 0.004 * DISTANCIAS[n]
class Arco extends Cena {
  get n() { return this.voo ? this.voo.lance.n : Math.min(FLECHAS - 1, this.segura(performance.now()) ? this.lances.at(-1).n : this.t?.feitos[this.t.vez] ?? 0) }
  segura(t) { return this.lances.length > 0 && t < this.ate && !this.fila.length }
  duracao(l) { return 430 + DISTANCIAS[l.n] * 15 }
  depois() { return 1700 }
  get u() { return Math.min(this.W * 0.42, this.H * 0.27) }
  get ventoAgora() { return this.f?.ventos?.[this.n] || 0 }
  // metros para a tela
  ponto(x, y, z) { const e = (9.2 * this.u) / Math.max(0.5, z - this.cam); return { x: this.W / 2 + x * e, y: this.H * 0.24 + (OLHO - y) * e, e } }

  pega(p) {
    this.pegou = p; this.dedoEm = p; this.desde = performance.now(); this.passoSom = 0
    // puxada inteira: um terço da cena, ou o que couber até o fim da tela
    const sobra = innerHeight - this.cv.getBoundingClientRect().top - p.y - 14
    this.curso = limita(Math.min(this.H * 0.42, 190), 90, Math.max(90, sobra))
  }
  move(ev) { this.dedoEm = this.lugar(ev) }
  mira(t) {
    const s = (t - this.desde) / 1000, n = this.n, dy = this.dedoEm.y - this.pegou.y, dx = this.dedoEm.x - this.pegou.x
    const p = limita((dy - 6) / this.curso, 0, 1)
    // o braço cansa: a tremida cresce depois de um segundo e meio, e mais ainda com a corda toda puxada
    const amp = p < 0.1 ? 0 : Math.min(0.5, 0.045 + Math.max(0, s - 1.5) * (0.06 + p * 0.07)) * (0.85 + n * 0.1)
    const onda = (a, b, c) => Math.sin(s * a + c) * 0.6 + Math.sin(s * b + 1.3) * 0.4
    return { s, p, amp, x: limita((-dx / this.curso) * SENTE, -3.8, 3.8) + amp * onda(3.1, 8.7, 0), y: SENTE * (p - FORCA_CERTA[n]) + amp * onda(4.3, 10.1, 2) }
  }
  solta(ev, valeu) {
    const m = this.mira(performance.now())
    this.dedo = null; this.desde = null
    if (!valeu || m.p < 0.12) { if (valeu) this.grita('Puxe mais pra baixo', this.W / 2, this.H * 0.68, false, performance.now()); return }
    this.ultimaForca = m.p
    this.manda(m.x + ventoEmMetros(this.ventoAgora, this.n), m.y)
  }
  partiu() { som('flecha') }
  chegou(l, t) {
    som(l.v ? 'crava' : 'erro'); if (l.alto) setTimeout(() => som('certo'), 90)
    navigator.vibrate?.(l.alto ? [20, 30, 40] : 15)
    this.tremor = t
    const a = this.ponto(0, CENTRO, DISTANCIAS[l.n])
    const [x, y] = l.p, falta = l.v ? '' : Math.abs(x) > Math.abs(y) ? 'Pro lado' : y > 0 ? 'Passou por cima' : 'Faltou força'
    this.grita(falta || (l.nome === String(l.v) ? `+${l.v}` : l.nome), this.W / 2, Math.max(70, a.y - a.e - 34), l.alto, t)
  }

  // caminho da flecha: s vai de 0 (arco) a 1 (plano do alvo)
  caminho(px, py, n, vento, s) {
    const D = DISTANCIAS[n], w = ventoEmMetros(vento, n)
    return { x: (px - w) * s + w * s * s, y: SAIDA.y + (CENTRO + py - SAIDA.y) * s + 4 * (0.12 + D * 0.03) * s * (1 - s), z: SAIDA.z + (D - SAIDA.z) * s }
  }
  // quem erra por baixo crava na grama; quem erra por cima ou pro lado passa do alvo
  fimDoVoo(l) {
    if (l.v) return 1
    const [x, y] = l.p.map((k) => k / 1000)
    for (let s = 0.3; s < 1.6; s += 0.01) if (this.caminho(x, y, l.n, this.f.ventos?.[l.n] || 0, s).y <= 0.02) return s
    return 1.6
  }

  pintaFundo() {
    const novo = () => { const o = document.createElement('canvas'); o.width = this.cv.width; o.height = this.cv.height; const g = o.getContext('2d'); g.scale(this.z, this.z); return [o, g] }
    const [o, g] = novo(), { W, H } = this, hz = H * 0.24
    const ceu = g.createLinearGradient(0, 0, 0, hz); ceu.addColorStop(0, '#6fa9cb'); ceu.addColorStop(0.65, '#f0dcb0'); ceu.addColorStop(1, '#f6c98a')
    g.fillStyle = ceu; g.fillRect(0, 0, W, hz + 2)
    const sol = g.createRadialGradient(W * 0.8, hz * 0.55, 3, W * 0.8, hz * 0.55, hz * 1.1); sol.addColorStop(0, 'rgb(255 247 214 / 0.95)'); sol.addColorStop(0.12, 'rgb(255 236 180 / 0.7)'); sol.addColorStop(1, 'rgb(255 220 150 / 0)')
    g.fillStyle = sol; g.fillRect(0, 0, W, hz)
    const morro = (alt, am, freq, fase, cor) => { g.fillStyle = cor; g.beginPath(); g.moveTo(0, hz + 2); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, hz - alt - am * Math.sin((x / W) * freq + fase) - am * 0.4 * Math.sin((x / W) * freq * 2.7 + fase)); g.lineTo(W, hz + 2); g.fill() }
    morro(H * 0.07, H * 0.03, 5, 0.6, '#93b0a4'); morro(H * 0.03, H * 0.016, 7, 2.2, '#6d9a80')
    const chao = g.createLinearGradient(0, hz, 0, H); chao.addColorStop(0, '#8fb672'); chao.addColorStop(0.3, '#6fa257'); chao.addColorStop(1, '#2c6640')
    g.fillStyle = chao; g.fillRect(0, hz, W, H - hz)
    this.fundo = o
    // um pinheiro só, desenhado uma vez e repetido em vários tamanhos
    const a = document.createElement('canvas'); a.width = 160; a.height = 260
    const k = a.getContext('2d'); k.fillStyle = '#5b3f2a'; k.fillRect(72, 205, 16, 50)
    for (const [y, l, h] of [[222, 74, 105], [165, 60, 92], [108, 44, 98]]) {
      caminho(k, [[80, y - h], [80 + l, y], [80 - l, y]]); k.fillStyle = '#2f6249'; k.fill()
      caminho(k, [[80, y - h], [80 + l, y], [80 + l * 0.12, y]]); k.fillStyle = '#417a59'; k.fill()
    }
    this.arvore = a
  }
  campo() {
    const g = this.g, { W, H } = this, hz = H * 0.24
    // faixas do gramado, a cada 3 metros
    const chaoEm = (z) => Math.min(H + 2, this.ponto(0, 0, z).y)
    g.fillStyle = 'rgb(255 255 255 / 0.085)'
    for (let z = 90; z > this.cam + 1; z -= 6) { const a = chaoEm(z), b = chaoEm(Math.max(this.cam + 0.6, z - 3)); if (a < H) g.fillRect(0, a, W, b - a) }
    // raia branca até o fundo
    for (const l of [-1, 1]) {
      const longe = this.ponto(l * 1.9, 0, 90), perto = this.ponto(l * 1.9, 0, this.cam + 2.2)
      caminho(g, [[longe.x, longe.y], [longe.x + l, longe.y], [perto.x + l * perto.e * 0.035, perto.y], [perto.x, perto.y]]); g.fillStyle = 'rgb(255 255 255 / 0.42)'; g.fill()
    }
    g.fillStyle = 'rgb(246 214 160 / 0.35)'; g.fillRect(0, hz - 1, W, H * 0.015)
  }
  pinheiros(de, ate) {
    const g = this.g
    for (let k = 23; k >= 0; k--) for (const l of [-1, 1]) {
      const z = 9 + k * 3 + (l > 0 ? 1.4 : 0), d = z - this.cam
      if (d < 3 || z > ate || z <= de) continue
      const alt = 2.6 + ((k * 7 + (l > 0 ? 3 : 0)) % 5) * 0.35, x = l * (3.1 + ((k * 5 + (l > 0 ? 2 : 0)) % 4) * 0.7), p = this.ponto(x, 0, z), h = alt * p.e, larg = h * 0.62
      if (p.x + larg < 0 || p.x - larg > this.W) continue
      g.globalAlpha = limita((d - 3) / 3, 0, 1)
      g.fillStyle = 'rgb(16 46 28 / 0.3)'; g.beginPath(); g.ellipse(p.x, p.y, larg * 0.5, larg * 0.09, 0, 0, 7); g.fill()
      g.drawImage(this.arvore, p.x - larg / 2, p.y - h * 0.98, larg, h)
    }
    g.globalAlpha = 1
  }
  // plaquinhas com a distância, na beira da raia
  placas(longe) {
    const g = this.g
    for (const [k, z] of [...DISTANCIAS.entries()].reverse()) {
      const p = this.ponto(-1.72, 0, z + 0.3); if (z > this.D + 0.1 !== longe || z - this.cam < 3 || p.e < 9) continue
      const w = p.e * 0.62, h = p.e * 0.34, y = p.y - p.e * 0.72
      g.fillStyle = '#6b4a30'; g.fillRect(p.x - p.e * 0.03, y, p.e * 0.06, p.e * 0.72)
      g.fillStyle = k === this.n ? '#ffd166' : '#f3ece0'; g.fillRect(p.x - w / 2, y - h / 2, w, h)
      if (p.e > 22) { g.fillStyle = '#2a2320'; g.font = `600 ${h * 0.68}px "Instrument Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${z} m`, p.x, y + h * 0.04) }
    }
  }
  pintaAlvo(a) {
    const g = this.g, r = a.e, { x, y } = a, pe = this.ponto(0, 0, this.D).y
    g.fillStyle = 'rgb(16 46 28 / 0.34)'; g.beginPath(); g.ellipse(x + r * 0.12, pe, r * 1.2, r * 0.13, 0, 0, 7); g.fill()
    g.lineCap = 'round'
    g.strokeStyle = '#53361f'; g.lineWidth = r * 0.09; g.beginPath(); g.moveTo(x + r * 0.08, y); g.lineTo(x + r * 0.1, pe - r * 0.1); g.stroke()
    g.strokeStyle = '#80552f'; g.lineWidth = r * 0.1
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * r * 0.35, y); g.lineTo(x + s * r * 0.82, pe); g.stroke() }
    // a palha tem espessura
    for (let k = 6; k > 0; k--) disco(g, x + r * 0.022 * k, y - r * 0.006 * k, r * 1.1, k % 2 ? '#a97c40' : '#94692f')
    disco(g, x, y, r * 1.1, '#dcb068')
    const cores = ['#f7f2e6', '#f7f2e6', '#2a2624', '#2a2624', '#3a86c8', '#3a86c8', '#cf3c41', '#cf3c41', '#f3c53b', '#f3c53b']
    cores.forEach((c, n) => { disco(g, x, y, r * (1 - n / 10), c); g.strokeStyle = n === 2 || n === 3 ? 'rgb(255 255 255 / 0.4)' : 'rgb(0 0 0 / 0.28)'; g.lineWidth = Math.max(0.6, r * 0.008); g.stroke() })
    disco(g, x, y, r * 0.022, '#2a2624')
    const luz = g.createLinearGradient(x + r, y - r, x - r, y + r); luz.addColorStop(0, 'rgb(255 240 200 / 0.2)'); luz.addColorStop(0.5, 'rgb(255 255 255 / 0)'); luz.addColorStop(1, 'rgb(20 10 30 / 0.24)')
    disco(g, x, y, r * 1.1, luz)
  }
  // flecha entre dois pontos do mundo: `a` é a ponta e `b` as penas
  flecha(a, b, classe) {
    const g = this.g, p = this.ponto(a.x, a.y, a.z), q = this.ponto(b.x, b.y, b.z), dx = q.x - p.x, dy = q.y - p.y, c = Math.hypot(dx, dy) || 1, ux = dx / c, uy = dy / c, e = Math.min(q.e, 150)
    const lp = Math.max(0.8, Math.min(p.e, 150) * 0.022), lq = Math.max(1.1, e * 0.026)
    caminho(g, [[p.x - uy * lp, p.y + ux * lp], [p.x + uy * lp, p.y - ux * lp], [q.x + uy * lq, q.y - ux * lq], [q.x - uy * lq, q.y + ux * lq]]); g.fillStyle = '#4e3421'; g.fill()
    // três penas em volta da haste
    for (const an of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) {
      const vx = Math.cos(an) * e * 0.13, vy = Math.sin(an) * e * 0.13, k = Math.min(c * 0.32, e * 0.3), mx = q.x - ux * k, my = q.y - uy * k
      caminho(g, [[q.x, q.y], [q.x + vx, q.y + vy], [mx + vx * 0.8, my + vy * 0.8], [mx, my]]); g.fillStyle = CORES[classe]; g.fill(); g.strokeStyle = 'rgb(255 255 255 / 0.6)'; g.lineWidth = Math.max(0.5, e * 0.008); g.stroke()
    }
    disco(g, q.x, q.y, lq * 1.3, '#f3ece0')
  }
  cravada(l, t) {
    const [x, y] = l.p.map((k) => k / 1000), ultima = l === this.lances.at(-1), q = t - (this.tremor || -1e9), bal = ultima && q < 420 ? Math.sin(q / 20) * 0.13 * (1 - q / 420) : 0
    if (l.v) return this.flecha({ x, y: CENTRO + y, z: this.D }, { x: x * 0.96 + 0.1 + bal, y: CENTRO + y - 0.2 + bal * 0.6, z: this.D - 0.9 }, l.j === this.eu ? 'meu' : 'dele')
    const s = this.fimDoVoo(l); if (s >= 1.55) return
    const v = this.f.ventos?.[l.n] || 0, a = this.caminho(x, y, l.n, v, s)
    this.flecha({ ...a, y: 0 }, { x: a.x * 0.97 + bal, y: 0.42, z: a.z - 0.75 }, l.j === this.eu ? 'meu' : 'dele')
  }
  // pontilhado do caminho, sem contar o vento
  guia(m, n) {
    const g = this.g
    for (let k = 1; k <= 18; k++) {
      const s = (k / 18) * GUIA[n], q = this.caminho(m.x, m.y, n, 0, s); if (q.y < 0) break
      const p = this.ponto(q.x, q.y, q.z), r = Math.max(1.5, Math.min(5, p.e * 0.035)), some = GUIA[n] < 1 ? 1 - 0.75 * (k / 18) : 1
      disco(g, p.x, p.y, r + 1.4, `rgb(20 30 24 / ${0.4 * some})`); disco(g, p.x, p.y, r, `rgb(255 255 255 / ${0.95 * some})`)
      if (k === 18 && GUIA[n] === 1) { g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.arc(p.x, p.y, 10, 0, 7); g.stroke() }
    }
  }
  pintaArco(t, m) {
    const g = this.g, { W, H } = this, e = limita(Math.min(W / 390, H / 560), 0.55, 1.5), p = m?.p || 0, treme = m ? m.amp * 9 * e : 0
    const giro = m ? Math.atan2(m.x, 7) : 0, L = (150 - 16 * p) * e, ponta = (10 + 34 * p) * e
    g.save(); g.translate(W / 2 + Math.sin(t / 31) * treme, H * 0.8 + (m ? Math.cos(t / 27) * treme : Math.sin(t / 700) * 3)); g.rotate(giro)
    const nock = 34 * e + 78 * e * p
    g.strokeStyle = '#f5efe2'; g.lineWidth = 1.8 * e; g.beginPath(); g.moveTo(-L, ponta); g.lineTo(0, nock); g.lineTo(L, ponta); g.stroke()
    for (const [larg, cor] of [[14, '#3f2415'], [9, '#a4612f'], [2.5, '#e6b07a']]) {
      g.strokeStyle = cor; g.lineWidth = larg * e; g.lineCap = 'round'
      g.beginPath(); g.moveTo(-L, ponta); g.quadraticCurveTo(-L * 0.62, -46 * e, 0, -30 * e); g.quadraticCurveTo(L * 0.62, -46 * e, L, ponta); g.stroke()
    }
    g.fillStyle = '#2c2320'; g.beginPath(); g.roundRect(-18 * e, -41 * e, 36 * e, 22 * e, 7 * e); g.fill()
    g.strokeStyle = '#c98a4e'; g.lineWidth = 1.5 * e; for (const k of [-9, 0, 9]) { g.beginPath(); g.moveTo(k * e, -39 * e); g.lineTo(k * e, -21 * e); g.stroke() }
    if (!this.voo && !this.esperando) {
      const topo = nock - 138 * e
      const h = g.createLinearGradient(-3 * e, 0, 3 * e, 0); h.addColorStop(0, '#80592f'); h.addColorStop(1, '#4a3019')
      caminho(g, [[-1.8 * e, topo], [1.8 * e, topo], [3 * e, nock], [-3 * e, nock]]); g.fillStyle = h; g.fill()
      caminho(g, [[0, topo - 20 * e], [7 * e, topo + 3 * e], [-7 * e, topo + 3 * e]]); g.fillStyle = '#cfd6da'; g.fill(); g.strokeStyle = '#59646a'; g.lineWidth = 1; g.stroke()
      g.fillStyle = CORES.meu
      for (const s of [-1, 1]) { caminho(g, [[0, nock - 6 * e], [s * 12 * e, nock], [s * 12 * e, nock - 26 * e], [0, nock - 38 * e]]); g.fill() }
    }
    g.restore()
  }
  // barra de força; o risco marca a força da sua flecha anterior
  pintaForca(m) {
    const g = this.g, { W, H } = this, h = Math.min(190, H * 0.42), x = W - 26, y = H * 0.5 - h * 0.2, p = m?.p || 0
    g.fillStyle = 'rgb(24 40 34 / 0.62)'; g.beginPath(); g.roundRect(x - 8, y, 16, h, 8); g.fill()
    if (p > 0.02) { g.fillStyle = m.s > 3 ? '#ff6a3d' : '#ffd166'; g.beginPath(); g.roundRect(x - 5, y + 3 + (h - 6) * (1 - p), 10, (h - 6) * p, 5); g.fill() }
    if (this.ultimaForca) { const k = y + 3 + (h - 6) * (1 - this.ultimaForca); g.fillStyle = '#fff'; g.fillRect(x - 13, k - 1.5, 26, 3) }
    g.fillStyle = '#fff'; g.font = '600 12px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgb(0 0 0 / 0.6)'; g.shadowBlur = 5; g.fillText('Força', W - 28, y - 12); g.shadowBlur = 0
  }
  pintaVento(t) {
    const g = this.g, v = this.ventoAgora, { W, H } = this
    for (let k = 0; k < 9; k++) {
      const vel = v * 0.022 + (v ? 0 : 0.004), larg = W + 60, x = ((((k * 137 + t * vel * (0.7 + (k % 3) * 0.25)) % larg) + larg) % larg) - 30, y = H * (0.1 + ((k * 0.093) % 0.62)) + Math.sin(t / 500 + k) * 9
      g.save(); g.translate(x, y); g.rotate(t / 420 + k); g.globalAlpha = 0.75; g.fillStyle = k % 2 ? '#c9762f' : '#a8b84a'; g.beginPath(); g.ellipse(0, 0, 6, 2.6, 0, 0, 7); g.fill(); g.restore()
    }
    const x = W / 2, y = 22, meia = v ? 112 : 88
    g.fillStyle = 'rgb(24 40 34 / 0.75)'; g.beginPath(); g.roundRect(x - meia, y - 16, meia * 2, 32, 16); g.fill()
    g.fillStyle = '#fff'; g.font = '600 15px "Instrument Sans", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'
    g.fillText(`${DISTANCIAS[this.n]} m`, x - meia + 16, y + 1)
    g.fillStyle = 'rgb(255 255 255 / 0.35)'; g.fillRect(x - meia + 60, y - 8, 1.5, 16)
    g.fillStyle = '#fff'; g.fillText(v ? `Vento ${Math.abs(v)}` : 'Sem vento', x - meia + 74, y + 1)
    if (!v) return
    const s = Math.sign(v), seta = 14 + Math.abs(v) * 6, cx = x + meia - 38, a = cx - (s * seta) / 2, b = cx + (s * seta) / 2 + Math.sin(t / 160) * 2 * s
    g.strokeStyle = Math.abs(v) >= 4 ? '#ff9a5c' : '#ffd166'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'
    g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.moveTo(b - s * 8, y - 7); g.lineTo(b, y); g.lineTo(b - s * 8, y + 7); g.stroke()
  }
  dica(t) {
    const g = this.g, { W, H } = this, p = (t % 1900) / 1900, a = p < 0.7 ? Math.min(1, p * 8) : 1 - (p - 0.7) / 0.3, x = W * 0.5 + 46, y0 = H * 0.66, y = y0 + Math.min(1, p / 0.6) ** 0.7 * H * 0.26
    g.globalAlpha = 0.9 * a; g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y); g.stroke(); disco(g, x, y, 13, '#fff'); g.globalAlpha = 1
  }
  desenha(t) {
    if (!this.W || !this.H || !this.t) return
    if (!this.fundo) this.pintaFundo()
    const g = this.g, n = this.n, D = DISTANCIAS[n], vejo = this.segura(t), dt = Math.min(50, t - (this.antes || t)); this.antes = t
    // a cada flecha o alvo recua até a distância nova
    this.D = this.D == null || this.voo || vejo ? D : this.D + (D - this.D) * (1 - Math.exp(-dt / 170))
    let ponta = null, s = 0
    if (this.voo) {
      const { lance, t0, dur } = this.voo; s = limita((t - t0) / dur, 0, 1) * this.fimDoVoo(lance)
      ponta = (k) => this.caminho(lance.p[0] / 1000, lance.p[1] / 1000, lance.n, this.f.ventos?.[lance.n] || 0, Math.max(0, k))
    }
    // a câmera corre atrás da flecha e para perto do alvo
    const quer = this.voo ? limita(ponta(s).z - 5, 0, D - 8) : vejo ? D - 8 : 0
    this.cam = (this.cam || 0) + (quer - (this.cam || 0)) * (1 - Math.exp(-dt / (this.voo ? 90 : 200)))
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fundo, 0, 0); g.setTransform(this.z, 0, 0, this.z, 0, 0)
    this.campo(); this.pinheiros(this.D, 1e3); this.placas(true)
    this.pintaAlvo(this.ponto(0, CENTRO, this.D))
    for (const l of this.lances) if (l.n === n) this.cravada(l, t)
    this.pinheiros(-1, this.D); this.placas(false)
    if (this.voo) { const passo = 1.1 / (D - SAIDA.z); this.flecha(ponta(s), ponta(s - passo), this.voo.lance.j === this.eu ? 'meu' : 'dele') }
    if (!vejo && !this.t.fim) {
      const m = this.desde != null ? this.mira(t) : null
      if (m && Math.floor(m.p * 6) > this.passoSom) { this.passoSom = Math.floor(m.p * 6); som('estica') }
      if (m && m.p >= 0.1) this.guia(m, n)
      if (this.t.vez === this.eu && !this.voo) {
        this.pintaArco(t, m); this.pintaForca(m)
        if (!m && !this.lances.some((l) => l.j === this.eu) && this.minhaVez()) this.dica(t)
      }
      if (!this.voo) this.pintaVento(t)
    }
    this.desenhaGritos(t)
  }
}
