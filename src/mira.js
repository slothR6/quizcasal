// Dardos e arco e flecha: jogos de pontaria, desenhados em canvas.
// Cada um guarda só onde os próprios tiros caíram, { m: [[x, y], ...] }, em milésimos do raio do alvo e contando do
// centro. Os pontos saem daí, iguais nos dois celulares, e o voo é animado dos dois lados.
import { som } from './som.js'
import { item } from './visual.js'
import { bordas } from './hud.js'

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
    this.cv.addEventListener('contextmenu', (ev) => ev.preventDefault())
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
    this.margem = bordas() // topo, entalhe e base: o que o placar e o aparelho cobrem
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
    this.toque = ev.pointerType !== 'mouse'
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
// Segura o dardo e joga com um movimento rápido pra cima. Nada é sorteado: a força do dedo decide a altura e o lado sai
// da posição do dardo mais a direção do movimento. A força certa se ajusta à mão de quem joga: errar o alvo por cima ou
// por baixo puxa a medida pra perto do gesto da pessoa, e ela fica guardada no aparelho.
// O mundo é em raios do alvo: a parede fica em z = PAREDE, a câmera em z = 0, e y cresce pra baixo.
const PAREDE = 6, MAO = 3.2, COMPRIDO = 0.86
const PETELECO = 330 // px/s, num alvo de 146 px de raio: abaixo disso é só arrastar
const CERTA = { touch: 1350, mouse: 1900 } // velocidade que acerta a altura da mosca
const SENTE_DARDO = 0.46 // raios que o dardo sobe quando a velocidade dobra
const CHAVE_FORCA = 'quiz-casal:forca'
class Dardos extends Cena {
  constructor(el) { super(el); this.zoom = 0; this.incl = 0; try { this.jeito = JSON.parse(localStorage.getItem(CHAVE_FORCA)) || {} } catch { this.jeito = {} } }
  duracao() { return 430 }
  get c() { const r = Math.min(this.W * 0.385, this.H * 0.325), alto = this.W < r * 2.54 + 520 ? this.margem.topo : 0; return { x: this.W / 2, y: Math.max(r * 1.3 + alto + 6, this.H * 0.38), r } }
  get mao() { return { x: this.W / 2, y: this.H - Math.min(this.H * 0.15, 118) - this.margem.base } }
  get escala() { return limita(this.c.r / 146, 0.75, 1.6) }
  ponto(x, y, z) { const { x: cx, y: cy, r } = this.c, e = (r * PAREDE) / z; return { x: cx + x * e, y: cy + y * e, e } }
  pega(p) { this.pe = p; this.trilha = [p]; this.puxa = { x: 0, y: 0 }; this.volta = null; som('toque') }
  move(ev) {
    const lista = ev.getCoalescedEvents?.() || []
    for (const e of lista.length ? lista : [ev]) this.trilha.push({ ...this.lugar(e), t: e.timeStamp || performance.now() })
    this.trilha = this.trilha.slice(-120)
    const p = this.trilha.at(-1), { r } = this.c
    this.tipo = ev.pointerType
    this.puxa = { x: limita(p.x - this.pe.x, -r * 1.3, r * 1.3), y: limita(p.y - this.pe.y, -r * 1.7, r * 0.35) }
  }
  // o fim do gesto: a velocidade dos últimos instantes e a direção
  peteleco(agora) {
    const l = this.trilha, fim = l.at(-1)
    if (l.length < 2 || agora - fim.t > 120) return null
    // o trecho mais rápido de uns 60 ms, dentro dos últimos 130: uma medida só do instante de soltar varia demais
    let v = 0
    for (let i = l.length - 1; i > 0 && fim.t - l[i].t < 70; i--) { let k = i - 1; while (k > 0 && l[i].t - l[k].t < 60) k--; v = Math.max(v, ((l[k].y - l[i].y) / limita(l[i].t - l[k].t, 24, 80)) * 1000) }
    let ini = l.length - 1; while (ini > 0 && fim.t - l[ini].t < 110) ini--
    if (ini < l.length - 2 && l[ini].y - l[ini + 1].y < 2) ini++
    const a = l[ini], sobe = a.y - fim.y
    if (v < PETELECO * this.escala || sobe < 12) return null
    return { v: v / this.escala, torto: limita((fim.x - a.x) / sobe, -1.5, 1.5) }
  }
  solta(ev, valeu) {
    this.dedo = null
    const t = performance.now(), p = valeu && this.peteleco(ev.timeStamp || t)
    if (!p) { this.volta = { de: this.puxa, t }; this.puxa = null; if (valeu && this.trilha.length > 2) this.avisa = t; return }
    const { r } = this.c, q = this.tipo === 'mouse' ? 'mouse' : 'touch', certa = CERTA[q] * 2 ** (this.jeito[q] || 0), forca = Math.log2(p.v / certa) * SENTE_DARDO
    // passou do alvo: a medida anda metade do que sobrou
    if (Math.abs(forca) > 1) { this.jeito[q] = limita((this.jeito[q] || 0) + ((forca - Math.sign(forca) * 0.6) / SENTE_DARDO) * 0.5, -1.2, 1.2); try { localStorage.setItem(CHAVE_FORCA, JSON.stringify(this.jeito)) } catch {} }
    this.falta = forca > 1 ? 'Forte demais' : forca < -1 ? 'Faltou força' : ''
    this.manda((this.puxa.x / r) * 0.8 + p.torto * 0.7, -limita(forca, -1.6, 1.45), this.deMao)
    this.puxa = null
  }
  partiu() { som('lanca'); navigator.vibrate?.(10) }
  chegou(l, t) {
    const { x, y, r } = this.c
    som(l.v ? 'crava' : 'erro'); if (l.alto) setTimeout(() => som('certo'), 90)
    navigator.vibrate?.(l.alto ? [20, 30, 40] : 15)
    this.tremor = t
    this.brilho = l.v ? { l, t } : null
    this.poeira = Array.from({ length: 9 }, (_, n) => ({ a: n * 0.7 + l.p[0], v: 0.25 + ((n * 37) % 10) / 18 }))
    this.grita(l.nome === String(l.v) ? `+${l.v}` : !l.v ? (l.j === this.eu && this.falta) || l.nome : l.alto ? l.nome : `${l.nome} +${l.v}`, x + (l.p[0] / 1000) * r, y + (l.p[1] / 1000) * r - r * 0.42, l.alto, t)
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
    const v = this.visuais?.[classe === 'meu' ? this.eu : contra(this.eu)], penas = item('penas', v).cores || [CORES[classe]]
    const g = this.g, em = (k) => this.ponto(p.x - d.x * COMPRIDO * k, p.y - d.y * COMPRIDO * k, Math.max(0.6, p.z - d.z * COMPRIDO * k))
    const tubo = (a, b, ra, rb, cor) => {
      const A = em(a), B = em(b), dx = B.x - A.x, dy = B.y - A.y, c = Math.hypot(dx, dy) || 1, nx = -dy / c, ny = dx / c, wa = ra * A.e, wb = rb * B.e
      const pinta = (k, tinta) => { caminho(g, [[A.x + nx * wa * k, A.y + ny * wa * k], [B.x + nx * wb * k, B.y + ny * wb * k], [B.x - nx * wb, B.y - ny * wb], [A.x - nx * wa, A.y - ny * wa]]); g.fillStyle = tinta; g.fill() }
      disco(g, A.x, A.y, wa, cor[1]); pinta(1, cor[1]); pinta(0.1, cor[0]); disco(g, B.x, B.y, wb, cor[2])
    }
    const aco = ['#f4f6f7', '#a9b0b5', '#c9ced2'], latao = item('metal', v).tons, haste = ['#55484a', '#231c1e', '#3a3032']
    tubo(0, 0.26, 0.004, 0.012, aco); tubo(0.24, 0.3, 0.014, 0.034, latao); tubo(0.3, 0.56, 0.036, 0.036, latao)
    g.strokeStyle = 'rgb(70 42 10 / 0.6)'
    for (let n = 0; n < 5; n++) { const A = em(0.34 + n * 0.045), B = em(0.35 + n * 0.045), c = Math.hypot(B.x - A.x, B.y - A.y) || 1, w = 0.034 * A.e; g.lineWidth = Math.max(0.6, 0.008 * A.e); g.beginPath(); g.moveTo(A.x - ((B.y - A.y) / c) * w, A.y + ((B.x - A.x) / c) * w); g.lineTo(A.x + ((B.y - A.y) / c) * w, A.y - ((B.x - A.x) / c) * w); g.stroke() }
    tubo(0.56, 0.78, 0.018, 0.016, haste)
    // quatro penas em volta da haste, a de trás primeiro
    const h = Math.hypot(d.x, d.z) || 1, u = { x: d.z / h, y: 0, z: -d.x / h }, w = { x: d.y * u.z, y: d.z * u.x - d.x * u.z, z: -d.y * u.x }
    const pena = (k, raio, an) => { const cs = Math.cos(an) * raio, sn = Math.sin(an) * raio; return this.ponto(p.x - d.x * COMPRIDO * k + u.x * cs + w.x * sn, p.y - d.y * COMPRIDO * k + w.y * sn, Math.max(0.6, p.z - d.z * COMPRIDO * k + u.z * cs + w.z * sn)) }
    ;[0, 1, 2, 3].map((n) => [giro + (n * Math.PI) / 2, penas[n % penas.length]]).sort((a, b) => Math.sin(a[0]) - Math.sin(b[0])).forEach(([an, cor]) => {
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
    const arco = limita(0.42 + y * 0.16, 0.24, 0.6), em = (s) => ({ x: a.x + (x - a.x) * s, y: a.y + (y - a.y) * s - 4 * arco * s * (1 - s), z: a.z + (PAREDE - a.z) * s })
    const q = em(p), vx = x - a.x, vy = y - a.y - 4 * arco * (1 - 2 * p), vz = PAREDE - a.z, c = Math.hypot(vx, vy, vz)
    const reto = { x: vx / c, y: vy / c, z: vz / c }, chega = this.pousado(l), m0 = v.de ? this.pontaMao : { x: 0, y: -0.72, z: 0.69 }, k0 = limita(p / 0.18, 0, 1), k1 = limita((p - 0.82) / 0.18, 0, 1)
    let d = { x: m0.x + (reto.x - m0.x) * k0, y: m0.y + (reto.y - m0.y) * k0, z: m0.z + (reto.z - m0.z) * k0 }
    d = { x: d.x + (chega.x - d.x) * k1, y: d.y + (chega.y - d.y) * k1, z: d.z + (chega.z - d.z) * k1 }
    const n = Math.hypot(d.x, d.y, d.z); d.x /= n; d.y /= n; d.z /= n
    return { q, d, em }
  }
  // na mão, a ponta se inclina pro lado em que o dedo anda
  get pontaMao() { const x = this.incl * 0.5, c = Math.hypot(x, 0.72, 0.69); return { x: x / c, y: -0.72 / c, z: 0.69 / c } }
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
    if (this.poeira && q < 380 && ultimo && !voo) for (const s of this.poeira) { const f = q / 380, c = this.ponto(ultimo.p[0] / 1000 + Math.cos(s.a) * s.v * f, ultimo.p[1] / 1000 + Math.sin(s.a) * s.v * f + f * f * 0.3, PAREDE); g.globalAlpha = 1 - f; disco(g, c.x, c.y, r * 0.018, '#f3d9a4') } g.globalAlpha = 1
    if (voo) {
      const { q: pt, d, em } = this.voa(voo, p), classe = voo.lance.j === this.eu ? 'meu' : 'dele'
      this.sombra(pt, d, 0.08 + 0.26 * p * p)
      for (let n = 1; n < 9; n++) { const s = p - n * 0.018; if (s <= 0.04) break; const a = em(s), b = em(s - 0.018), A = this.ponto(a.x, a.y, a.z), B = this.ponto(b.x, b.y, b.z); g.strokeStyle = `rgb(255 244 220 / ${0.3 * (1 - n / 9)})`; g.lineWidth = A.e * 0.045 * (1 - n / 11); g.lineCap = 'round'; g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke() }
      this.dardo(pt, d, 0.6 + voo.lance.n - (1 - p) * 5, classe)
    } else if (this.minhaVez()) {
      const preso = this.dedo != null, v = this.volta, k = v ? Math.exp(-(t - v.t) / 70) : 0, puxa = preso ? this.puxa : v ? { x: v.de.x * k, y: v.de.y * k } : { x: 0, y: 0 }
      const lado = preso && this.trilha.length > 3 ? limita((this.trilha.at(-1).x - this.trilha.at(-4).x) / 40, -1, 1) : 0; this.incl += (lado - this.incl) * 0.25
      this.deMao = this.naMao({ x: m.x + puxa.x, y: m.y - r * 0.9 + puxa.y + (preso ? 0 : Math.sin(t / 420) * 4) })
      this.dardo(this.deMao, this.pontaMao, 0.6, 'meu')
      if (!preso && !this.lances.some((s) => s.j === this.eu)) this.dica(t, m, r)
      if (this.avisa && t - this.avisa < 1500) this.legenda('Jogue mais rápido', t - this.avisa, 1500)
    }
    g.setTransform(z, 0, 0, z, 0, 0)
    this.desenhaGritos(t)
  }
  legenda(s, q, dur) {
    const g = this.g; g.font = '600 14px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = Math.min(this.W - 12, g.measureText(s).width + 26), y = Math.min(this.H - 22 - this.margem.base, this.c.y + this.c.r * 1.27 + 24)
    g.globalAlpha = Math.min(1, q / 120, (dur - q) / 250); g.fillStyle = 'rgb(20 16 14 / 0.86)'; g.beginPath(); g.roundRect(this.W / 2 - w / 2, y - 15, w, 30, 15); g.fill(); g.fillStyle = '#fff'; g.fillText(s, this.W / 2, y + 1); g.globalAlpha = 1
  }
  // antes do primeiro arremesso, mostra o gesto
  dica(t, m, r) {
    const g = this.g, p = (t % 1700) / 1700, f = limita((p - 0.25) / 0.16, 0, 1), a = p > 0.7 ? (1 - p) / 0.3 : Math.min(1, p * 8), x = m.x + r * 0.6, y0 = m.y - 4, y = y0 - f * f * r * 0.95
    g.globalAlpha = 0.9 * a; g.strokeStyle = '#fff'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y); g.stroke(); disco(g, x, y, 14, 'rgb(255 255 255 / 0.95)')
    g.font = '600 13px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = 'rgb(20 16 14 / 0.8)'; g.strokeText('Jogue', x, y0 + 26); g.fillStyle = '#fff'; g.fillText('Jogue', x, y0 + 26); g.globalAlpha = 1
  }
}

