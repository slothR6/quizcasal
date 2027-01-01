// Praga na estufa: a turma cuida da estufa andando pelo mapa, e uma pessoa (a praga) murcha os outros sem ser vista.
// Cada rodada tem três fases: solta (andar), praga_reuniao (conversar e votar) e praga_saida (quem foi expulso).
// O que decide o jogo vira lance na fila única da partida (ver praga-mapa.js). A posição de cada um só passa pela transmissão direta.
import { som, nota } from '../som.js'
import { boneco } from '../boneco.js'
import { disco, limita, mistura, pilula } from '../aovivo.js'
import { bordas } from '../hud.js'
import { cor, esc, caraDe, juntos } from './base.js'
import { FAZER } from './praga-tarefas.js'
import { LARG, ALT, SALAS, MOVEIS, TAREFAS, QUADRO, VALVULAS, TOCAS, SINO, RODADAS, RECARGA, RECARGA_SABOTAGEM, GAS, lugar, salaDe, andar, ve, visao, nasce, mundo, vale, venceram, apurar } from './praga-mapa.js'
import './praga.css'

const PASSO = 3.5, VISTA = 5.4, VISTA_PRAGA = 6.6, NO_ESCURO = 2.1, ALCANCE = 1.45, PERTO = 1.25
const TAU = Math.PI * 2
const perto = (p, q, d) => Math.hypot(p.x - q.x, p.y - q.y) < d
const ehPraga = (c, j = c.eu) => c.st.inicio.jogo.conteudo.pragas.includes(j)
const sorteio = (l) => l[Math.floor(Math.random() * l.length)]

// ------------------------------------------------------------ o desenho do mapa, feito uma vez só
let planta = null
function desenharPlanta(u) {
  const cv = document.createElement('canvas'); cv.width = Math.round(LARG * u); cv.height = Math.round(ALT * u)
  const g = cv.getContext('2d'); g.scale(u, u)
  const ret = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h) }
  const red = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = c; g.fill() }
  const bola = (x, y, r, c) => disco(g, x, y, r, c)
  ret(0, 0, LARG, ALT, '#12312a')
  for (let y = 0; y < ALT; y++) for (let x = 0; x < LARG; x++) {
    if (!lugar(x, y)) continue
    const s = SALAS.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)
    ret(x, y, 1.02, 1.02, s ? s.cor : '#9aa58d')
    if ((x + y) % 2) ret(x, y, 1.02, 1.02, 'rgb(255 255 255 / 0.09)')
    if ((x * 7 + y * 13) % 11 === 0) { g.globalAlpha = 0.18; bola(x + 0.3, y + 0.6, 0.07, '#1c3329'); bola(x + 0.6, y + 0.35, 0.05, '#1c3329'); g.globalAlpha = 1 }
  }
  // paredes de vidro: a face aparece embaixo de cada parede
  for (let y = 0; y < ALT; y++) for (let x = 0; x < LARG; x++) {
    if (lugar(x, y)) continue
    const viz = lugar(x, y + 1) || lugar(x, y - 1) || lugar(x + 1, y) || lugar(x - 1, y) || lugar(x + 1, y + 1) || lugar(x - 1, y + 1)
    if (viz) ret(x, y, 1.02, 1.02, '#1d4a3c')
    if (lugar(x, y + 1)) { ret(x, y + 0.35, 1.02, 0.67, '#6fa596'); ret(x, y + 0.35, 1.02, 0.08, '#d5ebe0'); ret(x + 0.47, y + 0.43, 0.06, 0.59, '#3f7565'); g.fillStyle = 'rgb(255 255 255 / 0.25)'; g.beginPath(); g.moveTo(x + 0.12, y + 0.95); g.lineTo(x + 0.3, y + 0.5); g.lineTo(x + 0.4, y + 0.5); g.lineTo(x + 0.22, y + 0.95); g.fill(); ret(x, y + 1, 1.02, 0.14, 'rgb(0 0 0 / 0.16)') }
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgb(20 45 36 / 0.3)'
  for (const s of SALAS) { g.font = `italic 600 ${s.nome.length > 9 ? 0.85 : 1}px Fraunces, Georgia, serif`; const y = { jardim: s.y + 1.1, deposito: s.y + 3.2, copa: s.y + 1, composto: s.y + 3.6, lab: s.y + 6.6 }[s.id] || s.y + s.h - 1.1; g.fillText(s.nome, s.x + s.w / 2, y) }
  // móveis
  for (const [t, x, y, w, h] of MOVEIS) {
    if (t !== 'sino' && t !== 'arvore' && t !== 'monte') red(x + 0.06, y + 0.2, w - 0.06, h - 0.1, 0.15, 'rgb(0 0 0 / 0.2)')
    if (t === 'canteiro' || t === 'flores') {
      red(x + 0.05, y + 0.05, w - 0.1, h - 0.1, 0.18, '#7a5236'); red(x + 0.18, y + 0.18, w - 0.36, h - 0.36, 0.12, '#4b3324')
      for (let b = 0.55; b < h - 0.2; b += 0.72) for (let a = 0.55; a < w - 0.2; a += 0.85) {
        bola(x + a - 0.13, y + b, 0.19, '#3f8a4b'); bola(x + a + 0.13, y + b, 0.19, '#58a75a'); bola(x + a, y + b - 0.15, 0.19, '#6cbb64')
        if (t === 'flores') { const c = ['#e58bb5', '#f5d0e2', '#b06bd0'][Math.round(a * 3 + b * 5) % 3]; for (let k = 0; k < 5; k++) bola(x + a + Math.cos(k * 1.257) * 0.13, y + b - 0.16 + Math.sin(k * 1.257) * 0.13, 0.1, c); bola(x + a, y + b - 0.16, 0.07, '#ffd166') }
      }
    }
    if (t === 'tanque') { bola(x + 1, y + 1.05, 0.95, '#2e5d70'); bola(x + 1, y + 0.95, 0.9, '#5d93a8'); bola(x + 1, y + 0.95, 0.68, '#3f9fc4'); g.globalAlpha = 0.5; bola(x + 0.75, y + 0.7, 0.18, '#fff'); g.globalAlpha = 1 }
    if (t === 'bancada' || t === 'mesa') { red(x + 0.04, y + 0.04, w - 0.08, h - 0.08, 0.14, t === 'mesa' ? '#a36f47' : '#e7e3ee'); red(x + 0.04, y + h - 0.3, w - 0.08, 0.26, 0.1, t === 'mesa' ? '#7e5233' : '#a49db5'); for (let k = 0; k < w - 0.5; k++) { const c = ['#c94b3b', '#2f74bd', '#e0a526', '#2f9560'][k % 4]; if (t === 'mesa') { bola(x + 0.6 + k, y + 0.75 + (k % 2) * 0.5, 0.24, '#fff'); bola(x + 0.6 + k, y + 0.75 + (k % 2) * 0.5, 0.15, '#e9dfcf') } else { red(x + 0.35 + k, y + 0.16, 0.26, 0.42, 0.08, c); ret(x + 0.42 + k, y + 0.06, 0.12, 0.14, '#fff') } } }
    if (t === 'caixa') for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) { red(x + a + 0.05, y + b + 0.05, 0.9, 0.9, 0.06, '#b98750'); g.strokeStyle = '#8a5f33'; g.lineWidth = 0.07; g.strokeRect(x + a + 0.13, y + b + 0.13, 0.74, 0.74); g.beginPath(); g.moveTo(x + a + 0.13, y + b + 0.13); g.lineTo(x + a + 0.87, y + b + 0.87); g.stroke() }
    if (t === 'gerador') { red(x + 0.05, y + 0.05, w - 0.1, h - 0.1, 0.2, '#51606b'); red(x + 0.25, y + 0.3, w - 0.5, 0.9, 0.1, '#2b353d'); g.fillStyle = '#ffd166'; g.beginPath(); g.moveTo(x + 1.1, y + 0.4); g.lineTo(x + 0.75, y + 0.82); g.lineTo(x + 0.98, y + 0.82); g.lineTo(x + 0.88, y + 1.14); g.lineTo(x + 1.25, y + 0.68); g.lineTo(x + 1.02, y + 0.68); g.fill(); for (let k = 0; k < 4; k++) ret(x + 0.3, y + 1.5 + k * 0.3, w - 0.6, 0.12, '#2b353d') }
    if (t === 'monte') { g.fillStyle = 'rgb(0 0 0 / 0.18)'; g.beginPath(); g.ellipse(x + w / 2, y + h * 0.7, w * 0.52, h * 0.36, 0, 0, TAU); g.fill(); g.fillStyle = '#5e432e'; g.beginPath(); g.ellipse(x + w / 2, y + h * 0.58, w * 0.48, h * 0.4, 0, 0, TAU); g.fill(); g.fillStyle = '#7a593d'; g.beginPath(); g.ellipse(x + w / 2, y + h * 0.45, w * 0.33, h * 0.25, 0, 0, TAU); g.fill(); bola(x + w * 0.35, y + h * 0.4, 0.09, '#c9a14a'); bola(x + w * 0.62, y + h * 0.55, 0.08, '#6cbb64') }
    if (t === 'arvore') { g.globalAlpha = 0.2; bola(x + 0.6, y + 0.75, 0.75, '#000'); g.globalAlpha = 1; bola(x + 0.5, y + 0.5, 0.78, '#2f7542'); bola(x + 0.3, y + 0.35, 0.45, '#43935a'); bola(x + 0.72, y + 0.3, 0.38, '#56a866'); bola(x + 0.5, y + 0.66, 0.33, '#3b8650') }
    if (t === 'sino') { g.globalAlpha = 0.2; bola(x + 1, y + 1.2, 1.05, '#000'); g.globalAlpha = 1; bola(x + 1, y + 1, 1.02, '#8f9d92'); bola(x + 1, y + 0.95, 0.9, '#c8d3c6'); g.fillStyle = '#b8481b'; g.beginPath(); g.moveTo(x + 0.5, y + 1.3); g.quadraticCurveTo(x + 0.66, y + 1.1, x + 0.66, y + 0.8); g.quadraticCurveTo(x + 0.7, y + 0.42, x + 1, y + 0.42); g.quadraticCurveTo(x + 1.3, y + 0.42, x + 1.34, y + 0.8); g.quadraticCurveTo(x + 1.34, y + 1.1, x + 1.5, y + 1.3); g.fill(); bola(x + 1, y + 1.4, 0.12, '#7a2c0e') }
  }
  for (const rede of TOCAS) for (const q of rede) { g.fillStyle = '#5a4330'; g.beginPath(); g.ellipse(q.x, q.y + 0.12, 0.52, 0.36, 0, 0, TAU); g.fill(); g.fillStyle = '#20150f'; g.beginPath(); g.ellipse(q.x, q.y + 0.1, 0.38, 0.25, 0, 0, TAU); g.fill() }
  for (const v of VALVULAS) { bola(v.x, v.y, 0.3, '#7b2330'); g.strokeStyle = '#f5d9d0'; g.lineWidth = 0.07; g.beginPath(); g.arc(v.x, v.y, 0.2, 0, TAU); g.moveTo(v.x - 0.2, v.y); g.lineTo(v.x + 0.2, v.y); g.moveTo(v.x, v.y - 0.2); g.lineTo(v.x, v.y + 0.2); g.stroke() }
  red(QUADRO.x - 0.3, QUADRO.y - 0.28, 0.6, 0.56, 0.06, '#39444c'); ret(QUADRO.x - 0.17, QUADRO.y - 0.16, 0.1, 0.32, '#ffd166'); ret(QUADRO.x + 0.07, QUADRO.y - 0.16, 0.1, 0.32, '#ffd166')
  for (const t of TAREFAS) for (const q of [t, t.ate].filter(Boolean)) { g.strokeStyle = 'rgb(255 255 255 / 0.6)'; g.lineWidth = 0.06; g.setLineDash([0.16, 0.12]); g.beginPath(); g.arc(q.x, q.y, 0.42, 0, TAU); g.stroke(); g.setLineDash([]) }
  return cv
}

