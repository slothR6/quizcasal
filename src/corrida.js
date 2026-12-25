// Subida e Kart: os dois jogam ao mesmo tempo, na mesma pista, cada um no próprio celular.
// - o mapa sai da semente da rodada e os obstáculos seguem o relógio da partida, iguais dos dois lados;
// - a posição do outro chega umas dez vezes por segundo pela transmissão direta, sem passar pelo banco;
// - no banco ficam só o avanço { p: 0..1000 } (pra voltar de onde parou se recarregar) e o tempo de chegada { t }.
import { som, motor } from './som.js'
import { AoVivo, placarCorrida, limita, mistura, AZUL, corDele, caminho, disco, pilula, clareia } from './aovivo.js'
import { carro } from './carro.js'
import { Subida, testeSubida } from './subida.js'
import { montarPista, passoKart, sofre, lugarDe, trechoEm, alturaEm, SEG, VOLTAS, LARGO, VMAX, MURO, FECHADA, JOGA } from './kart-pista.js'
export { placarCorrida }

const cenas = new WeakMap()
let atual = null
export function corrida(el, tipo) {
  let c = cenas.get(el)
  if (!c) cenas.set(el, (c = tipo === 'subida' ? new Subida(el) : new Kart(el)))
  if (import.meta.env.MODE === 'teste') Object.assign(window, { __cena: c, ...testeSubida, __trecho: trechoEm, __lugar: lugarDe }) // robô dos testes
  return (atual = c)
}
export const chegouCorrida = (m) => { if (atual?.cv.isConnected && m?.i === atual.i) atual.chegou(m) }
addEventListener('keydown', (ev) => { if (atual?.cv.isConnected && !ev.target.closest?.('input, textarea, dialog') && atual.tecla(ev.code, true, ev.repeat)) ev.preventDefault() })
addEventListener('keyup', (ev) => { if (atual?.cv.isConnected) atual.tecla(ev.code, false) })

