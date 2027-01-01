// Base das corridas ao vivo: relógio comum, quadro a quadro, dedos, contagem, gritos e faíscas.
import { som, motor } from './som.js'
import { bordas } from './hud.js'

export const LARGADA = 4 // segundos de "3, 2, 1" antes de valer
export const placarCorrida = (a) => {
  const v = (j) => (a?.[j]?.t != null ? 1e9 - a[j].t : a?.[j]?.p || 0), um = v(1), dois = v(2)
  const venceu = um === dois ? null : um > dois ? 1 : 2
  return { venceu, fim: a?.[1]?.t != null || a?.[2]?.t != null, pontos: { 1: +(venceu === 1), 2: +(venceu === 2) } }
}

export const limita = (v, a, b) => Math.max(a, Math.min(b, v))
export const mistura = (a, b, k) => a + (b - a) * k
export const AZUL = '#3d86cc'
export const corDele = () => (document.documentElement.dataset.modo === 'amigos' ? '#e0672a' : '#c23b50')
export const caminho = (g, pts) => { g.beginPath(); for (let n = 0; n < pts.length; n += 2) n ? g.lineTo(pts[n], pts[n + 1]) : g.moveTo(pts[0], pts[1]); g.closePath() }
export const disco = (g, x, y, r, cor) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, 7); g.fillStyle = cor; g.fill() }
export const pilula = (g, x, y, w, h, r, cor) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = cor; g.fill() }
export function clareia(cor, k) { // k > 0 clareia, k < 0 escurece
  const n = parseInt(cor.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))
  return `rgb(${c.join(' ')})`
}