// ------------------------------------------------------------ a cena
let cena = null // a que está na tela
const memoria = { id: '', pronto: 0, saco: false } // desta partida, neste aparelho: recarga da praga e o saco no ombro
class Cena {
  constructor(el, c) {
    this.el = el; this.cv = el.querySelector('canvas'); this.g = this.cv.getContext('2d')
    this.teclas = new Set(); this.rivais = new Map(); this.dedo = null; this.faz = null; this.toca = null; this.particulas = []
    this.i = c.i; this.nasceu = performance.now()
    const todos = c.st.inicio.slots; this.p = nasce(todos.indexOf(c.eu), todos.length)
    try { const g = JSON.parse(sessionStorage.getItem('praga:onde')); if (g?.id === c.st.inicio.id && g.i === c.i && lugar(g.x, g.y) === 1) this.p = { x: g.x, y: g.y } } catch {}
    this.saidas = []; this.frente = 1; this.costas = false
    if (memoria.id !== c.st.inicio.id) Object.assign(memoria, { id: c.st.inicio.id, saco: false })
    memoria.pronto = performance.now() + RECARGA * 620
    const ponto = (ev) => { const r = this.cv.getBoundingClientRect(); return { x: ev.clientX - r.left, y: ev.clientY - r.top } }
    this.cv.addEventListener('pointerdown', (ev) => { if (ev.button || this.dedo) return; ev.preventDefault(); const p = ponto(ev); this.dedo = { id: ev.pointerId, x: p.x, y: p.y, ax: p.x, ay: p.y }; try { this.cv.setPointerCapture(ev.pointerId) } catch {} })
    this.cv.addEventListener('pointermove', (ev) => { if (this.dedo?.id !== ev.pointerId) return; const p = ponto(ev), d = this.dedo; d.ax = p.x; d.ay = p.y; const dx = p.x - d.x, dy = p.y - d.y, l = Math.hypot(dx, dy); if (l > 62) { d.x = p.x - (dx / l) * 62; d.y = p.y - (dy / l) * 62 } })
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.cv.addEventListener(t, (ev) => { if (this.dedo?.id === ev.pointerId) this.dedo = null })
    let antes = performance.now()
    const quadro = () => { if (!this.cv.isConnected) { this.morreu = true; return } requestAnimationFrame(quadro); this.medir(); const t = performance.now(), dt = limita((t - antes) / 1000, 0, 0.1); antes = t; if (this.c && this.W && this.H) { this.anda(t, dt); this.desenha(t, dt) } }
    requestAnimationFrame(quadro)
  }
  medir() {
    const W = this.el.clientWidth, H = this.el.clientHeight, z = Math.min(2, devicePixelRatio || 1, Math.max(1, Math.sqrt(1.7e6 / (W * H || 1))))
    if (W === this.W && H === this.H) return
    this.W = W; this.H = H; this.z = z; this.cv.width = Math.round(W * z); this.cv.height = Math.round(H * z)
    this.u = limita(Math.min(W / 8.6, H / 9.5), 34, 84); this.margem = bordas()
    const q = Math.min(64, Math.ceil(this.u * z / 8) * 8); if (planta?.q !== q) planta = { q, cv: desenharPlanta(q) }
  }
  // relógio da rodada, igual pra todos, em ms
  get agora() { return performance.now() - this.t0 }
  recebe(c) {
    const t0 = performance.now() - c.passou * 1000
    this.t0 = this.t0 == null || Math.abs(t0 - this.t0) > 400 ? t0 : this.t0 + (t0 - this.t0) * 0.08
    const m = mundo(c.st), antes = this.m
    this.c = c; this.m = m; this.vivo = m.vivos.has(c.eu); this.praga = m.pragas.includes(c.eu)
    this.ritmo = Math.max(150, ((m.vivos.size * Math.max(2, c.quem.length)) / 70) * 1000)
    if (antes && antes.vivos.has(c.eu) && !this.vivo) this.murchei(m.por[c.eu])
    if (m.sab && !antes?.sab) { som(m.sab.t === 'gas' ? 'fogo' : 'afunda'); navigator.vibrate?.([60, 60, 60]) }
    if (antes?.sab && !m.sab && !m.fim) som('marca')
    for (const k of m.corpos) if (!antes?.corpos.some((x) => x.j === k.j)) this.rivais.delete(k.j)
  }
  murchei(por) { this.fecha(); this.sai(); this.clarao = performance.now(); som('derrota'); navigator.vibrate?.([80, 50, 160]); this.diz(por >= 0 && this.c.st.membros[por] ? `Você murchou. Foi ${this.c.nome(por)}!` : 'Você saiu da partida.', 4200) }
  diz(texto, dura = 2400) { this.recado = { texto, ate: performance.now() + dura } }