// ------------------------------------------------------------ arco e flecha
// Cena em 3D de verdade: tudo tem posição em metros e a tela mostra a projeção. Segurar abre a mira, que anda com o dedo
// e balança; soltar atira. O anel em volta enche com o tempo: no começo a mão ainda está se firmando, no fim ela cansa,
// e com o anel cheio o arco relaxa e é preciso puxar de novo. O vento empurra a flecha, então é preciso mirar um pouco pro lado contrário.
// O alvo tem raio 1, e o lance guarda onde a flecha passou no plano do alvo.
const OLHO = 2, CENTRO = 1.3, SAIDA = { y: 1.35, z: 2.6 }
const FOLEGO = 8 // segundos até cansar
const COMECA = [[-1, 0.5], [1, 0.3], [-0.8, -0.7], [1, -0.5], [-1, 0.2]] // de que lado a mira aparece em cada flecha
const ventoEmMetros = (v, n) => v * 0.004 * DISTANCIAS[n]
// o arco em pé, com o punho em (0, 0); `k` é quanto a corda está puxada
export function desenhaArco(g, e, k, [escuro, meio, claro]) {
  const L = 250 * e; g.lineCap = 'round'; g.lineJoin = 'round'
  g.strokeStyle = 'rgb(255 255 255 / 0.75)'; g.lineWidth = 1.5 * e; g.beginPath(); g.moveTo(24 * e, -L); g.lineTo((24 + 34 * k) * e, 6 * e); g.lineTo(24 * e, L); g.stroke()
  for (const [larg, cor, d] of [[19, escuro, 0], [12, meio, 0], [3, claro, -3]]) { g.strokeStyle = cor; g.lineWidth = larg * e; g.beginPath(); g.moveTo(24 * e + d, -L); g.bezierCurveTo(36 * e + d, -L * 0.72, -22 * e + d, -L * 0.45, d, -34 * e); g.moveTo(24 * e + d, L); g.bezierCurveTo(36 * e + d, L * 0.72, -22 * e + d, L * 0.45, d, 34 * e); g.stroke() }
  g.fillStyle = escuro; g.beginPath(); g.roundRect(-13 * e, -46 * e, 26 * e, 92 * e, 11 * e); g.fill(); g.fillStyle = '#26201d'; g.beginPath(); g.roundRect(-11 * e, -8 * e, 22 * e, 46 * e, 9 * e); g.fill()
  g.strokeStyle = 'rgb(255 255 255 / 0.22)'; g.lineWidth = 2 * e; for (let n = 0; n < 5; n++) { g.beginPath(); g.moveTo(-9 * e, n * 8 * e); g.lineTo(9 * e, (n * 8 - 3) * e); g.stroke() }
}
class Arco extends Cena {
  constructor(el) {
    super(el)
    const esc = (ev) => { if (!this.cv.isConnected) removeEventListener('keydown', esc); else if (ev.key === 'Escape' && this.desde != null) this.desiste() }
    addEventListener('keydown', esc)
  }
  get n() { return this.voo ? this.voo.lance.n : Math.min(FLECHAS - 1, this.segura(performance.now()) ? this.lances.at(-1).n : this.t?.feitos[this.t.vez] ?? 0) }
  segura(t) { return this.lances.length > 0 && t < this.ate && !this.fila.length }
  duracao(l) { return 430 + DISTANCIAS[l.n] * 15 }
  depois() { return 1700 }
  get u() { return Math.min(this.W * 0.42, this.H * 0.27) }
  get ventoAgora() { return this.f?.ventos?.[this.n] || 0 }
  // metros para a tela
  ponto(x, y, z) { const e = (9.2 * this.u) / Math.max(0.5, z - this.cam); return { x: this.W / 2 + x * e, y: this.hz + (OLHO - y) * e, e } }
  get hz() { return Math.max(this.H * 0.24, this.margem.topo + 62) } // horizonte, sempre abaixo do placar

