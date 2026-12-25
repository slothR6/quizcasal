// Dardos e arco e flecha: jogos de pontaria, desenhados em canvas.
// Cada um guarda só onde os próprios tiros caíram, { m: [[x, y], ...] }, em milésimos do raio do alvo e contando do
// centro. Os pontos saem daí, iguais nos dois celulares, e o voo é animado dos dois lados.
import { som } from './som.js'

const contra = (j) => (j === 1 ? 2 : 1)
export const POR_VEZ = 3 // dardos seguidos de cada um
export const VISITAS = 3
export const FLECHAS = 5
// tamanho do alvo em cada flecha (fica mais longe) e se ele anda
const LONGE = [0.92, 0.74, 0.6, 0.66, 0.5]
const ANDA = [0, 0, 0, 1, 1]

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
    const quadro = (t) => { if (!this.cv.isConnected) return; this.medir(); this.passo(t); this.desenha(t); requestAnimationFrame(quadro) }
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
      this.voo = { lance, t0: t, dur: this.DUR, de: (meu && this.de) || null }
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
  DUR = 380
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
class Arco extends Cena {
  DUR = 520
  get n() { return this.voo ? this.voo.lance.n : Math.min(FLECHAS - 1, this.segura(performance.now()) ? this.lances.at(-1).n : this.t?.feitos[this.t.vez] ?? 0) }
  segura(t) { return this.lances.length > 0 && t < this.ate && !this.fila.length }
  get u() { return Math.min(this.W * 0.42, this.H * 0.27) }
  alvo(t) {
    const n = this.n, r = this.u * LONGE[n], parado = this.voo || this.segura(t) || this.t?.fim
    if (!parado) this.anda = ANDA[n] ? Math.sin(t / (n === 4 ? 900 : 1200)) * Math.min(this.W * 0.24, this.u * 0.75) : 0
    return { x: this.W / 2 + (this.anda || 0), y: this.H * 0.36, r }
  }
  get ventoAgora() { return this.f?.ventos?.[this.n] || 0 }
  pega(p) {
    const a = this.alvo(performance.now())
    this.pegou = p; this.desde = performance.now(); this.dedoEm = p
    // a mira começa fora do centro, num canto diferente a cada flecha
    const ang = 0.6 + ((this.t.total * 2.4) % 2)
    this.base = { x: a.x + Math.cos(ang) * this.u * 0.8, y: a.y + Math.sin(ang) * this.u * 0.9 }
    som('estica')
  }
  move(ev) { this.dedoEm = this.lugar(ev) }
  mira(t) {
    const s = (t - this.desde) / 1000, u = this.u
    // o braço cansa: a tremida cresce depois de um segundo e meio
    const amp = u * Math.min(0.24, 0.045 + Math.max(0, s - 1.5) * 0.05), onda = (a, b) => Math.sin(s * a) * 0.6 + Math.sin(s * b + 1.3) * 0.4
    return {
      x: limita(this.base.x + (this.dedoEm.x - this.pegou.x) * 1.1, 0, this.W) + amp * onda(3.1, 7.7),
      y: limita(this.base.y + (this.dedoEm.y - this.pegou.y) * 1.1, 0, this.H * 0.8) + amp * onda(4.3, 9.1),
      s, puxada: limita(s / 0.45, 0, 1),
    }
  }
  solta(ev, valeu) {
    const t = performance.now(), m = this.mira(t), a = this.alvo(t)
    this.dedo = null; this.desde = null
    if (!valeu || m.puxada < 1) { if (valeu) this.grita('Segure mais um pouco', this.W / 2, this.H * 0.7, false, t); return }
    this.manda((m.x + this.ventoAgora * this.u * 0.05 - a.x) / a.r, (m.y - a.y) / a.r, { x: m.x, y: m.y })
  }
  partiu() { som('flecha') }
  chegou(l, t) {
    const a = this.alvo(t)
    som(l.v ? 'crava' : 'erro'); if (l.alto) setTimeout(() => som('certo'), 90)
    navigator.vibrate?.(l.alto ? [20, 30, 40] : 15)
    this.tremor = t
    this.grita(l.nome === String(l.v) ? `+${l.v}` : l.nome, a.x, a.y - a.r - 26, l.alto, t)
  }
  depois() { return 1700 }
  pintaFundo() {
    const o = document.createElement('canvas'); o.width = this.cv.width; o.height = this.cv.height
    const g = o.getContext('2d'), { W, H } = this, hz = H * 0.5
    g.scale(this.z, this.z)
    const ceu = g.createLinearGradient(0, 0, 0, hz); ceu.addColorStop(0, '#7fb3cf'); ceu.addColorStop(0.7, '#f1d9a8'); ceu.addColorStop(1, '#f6c98a')
    g.fillStyle = ceu; g.fillRect(0, 0, W, hz + 2)
    const sol = g.createRadialGradient(W * 0.8, hz * 0.62, 4, W * 0.8, hz * 0.62, hz * 0.7); sol.addColorStop(0, 'rgb(255 247 214 / 0.95)'); sol.addColorStop(0.12, 'rgb(255 236 180 / 0.7)'); sol.addColorStop(1, 'rgb(255 220 150 / 0)')
    g.fillStyle = sol; g.fillRect(0, 0, W, hz)
    const morro = (alt, am, freq, fase, cor) => { g.fillStyle = cor; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, hz - alt - am * Math.sin((x / W) * freq + fase) - am * 0.4 * Math.sin((x / W) * freq * 2.7 + fase)); g.lineTo(W, H); g.fill() }
    morro(H * 0.09, H * 0.035, 5, 0.6, '#8aa99b'); morro(H * 0.045, H * 0.022, 7, 2.2, '#5f8f74')
    // pinheiros ao longe
    for (let k = 0; k < W / 17; k++) { const x = k * 17 + ((k * 37) % 13), h = 12 + ((k * 53) % 15) * (H / 700); g.fillStyle = k % 3 ? '#3f7257' : '#35644b'; caminho(g, [[x, hz - h - 6], [x + h * 0.3, hz + 4], [x - h * 0.3, hz + 4]]); g.fill() }
    const chao = g.createLinearGradient(0, hz, 0, H); chao.addColorStop(0, '#7fae63'); chao.addColorStop(1, '#2f6b43')
    g.fillStyle = chao; g.fillRect(0, hz, W, H - hz)
    // faixas do gramado abrindo em perspectiva
    for (let k = -7; k < 7; k += 2) { g.fillStyle = 'rgb(255 255 255 / 0.07)'; caminho(g, [[W / 2 + k * W * 0.05, hz], [W / 2 + (k + 1) * W * 0.05, hz], [W / 2 + (k + 1) * W * 0.32, H], [W / 2 + k * W * 0.32, H]]); g.fill() }
    this.fundo = o
  }
  pintaAlvo(a) {
    const g = this.g, { x, y, r } = a, pe = Math.max(y + r * 1.25, this.H * 0.5 + r * 0.45)
    g.fillStyle = 'rgb(20 50 30 / 0.28)'; g.beginPath(); g.ellipse(x, pe, r * 1.15, r * 0.14, 0, 0, 7); g.fill()
    g.strokeStyle = '#7a5230'; g.lineWidth = r * 0.1; g.lineCap = 'round'
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * r * 0.35, y); g.lineTo(x + s * r * 0.8, pe); g.stroke() }
    disco(g, x, y + r * 0.03, r * 1.12, '#a87c3f'); disco(g, x, y, r * 1.1, '#d8ab63')
    const cores = ['#f7f2e6', '#f7f2e6', '#2a2624', '#2a2624', '#3a86c8', '#3a86c8', '#cf3c41', '#cf3c41', '#f3c53b', '#f3c53b']
    cores.forEach((c, n) => { disco(g, x, y, r * (1 - n / 10), c); g.strokeStyle = n === 2 || n === 3 ? 'rgb(255 255 255 / 0.4)' : 'rgb(0 0 0 / 0.28)'; g.lineWidth = Math.max(0.7, r * 0.008); g.stroke() })
    disco(g, x, y, r * 0.022, '#2a2624')
  }
  // cravada no alvo, vista de trás: a haste vem na direção de quem olha
  cravada(x, y, tam, classe, bambo = 0) {
    const g = this.g
    g.save(); g.translate(x, y); g.rotate(bambo)
    disco(g, tam * 0.08, tam * 0.1, tam * 0.07, 'rgb(0 0 0 / 0.35)')
    g.strokeStyle = '#4a3322'; g.lineWidth = Math.max(2, tam * 0.075); g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.lineTo(tam * 0.16, tam * 0.62); g.stroke()
    g.translate(tam * 0.16, tam * 0.62); g.fillStyle = CORES[classe]
    for (const a of [-0.5, 1.6, 3.7]) { g.save(); g.rotate(a); caminho(g, [[0, 0], [tam * 0.1, -tam * 0.24], [tam * 0.24, -tam * 0.2], [tam * 0.14, tam * 0.02]]); g.fill(); g.strokeStyle = 'rgb(255 255 255 / 0.55)'; g.lineWidth = 1; g.stroke(); g.restore() }
    g.restore()
  }
  pintaArco(t, m) {
    const g = this.g, { W, H } = this, e = limita(Math.min(W / 390, H / 560), 0.6, 1.5), p = m?.puxada || 0
    const x = W / 2 + (m ? (m.x - W / 2) * 0.3 : 0), y = H * 0.93 + (m ? (m.y - H * 0.36) * 0.12 : Math.sin(t / 700) * 4), L = 150 * e
    g.save(); g.translate(x, y); g.rotate(m ? (m.x - W / 2) / W * 0.25 : 0)
    // corda
    const cx = 0, cy = 34 * e + 52 * e * p
    g.strokeStyle = '#f5efe2'; g.lineWidth = 1.8 * e; g.beginPath(); g.moveTo(-L, 14 * e + 22 * e * p); g.lineTo(cx, cy); g.lineTo(L, 14 * e + 22 * e * p); g.stroke()
    // lâminas: o arco deitado, visto de cima do ombro
    for (const [larg, cor] of [[13, '#4a2a18'], [8, '#a4612f'], [2.5, '#e0a567']]) {
      g.strokeStyle = cor; g.lineWidth = larg * e; g.lineCap = 'round'
      g.beginPath(); g.moveTo(-L, 14 * e + 22 * e * p); g.quadraticCurveTo(-L * 0.62, -46 * e, 0, -30 * e); g.quadraticCurveTo(L * 0.62, -46 * e, L, 14 * e + 22 * e * p); g.stroke()
    }
    g.fillStyle = '#2c2320'; g.beginPath(); g.roundRect(-17 * e, -40 * e, 34 * e, 20 * e, 7 * e); g.fill()
    if (!this.voo && !this.esperando) {
      const topo = -118 * e + 46 * e * p
      g.strokeStyle = '#5b3d26'; g.lineWidth = 5 * e; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, topo); g.stroke()
      caminho(g, [[0, topo - 20 * e], [8 * e, topo + 3 * e], [-8 * e, topo + 3 * e]]); g.fillStyle = '#c9d0d4'; g.fill(); g.strokeStyle = '#59646a'; g.lineWidth = 1; g.stroke()
      g.fillStyle = CORES.meu
      for (const s of [-1, 1]) { caminho(g, [[0, cy - 6 * e], [s * 12 * e, cy], [s * 12 * e, cy - 26 * e], [0, cy - 38 * e]]); g.fill() }
    }
    g.restore()
  }
  pintaVento(t) {
    const g = this.g, v = this.ventoAgora, { W, H } = this
    // folhas levadas pelo vento
    for (let k = 0; k < 9; k++) {
      const vel = v * 0.022 + (v ? 0 : 0.004), larg = W + 60, x = ((((k * 137 + t * vel * (0.7 + (k % 3) * 0.25)) % larg) + larg) % larg) - 30, y = H * (0.08 + ((k * 0.093) % 0.62)) + Math.sin(t / 500 + k) * 9
      g.save(); g.translate(x, y); g.rotate(t / 420 + k); g.globalAlpha = 0.75; g.fillStyle = k % 2 ? '#c9762f' : '#7c9a3c'; g.beginPath(); g.ellipse(0, 0, 6, 2.6, 0, 0, 7); g.fill(); g.restore()
    }
    const x = W / 2, y = 24, seta = Math.min(1, Math.abs(v) / 5) * 38 + (v ? 16 : 0)
    g.fillStyle = 'rgb(24 40 34 / 0.72)'; g.beginPath(); g.roundRect(x - 92, y - 17, 184, 34, 17); g.fill()
    g.fillStyle = '#fff'; g.font = '600 15px "Instrument Sans", sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'
    g.fillText(v ? `Vento ${Math.abs(v)}` : 'Sem vento', v ? x - 74 : x - 36, y + 1)
    if (!v) return
    const s = Math.sign(v), cx = x + 42, a = cx - (s * seta) / 2, b = cx + (s * seta) / 2 + Math.sin(t / 160) * 2 * s
    g.strokeStyle = Math.abs(v) >= 4 ? '#ff9a5c' : '#ffd166'; g.lineWidth = 4; g.lineCap = 'round'; g.lineJoin = 'round'
    g.beginPath(); g.moveTo(a, y); g.lineTo(b, y); g.moveTo(b - s * 8, y - 7); g.lineTo(b, y); g.lineTo(b - s * 8, y + 7); g.stroke()
  }
  desenha(t) {
    if (!this.W || !this.H || !this.t) return
    if (!this.fundo) this.pintaFundo()
    const g = this.g, { W, H } = this, a = this.alvo(t), classe = (j) => (j === this.eu ? 'meu' : 'dele'), n = this.n
    const vejo = this.segura(t), quer = this.voo ? 1.12 : vejo ? 1.45 : 1
    this.zoom = (this.zoom || 1) + (quer - (this.zoom || 1)) * 0.12
    g.setTransform(this.z, 0, 0, this.z, 0, 0)
    g.save(); g.translate(a.x, a.y); g.scale(this.zoom, this.zoom); g.translate(-a.x, -a.y)
    g.drawImage(this.fundo, 0, 0, W, H)
    const q = t - (this.tremor || -1e9), bal = q < 380 ? Math.sin(q / 22) * 0.16 * (1 - q / 380) : 0
    this.pintaAlvo(a)
    const ultimo = this.lances.at(-1), tam = Math.max(26, a.r * 0.36)
    for (const l of this.lances) if (l.n === n && l.v) this.cravada(a.x + (l.p[0] / 1000) * a.r, a.y + (l.p[1] / 1000) * a.r, tam, classe(l.j), l === ultimo ? bal : 0)
    if (this.voo) {
      const { lance, t0, dur } = this.voo, p = limita((t - t0) / dur, 0, 1), e = 1 - (1 - p) ** 2, ex = a.x + (lance.p[0] / 1000) * a.r, ey = a.y + (lance.p[1] / 1000) * a.r
      const de = { x: W / 2 + ((this.voo.de?.x ?? W / 2) - W / 2) * 0.3, y: H * 0.8 }, desvio = this.ventoAgora * this.u * 0.05
      const px = de.x + (ex - desvio - de.x) * e + desvio * e * e, py = de.y + (ey - de.y) * e - Math.sin(p * Math.PI) * H * 0.05, c = 1 - 0.8 * e
      g.strokeStyle = '#5b3d26'; g.lineWidth = Math.max(2, 7 * c); g.lineCap = 'round'; g.beginPath(); g.moveTo(px, py); g.lineTo(px + (de.x - px) * 0.05, py + 110 * c + 8); g.stroke()
      g.fillStyle = CORES[classe(lance.j)]; const b = py + 110 * c + 8; for (const s of [-1, 1]) { caminho(g, [[px, b - 34 * c], [px + s * 15 * c, b - 20 * c], [px + s * 15 * c, b + 6 * c], [px, b]]); g.fill() }
    }
    g.restore()
    if (!vejo && !this.t.fim) {
      const mirando = this.desde != null ? this.mira(t) : null
      if (this.t.vez === this.eu || this.voo) this.pintaArco(t, mirando)
      if (mirando) {
        const cor = mirando.puxada < 1 ? 'rgb(255 255 255 / 0.75)' : mirando.s > 3 ? '#ff5b3a' : '#fff', r = this.u * (0.2 - 0.08 * mirando.puxada)
        for (const [larg, c] of [[5, 'rgb(0 0 0 / 0.5)'], [2.4, cor]]) {
          g.strokeStyle = c; g.lineWidth = larg; g.beginPath(); g.arc(mirando.x, mirando.y, r, 0, 7)
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(mirando.x + dx * r * 0.55, mirando.y + dy * r * 0.55); g.lineTo(mirando.x + dx * r * 1.4, mirando.y + dy * r * 1.4) }
          g.stroke()
        }
        disco(g, mirando.x, mirando.y, 2.6, cor)
      }
      this.pintaVento(t)
    }
    this.desenhaGritos(t)
  }
}