  // ---------- andar
  direcao() {
    if (this.faz || this.toca || this.mapaAberto) return [0, 0]
    let x = 0, y = 0
    if (this.dedo) { x = this.dedo.ax - this.dedo.x; y = this.dedo.ay - this.dedo.y; const l = Math.hypot(x, y); if (l < 9) return [0, 0]; const f = Math.min(1, l / 42); return [(x / l) * f, (y / l) * f] }
    const t = this.teclas; x = +(t.has('ArrowRight') || t.has('KeyD')) - +(t.has('ArrowLeft') || t.has('KeyA')); y = +(t.has('ArrowDown') || t.has('KeyS')) - +(t.has('ArrowUp') || t.has('KeyW'))
    const l = Math.hypot(x, y) || 1
    return [x / l, y / l]
  }
  anda(t, dt) {
    const parado = this.m.fim || this.m.chamada, [dx, dy] = parado ? [0, 0] : this.direcao(), v = PASSO * (this.vivo ? 1 : 1.35), a = { ...this.p }
    if (dx || dy) andar(this.p, dx * v * dt, dy * v * dt, !this.vivo)
    const foi = Math.hypot(this.p.x - a.x, this.p.y - a.y)
    this.andando = foi > 0.002; if (Math.abs(dx) > 0.15) this.frente = Math.sign(dx); if (dx || dy) this.costas = dy < -0.75
    this.ciclo = (this.ciclo || 0) + foi
    if (this.andando && (this.ciclo % 0.9) < foi) nota(36 + (Math.floor(this.ciclo) % 2) * 2, 0.035)
    // manda onde estou: pontos do caminho, todos de uma vez, no ritmo que o plano grátis aguenta
    if (!this.vivo) return
    const T = this.agora, oc = +!!this.toca, ult = this.ultimo
    const mudou = !ult || Math.hypot(ult.x - this.p.x, ult.y - this.p.y) > 0.02 || ult.o !== oc
    if (mudou && (!ult || T - ult.t > 110 || ult.o !== oc)) {
      if (ult && T - ult.t > 260) this.saidas.push([T - 100, ult.x, ult.y, ult.o]) // estava parado até agora há pouco
      this.saidas.push([T, this.p.x, this.p.y, oc]); this.ultimo = { t: T, ...this.p, o: oc }
    }
    if (!this.saidas.length && t - (this.mandou || 0) > 3500) this.saidas.push([T, this.p.x, this.p.y, oc])
    if (this.saidas.length && t - (this.mandou || 0) >= this.ritmo) {
      this.mandou = t
      this.c.transmitir('corrida', { i: this.i, j: this.c.eu, q: this.saidas.flatMap(([a, x, y, o]) => [Math.round(a), Math.round(x * 100), Math.round(y * 100), o]) })
      this.saidas = []
      try { sessionStorage.setItem('praga:onde', JSON.stringify({ id: this.c.st.inicio.id, i: this.i, x: this.p.x, y: this.p.y })) } catch {}
    }
  }
  chegou(m) {
    if (!Array.isArray(m.q)) return
    const l = this.rivais.get(m.j) || []
    for (let k = 0; k + 3 < m.q.length; k += 4) l.push({ t: m.q[k], x: m.q[k + 1] / 100, y: m.q[k + 2] / 100, o: m.q[k + 3] })
    l.sort((a, b) => a.t - b.t)
    this.rivais.set(m.j, l.slice(-60))
  }
  onde(j) { // onde o outro estava há um instante: assim o passo sai liso mesmo com os avisos espaçados
    const l = this.rivais.get(j), T = this.agora - this.ritmo - 160
    if (!l?.length) { const s = this.c.st.inicio.slots; return { ...nasce(s.indexOf(j), s.length), o: 0, anda: false } }
    let n = l.length - 1; while (n > 0 && l[n].t > T) n--
    const a = l[n], b = l[n + 1]
    if (!b || T <= a.t) return { ...a, anda: false }
    const k = limita((T - a.t) / (b.t - a.t || 1), 0, 1), d = Math.hypot(b.x - a.x, b.y - a.y)
    if (d > 2) return { ...(k < 1 ? a : b), anda: false } // passou por uma toca
    return { x: mistura(a.x, b.x, k), y: mistura(a.y, b.y, k), o: a.o, anda: d > 0.02, costas: b.y - a.y < -Math.abs(b.x - a.x) * 1.5 && d > 0.05, frente: b.x < a.x ? -1 : 1 }
  }
  get vista() { return !this.vivo ? 99 : this.praga ? VISTA_PRAGA : this.escuro }
  enxerga(q) { return !this.vivo || (perto(this.p, q, this.vista + 0.2) && ve(this.p.x, this.p.y, q.x, q.y)) }

