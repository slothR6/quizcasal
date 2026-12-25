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
// O dardo sai na direção do gesto. A força decide a altura: a força "certa" é a que a pessoa costuma usar.
const FORCA = 'quiz-casal:forca-dardo'
class Dardos extends Cena {
  duracao() { return 380 }
  constructor(el) {
    super(el)
    try { this.normal = limita(Number(localStorage.getItem(FORCA)) || 5, 2, 14) } catch { this.normal = 5 }
  }
  get c() { const r = Math.min(this.W * 0.375, this.H * 0.325); return { x: this.W / 2, y: Math.max(r * 1.3 + 4, this.H * 0.38), r } }
  get mao() { return { x: this.W / 2, y: this.H - Math.min(this.H * 0.15, 90) } }
  pega(p) { this.trilha = [p]; this.pegou = p; this.pos = { ...this.mao }; som('toque') }
  move(ev) {
    for (const e of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) this.trilha.push({ ...this.lugar(e), t: e.timeStamp || performance.now() })
    this.trilha = this.trilha.slice(-24)
    const p = this.trilha.at(-1), m = this.mao
    this.pos = { x: limita(m.x + p.x - this.pegou.x, 10, this.W - 10), y: m.y + limita(p.y - this.pegou.y, -this.H * 0.28, 40) }
  }
  solta(ev, valeu) {
    this.dedo = null
    const agora = ev.timeStamp || performance.now(), fim = this.trilha.at(-1), de = this.pos
    let ini = this.trilha.find((p, n) => n > 0 && fim.t - p.t < 110)
    if (ini === fim) ini = this.trilha.at(-2) // aparelho lento: um movimento só
    this.pos = null
    if (!valeu || !ini) return this.volta(de)
    const { r } = this.c, dt = Math.max(12, fim.t - ini.t) / 1000, vx = (fim.x - ini.x) / dt / r, vy = (fim.y - ini.y) / dt / r, v = Math.hypot(vx, vy)
    if (vy > -0.9 || v < 1.1 || agora - fim.t > 140) return this.volta(de, 'Mais força')
    const acaso = () => (Math.random() - 0.5) * 0.03
    const y = -limita(Math.log2(v / this.normal) * 0.75, -1.5, 1.5) + acaso()
    const x = ((de.x - this.c.x) / r) * 0.45 + limita(vx / -vy, -1.6, 1.6) * 1.15 + acaso()
    this.normal = limita(this.normal * 0.85 + v * 0.15, 2, 14)
    try { localStorage.setItem(FORCA, this.normal.toFixed(2)) } catch {}
    this.manda(x, y, de)
  }
  volta(de, frase) { this.voltando = { de, t: performance.now() }; if (frase) this.grita(frase, this.W / 2, this.mao.y - 60, false, performance.now()) }
  partiu() { som('lanca') }
  chegou(l, t) {
    const { x, y, r } = this.c
    som(l.v ? 'crava' : 'erro'); if (l.alto) setTimeout(() => som('certo'), 90)
    navigator.vibrate?.(l.alto ? [20, 30, 40] : 15)
    this.tremor = t
    this.brilho = l.v ? { l, t } : null
    this.grita(l.nome === String(l.v) ? `+${l.v}` : l.alto || !l.v ? l.nome : `${l.nome} +${l.v}`, x + (l.p[0] / 1000) * r, y + (l.p[1] / 1000) * r - 30, l.alto, t)
  }
  depois(l) { return (l.n + 1) % POR_VEZ === 0 ? 1500 : 450 }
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
  // o dardo visto por trás: a ponta em (x, y) e as penas na direção `ang`
  dardo(x, y, tam, ang, classe, sombra = 0) {
    const g = this.g, cor = CORES[classe]
    if (sombra) { g.save(); g.translate(x + tam * 0.1, y + tam * 0.16); g.rotate(ang); g.fillStyle = 'rgb(0 0 0 / 0.3)'; g.beginPath(); g.ellipse(tam * 0.5, 0, tam * 0.5, tam * 0.07, 0, 0, 7); g.fill(); g.restore() }
    g.save(); g.translate(x, y); g.rotate(ang)
    g.strokeStyle = '#d9dde0'; g.lineWidth = tam * 0.03; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(tam * 0.25, 0); g.stroke()
    const metal = g.createLinearGradient(0, -tam * 0.05, 0, tam * 0.05); metal.addColorStop(0, '#f2d58a'); metal.addColorStop(0.5, '#b8862e'); metal.addColorStop(1, '#6e4c16')
    caminho(g, [[tam * 0.2, -tam * 0.02], [tam * 0.27, -tam * 0.05], [tam * 0.52, -tam * 0.05], [tam * 0.58, -tam * 0.025], [tam * 0.58, tam * 0.025], [tam * 0.52, tam * 0.05], [tam * 0.27, tam * 0.05], [tam * 0.2, tam * 0.02]]); g.fillStyle = metal; g.fill()
    g.strokeStyle = 'rgb(60 36 8 / 0.55)'; g.lineWidth = tam * 0.012; for (let n = 0; n < 5; n++) { g.beginPath(); g.moveTo(tam * (0.31 + n * 0.045), -tam * 0.048); g.lineTo(tam * (0.31 + n * 0.045), tam * 0.048); g.stroke() }
    g.strokeStyle = '#2a2320'; g.lineWidth = tam * 0.035; g.beginPath(); g.moveTo(tam * 0.58, 0); g.lineTo(tam * 0.95, 0); g.stroke()
    for (const [s, c] of [[-1, cor], [1, cor]]) { caminho(g, [[tam * 0.7, 0], [tam * 0.8, s * tam * 0.15], [tam * 1.02, s * tam * 0.15], [tam * 0.97, 0]]); g.fillStyle = c; g.fill(); g.strokeStyle = 'rgb(255 255 255 / 0.45)'; g.lineWidth = tam * 0.012; g.stroke() }
    caminho(g, [[tam * 0.7, 0], [tam * 0.82, tam * 0.05], [tam * 1.02, tam * 0.05], [tam * 0.97, 0]]); g.fillStyle = 'rgb(255 255 255 / 0.35)'; g.fill()
    g.restore()
  }
  desenha(t) {
    if (!this.W || !this.H) return
    if (!this.fundo) this.pintaFundo()
    const g = this.g, { x, y, r } = this.c, m = this.mao
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fundo, 0, 0); g.setTransform(this.z, 0, 0, this.z, 0, 0)
    const q = t - (this.tremor || -1e9)
    if (q < 220) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fundo, 0, Math.sin(q / 14) * 3 * (1 - q / 220) * this.z); g.restore() }
    // a casa acertada acende
    if (this.brilho && t - this.brilho.t < 700) {
      const [px, py] = this.brilho.l.p, d = Math.hypot(px, py) / 1000, n = Math.round((Math.atan2(px, -py) / (Math.PI * 2)) * 20), a = (n / 20) * Math.PI * 2 - Math.PI / 2, z = Math.PI / 20
      const [i, o] = d <= R.mosca ? [0, R.mosca] : d <= R.meia ? [R.mosca, R.meia] : d >= R.d0 ? [R.d0, R.d1] : d >= R.t0 && d <= R.t1 ? [R.t0, R.t1] : d < R.t0 ? [R.meia, R.t0] : [R.t1, R.d0]
      g.globalAlpha = 0.75 * (1 - (t - this.brilho.t) / 700); g.fillStyle = '#ffe08a'; g.beginPath()
      if (d <= R.meia) { g.arc(x, y, r * o, 0, 7); g.arc(x, y, r * i, 7, 0, true) } else { g.arc(x, y, r * o, a - z, a + z); g.arc(x, y, r * i, a + z, a - z, true) }
      g.fill(); g.globalAlpha = 1
    }
    const classe = (j) => (j === this.eu ? 'meu' : 'dele'), pousado = Math.PI * 0.36
    const some = this.voo && this.voo.lance.n % POR_VEZ === 0 ? 0 : 1 // mão nova: os dardos de antes saem da parede
    if (some) for (const l of this.naParede()) this.dardo(x + (l.p[0] / 1000) * r, y + (l.p[1] / 1000) * r, r * 0.46, pousado, classe(l.j), 1)
    if (this.voo) {
      const { lance, t0, dur } = this.voo, p = limita((t - t0) / dur, 0, 1), de = this.voo.de || m, ex = x + (lance.p[0] / 1000) * r, ey = y + (lance.p[1] / 1000) * r
      const e = 1 - (1 - p) ** 1.7, px = de.x + (ex - de.x) * e, py = de.y + (ey - de.y) * e - Math.sin(p * Math.PI) * r * 0.22, tam = r * (0.95 - 0.49 * e)
      this.dardo(px, py, tam, Math.PI / 2 + (pousado - Math.PI / 2) * e, classe(lance.j))
    } else if (this.minhaVez()) {
      const v = this.voltando, k = v ? limita((performance.now() - v.t) / 220, 0, 1) : 1
      const pos = this.pos || (v && k < 1 ? { x: v.de.x + (m.x - v.de.x) * k, y: v.de.y + (m.y - v.de.y) * k } : { x: m.x, y: m.y + Math.sin(t / 420) * 4 })
      const f = this.pos && this.trilha.length > 2 ? limita((this.trilha.at(-1).x - this.trilha.at(-3).x) / 60, -0.35, 0.35) : 0
      this.dardo(pos.x, pos.y - r * 0.5, r * 0.95, Math.PI / 2 + f, 'meu')
      if (!this.pos && !this.lances.some((l) => l.j === this.eu)) this.dica(t, m, r)
    }
    this.desenhaGritos(t)
  }
  // antes do primeiro arremesso, mostra o gesto
  dica(t, m, r) {
    const g = this.g, p = (t % 1500) / 1500, a = p < 0.65 ? 1 : 1 - (p - 0.65) / 0.35, y = m.y + 14 - Math.min(1, p / 0.6) ** 2 * r * 0.95
    g.globalAlpha = 0.85 * a; disco(g, m.x + r * 0.42, y, 13, 'rgb(255 255 255 / 0.9)')
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(m.x + r * 0.42, m.y + 14); g.lineTo(m.x + r * 0.42, y); g.stroke(); g.globalAlpha = 1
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