export class AoVivo {
  constructor(el) {
    this.el = el
    this.cv = el.querySelector('canvas')
    this.g = this.cv.getContext('2d')
    this.gritos = []; this.faiscas = []; this.dedos = new Map()
    this.cv.addEventListener('pointerdown', (ev) => {
      if (ev.button) return
      ev.preventDefault()
      const r = this.cv.getBoundingClientRect(), p = { x: ((ev.clientX - r.left) / r.width) * this.W, y: ((ev.clientY - r.top) / r.height) * this.H }
      this.dedos.set(ev.pointerId, p); try { this.cv.setPointerCapture(ev.pointerId) } catch {}
      this.aperta(p, ev.pointerId)
    })
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.cv.addEventListener(t, (ev) => this.dedos.delete(ev.pointerId))
    addEventListener('blur', () => this.dedos.clear())
    this.medir()
    let antes = performance.now()
    const quadro = () => {
      if (!this.cv.isConnected) return this.fechou?.()
      requestAnimationFrame(quadro)
      this.medir()
      const t = performance.now(), dt = limita((t - antes) / 1000, 0, 0.1); antes = t
      if (this.f && this.W && this.H) this.quadro(t, dt)
    }
    requestAnimationFrame(quadro)
  }
  medir() {
    const W = this.el.clientWidth, H = this.el.clientHeight, z = Math.min(2, devicePixelRatio || 1, Math.max(1, Math.sqrt(1.9e6 / (W * H || 1))))
    if (W === this.W && H === this.H) return
    this.W = W; this.H = H; this.z = z
    this.cv.width = Math.round(W * z); this.cv.height = Math.round(H * z)
    this.fundo = null
    this.margem = bordas() // topo, entalhe e base: o que os botões e o aparelho cobrem
  }
  // chamada a cada tique com o que está no banco e o relógio comum (segundos desde que a fase abriu)
  recebe(f, i, a, info) {
    Object.assign(this, info)
    const novo = this.i !== i || !this.f
    this.f = f; this.i = i; this.a = a
    const t0 = performance.now() - info.passou * 1000
    // a fase recomeçou (alguém saiu e voltou): nova contagem, do último ponto guardado
    const recomeca = !novo && t0 - this.t0 > 1500
    const erro = t0 - this.t0
    if (novo || Math.abs(erro) > 600) this.t0 = t0
    else if (Math.abs(erro) > 15) this.t0 += erro * 0.06 // acerta aos poucos: um pulo no relógio apareceria na tela
    if (novo) { this.meuFim = a?.[this.eu]?.t ?? null; this.comeca(a?.[this.eu]?.p || 0); this.contou = null }
    if (recomeca) this.contou = null
    if (!this.acabou && this.terminou(a)) {
      this.acabou = true
      if (this.fimDoGrupo) { motor(null); return this.fimDoGrupo(a) }
      const v = placarCorrida(a).venceu
      this.grita(v === this.eu ? 'Você chegou!' : `${this.nomes[1]} chegou!`, v === this.eu, 4000)
      if (v === this.eu) for (let n = 0; n < 70; n++) this.faiscas.push({ x: this.W / 2, y: this.H * 0.45, vx: (Math.random() - 0.5) * 620, vy: -Math.random() * 560, cor: ['#ffd166', AZUL, corDele(), '#fff'][n % 4], t: 2, s: 4 + Math.random() * 5 })
      motor(null)
    }
  }
  terminou(a) { return placarCorrida(a).fim }
  // a cor de cada um na pista: azul sou eu. No grupo cada pessoa tem a sua
  corDe(j) { return j === this.eu ? AZUL : corDele() }
  get relogio() { return (performance.now() - this.t0) / 1000 - LARGADA }
  avanco(p) { p = Math.round(limita(p, 0, 1) * 1000); if (p <= (this.salvo || 0)) return; this.salvo = p; this.gravar({ p }) }
  chegada() { if (this.meuFim != null) return; this.meuFim = Math.round(this.relogio * 1000); this.salvo = 1000; this.gravar({ p: 1000, t: this.meuFim }); som('certo'); navigator.vibrate?.([30, 40, 60]) }
  grita(texto, alto, dura = 1100) { this.gritos = this.gritos.slice(-1); this.gritos.push({ texto, alto, t: performance.now(), dura }) }
  manda(t, dados) { if (t - (this.mandou || 0) < (this.ritmo || 95)) return; this.mandou = t; this.enviar({ i: this.i, j: this.eu, ...dados }) }
  estilhaca(x, y, cor, n = 16, f = 260) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.3, v = f * (0.3 + Math.random()); this.faiscas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, cor, t: 0.7, s: 2 + Math.random() * 4 }) } }
  desenhaFaiscas(dt) {
    const g = this.g
    for (const p of this.faiscas) { p.t -= dt; p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.globalAlpha = limita(p.t * 2, 0, 1); g.fillStyle = p.cor; g.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s) }
    g.globalAlpha = 1
    this.faiscas = this.faiscas.filter((p) => p.t > 0)
  }
  desenhaGritos(t) {
    const g = this.g
    this.gritos = this.gritos.filter((s) => t - s.t < s.dura)
    this.gritos.forEach((s, n) => {
      const p = (t - s.t) / s.dura, e = Math.min(1, (t - s.t) / 170)
      let tam = (s.alto ? 44 : 30) * limita(this.W / 390, 0.8, 1.6)
      g.save(); g.globalAlpha = p > 0.75 ? (1 - p) * 4 : e; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
      g.font = `italic 600 ${tam}px Fraunces, Georgia, serif`
      const w = g.measureText(s.texto).width; if (w > this.W - 24) { tam *= (this.W - 24) / w; g.font = `italic 600 ${tam}px Fraunces, Georgia, serif` }
      g.translate(this.W / 2, this.H * 0.27 + n * tam * 1.1); g.scale(1.5 - 0.5 * e, 1.5 - 0.5 * e)
      g.lineWidth = 7; g.strokeStyle = 'rgb(20 16 24 / 0.75)'; g.strokeText(s.texto, 0, 0); g.fillStyle = s.alto ? '#ffd166' : '#fff'; g.fillText(s.texto, 0, 0)
      g.restore()
    })
  }
  contagem(t) {
    const r = this.relogio
    if (this.acabou || this.meuFim != null) return
    const n = r < -3 ? 'Prepara' : r < 0 ? String(Math.ceil(-r)) : r < 0.8 ? 'Já!' : null
    if (n !== this.contou) { this.contou = n; if (n && n !== 'Prepara') som(n === 'Já!' ? 'vai' : 'conta'); this.contouEm = t }
    if (!n) return
    const g = this.g, e = Math.min(1, (t - this.contouEm) / 200), tam = (n.length > 3 ? 46 : 110) * limita(this.H / 520, 0.6, 1.3)
    g.save(); g.translate(this.W / 2, this.H * 0.36); g.scale(1.7 - 0.7 * e, 1.7 - 0.7 * e); g.globalAlpha = e; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'
    g.font = `italic 600 ${tam}px Fraunces, Georgia, serif`; g.lineWidth = 9; g.strokeStyle = 'rgb(20 16 24 / 0.7)'; g.strokeText(n, 0, 0); g.fillStyle = n === 'Já!' ? '#ffd166' : '#fff'; g.fillText(n, 0, 0); g.restore()
  }
  suja(frase) { this.tinta = performance.now(); this.borroes = Array.from({ length: 9 }, () => [Math.random(), Math.random() * 0.9, 0.07 + Math.random() * 0.11, Math.random() * 6]); this.grita(frase, false); som('agua'); navigator.vibrate?.(60) }
  desenhaTinta(t) {
    const k = this.tinta ? (t - this.tinta) / 2800 : 1; if (k >= 1) return
    const g = this.g, { W, H } = this
    for (const [mx, my, mr, a] of this.borroes) {
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 0.93; const R = mr * Math.min(W * 1.2, H), cx = W / 2 + (mx - 0.5) * Math.min(W, H * 1.1), cy = my * H + k * 26
      g.fillStyle = '#1b1530'; g.beginPath(); for (let n = 0; n <= 48; n++) { const an = (n / 48) * 6.283, rr = R * (0.85 + 0.16 * Math.sin(an * 5 + a) + 0.1 * Math.sin(an * 8 + a * 2)); g.lineTo(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr) } g.fill(); disco(g, cx - R * 0.3, cy - R * 0.35, R * 0.13, 'rgb(255 255 255 / 0.3)')
    }
    g.globalAlpha = 1
  }
  // nome em cima do adversário
  etiqueta(texto, x, y, cor, alfa = 0.9) {
    const g = this.g
    g.globalAlpha = alfa; g.font = '600 12px "Instrument Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = g.measureText(texto).width + 14; pilula(g, x - w / 2, y - 10, w, 20, 10, cor); g.fillStyle = '#fff'; g.fillText(texto, x, y + 1); g.globalAlpha = 1
  }
}