  // ---------- o que dá pra fazer aqui
  minhas() { const f = this.m.feitas[this.c.eu]; return (this.m.lista[this.c.eu] || []).filter((n) => !f.has(n) && !(this.praga && this.fingi?.has(n))) }
  ponto(n) { const t = TAREFAS[n]; return t.ate && memoria.saco ? t.ate : t }
  opcoes() {
    const { m, p, c } = this, o = {}
    if (m.fim || m.chamada) return o
    if (this.vivo && m.sab) {
      if (m.sab.t === 'luz' && perto(p, QUADRO, PERTO)) o.usar = { tipo: 'quadro', nome: QUADRO.nome, feito: () => this.move({ k: 'arruma', p: 0 }) }
      if (m.sab.t === 'gas') VALVULAS.forEach((v, n) => { if (!m.sab.ok.includes(n) && perto(p, v, PERTO)) o.usar = { tipo: 'valvula', nome: v.nome, feito: () => this.move({ k: 'arruma', p: n }) } })
    }
    if (!o.usar) for (const n of this.minhas()) if (perto(p, this.ponto(n), PERTO)) { const t = TAREFAS[n]; o.usar = { tipo: t.tipo, nome: t.ate && memoria.saco ? 'Despejar a terra' : t.nome, segunda: !!t.ate && memoria.saco, feito: () => this.terminei(n) }; break }
    if (!o.usar && this.vivo && !m.sinos[c.eu] && m.sab?.t !== 'gas' && perto(p, SINO, 2.1)) o.usar = { sino: true, nome: 'Tocar o sino' }
    if (this.vivo) { const k = m.corpos.filter((k) => perto(p, k, 2.6) && this.enxerga(k))[0]; if (k) o.avisa = k }
    if (this.vivo && this.praga) {
      let melhor = null, dm = ALCANCE
      for (const j of m.vivos) if (!m.pragas.includes(j)) { const q = this.onde(j), d = Math.hypot(q.x - p.x, q.y - p.y); if (!q.o && d < dm && ve(p.x, p.y, q.x, q.y)) { dm = d; melhor = { j, x: q.x, y: q.y } } }
      o.alvo = melhor; o.recarga = Math.max(0, Math.ceil((memoria.pronto - performance.now()) / 1000))
      const r = TOCAS.find((l) => l.some((q) => perto(p, q, 0.9))); o.toca = r || null
    }
    if (this.praga) o.sabota = m.sab ? -1 : Math.max(0, Math.ceil((RECARGA_SABOTAGEM * 1000 - (c.agora() - m.livreEm)) / 1000))
    return o
  }
  move(x) { const { c } = this; if (!vale(mundo(c.de(this.i).st), c.eu, x, c.agora())) return false; c.mover(x); return true }
  terminei(n) {
    const t = TAREFAS[n]
    if (t.ate && !memoria.saco) { memoria.saco = true; return this.diz('Leve até a Compostagem') }
    if (t.ate) memoria.saco = false
    if (this.praga) { (this.fingi ||= new Set()).add(n); return this.diz('Fingiu direitinho') }
    const c = this.c.de(this.i), f = c.minha?.f || []
    if (mundo(c.st).chamada || mundo(c.st).fim) return
    c.gravar({ f: [...new Set([...f, n])] })
    if (!this.minhas().filter((k) => k !== n).length) this.diz('Você terminou suas tarefas!')
  }
  usar() {
    const u = this.opcoes().usar
    if (!u || this.faz || this.toca) return
    if (u.sino) { som('stop'); return this.move({ k: 'sino' }) }
    this.abre(u)
  }
  avisar() { const k = this.opcoes().avisa; if (k && !this.toca) { som('stop'); this.move({ k: 'avisa', corpo: k.j }) } }
  murchar() {
    const o = this.opcoes()
    if (!o.alvo || o.recarga || this.toca) return
    const { j, x, y } = o.alvo
    if (!this.move({ k: 'murcha', alvo: j, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100 })) return
    memoria.pronto = performance.now() + RECARGA * 1000; this.p.x = x; this.p.y = y
    if (lugar(x, y) !== 1) this.p = { ...nasce(0, 1) }
    som('crava'); navigator.vibrate?.(60); this.po(x, y)
  }
  po(x, y) { for (let k = 0; k < 16; k++) { const a = Math.random() * TAU, v = 0.8 + Math.random() * 2; this.particulas.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, t: 0.8, cor: sorteio(['#9a8a3c', '#6b5a2a', '#c2b35a']) }) } }
  sabotar(t) { if (this.opcoes().sabota === 0 && this.move({ k: 'sabota', t })) this.menu(false) }
  entra() {
    const r = this.opcoes().toca
    if (this.toca) return this.sai()
    if (!r) return
    const n = r.findIndex((q) => perto(this.p, q, 0.9)); this.toca = { r, n }; this.p = { ...r[n] }; som('estica'); this.po(this.p.x, this.p.y)
  }
  outraToca() { if (!this.toca) return; const t = this.toca; t.n = (t.n + 1) % t.r.length; this.p = { ...t.r[t.n] }; som('toque') }
  sai() { if (!this.toca) return; this.toca = null; som('estica'); this.po(this.p.x, this.p.y) }
  menu(sim) { const e = this.el.parentElement.parentElement.querySelector('.p-sabotagem'); if (e) e.hidden = !sim }
  mapa(sim = !this.mapaAberto) { this.mapaAberto = sim; const e = this.el.parentElement.parentElement.querySelector('.p-mapa'); e.hidden = !sim; if (sim) { this.fecha(); this.pintaMapa() } }

  // ---------- a janela da tarefa
  abre(u) {
    const j = this.el.parentElement.parentElement.querySelector('.p-janela'), [oque, monta] = FAZER[u.tipo]
    this.faz = u; this.menu(false); this.teclas.clear(); this.dedo = null
    j.innerHTML = `<div class="p-painel"><header><b>${u.nome}</b><span>${oque}</span><button class="bt-icone" data-rapido="fechar" aria-label="Fechar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header><div class="p-corpo"></div></div>`
    j.hidden = false
    const corpo = j.querySelector('.p-corpo')
    monta(corpo, () => {
      if (this.faz !== u || !corpo.isConnected) return
      som('certo'); navigator.vibrate?.(30); corpo.classList.add('pronto')
      setTimeout(() => { if (this.faz !== u) return; this.fecha(); u.feito() }, 420)
    }, u)
  }
  fecha() { this.faz = null; const j = this.el.parentElement?.parentElement?.querySelector('.p-janela'); if (j) { j.hidden = true; j.innerHTML = '' } }

  tecla(ev, desce) {
    const k = ev.code
    if (/^(Arrow|Key[WASD]$)/.test(k)) { desce ? this.teclas.add(k) : this.teclas.delete(k); if (desce && this.toca && !ev.repeat) this.outraToca(); return true }
    if (!desce || ev.repeat) return false
    if (k === 'Escape' && (this.faz || this.mapaAberto)) { this.fecha(); this.mapa(false); return true }
    if (this.faz) return false
    if (k === 'Space' || k === 'KeyE') { this.usar(); return true }
    if (k === 'KeyR') { this.avisar(); return true }
    if (k === 'KeyQ') { this.murchar(); return true }
    if (k === 'KeyF') { this.entra(); return true }
    if (k === 'KeyM' || k === 'Tab') { this.mapa(); return true }
    return false
  }

  // ---------- desenho
  desenha(t, dt) {
    const { g, W, H, u, z, p, m, c } = this, topo = this.margem.topo
    const alvo = m.sab?.t === 'luz' ? NO_ESCURO : VISTA; this.escuro = this.escuro == null ? alvo : mistura(this.escuro, alvo, 1 - Math.exp(-dt * 3))
    const cx = W / 2 - p.x * u, cy = (H + topo * 0.5) / 2 - p.y * u
    g.setTransform(z, 0, 0, z, 0, 0); g.fillStyle = '#0d241e'; g.fillRect(0, 0, W, H)
    g.drawImage(planta.cv, cx, cy, LARG * u, ALT * u)
    const X = (x) => cx + x * u, Y = (y) => cy + y * u
    // onde há tarefa minha, um brilho no chão
    const pulsa = 0.5 + 0.5 * Math.sin(t / 260), meus = this.minhas().map((n) => this.ponto(n)), urg = this.vivo ? this.urgentes() : []
    for (const q of meus) this.alvoNoChao(X(q.x), Y(q.y), pulsa, '#ffd166')
    for (const q of urg) this.alvoNoChao(X(q.x), Y(q.y), pulsa, '#ff6b5e')
    // quem aparece, de cima pra baixo
    const gente = []
    for (const k of m.corpos) if (this.enxerga(k)) gente.push({ y: k.y - 0.2, f: () => this.corpo(X(k.x), Y(k.y), k.j) })
    for (const j of m.vivos) if (j !== c.eu) { const q = this.onde(j); if (!q.o && !c.ausente(j) && this.enxerga(q)) gente.push({ y: q.y, f: () => this.pessoa(X(q.x), Y(q.y), j, q, t, 1) }) }
    if (!this.toca) gente.push({ y: p.y, f: () => this.pessoa(X(p.x), Y(p.y), c.eu, { anda: this.andando, costas: this.costas, frente: this.frente }, t, this.vivo ? 1 : 0.5) })
    gente.sort((a, b) => a.y - b.y).forEach((x) => x.f())
    this.particulas = this.particulas.filter((q) => (q.t -= dt) > 0)
    for (const q of this.particulas) { q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 5 * dt; g.globalAlpha = Math.min(1, q.t * 2); disco(g, X(q.x), Y(q.y), u * 0.07, q.cor) } g.globalAlpha = 1
    if (this.toca) { g.fillStyle = '#fff'; g.font = '600 13px "Instrument Sans", sans-serif'; g.textAlign = 'center'; disco(g, X(p.x) - 5, Y(p.y) + 2, 3, '#fff'); disco(g, X(p.x) + 5, Y(p.y) + 2, 3, '#fff') }
    // o escuro em volta do que se enxerga
    if (this.vivo) {
      // numa tela à parte, pela metade do tamanho: escurece tudo e apaga a parte que se vê, com a beirada macia
      const r = this.vista, v = visao(p.x, p.y, r), so = (this.sombra ||= document.createElement('canvas')), e = 0.5, L = Math.ceil(W * e), A = Math.ceil(H * e)
      if (so.width !== L || so.height !== A) { so.width = L; so.height = A }
      const s = so.getContext('2d'); s.setTransform(e, 0, 0, e, 0, 0); s.globalCompositeOperation = 'copy'; s.fillStyle = 'rgb(7 20 17 / 0.74)'; s.fillRect(0, 0, W, H); s.globalCompositeOperation = 'destination-out'
      const luz = s.createRadialGradient(X(p.x), Y(p.y), r * u * 0.5, X(p.x), Y(p.y), r * u); luz.addColorStop(0, '#000'); luz.addColorStop(1, 'rgb(0 0 0 / 0)')
      s.beginPath(); for (let k = 0; k < v.length; k += 2) k ? s.lineTo(X(v[k]), Y(v[k + 1])) : s.moveTo(X(v[0]), Y(v[1])); s.closePath(); s.fillStyle = luz; s.fill()
      g.drawImage(so, 0, 0, L / e, A / e)
    }
    if (m.sab?.t === 'gas') { g.fillStyle = `rgb(150 190 40 / ${0.1 + 0.1 * pulsa})`; g.fillRect(0, 0, W, H) }
    // setas na beirada pras tarefas e pros consertos
    for (const q of meus) this.seta(X(q.x), Y(q.y), '#ffd166', q)
    for (const q of urg) this.seta(X(q.x), Y(q.y), '#ff6b5e', q)
    if (this.dedo && !this.faz) { const d = this.dedo; g.globalAlpha = 0.35; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(d.x, d.y, 46, 0, TAU); g.stroke(); const l = Math.min(1, 46 / (Math.hypot(d.ax - d.x, d.ay - d.y) || 1)); disco(g, d.x + (d.ax - d.x) * l, d.y + (d.ay - d.y) * l, 22, '#fff'); g.globalAlpha = 1 }
    if (this.clarao && t - this.clarao < 900) { g.fillStyle = `rgb(160 40 30 / ${0.75 * (1 - (t - this.clarao) / 900)})`; g.fillRect(0, 0, W, H) }
    if (this.mapaAberto && t - (this.mapeou || 0) > 200) this.pintaMapa(t)
  }
  urgentes() { const s = this.m.sab; return !s ? [] : s.t === 'luz' ? [QUADRO] : VALVULAS.filter((_, n) => !s.ok.includes(n)) }
  alvoNoChao(x, y, k, c) { const { g, u } = this; g.globalAlpha = 0.35 + 0.35 * k; g.strokeStyle = c; g.lineWidth = u * 0.09; g.beginPath(); g.arc(x, y, u * (0.42 + 0.06 * k), 0, TAU); g.stroke(); g.globalAlpha = 0.18; disco(g, x, y, u * 0.42, c); g.globalAlpha = 1 }
  seta(x, y, c, q) {
    const { g, W, H, u, p } = this, mx = 26, t = this.margem.topo + 62, b = H - 150 - this.margem.base
    if (x > mx && x < W - mx && y > t && y < b) return
    const ox = W / 2, oy = (t + b) / 2, dx = x - ox, dy = y - oy, k = Math.min(dx ? (W / 2 - mx) / Math.abs(dx) : 9, dy ? (b - t) / 2 / Math.abs(dy) : 9), sx = ox + dx * k, sy = oy + dy * k, longe = Math.hypot(q.x - p.x, q.y - p.y)
    g.save(); g.translate(sx, sy); g.globalAlpha = limita(1.15 - longe / 34, 0.35, 0.95); disco(g, 0, 0, 13, 'rgb(7 20 17 / 0.75)'); g.rotate(Math.atan2(dy, dx)); g.fillStyle = c; g.beginPath(); g.moveTo(8, 0); g.lineTo(-4, -6); g.lineTo(-1.5, 0); g.lineTo(-4, 6); g.fill(); g.restore()
  }
  pessoa(x, y, j, { anda, costas, frente }, t, alfa) {
    const { g, u, c } = this, R = u * 0.37, pulo = anda ? Math.abs(Math.sin(t / 85)) * u * 0.09 : 0, parceiro = this.praga && this.m.pragas.includes(j)
    g.globalAlpha = 0.25 * alfa; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y + u * 0.3, R * 0.9, R * 0.35, 0, 0, TAU); g.fill()
    g.globalAlpha = alfa
    g.save(); g.translate(x, y - u * 0.12 - pulo); if (anda) g.rotate(Math.sin(t / 85) * 0.09); if (frente < 0) g.scale(-1, 1)
    boneco(g, 0, 0, R, c.visual(j), cor(j), { t, costas: !!costas, semPes: !this.vivo && j === c.eu }); g.restore()
    if (j === c.eu && memoria.saco) { g.fillStyle = '#a9783f'; g.beginPath(); g.ellipse(x - R * 0.8 * (frente || 1), y - u * 0.35 - pulo, u * 0.2, u * 0.27, 0.3, 0, TAU); g.fill() }
    const nome = c.st.membros[j]?.nome || ''
    g.font = `600 ${Math.round(limita(u * 0.25, 11, 17))}px "Instrument Sans", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'
    const w = Math.min(u * 2.6, g.measureText(nome).width) + 12, h = limita(u * 0.36, 16, 24), yy = y - u * 0.92 - pulo * 0.3
    pilula(g, x - w / 2, yy - h / 2, w, h, h / 2, parceiro ? '#7b2330' : cor(j)); g.fillStyle = '#fff'; g.fillText(nome, x, yy + 0.5, u * 2.6)
    g.globalAlpha = 1
  }
  corpo(x, y, j) {
    const { g, u, c } = this, R = u * 0.37
    g.fillStyle = 'rgb(60 50 20 / 0.45)'; g.beginPath(); g.ellipse(x, y + u * 0.12, R * 1.7, R * 0.8, 0, 0, TAU); g.fill()
    g.save(); g.translate(x, y); g.rotate(-1.5); g.globalAlpha = 0.9; boneco(g, 0, 0, R, c.visual(j), cor(j), { t: 0, tonto: true }); g.globalAlpha = 0.42; disco(g, 0, 0, R, '#5d5220'); g.restore()
    g.globalAlpha = 1; for (let k = 0; k < 3; k++) { const a = performance.now() / 420 + k * 2.1; disco(g, x + Math.cos(a) * R * 1.3, y - R * 0.9 + Math.sin(a * 1.7) * R * 0.35, 1.8, '#1c1a10') }
  }
  pintaMapa(t = performance.now()) {
    this.mapeou = t
    const cv = this.el.parentElement.parentElement.querySelector('.p-mapa canvas'); if (!cv) return
    const k = Math.min((this.W - 32) / LARG, (this.H - 190) / ALT, 26), z = Math.min(2, devicePixelRatio || 1), g = cv.getContext('2d')
    cv.width = LARG * k * z; cv.height = ALT * k * z; cv.style.width = `${LARG * k}px`; cv.style.height = `${ALT * k}px`; g.scale(z * k, z * k)
    g.drawImage(planta.cv, 0, 0, LARG, ALT); g.fillStyle = 'rgb(7 20 17 / 0.25)'; g.fillRect(0, 0, LARG, ALT)
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `600 ${Math.max(1.15, 11 / k)}px "Instrument Sans", sans-serif`
    g.strokeStyle = 'rgb(7 20 17 / 0.85)'; g.lineWidth = 0.3; g.lineJoin = 'round'; for (const s of SALAS) { g.strokeText(s.nome, s.x + s.w / 2, s.y + s.h / 2, s.w); g.fillText(s.nome, s.x + s.w / 2, s.y + s.h / 2, s.w) }
    const ponto = (q, c, r) => { disco(g, q.x, q.y, r + 0.18, '#0d241e'); disco(g, q.x, q.y, r, c) }
    for (const n of this.minhas()) ponto(this.ponto(n), '#ffd166', 0.55)
    if (this.vivo) for (const q of this.urgentes()) ponto(q, '#ff6b5e', 0.75)
    ponto(this.p, '#fff', 0.72); disco(g, this.p.x, this.p.y, 0.5, cor(this.c.eu))
  }
}
const cenas_ = new WeakMap()
const ativa = () => (cena?.cv.isConnected ? cena : null)
addEventListener('keydown', (ev) => { const s = ativa(); if (s && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.target.closest?.('input, textarea, dialog') && !(ev.code === 'Space' && ev.target.closest?.('button')) && s.tecla(ev, true)) ev.preventDefault() })
addEventListener('keyup', (ev) => ativa()?.tecla(ev, false))
addEventListener('blur', () => { const s = ativa(); if (s) { s.teclas.clear(); s.dedo = null } })

// ------------------------------------------------------------ fases
const ICONE = {
  usar: '<path d="M8 11V6a2 2 0 0 1 4 0v5M12 10V8a2 2 0 0 1 4 0v3M16 11a2 2 0 0 1 4 0v3c0 4-2 7-6 7-3 0-5-1-7-5l-3-4c-1-2 1-3 2-2l2 2"/>',
  avisar: '<path d="M4 10v4h4l7 5V5L8 10zM18 9c1 2 1 4 0 6M21 7c2 3 2 7 0 10"/>',
  murchar: '<path d="M12 21v-9M12 12C12 6 7 4 3 5c0 5 4 8 9 7zM12 15c0-5 4-7 8-6 1 4-3 7-8 6"/><path d="M5 20 19 4"/>',
  sabotar: '<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',
  toca: '<path d="M3 17c0-9 18-9 18 0zM8 17c0-4 8-4 8 0"/>',
  outra: '<path d="M4 12h14M13 6l6 6-6 6"/>',
  mapa: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
}
const botao = (id, nome) => `<button class="p-bt p-${id}" data-rapido="${id}" hidden><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE[id]}</svg><b></b><span>${nome}</span></button>`
const muda = (el, prop, v) => { if (el && el[prop] !== v) el[prop] = v }

const solta = {
  dur: 330, cheio: 'cena', semFita: true, semRelogio: true, semConversa: true, pausa: 1100,
  html: (c) => `<section class="tela mesa m-praga ${ehPraga(c) ? 'sou-praga' : ''}"><div class="folha"><div class="cena"><canvas></canvas></div></div>
    <div class="p-topo"><div class="p-barra"><i></i><span>Tarefas da turma</span></div><p class="p-sala"></p></div><p class="p-alerta" role="status" hidden></p><p class="p-recado" role="status" hidden></p>
    <button class="p-bt p-pequeno p-abremapa" data-rapido="mapa" aria-label="Mapa"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONE.mapa}</svg><span>Mapa</span></button>
    <div class="p-botoes">${botao('sabotar', 'Sabotar')}${botao('toca', 'Toca')}${botao('outra', 'Outra')}${botao('avisar', 'Avisar')}${botao('murchar', 'Murchar')}${botao('usar', 'Usar')}</div>
    <div class="p-sabotagem" hidden><p>Sabotar</p><button class="btn" data-rapido="luz">Apagar as luzes</button><button class="btn" data-rapido="gas">Soltar o gás</button></div>
    <div class="p-janela" hidden></div>
    <div class="p-mapa" hidden><canvas></canvas><p>Amarelo: suas tarefas</p><button class="btn" data-rapido="mapa">Fechar o mapa</button></div></section>`,
  pinta(c, main) {
    const el = main.querySelector('.cena')
    if (!el) return
    let s = cenas_.get(el); if (!s) cenas_.set(el, (s = new Cena(el, c)))
    cena = s; s.recebe(c)
    if (import.meta.env.MODE === 'teste') window.__cena = s
    const m = s.m, q = (x) => main.querySelector(x), o = s.opcoes()
    // quem sumiu da sala não pode travar a partida
    const chefe = Math.min(...c.quem), r = c.rasc
    if (!m.fim && !m.chamada && (chefe === c.eu || c.passou % 7 > 6)) {
      const vez = (k) => Date.now() - (r[k] || 0) > 2500 && (r[k] = Date.now())
      for (const j of m.todos) if (!m.fora.has(j) && c.ausente(j)) { r['f' + j] ||= Date.now(); if ((c.st.membros[j]?.saiu || Date.now() - r['f' + j] > 20000) && vez('c' + j)) s.move({ k: 'caiu', alvo: j }) } else delete r['f' + j]
      if (m.sab?.t === 'gas' && c.agora() - m.sab.em > GAS * 1000 && vez('gas')) s.move({ k: 'gas' })
    }
    q('.p-barra i').style.width = `${(m.total ? m.prontas / m.total : 0) * 100}%`
    muda(q('.p-sala'), 'textContent', salaDe(s.p.x, s.p.y))
    const falta = m.sab?.t === 'gas' ? Math.max(0, Math.ceil(GAS - (c.agora() - m.sab.em) / 1000)) : 0
    const alerta = !m.sab ? '' : m.sab.t === 'luz' ? 'Luz apagada! Conserte na Energia' : `Gás! Feche ${m.sab.ok.length ? 'a outra válvula' : 'as duas válvulas'}: ${falta}`
    muda(q('.p-alerta'), 'textContent', alerta); muda(q('.p-alerta'), 'hidden', !alerta)
    if (falta && falta !== s.faltou) { s.faltou = falta; som('tique') }
    const diz = m.chamada || m.fim ? '' : s.recado && performance.now() < s.recado.ate ? s.recado.texto : c.passou < 6 && m.rodada === 0 ? (s.praga ? 'Murche alguém sem ninguém ver' : 'Siga as setas até suas tarefas') : ''
    if (q('.p-recado').dataset.t !== diz) { q('.p-recado').dataset.t = diz; q('.p-recado').innerHTML = diz; q('.p-recado').hidden = !diz }
    // botões: só aparece o que dá pra fazer
    const bt = (id, ver, { off = false, nome, conta = '' } = {}) => { const b = q('.p-' + id); muda(b, 'hidden', !ver); if (!ver) return; muda(b, 'disabled', off); if (nome) muda(b.querySelector('span'), 'textContent', nome); muda(b.querySelector('b'), 'textContent', conta ? String(conta) : '') }
    const na = !!s.toca
    bt('usar', !na, { off: !o.usar, nome: o.usar?.nome || 'Usar' })
    bt('avisar', s.vivo && !na && !!o.avisa)
    bt('murchar', s.vivo && s.praga && !na, { off: !o.alvo || !!o.recarga, conta: o.recarga })
    bt('sabotar', s.praga && !na, { off: o.sabota !== 0, conta: o.sabota > 0 ? o.sabota : '' })
    bt('toca', s.vivo && s.praga && (na || !!o.toca), { nome: na ? 'Sair' : 'Entrar' })
    bt('outra', na)
    if (m.chamada && !s.parou) { s.parou = true; s.fecha(); s.mapa(false); s.menu(false); som('stop'); navigator.vibrate?.([50, 40, 90]); const a = q('.p-alerta'); a.hidden = false; a.textContent = ''; main.querySelector('.m-praga').insertAdjacentHTML('beforeend', `<div class="p-chamada"><b>${m.chamada.corpo != null ? 'Acharam alguém murcho!' : 'O sino tocou!'}</b></div>`) }
    if (m.fim && !s.parou) { s.parou = true; s.fecha(); s.mapa(false); s.menu(false) }
  },
  rapido(c, el) {
    const s = ativa(), a = el.dataset.rapido
    if (!s || s.m?.chamada) return
    if (a === 'usar') s.usar()
    if (a === 'avisar') s.avisar()
    if (a === 'murchar') s.murchar()
    if (a === 'sabotar') s.menu(!!document.querySelector('.p-sabotagem')?.hidden)
    if (a === 'luz' || a === 'gas') s.sabotar(a)
    if (a === 'toca') s.entra()
    if (a === 'outra') s.outraToca()
    if (a === 'mapa') s.mapa()
    if (a === 'fechar') s.fecha()
  },
  chegou(c, ev, m) { if (ev === 'corrida' && m.i === c.i && m.j !== c.eu) ativa()?.chegou(m) },
  vale: (c, j, x) => vale(mundo(c.st), j, x, c.agora()),
  acabou: (c) => { const m = mundo(c.st); return !!m.chamada || !!m.fim },
  pula: (f, st) => !!mundo(st).fim,
}

const papel = {
  dur: 12, semFita: true, semConversa: true,
  chave: (c) => `|${+!!c.minha}`,
  html(c) {
    const { pragas } = c.st.inicio.jogo.conteudo, sou = ehPraga(c), outras = pragas.filter((j) => j !== c.eu)
    return `<section class="tela p-papel"><p class="faixa"><b>Só você está vendo</b></p><div class="g-segredo ${sou ? 'impostor' : ''}"><small>Você é</small><b>${sou ? 'a praga' : 'uma muda'}</b></div>
      <p class="contexto">${sou ? `Murche os outros sem ninguém ver.${outras.length ? ` ${juntos(outras.map(c.nome))} também é praga.` : ''} Finja que trabalha.` : `Faça suas tarefas. ${pragas.length > 1 ? 'Há duas pragas' : 'Há uma praga'} entre vocês.`}</p>
      <div class="p-gente">${c.jog.map((j) => `<span style="--j:${cor(j)}">${caraDe(c, j)}</span>`).join('')}</div>
      <div class="pe"><button class="btn largo" data-acao="vi" ${c.minha ? 'disabled' : ''}>${c.minha ? 'Esperando a turma' : 'Entendi'}</button></div></section>`
  },
  toque(c, el) { if (el.dataset.acao === 'vi') { som('marca'); c.gravar({ ok: true }) } },
  completo: (c, j) => !!c.resp[j],
  // a pontuação da partida inteira sai daqui
  pontos(f, i, st) {
    const m = mundo(st), p = {}
    if (!m.fim) return p
    for (const j of m.todos) p[j] = (venceram(m).includes(j) ? 3 : 0) + (m.certos[j] || 0) + (m.murchou[j] || 0)
    return p
  },
}

// ---------- reunião
const FRASES = ['Vi a praga!', 'Eu estava fazendo tarefa', 'Estava com alguém', 'Quem estava perto?', 'Melhor pular']
const reuniao = {
  dur: 95, semFita: true, semConversa: true, pausa: 1300,
  html(c) {
    const m = mundo(c.st), k = m.chamada, vivo = m.vivos.has(c.eu)
    const titulo = !k ? 'Hora da reunião' : k.corpo != null ? `${c.nome(k.j)} achou ${c.nome(k.corpo)}` : `${c.nome(k.j)} tocou o sino`
    const novos = m.corpos.filter((x) => x.j !== k?.corpo).map((x) => c.nome(x.j))
    return `<section class="tela p-reuniao"><h1 class="pergunta menor">${titulo}</h1>${novos.length ? `<p class="contexto">${juntos(novos)} também ${novos.length > 1 ? 'murcharam' : 'murchou'}.</p>` : ''}
      <ul class="g-votar p-votar" data-urna></ul>
      <div class="p-papo"><ol data-papo aria-live="polite"></ol>${vivo ? `<div class="p-frases">${FRASES.map((t) => `<button type="button" data-acao="frase">${t}</button>`).join('')}</div><form data-envio="fala" data-quieto autocomplete="off"><input name="t" maxlength="90" enterkeyhint="send" placeholder="Falar com a turma" aria-label="Falar com a turma"><button class="btn">Enviar</button></form>` : `<p class="contexto">${c.espectador ? '' : 'Você murchou: dá pra ler, mas não falar nem votar.'}</p>`}</div>
      ${vivo ? '<div class="pe"><button class="btn fantasma" data-acao="escolher-voto" data-v="-1">Pular</button><button class="btn" data-acao="confirmar" disabled>Votar</button></div>' : ''}</section>`
  },
  pinta(c, main) {
    const m = mundo(c.st), urna = main.querySelector('[data-urna]'), papo = main.querySelector('[data-papo]'), vivo = m.vivos.has(c.eu), meu = c.minha?.v, pode = vivo && meu == null, sel = meu ?? c.rasc.v
    if (!urna) return
    const h = c.jog.map((j) => { const v = m.vivos.has(j); return `<li><button type="button" class="${sel === j ? 'on' : ''} ${v ? '' : 'murcho'}" data-acao="escolher-voto" data-v="${j}" style="--j:${cor(j)}" ${pode && v && j !== c.eu ? '' : 'disabled'}>${caraDe(c, j)}<b>${c.nome(j)}<small>${!v ? (m.fora.has(j) ? 'saiu' : m.por[j] === -1 ? 'expulso' : 'murchou') : c.resp[j]?.v != null ? 'já votou' : ehPraga(c) && m.pragas.includes(j) && j !== c.eu ? 'também é praga' : ''}</small></b></button></li>` }).join('')
    if (urna.dataset.h !== h) { urna.dataset.h = h; urna.innerHTML = h }
    const falas = c.jog.flatMap((j) => (c.resp[j]?.m || []).map(([t, x], n) => ({ j, t, x, n }))).sort((a, b) => a.t - b.t || a.j - b.j)
    const k = falas.map(({ j, x }) => `<li style="--j:${cor(j)}"><b>${c.nome(j)}</b> ${esc(x)}</li>`).join('')
    if (papo.dataset.h !== k) { if (falas.length && falas.at(-1).j !== c.eu && papo.dataset.h != null) som('mensagem'); papo.dataset.h = k; papo.innerHTML = k; papo.scrollTop = papo.scrollHeight }
    const b = main.querySelector('[data-acao=confirmar]'), p = main.querySelector('.pe [data-v]')
    if (b) { muda(b, 'disabled', !pode || sel == null); muda(b, 'textContent', meu != null ? 'Voto enviado' : sel == null ? 'Escolha alguém' : sel < 0 ? 'Confirmar: pular' : `Votar em ${c.st.membros[sel]?.nome}`); muda(p, 'disabled', !pode); p.classList.toggle('on', sel === -1) }
  },
  fala(c, t) { const m = c.minha?.m || []; if (!t || !mundo(c.st).vivos.has(c.eu) || m.length >= 25) return false; c.gravar({ ...(c.minha?.v != null ? { v: c.minha.v } : {}), m: [...m, [Math.round(c.agora()), t.slice(0, 90)]] }); return true },
  envio(c, t, form) { if (reuniao.fala(c, t)) form.querySelector('input').value = '' },
  toque(c, el) {
    const a = el.dataset.acao, m = mundo(c.st)
    if (!m.vivos.has(c.eu)) return
    if (a === 'frase') { if (Date.now() - (c.rasc.fq || 0) > 900) { c.rasc.fq = Date.now(); som('toque'); reuniao.fala(c, el.textContent) } return }
    if (c.minha?.v != null) return
    if (a === 'escolher-voto') { c.rasc.v = Number(el.dataset.v); som('marca'); reuniao.pinta(c, document.querySelector('main')) }
    if (a === 'confirmar' && c.rasc.v != null) { som('certo'); c.gravar({ m: c.minha?.m || [], v: c.rasc.v }) }
  },
  // esqueceu de confirmar: vale quem estava marcado
  ultima(c) { if (mundo(c.st).vivos.has(c.eu) && c.minha?.v == null && c.rasc.v != null) c.gravar({ m: c.minha?.m || [], v: c.rasc.v }) },
  completo: (c, j) => !mundo(c.st).vivos.has(j) || c.resp[j]?.v != null,
  pula: (f, st) => !!mundo(st).fim,
}
const saida = {
  dur: 8, semFita: true, semConversa: true, semRelogio: true, semPressa: true,
  html(c) {
    const m = mundo(c.st), r = c.de(c.i - 1).resp, antes = m.saiu?.vivosAntes || [], { n, sai } = apurar({ vivos: new Set(antes) }, r), pular = antes.filter((j) => r[j]?.v === -1)
    const quem = (v) => antes.filter((j) => r[j]?.v === v).map((j) => caraDe(c, j)).join('')
    const vivas = m.pragas.filter((j) => m.vivos.has(j)).length
    return `<section class="tela p-saida"><div class="p-foi" ${sai != null ? `style="--j:${cor(sai)}"` : ''}>${sai != null ? caraDe(c, sai) : ''}<h1 class="pergunta">${sai == null ? 'Ninguém saiu.' : `<em style="color:${cor(sai)}">${c.nome(sai)}</em> ${m.pragas.includes(sai) ? 'era a praga!' : 'não era a praga.'}`}</h1>${m.fim ? '' : `<p class="contexto">${vivas > 1 ? 'Ainda há duas pragas.' : 'Ainda há uma praga.'}</p>`}</div>
      <ul class="g-urnas">${Object.keys(n).map(Number).filter((v) => v >= 0).sort((a, b) => n[b] - n[a]).map((v) => `<li class="${v === sai ? 'topo' : ''}" style="--j:${cor(v)}">${caraDe(c, v)}<b>${c.nome(v)}</b><span>${quem(v)}</span></li>`).join('')}${pular.length ? `<li><b>Pularam</b><span>${quem(-1)}</span></li>` : ''}</ul></section>`
  },
  pula: (f, st) => !!mundo(st).fim,
}

export const pragas = { solta, praga_papel: papel, praga_reuniao: reuniao, praga_saida: saida }
export const fasesDaPraga = (c, add) => { add({ tipo: 'praga_papel' }); for (let r = 0; r < RODADAS; r++) { add({ tipo: 'solta', r }); add({ tipo: 'praga_reuniao', r }); add({ tipo: 'praga_saida', r }) } }
const COMO = { tarefas: 'Todas as tarefas foram feitas.', expulsa: 'A praga foi expulsa.', fugiu: 'A praga saiu da partida.', murcharam: 'Não sobrou muda pra contar.', gas: 'O gás tomou a estufa.', tempo: 'Ninguém descobriu a praga.' }
// o que a tela final e as vitórias da sala mostram: aqui quem ganha é um lado, não uma pessoa
export const fimDaPraga = {
  titulo: (c) => { const m = mundo(c.st); return m.fim?.lado === 'pragas' ? (m.pragas.length > 1 ? 'As pragas venceram' : 'A praga venceu') : 'As mudas venceram' },
  sub: (c) => { const m = mundo(c.st); return `${COMO[m.fim?.como] || ''} ${m.pragas.length > 1 ? 'As pragas eram' : 'A praga era'} <b>${juntos(m.pragas.map(c.nome))}</b>.` },
  venceram: (st) => venceram(mundo(st)),
}