// ============================================================ kart
const TEMA_KART = [
  { ceu: ['#3fa9e0', '#a8e0f5', '#fdf1c7'], chao: ['#ecd49a', '#e4c987'], asfalto: ['#6b6f7a', '#646873'], zebra: ['#f4f1ea', '#e2504c'], linha: '#f4f1ea', longe: '#2f8fc4', longe2: '#57b0a0', nevoa: '253 241 199' },
  { ceu: ['#5f8fc9', '#bcd6ee', '#f4ecf0'], chao: ['#f2f6fb', '#e3ebf5'], asfalto: ['#5d6880', '#566078'], zebra: ['#ffffff', '#3f78c4'], linha: '#ffffff', longe: '#a9bfdc', longe2: '#7f9cc0', nevoa: '244 236 240' },
  { ceu: ['#0b0a24', '#2c1a55', '#a2377a'], chao: ['#1d1a3a', '#191634'], asfalto: ['#34324f', '#2f2d49'], zebra: ['#ff4f9a', '#26d5d0'], linha: '#ffd166', longe: '#1c1540', longe2: '#120e2c', nevoa: '120 44 110' },
]
const VISAO = 72, ATRAS = 5.3, ALTO = 3.25
const ITENS = { turbo: 'Turbo', oleo: 'Óleo', raio: 'Raio', tinta: 'Tinta', escudo: 'Escudo' }
const COR_ITEM = { turbo: '#ff8a2b', oleo: '#2b2150', raio: '#e6b800', tinta: '#6a3fb5', escudo: '#2fa8d8', azar: '#c23b50' }
const AZAR = { furado: 'Pneu furado!', troca: 'Direção trocada!', tinta: 'Tinta em você!' }
const BICHO = ['Caranguejo!', 'Bola de neve!', 'Táxi!']
class Kart extends AoVivo {
  comeca(p) {
    this.p = montarPista(this.f.semente, this.f.fase); this.tema = TEMA_KART[this.f.fase % 3]
    const lado = this.eu === 1 ? -0.24 : 0.24
    this.e = { d: Math.max(0, (p / 1000) * this.p.total), x: lado, v: 0, vx: 0, item: null }
    this.salvo = p; this.mira = 0; this.sobra = 0; this.dele = null; this.rival = { d: 0, x: -lado, v: 0, s: 0 }; this.manchas = []; this.teclas = {}; this.fundo = null; this.acabou = false; this.giroCeu = 0; this.volta = Math.floor(this.e.d / this.p.volta); this.sorteio = null; this.tinta = 0; this.olhoH = null; this.pende = 0
    if (this.a?.[this.outro]?.p) this.rival.d = (this.a[this.outro].p / 1000) * this.p.total
  }
  fechou() { motor(null) }
  get botao() { const r = limita(this.H * 0.075, 26, 40); return { x: this.W / 2, y: this.H - r - 10, r } }
  aperta(p, id) { const b = this.botao; if (this.e?.item && Math.hypot(p.x - b.x, p.y - b.y) < b.r * 1.35) { this.dedos.delete(id); this.usa() } }
  tecla(c, desce, repete) {
    const k = { ArrowLeft: 'e', KeyA: 'e', ArrowRight: 'd', KeyD: 'd', ArrowDown: 'f', KeyS: 'f' }[c]
    if (k) { this.teclas[k] = desce; return true }
    if (c === 'Space' || c === 'ArrowUp') { if (desce && !repete) this.usa(); return true }
    return false
  }
  usa() {
    const e = this.e; if (!e?.item || this.relogio < 0 || this.meuFim != null || this.acabou) return
    const it = e.item; e.item = null
    if (it === 'escudo') { e.escudo = true; som('passa'); this.grita('Escudo ligado', true, 800) }
    if (it === 'tinta') { this.enviar({ i: this.i, j: this.eu, at: 'tinta' }); som('agua'); this.grita(`Tinta em ${this.nomes[1]}!`, true) }
    if (it === 'turbo') { e.turbo = 1.5; som('lanca'); this.grita('Turbo!', true, 700) }
    if (it === 'oleo') { const m = { d: e.d - 4, x: e.x }; this.manchas.push(m); this.enviar({ i: this.i, j: this.eu, at: 'oleo', ...m }); som('agua') }
    if (it === 'raio') { this.enviar({ i: this.i, j: this.eu, at: 'raio' }); som('fogo'); this.grita(`Raio em ${this.nomes[1]}!`, true); this.raioNele = performance.now() }
  }
  chegou(m) {
    if (m.at === 'oleo') { this.manchas.push({ d: m.d, x: m.x }); return }
    if (m.at) { if (this.meuFim == null && !this.acabou) this.fato(sofre(this.e, m.at)[0], performance.now()); return }
    if (m.d != null) this.dele = m
  }
  quadro(t, dt) {
    const e = this.e, r = this.relogio, vale = r >= 0 && !this.parado && !this.acabou
    // direção: metade esquerda ou direita da tela, ou as setas. Os dois lados juntos (ou seta pra baixo) freiam
    let quer = (this.teclas.d ? 1 : 0) - (this.teclas.e ? 1 : 0), freia = !!this.teclas.f
    if (this.dedos.size) { const l = [...this.dedos.values()].map((u) => (u.x < this.W / 2 ? -1 : 1)); quer = l.at(-1); if (l.includes(1) && l.includes(-1)) freia = true }
    this.freia = freia && vale
    this.mira += limita(quer - this.mira, -dt * 7.5, dt * 7.5)
    if (this.dele) { // onde o outro deve estar agora, contando o tempo da viagem do aviso
      const m = this.dele, alvo = m.d + m.v * limita(r - m.t, 0, 0.7), k = 1 - Math.exp(-dt * 7), R = this.rival
      R.v += (m.v - R.v) * (1 - Math.exp(-dt * 10)); R.d = Math.abs(alvo - R.d) > 40 ? alvo : R.d + R.v * dt + (alvo - R.d - R.v * dt) * k
      R.x += (m.x - R.x) * k; R.s = (R.s || 0) + (m.s - (R.s || 0)) * k; R.g = m.g; R.b = m.b; R.e = m.e
    }
    const P = 1 / 120
    if (vale && this.meuFim == null) {
      this.sobra += dt
      while (this.sobra >= P) {
        this.sobra -= P
        for (const fato of passoKart(this.p, e, this.mira, this.freia, P, r - this.sobra, this.rival, this.manchas)) this.fato(fato, t)
        if (e.d >= this.p.total) { this.chegada(); this.sobra = 0; break }
      }
      this.avanco(Math.floor((e.d / this.p.total) * 12) / 12)
      const v = Math.floor(e.d / this.p.volta); if (v > this.volta && v < VOLTAS) { this.volta = v; this.grita('Última volta!', true); som('passa') }
      motor(e.v / VMAX, e.turbo > 0)
    } else { this.sobra = 0; if (this.meuFim != null) { e.d += e.v * dt; e.v *= Math.exp(-dt * 0.9); e.x *= Math.exp(-dt) } motor(r < 0 && r > -3.5 ? 0.12 + 0.1 * Math.abs(Math.sin(t / 260)) : null) }
    // roleta da caixa
    const so = this.sorteio
    if (so) {
      const n = Math.floor((t - so.t) / 90); if (n !== so.n && t - so.t < 800) { so.n = n; som('toque') }
      if (t - so.t > 850) { this.sorteio = null; if (AZAR[so.sai]) this.fato(sofre(e, so.sai)[0], t, true); else { e.item = so.sai; som('marca') } }
    }
    if (r > -2) this.manda(t, { d: +e.d.toFixed(1), x: +e.x.toFixed(2), v: +e.v.toFixed(1), s: +this.mira.toFixed(1), g: e.roda ? 1 : 0, b: e.turbo ? 1 : 0, e: e.escudo ? 1 : 0, t: +r.toFixed(3) })
    this.giroCeu += trechoEm(this.p, e.d).c * e.v * dt * 1.3
    this.desenha(t, dt)
  }
  // o que sai da caixa: quem está na frente tem mais azar
  sorteia() {
    const atras = this.rival.d - this.e.d, s = Math.random(), azar = atras > 15 ? 0.12 : atras < -15 ? 0.34 : 0.24
    if (s < azar) return Object.keys(AZAR)[Math.floor(Math.random() * 3)]
    const l = atras > 15 ? ['turbo', 'turbo', 'raio', 'tinta', 'escudo'] : atras < -15 ? ['oleo', 'oleo', 'escudo', 'tinta', 'turbo'] : ['turbo', 'oleo', 'raio', 'tinta', 'escudo']
    return l[Math.floor(Math.random() * l.length)]
  }
  fato(f, t) {
    const e = this.e, meio = this.meuX ?? this.W / 2, chao = this.H * 0.8, ruim = (frase) => { som('erro'); navigator.vibrate?.(60); if (frase) this.grita(frase, false, 900) }
    if (f === 'turbo') { som('lanca'); this.grita('Turbo!', true, 600) }
    if (f === 'derrapou') { som('lanca'); this.grita(e.turbo > 0.6 ? 'Super derrapagem!' : 'Boa derrapagem!', true, 700) }
    if (f === 'caixa' && !e.item && !this.sorteio) { this.sorteio = { t, sai: this.sorteia(), n: -1 }; this.estilhaca(meio, chao - 40, '#ffd166', 12) }
    if (f === 'ruim') { this.estilhaca(meio, chao - 40, '#c23b50', 14); const k = Object.keys(AZAR); return this.fato(sofre(e, k[Math.floor(Math.random() * k.length)])[0], t) }
    if (f === 'furado' || f === 'troca') ruim(AZAR[f])
    if (f === 'tinta') this.suja(AZAR.tinta)
    if (f === 'escudo') { som('peca'); this.grita('O escudo segurou', true, 800) }
    if (f === 'cone') { ruim(); this.estilhaca(meio, chao, '#ff8a3c', 14); this.bateuEm = t }
    if (f === 'oleo') ruim('Escorregou!')
    if (f === 'gelo') { som('agua'); this.grita('Gelo!', false, 700) }
    if (f === 'bicho') { ruim(BICHO[this.f.fase % 3]); this.estilhaca(meio, chao, '#fff', 12); this.bateuEm = t }
    if (f === 'raio') { this.clarao = t; ruim('Tomou um raio!'); som('fogo') }
    if (f === 'muro') { som('crava'); ruim('Bateu no muro!'); this.estilhaca(meio + Math.sign(e.x) * 30, chao - 20, '#ffd166', 22, 330); this.bateuEm = t }
    if (f === 'encosta') { som('peca'); this.estilhaca(meio + Math.sign(this.rival.x - e.x) * 40, chao, '#ffe08a', 7) }
  }