  // A mira começa pertinho do alvo, do lado em que o dedo está: assim o caminho até o centro é sempre pra dentro da
  // tela. Ela anda com o quanto o dedo andou (mais, se for rápido) e para na beirada, então nunca se perde.
  pega(p) {
    this.dedoEm = p; this.desde = performance.now(); this.passoSom = 0; this.naZona = false; this.ladoZona = p.x < this.W * 0.45 ? 0.73 : 0.27
    const [x, y] = COMECA[this.n], baixo = p.y > this.H * 0.55
    this.desl = { x: Math.abs(x) * Math.sign(p.x - this.W / 2 || 1) * Math.min(this.W * 0.14, 56), y: (baixo ? Math.abs(y) : y) * Math.min(this.H * 0.08, 44) }
  }
  move(ev) {
    const p = this.lugar(ev), dx = p.x - this.dedoEm.x, dy = p.y - this.dedoEm.y, v = (Math.hypot(dx, dy) / Math.max(4, p.t - this.dedoEm.t)) * 1000
    const k = (this.toque ? 0.95 : 0.75) + limita((v - 90) / 600, 0, 1) * (this.toque ? 1.05 : 0.5), a = this.alvo()
    this.desl.x = limita(this.desl.x + dx * k, 26 - a.x, this.W - 26 - a.x)
    this.desl.y = limita(this.desl.y + dy * k, this.margem.topo + 20 - a.y, this.H * 0.72 - a.y)
    this.dedoEm = p
    const z = this.zona, perto = Math.abs(p.x - z.x) < z.w / 2 + 14 && Math.abs(p.y - z.y) < 40
    if (perto !== this.naZona) { this.naZona = perto; navigator.vibrate?.(8) }
  }
  alvo() { return this.ponto(0, CENTRO, this.D ?? DISTANCIAS[this.n]) }
  // botão de cancelar, embaixo e longe de onde o dedo começou: solta o dedo nele e a flecha volta pro arco
  get zona() { return { x: this.W * (this.ladoZona || 0.27), y: this.H - 44 - this.margem.base, w: 132 } }
  desiste(frase) { this.dedo = null; this.desde = null; this.naZona = false; som('toque'); if (frase) this.grita(frase, this.W / 2, this.H * 0.55, false, performance.now()) }
  // onde a mira está agora, na tela (sx, sy) e no plano do alvo (x, y)
  mira(t) {
    const s = (t - this.desde) / 1000, a = this.alvo()
    const firme = Math.exp(-s / 0.55) * 11 + 2.6 + Math.max(0, s - 3.2) ** 1.4 * 3.4 // px de balanço
    const onda = (p, q, c) => Math.sin(s * p + c) * 0.65 + Math.sin(s * q + 1.3 + c) * 0.35
    const sx = a.x + this.desl.x + firme * onda(2.3, 6.1, 0), sy = a.y + this.desl.y + firme * onda(3.1, 7.3, 2)
    return { s, p: limita(s / FOLEGO, 0, 1), firme, sx, sy, x: (sx - a.x) / a.e, y: (a.y - sy) / a.e }
  }
  solta(ev, valeu) {
    if (this.desde == null) { this.dedo = null; return }
    if (!valeu || this.naZona) return this.desiste()
    const m = this.mira(performance.now())
    this.dedo = null; this.desde = null
    if (m.s < 0.35) return this.grita('Segure pra mirar', this.W / 2, this.H * 0.6, false, performance.now())
    this.atira(m)
  }
  atira(m) { this.mirou = { x: m.x, y: m.y, n: this.n, t: performance.now() }; this.manda(m.x + ventoEmMetros(this.ventoAgora, this.n), m.y) }
  partiu() { som('flecha') }
  chegou(l, t) {
    som(l.v ? 'crava' : 'erro'); if (l.alto) setTimeout(() => som('certo'), 90)
    navigator.vibrate?.(l.alto ? [20, 30, 40] : 15)
    this.tremor = t
    const a = this.ponto(0, CENTRO, DISTANCIAS[l.n])
    const [x, y] = l.p, falta = l.v ? '' : Math.abs(x) > Math.abs(y) ? 'Pro lado' : y > 0 ? 'Passou por cima' : 'Foi baixo'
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
    const [o, g] = novo(), { W, H } = this, hz = this.hz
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
    const g = this.g, { W, H } = this, hz = this.hz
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
    const penas = item('penas', this.visuais?.[classe === 'meu' ? this.eu : contra(this.eu)]).cores || [CORES[classe]]; let np = 0
    const g = this.g, p = this.ponto(a.x, a.y, a.z), q = this.ponto(b.x, b.y, b.z), dx = q.x - p.x, dy = q.y - p.y, c = Math.hypot(dx, dy) || 1, ux = dx / c, uy = dy / c, e = Math.min(q.e, 150)
    const lp = Math.max(0.8, Math.min(p.e, 150) * 0.022), lq = Math.max(1.1, e * 0.026)
    caminho(g, [[p.x - uy * lp, p.y + ux * lp], [p.x + uy * lp, p.y - ux * lp], [q.x + uy * lq, q.y - ux * lq], [q.x - uy * lq, q.y + ux * lq]]); g.fillStyle = '#4e3421'; g.fill()
    // três penas em volta da haste
    for (const an of [-Math.PI / 2, Math.PI / 6, (Math.PI * 5) / 6]) {
      const vx = Math.cos(an) * e * 0.13, vy = Math.sin(an) * e * 0.13, k = Math.min(c * 0.32, e * 0.3), mx = q.x - ux * k, my = q.y - uy * k
      caminho(g, [[q.x, q.y], [q.x + vx, q.y + vy], [mx + vx * 0.8, my + vy * 0.8], [mx, my]]); g.fillStyle = penas[np++ % penas.length]; g.fill(); g.strokeStyle = 'rgb(255 255 255 / 0.6)'; g.lineWidth = Math.max(0.5, e * 0.008); g.stroke()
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
  // o fio claro que a flecha deixa no ar
  linha(ponta, s) {
    const g = this.g; g.lineCap = 'round'
    for (let k = 0; k < 14; k++) { const a = ponta(s * (k / 14)), b = ponta(s * ((k + 1) / 14)); if (a.z - this.cam < 0.7) continue; const A = this.ponto(a.x, a.y, a.z), B = this.ponto(b.x, b.y, b.z); g.strokeStyle = `rgb(255 255 255 / ${0.12 + 0.5 * (k / 14)})`; g.lineWidth = Math.max(1, Math.min(5, A.e * 0.02)); g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke() }
  }
  // a mira: cruz no meio e o anel do fôlego em volta
  pintaMira(m, t) {
    const g = this.g, R = limita(this.u * 0.24, 24, 40), fim = m.p > 0.72, cor = fim ? (Math.sin(t / 60) > 0 ? '#ff6a3d' : '#ffd166') : '#3ff0d0'
    g.save(); g.translate(m.sx, m.sy); g.lineCap = 'round'
    g.strokeStyle = 'rgb(12 20 18 / 0.72)'; g.lineWidth = 7; g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke()
    g.strokeStyle = cor; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, R, 0, m.p * Math.PI * 2); g.stroke()
    for (const [c, w] of [['rgb(12 20 18 / 0.8)', 4], ['#fff', 1.8]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x * R * 0.14, y * R * 0.14); g.lineTo(x * R * 0.52, y * R * 0.52) } g.stroke() }
    g.restore()
  }
  // o arco visto por quem atira: em pé, do lado direito, com a flecha apontando pro fundo
  pintaArco(t, m) {
    const g = this.g, { W, H } = this, e = limita(Math.min(W / 390, H / 520), 0.55, 1.5), v = this.visuais?.[this.eu], penas = item('penas', v).cores || [CORES.meu]
    this.armado = (this.armado || 0) + ((m ? 1 : 0) - (this.armado || 0)) * 0.16
    const k = this.armado, cansa = m ? Math.min(6, m.firme) * 0.5 : 0
    const bx = Math.min(W * 0.8, W / 2 + 250 * e) + k * 46 * e + Math.sin(t / 37) * cansa, by = H * 0.62 + Math.cos(t / 31) * cansa + (m ? 0 : Math.sin(t / 700) * 4)
    // a flecha sai da mão e aponta pro alvo
    if (!this.voo && !this.esperando) {
      const a = m ? { x: m.sx, y: m.sy } : this.ponto(0, CENTRO, this.D), dx = a.x - bx, dy = a.y - by, c = Math.hypot(dx, dy) || 1, ux = dx / c, uy = dy / c, px = bx - 8 * e + ux * 96 * e, py = by - 10 * e + uy * 96 * e, qx = bx - ux * (16 + 60 * k) * e + 16 * e * k, qy = by - uy * (16 + 60 * k) * e + 30 * e * k
      const f = Math.hypot(px - qx, py - qy), vx = (px - qx) / f, vy = (py - qy) / f
      caminho(g, [[px - vy * 1.8 * e, py + vx * 1.8 * e], [px + vy * 1.8 * e, py - vx * 1.8 * e], [qx + vy * 4 * e, qy - vx * 4 * e], [qx - vy * 4 * e, qy + vx * 4 * e]]); g.fillStyle = '#5a3d24'; g.fill()
      caminho(g, [[px + vx * 17 * e, py + vy * 17 * e], [px - vy * 6 * e, py + vx * 6 * e], [px + vy * 6 * e, py - vx * 6 * e]]); g.fillStyle = '#d5dbdf'; g.fill()
      for (const s of [-1, 1]) { caminho(g, [[qx + vx * 34 * e, qy + vy * 34 * e], [qx + vx * 24 * e - vy * s * 14 * e, qy + vy * 24 * e + vx * s * 14 * e], [qx - vy * s * 14 * e, qy + vx * s * 14 * e], [qx, qy]]); g.fillStyle = penas[(s + 1) % penas.length] || penas[0]; g.fill() }
    }
    g.save(); g.translate(bx, by); g.rotate(0.05 - k * 0.03); desenhaArco(g, e, k, item('arco', v).tons); g.restore()
  }
  pintaVento(t) {
    const g = this.g, v = this.ventoAgora, { W, H } = this
    for (let k = 0; k < 9; k++) {
      const vel = v * 0.022 + (v ? 0 : 0.004), larg = W + 60, x = ((((k * 137 + t * vel * (0.7 + (k % 3) * 0.25)) % larg) + larg) % larg) - 30, y = H * (0.1 + ((k * 0.093) % 0.62)) + Math.sin(t / 500 + k) * 9
      g.save(); g.translate(x, y); g.rotate(t / 420 + k); g.globalAlpha = 0.75; g.fillStyle = k % 2 ? '#c9762f' : '#a8b84a'; g.beginPath(); g.ellipse(0, 0, 6, 2.6, 0, 0, 7); g.fill(); g.restore()
    }
    const x = W / 2, y = (W > 900 ? 34 : this.margem.topo + 22), meia = v ? 112 : 88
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
  pintaCancelar() {
    const g = this.g, { x, y, w } = this.zona, on = this.naZona, h = on ? 50 : 44
    g.fillStyle = on ? '#c23b50' : 'rgb(24 40 34 / 0.6)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill()
    g.fillStyle = '#fff'; g.font = '600 15px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(on ? 'Solte o dedo' : 'Cancelar', x, y + 1)
  }
  dica(t) {
    const g = this.g, s = 'Segure, mire e solte'; g.font = '600 16px "Instrument Sans", sans-serif'; const w = g.measureText(s).width + 30, y = this.H * 0.86
    g.fillStyle = 'rgb(24 40 34 / 0.78)'; g.beginPath(); g.roundRect(this.W / 2 - w / 2, y - 18, w, 36, 18); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = 0.75 + Math.sin(t / 300) * 0.25; g.fillText(s, this.W / 2, y + 1); g.globalAlpha = 1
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
    if (this.voo) { this.linha(ponta, s)
      const passo = 1.1 / (D - SAIDA.z); this.flecha(ponta(s), ponta(s - passo), this.voo.lance.j === this.eu ? 'meu' : 'dele') }
    if (!vejo && !this.t.fim) {
      const m = this.desde != null ? this.mira(t) : null
      if (m && Math.floor(m.p * 6) > this.passoSom) { this.passoSom = Math.floor(m.p * 6); som('estica') }
      if (m && m.p >= 1) this.desiste('Cansou! Puxe de novo')
      if (this.t.vez === this.eu && !this.voo) {
        this.pintaArco(t, m); if (m) { if (!this.naZona) this.pintaMira(m, t); this.pintaCancelar() }
        if (!m && !this.lances.some((l) => l.j === this.eu) && this.minhaVez()) this.dica(t)
      }
      if (!this.voo) this.pintaVento(t)
    }
    this.desenhaGritos(t)
  }
}