  pintaFundo() {
    const { W, H, tema } = this, fase = this.f.fase % 3, novo = (w, h) => { const o = document.createElement('canvas'); o.width = w; o.height = h; return [o, o.getContext('2d')] }
    const [o, g] = novo(this.cv.width, this.cv.height); g.scale(this.z, this.z)
    const c = g.createLinearGradient(0, 0, 0, H * 0.46); tema.ceu.forEach((k, n) => c.addColorStop(n / 2, k)); g.fillStyle = c; g.fillRect(0, 0, W, H)
    if (fase === 2) for (let k = 0; k < 70; k++) disco(g, (k * 83.7) % W, ((k * 47.3) % (H * 0.3)), k % 7 ? 0.8 : 1.5, 'rgb(255 255 255 / 0.8)')
    disco(g, W * 0.72, H * 0.14, Math.min(W, H) * 0.075, fase === 2 ? '#ffd9ec' : '#fff7d6')
    this.fundo = o
    // horizonte: repete dos dois lados e anda nas curvas
    const lw = 1200, lh = 200, [l, k] = novo(lw, lh)
    const linha = (alt, am, cor, a, b) => { k.fillStyle = cor; k.beginPath(); k.moveTo(0, lh); for (let x = 0; x <= lw; x += 6) k.lineTo(x, lh - alt - am * Math.sin((x / lw) * 6.283 * a) - am * 0.5 * Math.sin((x / lw) * 6.283 * b + 1)); k.lineTo(lw, lh); k.fill() }
    if (fase === 0) { k.fillStyle = tema.longe; k.fillRect(0, lh - 34, lw, 34); k.fillStyle = 'rgb(255 255 255 / 0.35)'; for (let n = 0; n < 40; n++) k.fillRect((n * 71) % lw, lh - 30 + ((n * 13) % 24), 26, 1.6); linha(20, 26, tema.longe2, 3, 5); k.clearRect(0, 0, 0, 0) }
    if (fase === 1) { for (let n = -1; n < 13; n++) { const m = (n + 12) % 12, x = n * 100 + 20, h = 90 + ((m * 37) % 70); caminho(k, [x - 85, lh, x, lh - h, x + 85, lh]); k.fillStyle = m % 2 ? tema.longe : tema.longe2; k.fill(); caminho(k, [x - 26, lh - h * 0.7, x, lh - h, x + 26, lh - h * 0.7, x + 9, lh - h * 0.76, x, lh - h * 0.68, x - 10, lh - h * 0.77]); k.fillStyle = '#fff'; k.fill() } }
    if (fase === 2) for (let n = 0; n < 48; n++) { const x = n * 25, h = 40 + ((n * 61) % 105); k.fillStyle = n % 3 ? tema.longe : tema.longe2; k.fillRect(x, lh - h, 26, h); for (let q = 0; q < h / 12; q++) for (let p = 0; p < 3; p++) if ((n * 7 + q * 5 + p * 3) % 4 === 0) { k.fillStyle = ['#ffd166', '#ff7ab8', '#6fe3e1'][(n + q) % 3]; k.fillRect(x + 4 + p * 7, lh - h + 5 + q * 12, 4, 5) } }
    this.longe = l
    this.beira = [0, 1, 2].map((q) => this.enfeite(fase, q, novo))
  }
  // o que fica na beira da pista, desenhado uma vez. 200 x 260, com o pé embaixo no meio
  enfeite(fase, q, novo) {
    const [o, g] = novo(200, 260)
    if (fase === 0 && q < 2) { // coqueiro
      g.lineCap = 'round'; g.strokeStyle = '#8a5a34'; g.lineWidth = 15; g.beginPath(); g.moveTo(96, 256); g.quadraticCurveTo(82, 160, 108, 82); g.stroke(); g.strokeStyle = '#a97444'; g.lineWidth = 6; g.stroke()
      for (let n = 0; n < 8; n++) { const a = (n / 8) * 6.283 + 0.3, x = 108 + Math.cos(a) * 88, y = 84 + Math.sin(a) * 40 + 26; g.fillStyle = n % 2 ? '#2f9458' : '#3fae68'; g.beginPath(); g.moveTo(108, 78); g.quadraticCurveTo(108 + Math.cos(a) * 52, 40 + Math.sin(a) * 30, x, y); g.quadraticCurveTo(108 + Math.cos(a) * 40, 74 + Math.sin(a) * 34, 108, 92); g.fill() }
      for (const [x, y] of [[100, 92], [115, 94], [107, 100]]) disco(g, x, y, 8, '#6b4023')
    } else if (fase === 0) { // guarda-sol
      g.strokeStyle = '#f4f1ea'; g.lineWidth = 7; g.beginPath(); g.moveTo(100, 256); g.lineTo(100, 130); g.stroke()
      for (let n = 0; n < 6; n++) { g.fillStyle = n % 2 ? '#f4f1ea' : '#e2504c'; g.beginPath(); g.moveTo(100, 108); g.arc(100, 184, 82, Math.PI + 0.4 + n * 0.39, Math.PI + 0.4 + (n + 1) * 0.39); g.fill() }
    } else if (fase === 1 && q < 2) { // pinheiro com neve
      g.fillStyle = '#6b4a30'; g.fillRect(90, 215, 20, 42)
      for (const [y, l, h] of [[225, 78, 95], [168, 62, 85], [112, 45, 84]]) { caminho(g, [100, y - h, 100 + l, y, 100 - l, y]); g.fillStyle = '#2d6a5a'; g.fill(); caminho(g, [100, y - h, 100 + l, y, 112, y]); g.fillStyle = '#3c8370'; g.fill(); caminho(g, [100, y - h, 100 + l * 0.55, y - h * 0.45, 100 + l * 0.2, y - h * 0.55, 100, y - h * 0.4, 100 - l * 0.2, y - h * 0.55, 100 - l * 0.55, y - h * 0.45]); g.fillStyle = '#fff'; g.fill() }
    } else if (fase === 1) { // boneco de neve
      disco(g, 100, 214, 44, '#fff'); disco(g, 100, 150, 32, '#fbfdff'); disco(g, 100, 102, 24, '#fff'); g.fillStyle = '#c23b50'; g.fillRect(72, 122, 56, 10); g.fillRect(116, 122, 11, 40); g.fillStyle = '#26232c'; g.fillRect(76, 80, 48, 7); g.fillRect(84, 52, 32, 30); disco(g, 92, 99, 3.4, '#26232c'); disco(g, 108, 99, 3.4, '#26232c'); caminho(g, [100, 104, 126, 109, 100, 111]); g.fillStyle = '#f08a3c'; g.fill()
    } else if (q === 0) { // poste de luz
      const h = g.createRadialGradient(140, 40, 3, 140, 40, 58); h.addColorStop(0, 'rgb(255 230 150 / 0.95)'); h.addColorStop(1, 'rgb(255 210 120 / 0)'); g.fillStyle = h; g.fillRect(80, 0, 120, 100)
      g.strokeStyle = '#7d7aa8'; g.lineWidth = 8; g.lineCap = 'round'; g.beginPath(); g.moveTo(90, 256); g.lineTo(90, 48); g.quadraticCurveTo(92, 26, 134, 30); g.stroke(); pilula(g, 122, 27, 36, 11, 5, '#fff3c4')
    } else { // prédio ou letreiro
      const w = q === 1 ? 120 : 150, h = q === 1 ? 250 : 150, x = 100 - w / 2, cor = q === 1 ? '#ff4f9a' : '#26d5d0'
      g.fillStyle = '#2a2550'; g.fillRect(x, 260 - h, w, h); g.fillStyle = '#383168'; g.fillRect(x, 260 - h, 16, h); g.strokeStyle = cor; g.lineWidth = 5; g.strokeRect(x + 3, 263 - h, w - 6, h)
      if (q === 1) for (let a = 0; a < 9; a++) for (let b = 0; b < 4; b++) { g.fillStyle = (a * 3 + b * 5) % 4 ? '#ffd166' : '#4a4280'; g.fillRect(x + 26 + b * 22, 28 + a * 25, 12, 14) }
      else { g.fillStyle = cor; g.font = 'italic 700 44px Georgia, serif'; g.textAlign = 'center'; g.fillText('Valendo', 104, 172, 128); g.fillStyle = '#ffd166'; g.fillRect(x + 20, 200, w - 40, 6) }
    }
    return o
  }
  kart(j, x, y, w, vira, gira, turbo, t, fuma, anda) { carro(this.g, x, y, w, j === this.eu ? AZUL : corDele(), this.visuais?.[j], { vira, gira, turbo, t, fuma, anda }) }
  desenha(t, dt) {
    if (!this.fundo) this.pintaFundo()
    const g = this.g, { W, H, tema, p } = this, fase = this.f.fase % 3, N = p.segs.length, r = Math.max(0, this.relogio)
    // posição entre um passo e outro da conta: sem isso o kart anda aos soquinhos
    const q0 = this.e, liso = this.sobra || 0, e = { ...q0, d: q0.d + q0.v * liso, x: limita(q0.x + ((q0.vx - trechoEm(p, q0.d).c * q0.v * q0.v * JOGA) * liso) / LARGO, -MURO, MURO) }
    const abre = e.turbo ? 0.9 : 1; this.foco = (this.foco || 1) + (abre - (this.foco || 1)) * (1 - Math.exp(-dt * 3.5))
    const F = Math.min(W * 0.78, H * 0.64) * this.foco, hz = H * 0.36
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fundo, 0, 0)
    const q = t - (this.bateuEm || -1e9), tr = q < 200 ? Math.sin(q / 200 * Math.PI) * 5 : 0; g.setTransform(this.z, 0, 0, this.z, 0, tr * this.z)
    const cam = e.d - ATRAS, hKart = alturaEm(p, e.d)
    this.olhoH = this.olhoH == null ? hKart : this.olhoH + (hKart - this.olhoH) * (1 - Math.exp(-dt * 12))
    const olho = this.olhoH + ALTO, camX = e.x * LARGO * 0.8
    // o horizonte sobe e desce com a ladeira
    const incl = (alturaEm(p, e.d + 30) - hKart) / 30; this.incl = (this.incl || 0) + (incl - (this.incl || 0)) * (1 - Math.exp(-dt * 4))
    const lh = H * 0.24, lw = lh * 6, hy = hz + this.incl * H * 0.12 + 3, off = (((this.giroCeu * 9) % lw) + lw) % lw
    for (let x = -off; x < W; x += lw) g.drawImage(this.longe, x, hy - lh, lw, lh)
    g.fillStyle = tema.chao[0]; g.fillRect(0, hy - 1, W, H - hy + 2)
    // projeta os trechos à frente
    const b0 = Math.floor(cam / SEG), frac = cam / SEG - b0, em = (k) => ((k % N) + N) % N, P = []
    // o desenho da curva parte exatamente de onde a câmera está dentro do trecho; se partisse do começo dele, a
    // pista inteira daria um tranco a cada 5 metros
    const c0 = p.segs[em(b0)].c
    let x = (c0 * frac * frac) / 2, dx = 0
    for (let n = 0; n <= VISAO; n++) {
      const z = Math.max(0.35, (n - frac) * SEG), alt = p.segs[em(b0 + n - 1)].h, esc = F / z
      P.push({ x: W / 2 + (x - camX) * esc, y: Math.round((hz + (olho - alt) * esc) * this.z) / this.z, e: esc, cx: x, z })
      if (n === 0) { x = (c0 * (1 - frac) ** 2) / 2; dx = c0 * (1 - frac) }
      else { const c = p.segs[em(b0 + n)].c; x += dx + c / 2; dx += c }
    }
    const lugar = (n, fr, lx) => { const a = P[n], b = P[n + 1], z = mistura(n - frac, n + 1 - frac, fr) * SEG; if (z < 1.2) return null; const esc = F / z, alt = mistura(p.segs[em(b0 + n - 1)].h, p.segs[em(b0 + n)].h, fr); return { x: W / 2 + (mistura(a.cx, b.cx, fr) + lx * LARGO - camX) * esc, y: hz + (olho - alt) * esc, e: esc } }
    // coisas soltas na pista, separadas por trecho
    const soltos = new Map(), poe = (d, o) => { const n = Math.floor(d / SEG) - b0; if (n >= 0 && n < VISAO) { if (!soltos.has(n)) soltos.set(n, []); soltos.get(n).push({ ...o, n, fr: d / SEG - Math.floor(d / SEG) }) } }
    for (const o of p.coisas) if (o.d > cam && o.d < cam + VISAO * SEG) poe(o.d, { que: o.que, x: lugarDe(o, r), o })
    for (const m of this.manchas) if (!m.usada) poe(m.d, { que: 'oleo', x: m.x })
    const ri = this.rival; let dif = ri.d - e.d; if (dif > p.volta / 2) dif -= p.volta; if (dif < -p.volta / 2) dif += p.volta
    if (dif > 0) poe(e.d + dif, { que: 'rival', x: ri.x })
    // do fundo pra frente
    for (let n = VISAO - 1; n >= 0; n--) {
      const a = P[n], b = P[n + 1], k = em(b0 + n), par = k % 2, y1 = a.y, y2 = b.y
      if (y1 > y2 - 0.5) {
        const l1 = LARGO * a.e, l2 = LARGO * b.e, B1 = Math.min(y1, H + 400)
        g.fillStyle = tema.chao[par]; g.fillRect(0, y2, W, B1 - y2 + 1)
        const faixa = (u, v, cor) => { g.fillStyle = cor; g.beginPath(); g.moveTo(a.x + u * l1, y1 + 1); g.lineTo(a.x + v * l1, y1 + 1); g.lineTo(b.x + v * l2, y2); g.lineTo(b.x + u * l2, y2); g.fill() }
        faixa(-1.12, 1.12, tema.zebra[par]); faixa(-1, 1, tema.asfalto[par])
        faixa(-0.965, -0.94, tema.linha); faixa(0.94, 0.965, tema.linha)
        if (par) for (const l of [-0.33, 0.33]) faixa(l - 0.014, l + 0.014, tema.linha)
        if (n < 14 && k % 5 < 2) { const m = Math.sin(k * 7.3) * 0.7; faixa(m - 0.03, m + 0.03, 'rgb(0 0 0 / 0.09)'); faixa(m + 0.16, m + 0.22, 'rgb(0 0 0 / 0.09)') } // marcas de pneu
        if (k < 2) for (let c = 0; c < 10; c++) faixa(-1 + c * 0.2, -0.8 + c * 0.2, (c + k) % 2 ? '#f4f1ea' : '#1d1a24') // largada
        if (n > VISAO * 0.45) { g.fillStyle = `rgb(${tema.nevoa} / ${((n / VISAO - 0.45) / 0.55) * 0.6})`; g.fillRect(0, y2, W, B1 - y2) }
      }
      this.muro(a, b, k, par)
      const c = p.segs[k].c
      if (Math.abs(c) > FECHADA * 0.75 && k % 2 === 0 && a.z > 4) this.placa(a, -Math.sign(c), t) // seta na parte de fora da curva
      if (k === 2 && a.e < 200) this.portico(a, t)
      const beira = p.segs[k].beira
      if (beira && a.z > 2.5) { g.globalAlpha = Math.min(1, (a.z - 2.5) / 3) * (n > VISAO * 0.8 ? (VISAO - n) / (VISAO * 0.2) : 1); for (const o of beira) { const h = 6.2 * o.t * a.e * (o.q === 2 && fase < 2 ? 0.6 : 1), w = h * 0.77, ox = a.x + o.x * LARGO * a.e; if (ox + w > 0 && ox - w < W) { g.save(); g.translate(ox, a.y); if (o.x > 0) g.scale(-1, 1); if (fase === 2 && o.q === 2 && o.x > 0) g.scale(-1, 1); g.drawImage(this.beira[o.q], -w / 2, -h, w, h); g.restore() } } g.globalAlpha = 1 }
      for (const o of soltos.get(n) || []) { const c = lugar(o.n, o.fr, o.x); if (c) this.solto(o, c, t) }
    }
    // os karts
    const eu = this.pontoKart(P, frac, e.x, camX, F, hz, olho, hKart), fuma = Math.abs(e.x) > 1.02 && e.v > 5 ? ['#d9bd7c', '#ffffff', '#5a5490'][fase] : Math.abs(this.mira) > 0.9 && e.v > 38 ? 'rgb(230 230 240)' : null
    this.meuX = eu.x
    // na derrapagem o kart vai de lado e solta faísca
    const drift = e.carga > 0.25 ? Math.min(1, e.carga) * e.lado : 0; this.pende += (drift - this.pende) * (1 - Math.exp(-dt * 9))
    this.kart(this.eu, eu.x, eu.y, 1.95 * eu.e, (e.troca ? -this.mira : this.mira) + this.pende * 1.6, e.roda, e.turbo > 0, t, fuma, e.v > 6)
    if (e.carga > 0.4 && Math.random() < dt * 60) { const cor = e.carga > 1.7 ? '#ff8a2b' : e.carga > 0.95 ? '#ffe066' : '#7fd4ff'; for (const l of [-1, 1]) this.faiscas.push({ x: eu.x + l * eu.e * 0.8, y: eu.y - 3, vx: -e.lado * (60 + Math.random() * 160), vy: -60 - Math.random() * 150, cor, t: 0.35, s: 2.5 + Math.random() * 3 }) }
    if (e.escudo) { g.strokeStyle = `rgb(140 230 255 / ${0.7 + Math.sin(t / 150) * 0.2})`; g.lineWidth = 4; g.beginPath(); g.ellipse(eu.x, eu.y - 0.9 * eu.e, 1.35 * eu.e, 1.25 * eu.e, 0, 0, 7); g.stroke() }
    if (this.freia) for (const l of [-1, 1]) disco(g, eu.x + l * 0.62 * eu.e, eu.y - 0.72 * eu.e, 0.11 * eu.e, '#ff3344')
    if (dif <= 0 && dif > -3.4) { const z = ATRAS + dif, esc = F / z, xr = W / 2 + (P[1].cx + ri.x * LARGO - camX) * esc, yr = hz + (olho - alturaEm(p, e.d + dif)) * esc; g.save(); g.globalAlpha = limita((dif + 3.4) / 1.6, 0, 1); this.kart(xr, yr, 1.95 * esc, corDele(), ri.s || 0, ri.g, ri.b, t); g.restore() }
    this.riscos(t, e); this.desenhaFaiscas(dt)
    const cl = t - (this.clarao || -1e9); if (cl < 260) { g.fillStyle = `rgb(255 255 220 / ${0.8 * (1 - cl / 260)})`; g.fillRect(-10, 0, W + 20, H) }
    if (e.lento) this.raio(eu.x, eu.y - 90 * (eu.e / 50), t)
    this.desenhaTinta(t)
    this.painel(t, dif); this.contagem(t); this.desenhaGritos(t)
  }
  pontoKart(P, frac, x, camX, F, hz, olho, h) { const esc = F / ATRAS, n = Math.min(P.length - 2, Math.floor(ATRAS / SEG + frac)), k = ATRAS / SEG + frac - n; return { x: this.W / 2 + (mistura(P[n].cx, P[n + 1].cx, k) + x * LARGO - camX) * esc, y: hz + (olho - h) * esc, e: esc } }
  // mureta dos dois lados
  muro(a, b, k, par) {
    const g = this.g
    for (const l of [-1, 1]) {
      const m = l * (MURO + 0.2) * LARGO, x1 = a.x + m * a.e, x2 = b.x + m * b.e, h1 = 0.75 * a.e, h2 = 0.75 * b.e
      if ((x1 < -20 && x2 < -20) || (x1 > this.W + 20 && x2 > this.W + 20)) continue
      caminho(g, [x1, a.y + 1, x2, b.y, x2, b.y - h2, x1, a.y - h1]); g.fillStyle = this.tema.zebra[par]; g.fill()
      caminho(g, [x1, a.y - h1 * 0.45, x2, b.y - h2 * 0.45, x2, b.y, x1, a.y + 1]); g.fillStyle = 'rgb(20 16 40 / 0.22)'; g.fill()
      if (a.e > 6) { const w = l * 0.25; caminho(g, [x1, a.y - h1, x2, b.y - h2, x2 + w * b.e, b.y - h2, x1 + w * a.e, a.y - h1]); g.fillStyle = clareia(this.tema.zebra[par], 0.35); g.fill() }
    }
  }
  placa(a, l, t) {
    const g = this.g, e = a.e, x = a.x + l * (MURO + 0.34) * LARGO * e, w = 1.9 * e, h = 1.15 * e, y = a.y - 1.9 * e; if (w < 5 || x < -w || x > this.W + w) return
    g.fillStyle = '#3a3646'; g.fillRect(x - 0.07 * e, y, 0.14 * e, 1.9 * e); pilula(g, x - w / 2, y - h / 2, w, h, 0.1 * e, '#e2404c'); g.fillStyle = Math.sin(t / 110) > -0.3 ? '#fff' : '#ffd166'
    const s = -l; for (const k of [-0.24, 0.2]) { const c = x + k * w; caminho(g, [c - s * 0.13 * w, y - h * 0.34, c + s * 0.02 * w, y - h * 0.34, c + s * 0.17 * w, y, c + s * 0.02 * w, y + h * 0.34, c - s * 0.13 * w, y + h * 0.34, c + s * 0.02 * w, y]); g.fill() }
  }
  portico(a, t) {
    const g = this.g, w = LARGO * 1.2 * a.e, h = 5.2 * a.e, b = 1.1 * a.e, q = b / 2, n = Math.floor((w * 2) / q)
    for (const s of [-1, 1]) { g.fillStyle = '#e9e5f2'; g.fillRect(a.x + s * w - 0.15 * a.e, a.y - h, 0.3 * a.e, h) }
    g.fillStyle = '#1d1a24'; g.fillRect(a.x - w, a.y - h, w * 2, b); if (q > 1.2) { g.fillStyle = '#fff'; for (let k = 0; k <= n; k++) for (let l = 0; l < 2; l++) if ((k + l) % 2) g.fillRect(a.x - w + k * q, a.y - h + l * q, Math.min(q, w * 2 - k * q), q) }
  }
  solto(o, c, t) {
    const g = this.g, e = c.e
    if (o.que === 'turbo') { const w = 1.15 * e, h = 0.3 * e; caminho(g, [c.x - w, c.y + h, c.x + w, c.y + h, c.x + w * 0.86, c.y - h, c.x - w * 0.86, c.y - h]); g.fillStyle = '#ff9d2e'; g.fill(); g.fillStyle = Math.sin(t / 70) > 0 ? '#fff3b0' : '#ffd166'; for (const k of [-0.5, 0, 0.5]) { caminho(g, [c.x + (k - 0.17) * w, c.y + h * 0.8, c.x + k * w, c.y - h * 0.8, c.x + (k + 0.17) * w, c.y + h * 0.8, c.x + k * w, c.y + h * 0.1]); g.fill() } }
    if (o.que === 'gelo') { g.fillStyle = 'rgb(170 225 250 / 0.85)'; g.beginPath(); g.ellipse(c.x, c.y, 1.75 * e, 0.36 * e, 0, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.06 * e; g.beginPath(); g.moveTo(c.x - e, c.y - 0.08 * e); g.lineTo(c.x - 0.2 * e, c.y + 0.06 * e); g.moveTo(c.x + 0.2 * e, c.y - 0.14 * e); g.lineTo(c.x + 0.9 * e, c.y + 0.02 * e); g.stroke() }
    if (o.que === 'bicho') this.bicho(o, c, t)
    if (o.que === 'oleo') { g.fillStyle = 'rgb(18 12 34 / 0.88)'; g.beginPath(); g.ellipse(c.x, c.y, 1.25 * e, 0.24 * e, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(150 120 255 / 0.4)'; g.beginPath(); g.ellipse(c.x - 0.35 * e, c.y - 0.05 * e, 0.45 * e, 0.07 * e, 0, 0, 7); g.fill() }
    if (o.que === 'cone') { const w = 0.42 * e, h = 1.15 * e; pilula(g, c.x - w * 1.2, c.y - 0.1 * e, w * 2.4, 0.16 * e, 0.04 * e, '#c9531a'); caminho(g, [c.x - w * 0.8, c.y - 0.1 * e, c.x + w * 0.8, c.y - 0.1 * e, c.x + w * 0.16, c.y - h, c.x - w * 0.16, c.y - h]); g.fillStyle = '#ff7a2b'; g.fill(); caminho(g, [c.x - w * 0.55, c.y - h * 0.4, c.x + w * 0.55, c.y - h * 0.4, c.x + w * 0.37, c.y - h * 0.63, c.x - w * 0.37, c.y - h * 0.63]); g.fillStyle = '#fff'; g.fill() }
    if (o.que === 'caixa' || o.que === 'ruim') {
      const mau = o.que === 'ruim'
      const s = 0.62 * e, y = c.y - 1.15 * e + Math.sin(t / 260 + o.x * 4) * 0.12 * e, k = Math.cos(t / 420 + o.x) * 0.32
      g.fillStyle = 'rgb(10 8 24 / 0.25)'; g.beginPath(); g.ellipse(c.x, c.y, s * 0.9, s * 0.18, 0, 0, 7); g.fill()
      g.save(); g.translate(c.x, y); g.rotate(k * 0.4); g.globalAlpha = 0.92; caminho(g, [-s, -s, s * k, -s * 1.2, s * k, s * 0.9, -s, s]); g.fillStyle = mau ? '#d23a4a' : '#ffd166'; g.fill(); caminho(g, [s * k, -s * 1.2, s, -s, s, s, s * k, s * 0.9]); g.fillStyle = mau ? '#8f2233' : '#f29f3d'; g.fill(); g.globalAlpha = 1
      if (s > 6) { g.fillStyle = '#fff'; g.font = `700 ${s * 1.3}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(mau ? '!' : '?', 0, 0) } g.restore()
    }
    if (o.que === 'rival') { this.kart(3 - this.eu, c.x, c.y, 1.95 * e, this.rival.s || 0, this.rival.g, this.rival.b, t, null, true); this.etiqueta(this.nomes[1], c.x, c.y - 2.15 * e - 12, corDele()); if (t - (this.raioNele || -1e9) < 1600) this.raio(c.x, c.y - 2 * e, t) }
  }
  // atravessa a pista: caranguejo na praia, bola de neve na serra, táxi na cidade
  bicho(o, c, t) {
    const g = this.g, e = c.e, fase = this.f.fase % 3, vai = Math.cos(o.o.fase + this.relogio * o.o.w) >= 0 ? 1 : -1
    g.save(); g.translate(c.x, c.y); g.fillStyle = 'rgb(10 8 24 / 0.3)'; g.beginPath(); g.ellipse(0, 0, 0.95 * e, 0.16 * e, 0, 0, 7); g.fill()
    if (fase === 0) {
      const p = Math.sin(t / 60) * 0.08 * e; g.strokeStyle = '#c9402f'; g.lineWidth = 0.1 * e; g.lineCap = 'round'
      for (const l of [-1, 1]) { for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(l * 0.4 * e, -0.4 * e); g.lineTo(l * (0.75 + k * 0.1) * e, (-0.42 + k * 0.05) * e + (k % 2 ? p : -p)); g.lineTo(l * (0.85 + k * 0.1) * e, 0); g.stroke() } g.beginPath(); g.moveTo(l * 0.5 * e, -0.55 * e); g.lineTo(l * 0.85 * e, -0.95 * e + p); g.stroke(); disco(g, l * 0.9 * e, -1.1 * e + p, 0.22 * e, '#e8543f'); g.fillStyle = '#c9402f'; caminho(g, [l * 0.9 * e, -1.1 * e + p, l * 0.8 * e, -1.4 * e + p, l * 1.02 * e, -1.4 * e + p]); g.fill() }
      g.fillStyle = '#e8543f'; g.beginPath(); g.ellipse(0, -0.5 * e, 0.65 * e, 0.42 * e, 0, 0, 7); g.fill(); g.fillStyle = 'rgb(255 255 255 / 0.3)'; g.beginPath(); g.ellipse(-0.1 * e, -0.68 * e, 0.36 * e, 0.14 * e, 0, 0, 7); g.fill()
      for (const l of [-1, 1]) { disco(g, l * 0.22 * e, -0.98 * e, 0.15 * e, '#fff'); disco(g, l * 0.22 * e + vai * 0.05 * e, -0.98 * e, 0.07 * e, '#1d1a24') }
    } else if (fase === 1) {
      const R = 0.85 * e; g.translate(0, -R); const b = g.createRadialGradient(-R * 0.3, -R * 0.4, R * 0.1, 0, 0, R); b.addColorStop(0, '#fff'); b.addColorStop(1, '#a9c3e2'); disco(g, 0, 0, R, b); g.rotate(vai * t / 210); g.strokeStyle = 'rgb(110 145 190 / 0.6)'; g.lineWidth = 0.07 * e; for (const k of [0, 2.1, 4.2]) { g.beginPath(); g.arc(Math.cos(k) * R * 0.4, Math.sin(k) * R * 0.4, R * 0.28, k, k + 2); g.stroke() }
    } else {
      g.scale(vai, 1); pilula(g, -1.25 * e, -0.95 * e, 2.5 * e, 0.68 * e, 0.16 * e, '#ffc52e'); caminho(g, [-0.8 * e, -0.92 * e, -0.55 * e, -1.45 * e, 0.4 * e, -1.45 * e, 0.75 * e, -0.92 * e]); g.fillStyle = '#ffc52e'; g.fill(); caminho(g, [-0.62 * e, -0.95 * e, -0.45 * e, -1.35 * e, 0.32 * e, -1.35 * e, 0.58 * e, -0.95 * e]); g.fillStyle = '#26355c'; g.fill(); g.fillStyle = '#1d1a24'; for (let k = -6; k < 6; k++) if (k & 1) g.fillRect(k * 0.2 * e, -0.72 * e, 0.2 * e, 0.12 * e)
      pilula(g, -0.28 * e, -1.68 * e, 0.5 * e, 0.22 * e, 0.05 * e, '#fff3c4'); disco(g, 1.2 * e, -0.66 * e, 0.12 * e, '#fffbe0'); for (const x of [-0.7, 0.72]) { disco(g, x * e, -0.24 * e, 0.27 * e, '#17151d'); disco(g, x * e, -0.24 * e, 0.12 * e, '#9aa1b8') }
    }
    g.restore()
  }
  icone(q, x, y, k) {
    const g = this.g; g.fillStyle = '#fff'
    if (q === 'turbo') for (const d of [-0.5, 0.35]) { caminho(g, [x - k * 0.8, y + k * (d + 0.6), x, y + k * (d - 0.35), x + k * 0.8, y + k * (d + 0.6), x, y + k * (d + 0.2)]); g.fill() }
    if (q === 'raio') { caminho(g, [x + k * 0.3, y - k * 1.1, x - k * 0.7, y + k * 0.2, x - k * 0.05, y + k * 0.2, x - k * 0.3, y + k * 1.1, x + k * 0.7, y - k * 0.2, x + k * 0.05, y - k * 0.2]); g.fill() }
    if (q === 'oleo') { g.beginPath(); g.moveTo(x, y - k); g.quadraticCurveTo(x + k * 1.2, y + k * 0.4, x, y + k); g.quadraticCurveTo(x - k * 1.2, y + k * 0.4, x, y - k); g.fill() }
    if (q === 'escudo') { g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k * 0.85, y - k * 0.6); g.quadraticCurveTo(x + k * 0.8, y + k * 0.55, x, y + k); g.quadraticCurveTo(x - k * 0.8, y + k * 0.55, x - k * 0.85, y - k * 0.6); g.fill() }
    if (q === 'tinta') { g.beginPath(); for (let n = 0; n <= 40; n++) { const a = (n / 40) * 6.283, r = k * (0.72 + 0.26 * Math.sin(a * 6)); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) } g.fill() }
    if (q === 'azar') { g.font = `700 ${k * 2.1}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, y) }
  }
  raio(x, y, t) { const g = this.g; g.strokeStyle = Math.sin(t / 30) > 0 ? '#ffe66d' : '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 6, y - 40); g.lineTo(x + 6, y - 24); g.lineTo(x - 5, y - 18); g.lineTo(x + 5, y); g.stroke() }
  riscos(t, e) {
    this.forca = (this.forca || 0) + ((e.turbo ? 1 : e.vacuo ? 0.4 : 0) - (this.forca || 0)) * 0.12; const k = this.forca; if (k < 0.05) return
    const g = this.g, { W, H } = this; g.strokeStyle = `rgb(255 255 255 / ${0.55 * k})`; g.lineWidth = 2
    for (let n = 0; n < 22; n++) { const a = (n / 22) * 6.283 + 0.1, f = ((t / 230 + n * 0.37) % 1), r1 = Math.max(W, H) * (0.36 + f * 0.4), r2 = r1 + 46; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r1, H * 0.42 + Math.sin(a) * r1); g.lineTo(W / 2 + Math.cos(a) * r2, H * 0.42 + Math.sin(a) * r2); g.stroke() }
  }
  painel(t, dif) {
    const g = this.g, { W, H, e, p } = this, r = this.relogio, frente = e.d >= this.rival.d, baixo = H < 330
    // posição e volta
    g.textBaseline = 'middle'; g.textAlign = 'left'; pilula(g, 10, 24, 74, baixo ? 34 : 44, 12, frente ? '#f4c542' : 'rgb(20 18 40 / 0.62)'); g.fillStyle = frente ? '#231f20' : '#fff'; g.font = `italic 600 ${baixo ? 24 : 32}px Fraunces, Georgia, serif`; g.fillText(frente ? '1º' : '2º', 26, 24 + (baixo ? 18 : 23))
    g.textAlign = 'right'; pilula(g, W - 112, 24, 102, 28, 14, 'rgb(20 18 40 / 0.62)'); g.fillStyle = '#fff'; g.font = '600 14px "Instrument Sans", sans-serif'; g.fillText(`Volta ${limita(Math.floor(e.d / p.volta) + 1, 1, VOLTAS)} de ${VOLTAS}`, W - 23, 39)
    // caminho até a chegada, com os dois
    const x0 = 18, w = W - 36, em = (d) => x0 + w * limita(d / p.total, 0, 1); pilula(g, x0, 9, w, 5, 2.5, 'rgb(20 18 40 / 0.45)'); g.fillStyle = 'rgb(255 255 255 / 0.8)'; g.fillRect(x0 + w / 2 - 1, 6, 2, 11)
    disco(g, em(this.rival.d), 11.5, 6, corDele()); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); disco(g, em(e.d), 11.5, 7, AZUL); g.lineWidth = 2; g.stroke()
    // aviso de quem vem colado atrás
    if (dif < -2.6 && dif > -45 && r > 2) { const x = W / 2 + limita((this.rival.x - e.x) * W * 0.4, -W * 0.4, W * 0.4); g.globalAlpha = 1 + dif / 60; const y = H - (this.botao.r * 2 + 30); this.etiqueta(this.nomes[1], x, y, corDele(), 0.55 + 0.4 * (1 + dif / 45)) }
    const b = this.botao, so = this.sorteio, mostra = so ? ['turbo', 'raio', 'azar', 'oleo', 'tinta', 'escudo'][Math.floor((t - so.t) / 90) % 6] : e.item
    if (mostra) {
      const s = so ? 0.92 : 1 + Math.sin(t / 130) * 0.05; disco(g, b.x, b.y, b.r * s * 1.12, 'rgb(255 255 255 / 0.95)'); disco(g, b.x, b.y, b.r * s, COR_ITEM[mostra]); this.icone(mostra, b.x, b.y, b.r * 0.5)
      g.font = '600 12px "Instrument Sans", sans-serif'; g.textAlign = 'center'; const s2 = so ? 'Sorteando' : document.documentElement.classList.contains('pc') ? `${ITENS[mostra]}: espaço` : ITENS[mostra]; g.lineWidth = 3; g.strokeStyle = 'rgb(20 18 40 / 0.7)'; g.strokeText(s2, b.x, b.y - b.r - 12); g.fillStyle = '#fff'; g.fillText(s2, b.x, b.y - b.r - 12)
    }
    // curva fechada chegando
    const f1 = trechoEm(p, e.d + 28 + e.v * 0.7).c, f0 = trechoEm(p, e.d + 4).c
    if (Math.abs(f1) > FECHADA && Math.abs(f0) < FECHADA && r > 1 && this.meuFim == null) { const s = Math.sign(f1), x = W / 2, y = baixo ? 46 : 92, m = Math.sin(t / 80) * 3 * s; pilula(g, x - 34, y - 19, 68, 38, 19, '#e2404c'); g.fillStyle = '#fff'; for (const k of [-0.6, 0.6]) { const c = x + k * 17 + m; caminho(g, [c - s * 7, y - 9, c - s, y - 9, c + s * 7, y, c - s, y + 9, c - s * 7, y + 9, c + s, y]); g.fill() } }
    if (e.troca) this.etiqueta('Direção trocada', W / 2, H * 0.56, '#6a3fb5', 0.95)
    // comandos, até a pessoa pegar o jeito
    const pc = document.documentElement.classList.contains('pc'), some = limita(1 - (r - 3) / 1.5, 0, 1)
    if (some && this.f.fase === 0) { g.globalAlpha = some * 0.92; g.font = '600 14px "Instrument Sans", sans-serif'; g.textAlign = 'center'; if (pc) { const s = 'Setas viram, seta pra baixo freia, espaço usa o item', w2 = g.measureText(s).width + 26; pilula(g, W / 2 - w2 / 2, H - 46, w2, 32, 16, 'rgb(20 18 40 / 0.7)'); g.fillStyle = '#fff'; g.fillText(s, W / 2, H - 29) } else for (const l of [-1, 1]) { const x = W / 2 + l * W * 0.33, y = H * 0.7; disco(g, x, y, 27, 'rgb(20 18 40 / 0.55)'); g.fillStyle = '#fff'; caminho(g, [x + l * 13, y, x - l * 8, y - 12, x - l * 8, y + 12]); g.fill(); g.fillText('Segure', x, y + 42) } if (!pc) { const s = 'Os dois lados juntos freiam', w2 = g.measureText(s).width + 24; pilula(g, W / 2 - w2 / 2, H * 0.7 + 58, w2, 28, 14, 'rgb(20 18 40 / 0.6)'); g.fillStyle = '#fff'; g.fillText(s, W / 2, H * 0.7 + 73) } g.globalAlpha = 1 }
    if (Math.abs(e.x) > 1.04 && !e.roda && r > 1) { g.textAlign = 'center'; g.font = '600 13px "Instrument Sans", sans-serif'; pilula(g, W / 2 - 58, 66, 116, 26, 13, '#c23b50'); g.fillStyle = '#fff'; g.fillText('Volte pra pista', W / 2, 80) }
  }
}
