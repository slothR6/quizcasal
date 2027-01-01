// Subida na tela: torre em três cenários, obstáculos com espessura e o boneco dentro da bolha colorida.
import { som } from './som.js'
import { AoVivo, limita, mistura, AZUL, corDele, caminho, disco, pilula, clareia } from './aovivo.js'
import { mapaSubida, passoBola, renasce, corDaBolha, bateu, BOLA, PULO, NCORES, RAIO, giro, corNoAnel, DUPLO, TREM, TRENS, tremX, PISTOES, pistao, corPistao, CRUZ, prensa, laserLigado, LASERS, serraX, penduloAng } from './subida-mapa.js'
import { boneco } from './boneco.js'
import { forma, pedaco, item } from './visual.js'

export const testeSubida = { __passo: passoBola, __bateu: bateu, __corBolha: corDaBolha, __pulo: PULO }
// cada cor tem também um desenho, pra ninguém depender só da cor
const CORES = ['#ff4d86', '#ffc928', '#29b3f5', '#3fd08a'], DESENHO = ['coracao', 'estrela', 'raio', 'flor']
const TAU = Math.PI * 2
const TEMAS = [
  { ceu: ['#0d3b45', '#17606a', '#5fae95'], longe: '#1f6f6c', longe2: '#134c50', nuvem: '#a9dccb', torre: ['#143e3f', '#24605a', '#0c2c30'], piso: '#3d9a5f', placa: '#f1e6c8', luz: 'rgb(255 244 190 / 0.5)' },
  { ceu: ['#2a1c57', '#7a3a7f', '#e98f79'], longe: '#6a3575', longe2: '#472561', nuvem: '#ffd3c8', torre: ['#3a2566', '#5a3a86', '#28184a'], piso: '#e9c9d8', placa: '#ffe9d4', luz: 'rgb(255 210 150 / 0.55)' },
  { ceu: ['#05060f', '#111640', '#33246b'], longe: '#1b2052', longe2: '#141842', nuvem: '#4a4f9a', torre: ['#161a3e', '#262c62', '#0d1029'], piso: '#8f9bd4', placa: '#dfe6ff', luz: 'rgb(130 190 255 / 0.5)' },
]
const FUNDO = 0.8 // quanto a torre de trás encolhe: a distância dela

export class Subida extends AoVivo {
  comeca(p) {
    this.mapa = mapaSubida(this.f.semente, this.f.fase)
    this.tema = TEMAS[this.f.fase % 3]
    let piso = 0
    this.mapa.pisos.forEach((y, n) => { if ((p / 1000) * this.mapa.topo >= y - 0.5) piso = n })
    this.e = renasce(this.mapa, piso)
    if (this.meuFim != null) this.e.y = this.mapa.topo + BOLA
    this.salvo = p; this.olho = this.e.y + 2; this.pegou = new Set(); this.escudo = false; this.solido = 0; this.morto = 0; this.tinta = 0; this.rastro = []; this.quedas = 0; this.sobra = 0
    this.dele = []; this.fundo = null; this.acabou = false; this.trocou = -1e9
  }
  aperta() { this.pula() }
  tecla(c, desce, repete) { if (!['Space', 'ArrowUp', 'KeyW'].includes(c)) return false; if (desce && !repete) this.pula(); return true }
  pula() {
    if (this.relogio < 0 || this.morto > 0 || this.meuFim != null || this.parado || this.acabou) return
    this.e.v = PULO; this.pulou = performance.now(); som('toque')
  }
  chegou(m) {
    if (m.at === 'tinta') return this.suja('Tinta na tela!')
    if (m.y == null) return
    this.dele.push(m); if (this.dele.length > 12) this.dele.shift()
  }
  // onde o outro está agora: um pouquinho atrás no tempo, entre duas posições conhecidas
  posDele() {
    const l = this.dele, t = this.relogio - 0.18
    if (!l.length) return { y: ((this.a?.[this.outro]?.p || 0) / 1000) * this.mapa.topo + BOLA, c: 0 }
    let n = l.length - 1; while (n > 0 && l[n].t > t) n--
    const a = l[n], b = l[n + 1]
    if (!b) return { ...a, y: Math.max(BOLA, a.y + a.v * limita(t - a.t, 0, 0.12)) }
    return { ...a, y: mistura(a.y, b.y, limita((t - a.t) / (b.t - a.t || 1), 0, 1)) }
  }
  // altura pra desenhar: conta o pedacinho de tempo que ainda não virou passo, senão o boneco anda aos soquinhos
  get yLiso() { return this.e.v ? this.e.y + this.e.v * this.sobra : this.e.y }
  quadro(t, dt) {
    const e = this.e, r = this.relogio, vale = r >= 0 && this.meuFim == null && !this.parado && !this.acabou
    if (vale) {
      if (this.morto > 0) { this.morto -= dt; if (this.morto <= 0) { Object.assign(e, renasce(this.mapa, e.piso)); this.rastro = []; this.nasceu = t } }
      else {
        this.solido = Math.max(0, this.solido - dt)
        this.sobra += dt
        const P = 1 / 120
        while (this.sobra >= P) {
          this.sobra -= P
          const fato = passoBola(this.mapa, e, r - this.sobra, P)
          if (fato === 'estrela') { this.trocou = t; som('marca'); navigator.vibrate?.(12); this.estilhaca(this.W / 2, this.tela(e.y), CORES[corDaBolha(this.mapa, e)], 14, 200) }
          if (fato === 'piso') { this.avanco(this.mapa.pisos[e.piso] / this.mapa.topo); som('certo'); this.grita('Checkpoint', false, 800); this.brilhaPiso = { n: e.piso, t } }
          if (fato === 'topo') { this.chegada(); this.sobra = 0; break }
          if (fato === 'bateu' && !this.solido) {
            if (this.escudo) { this.escudo = false; this.solido = 1.1; e.v = Math.max(e.v, 3); som('peca'); this.grita('O escudo segurou', false, 800); break }
            this.morto = 0.6; this.quedas++; this.bateuEm = t; this.caiEm = { y: e.y, v: 5 }; som('erro'); navigator.vibrate?.(50)
            this.estilhaca(this.W / 2, this.tela(e.y), CORES[corDaBolha(this.mapa, e)], 26); this.sobra = 0; break
          }
        }
        for (const it of this.mapa.itens) if (!this.pegou.has(it) && Math.abs(it.y - e.y) < 0.75) {
          this.pegou.add(it); som('marca')
          if (it.tipo === 'tinta') { this.enviar({ i: this.i, j: this.eu, at: 'tinta' }); this.grita(`Tinta em ${this.nomes[1]}!`, true) } else { this.escudo = true; this.grita('Escudo!', true) }
        }
      }
    } else this.sobra = 0
    if (r > -1) this.manda(t, { y: +e.y.toFixed(2), v: +e.v.toFixed(1), t: +r.toFixed(3), m: this.morto > 0 ? 1 : 0, s: this.escudo ? 1 : 0, c: corDaBolha(this.mapa, e) })
    this.olho += (Math.max(this.yLiso + 2, this.mapa.pisos[e.piso] + 4) - this.olho) * (1 - Math.exp(-dt * 5))
    this.desenha(t, dt)
  }
  // tamanho de um metro na tela: longe o bastante pra ver o próximo obstáculo inteiro
  get u() { return Math.max(Math.min(this.H / 14.5, this.W / 8.6), Math.min(this.H / 11.5, 24)) }
  tela(y) { return this.H * 0.56 - (y - this.olho) * this.u }

  pintaFundo() {
    const folha = (w, h) => { const o = document.createElement('canvas'); o.width = Math.ceil(w); o.height = Math.ceil(h); return [o, o.getContext('2d')] }
    const { W, H, tema, z } = this, fase = this.f.fase % 3, u = this.u * FUNDO * z
    const [o, g] = folha(this.cv.width, this.cv.height); g.scale(z, z)
    const c = g.createLinearGradient(0, 0, 0, H); tema.ceu.forEach((k, n) => c.addColorStop(n / 2, k)); g.fillStyle = c; g.fillRect(0, 0, W, H)
    this.fundo = o
    // nuvem (ou nebulosa) pronta, repetida em várias distâncias
    const [n, k] = folha(300, 130); k.fillStyle = tema.nuvem; for (const [x, y, r] of [[70, 85, 38], [120, 62, 52], [180, 72, 45], [230, 90, 32]]) disco(k, x, y, r, tema.nuvem); k.fillRect(70, 88, 165, 34)
    k.globalCompositeOperation = 'source-atop'; const s = k.createLinearGradient(0, 20, 0, 125); s.addColorStop(0, 'rgb(255 255 255 / 0.3)'); s.addColorStop(1, 'rgb(20 16 70 / 0.35)'); k.fillStyle = s; k.fillRect(0, 0, 300, 130); this.nuvem = n
    // pedaço de 10 m da torre, que se repete pra cima
    const [T, q] = folha(6.4 * u, 10 * u); q.scale(u, u); this.torre = T
    const cil = q.createLinearGradient(0, 0, 6.4, 0); cil.addColorStop(0, tema.torre[2]); cil.addColorStop(0.32, tema.torre[1]); cil.addColorStop(0.6, tema.torre[0]); cil.addColorStop(1, tema.torre[2]); q.fillStyle = cil; q.fillRect(0, 0, 6.4, 10)
    const janela = (x, y, w, h, acesa) => { q.fillStyle = 'rgb(0 0 0 / 0.3)'; q.beginPath(); q.roundRect(x - w / 2 - 0.1, y - 0.1, w + 0.2, h + 0.2, [w, w, 0.1, 0.1]); q.fill(); q.fillStyle = acesa ? tema.luz : 'rgb(0 0 0 / 0.25)'; q.beginPath(); q.roundRect(x - w / 2, y, w, h, [w / 2, w / 2, 0, 0]); q.fill() }
    if (fase === 0) { // tronco gigante, com casinhas, cogumelos e cipó
      q.strokeStyle = 'rgb(0 0 0 / 0.17)'; q.lineWidth = 0.09; for (let x = 0.4; x < 6.4; x += 0.62) { q.beginPath(); q.moveTo(x, 0); q.bezierCurveTo(x + 0.35, 3, x - 0.4, 7, x, 10); q.stroke() }
      janela(1.5, 2, 0.9, 1.2, true); janela(4.9, 6.6, 0.8, 1.1, true)
      for (const [x, y, l] of [[0.5, 5, 1], [6, 1.6, -1], [5.7, 8.9, -1]]) for (let m = 0; m < 3; m++) { q.fillStyle = ['#c9604f', '#e0a24a', '#b9546d'][m]; q.globalAlpha = 0.6; q.beginPath(); q.ellipse(x + l * m * 0.12, y + m * 0.42, 0.62 - m * 0.1, 0.24, 0, Math.PI, 0); q.fill(); q.globalAlpha = 1 }
      q.strokeStyle = '#3f8f5e'; q.lineWidth = 0.13; q.beginPath(); q.moveTo(3.4, 0); q.bezierCurveTo(5.4, 3, 1.4, 6, 3.4, 10); q.stroke(); q.fillStyle = '#58ab6c'; for (let m = 0; m < 14; m++) { const y = m * 0.72, x = 3.4 + Math.sin(y * 0.63) * 0.92; q.beginPath(); q.ellipse(x + (m % 2 ? 0.26 : -0.26), y, 0.3, 0.15, m % 2 ? 0.5 : -0.5, 0, 7); q.fill() }
    } else if (fase === 1) { // castelo de tijolos, com janelas e bandeiras
      q.strokeStyle = 'rgb(20 8 50 / 0.28)'; q.lineWidth = 0.05; for (let y = 0; y < 10; y += 0.5) { q.beginPath(); q.moveTo(0, y); q.lineTo(6.4, y); q.stroke(); for (let x = (y * 2) % 2 ? 0.5 : 0; x < 6.4; x++) { q.beginPath(); q.moveTo(x, y); q.lineTo(x, y + 0.5); q.stroke() } }
      janela(1.6, 1.4, 0.9, 1.6, true); janela(4.8, 1.4, 0.9, 1.6, false); janela(3.2, 6.2, 1, 1.8, true)
      q.fillStyle = tema.torre[1]; q.fillRect(0, 4.3, 6.4, 0.4); q.fillStyle = 'rgb(255 255 255 / 0.1)'; q.fillRect(0, 4.3, 6.4, 0.1); for (const [x, co] of [[1.2, '#c94f7c'], [5.2, '#e0934a']]) { q.globalAlpha = 0.65; caminho(q, [x - 0.4, 4.7, x + 0.4, 4.7, x + 0.4, 6.4, x, 6, x - 0.4, 6.4]); q.fillStyle = co; q.fill(); q.globalAlpha = 1 }
    } else { // base espacial: painéis, treliça e luzes
      q.strokeStyle = 'rgb(140 160 255 / 0.16)'; q.lineWidth = 0.1; for (let y = 0; y < 10; y += 2.5) { q.strokeRect(0.25, y + 0.15, 5.9, 2.2); q.beginPath(); q.moveTo(0.25, y + 0.15); q.lineTo(6.15, y + 2.35); q.moveTo(6.15, y + 0.15); q.lineTo(0.25, y + 2.35); q.stroke() }
      for (const [x, y, co] of [[0.9, 1.2, '#ff4d86'], [5.5, 3.7, '#29b3f5'], [0.9, 6.2, '#3fd08a'], [5.5, 8.7, '#ffc928']]) { q.globalAlpha = 0.25; disco(q, x, y, 0.36, co); q.globalAlpha = 0.9; disco(q, x, y, 0.12, co); q.globalAlpha = 1 }
      q.fillStyle = 'rgb(130 190 255 / 0.16)'; q.beginPath(); q.arc(3.2, 5, 1.1, 0, 7); q.fill(); q.strokeStyle = 'rgb(180 210 255 / 0.4)'; q.stroke()
    }
    // enfeites que flutuam dos lados
    this.ilhas = [0, 1, 2].map((m) => { const [i, a] = folha(220, 260); this.ilha(a, fase, m); return i })
  }
  ilha(a, fase, m) {
    a.translate(110, 150); a.lineCap = 'round'
    if (fase === 2) {
      if (m === 0) { const g = a.createRadialGradient(-25, -25, 8, 0, 0, 72); g.addColorStop(0, '#9aa1d8'); g.addColorStop(1, '#343a72'); a.fillStyle = g; a.beginPath(); for (let k = 0; k < 11; k++) { const q = (k / 11) * TAU, r = 60 + ((k * 7) % 5) * 4; a.lineTo(Math.cos(q) * r, Math.sin(q) * r * 0.85) } a.closePath(); a.fill(); for (const [x, y, r] of [[-20, 5, 13], [25, -15, 9], [15, 25, 7]]) disco(a, x, y, r, 'rgb(20 20 60 / 0.35)') }
      if (m === 1) { for (const l of [-1, 1]) { pilula(a, l > 0 ? 26 : -96, -20, 70, 40, 4, '#3b6fd0'); a.strokeStyle = '#9cc4ff'; a.lineWidth = 2; for (let k = 1; k < 4; k++) { a.beginPath(); a.moveTo((l > 0 ? 26 : -96) + k * 17, -20); a.lineTo((l > 0 ? 26 : -96) + k * 17, 20); a.stroke() } } pilula(a, -24, -34, 48, 68, 10, '#dfe4f2'); disco(a, 0, -6, 13, '#27b2e6'); a.strokeStyle = '#dfe4f2'; a.lineWidth = 4; a.beginPath(); a.moveTo(0, -34); a.lineTo(0, -58); a.stroke(); disco(a, 0, -62, 7, '#ff5964') }
      if (m === 2) { caminho(a, [-20, 50, 20, 50, 0, 96]); a.fillStyle = '#ffb02e'; a.fill(); caminho(a, [-28, 14, -58, 56, -24, 46]); a.fillStyle = '#ff4d86'; a.fill(); caminho(a, [28, 14, 58, 56, 24, 46]); a.fill(); a.fillStyle = '#eef1fb'; a.beginPath(); a.moveTo(0, -96); a.bezierCurveTo(46, -50, 36, 20, 26, 50); a.lineTo(-26, 50); a.bezierCurveTo(-36, 20, -46, -50, 0, -96); a.fill(); disco(a, 0, -22, 17, '#33406f'); disco(a, 0, -22, 12, '#29b3f5') }
      return
    }
    if (m === 1) { // balão
      const co = fase ? ['#ff7f8f', '#ffd3a0'] : ['#e2664f', '#f6d58a']; for (let k = 4; k >= 0; k--) { a.fillStyle = co[k % 2]; a.beginPath(); a.ellipse(0, -60, 15 * k + 14, 80, 0, 0, 7); a.fill() }
      a.strokeStyle = '#5a3b2b'; a.lineWidth = 2; for (const l of [-1, 1]) { a.beginPath(); a.moveTo(l * 34, 2); a.lineTo(l * 14, 50); a.stroke() } pilula(a, -17, 48, 34, 26, 6, '#8a5a35'); return
    }
    // ilha flutuante
    caminho(a, [-86, 24, 86, 24, 48, 62, 14, 98, -10, 80, -52, 60]); a.fillStyle = fase ? '#5a3c74' : '#5b4433'; a.fill(); caminho(a, [-86, 24, 0, 24, -10, 80, -52, 60]); a.fillStyle = 'rgb(255 255 255 / 0.09)'; a.fill()
    a.fillStyle = fase ? '#e3b7cf' : '#58ab6c'; a.beginPath(); a.ellipse(0, 24, 88, 17, 0, 0, 7); a.fill()
    if (m === 0) { pilula(a, -7, -30, 14, 56, 5, '#6e4b33'); for (const [x, y, r] of [[-26, -40, 28], [24, -44, 30], [0, -70, 34]]) disco(a, x, y, r, fase ? '#d98bb0' : '#3c8d57'); disco(a, -10, -80, 14, 'rgb(255 255 255 / 0.18)') }
    else { pilula(a, -30, -30, 60, 54, 3, fase ? '#f4dfe6' : '#f2e2c2'); caminho(a, [-42, -28, 0, -72, 42, -28]); a.fillStyle = '#c4524d'; a.fill(); pilula(a, -9, -4, 18, 28, 6, '#6e4b33'); disco(a, 0, -40, 7, '#ffd98a') }
  }
  cenario(t) {
    const g = this.g, { W, H, tema, u } = this, fase = this.f.fase % 3
    if (fase === 2) {
      for (let k = 0; k < 90; k++) { const p = 0.03 + (k % 5) * 0.03, x = (Math.abs(Math.sin(k * 127.1)) * 4373) % W, y = ((((Math.abs(Math.sin(k * 311.7)) * 7919) % H) + this.olho * u * p) % H + H) % H; g.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t / 900 + k)); disco(g, x, y, k % 9 ? 1.1 : 2.1, '#fff') }
      g.globalAlpha = 1
      const px = W * 0.86, py = H * 0.2 + this.olho * u * 0.03, pr = Math.min(W, H) * 0.13
      const gr = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr); gr.addColorStop(0, '#ffb38a'); gr.addColorStop(1, '#8e2f6f'); disco(g, px, py, pr, gr)
      g.strokeStyle = 'rgb(255 220 190 / 0.6)'; g.lineWidth = pr * 0.12; g.beginPath(); g.ellipse(px, py, pr * 1.6, pr * 0.35, -0.35, 0, 7); g.stroke()
    } else { const x = W * (fase ? 0.14 : 0.86), y = H * 0.2 + this.olho * u * 0.03, R = Math.min(W, H) * 0.1; disco(g, x, y, R * 1.5, 'rgb(255 240 200 / 0.12)'); disco(g, x, y, R, fase ? '#ffd39a' : '#f4f0cf') }
    // morros lá embaixo, que vão ficando pra trás
    for (const [p, alt, cor, fr] of [[0.12, 0.26, tema.longe, 5], [0.2, 0.15, tema.longe2, 8]]) {
      const base = H * (1 - alt) + this.olho * u * p; if (base > H + 60) continue
      g.fillStyle = cor; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) g.lineTo(x, base + Math.sin((x / W) * fr + p * 30) * H * 0.045); g.lineTo(W, H); g.fill()
    }
    const nuvens = (de, ate) => { for (let k = de; k < ate; k++) {
      const p = 0.18 + (k % 3) * 0.16, alt = H + 260, w = (90 + (k % 3) * 60) * limita(W / 390, 1, 2), y = (((k * 211 + this.olho * u * p) % alt) + alt) % alt - 130, x = ((k * 173 + t * 0.006 * (1 + (k % 3))) % (W + w * 2)) - w
      g.globalAlpha = fase === 2 ? 0.25 : 0.16 + (k % 3) * 0.1; g.drawImage(this.nuvem, x, y, w, w * 0.43)
    } g.globalAlpha = 1 }
    nuvens(0, 6)
    // a torre fica atrás dos obstáculos e anda mais devagar que eles
    const v = u * FUNDO, L = 6.4 * v, A = 10 * v, vp = H * 0.56, y0 = vp + this.olho * v
    for (let n = Math.floor((y0 - H) / A); ; n++) { const y = Math.round(y0 - (n + 1) * A); if (y + A < 0) break; g.drawImage(this.torre, W / 2 - L / 2, y, L, Math.ceil(A) + 1) }
    g.fillStyle = 'rgb(0 0 0 / 0.18)'; g.fillRect(W / 2 - L / 2 - 5, 0, 5, H); g.fillRect(W / 2 + L / 2, 0, 5, H)
    // enfeites em várias distâncias, balançando
    for (let k = 0; k < 10; k++) {
      const l = k % 2 ? 1 : -1, p = 0.5 + ((k * 37) % 5) * 0.09, w = (1.7 + ((k * 3) % 4) * 0.5) * u * p * 1.5, passo = 9 * u, alt = 5 * passo, y = ((((k >> 1) * passo + (k % 2) * passo * 0.5 + this.olho * u * p) % alt) + alt) % alt - passo
      const larg = Math.max(3.5 * u, W / 2 - w * 0.4), x = W / 2 + l * (3.6 * u + ((k * 53) % 100) / 100 * Math.max(0, larg - 3.6 * u)); if (y > H + w) continue
      g.globalAlpha = 0.55 + p * 0.45; g.drawImage(this.ilhas[(k * 2 + (k >> 2)) % 3], x - w / 2, y + Math.sin(t / 900 + k) * 5, w, w * 1.18)
    }
    g.globalAlpha = 1; nuvens(6, 8)
  }
  // desenha a mesma forma várias vezes, encolhendo pro ponto de fuga: dá espessura e muda conforme a altura na tela
  grosso(cor, pinta, n = 7) {
    const g = this.g, vx = this.W / 2, vy = this.H * 0.5
    for (let k = n; k >= 0; k--) { const e = 1 - k * 0.0135; g.save(); g.translate(vx * (1 - e), vy * (1 - e)); g.scale(e, e); pinta(g, k ? clareia(cor, -0.5 + 0.03 * (n - k)) : cor, !k); g.restore() }
  }
  // as quatro cores de uma vez, camada por camada, pra uma não cobrir a outra
  grossoCores(pinta, n = 6) {
    const g = this.g, vx = this.W / 2, vy = this.H * 0.5
    for (let k = n; k >= 0; k--) { const e = 1 - k * 0.0135; g.save(); g.translate(vx * (1 - e), vy * (1 - e)); g.scale(e, e); for (let c = 0; c < NCORES; c++) pinta(g, c, (this.tons ||= CORES.map((q) => Array.from({ length: 8 }, (_, m) => (m ? clareia(q, -0.5 + 0.03 * (6 - m)) : q))))[c][k], !k); g.restore() }
  }
  // o que é da cor da bolha fica aceso; o resto escurece um pouco
  minha(c) { return c === corDaBolha(this.mapa, this.e) }
  simbolo(c, x, y, tam, gira = 0) { forma(this.g, DESENHO[c], x, y, tam, this.minha(c) ? '#fff' : 'rgb(255 255 255 / 0.55)', gira) }
  anel(x, y, R, g0, espelho = false, contas = false) {
    const g = this.g, u = this.u, q = TAU / NCORES, larg = 0.36 * u, ang = (a) => (espelho ? a : -a) // na tela o y cresce pra baixo
    g.strokeStyle = 'rgb(8 8 24 / 0.22)'; g.lineWidth = larg; g.beginPath(); g.arc(x, this.H * 0.5 + (y - this.H * 0.5) * 0.88 + 0.12 * u, R * u * 0.88, 0, 7); g.stroke()
    if (contas) {
      const N = 24
      this.grossoCores((g, c, cor, frente) => { for (let k = 0; k < N; k++) { const a = ((k + 0.5) / N) * TAU; if (Math.floor(a / q) !== c) continue; const px = x + Math.cos(ang(a + g0)) * R * u, py = y + Math.sin(ang(a + g0)) * R * u; disco(g, px, py, 0.27 * u, cor); if (frente) disco(g, px - 0.08 * u, py - 0.09 * u, 0.08 * u, 'rgb(255 255 255 / 0.7)') } }, 4)
    } else {
      this.grossoCores((g, c, cor, frente) => {
        const a = ang(g0 + c * q + 0.035), b = ang(g0 + (c + 1) * q - 0.035); g.lineCap = 'butt'; g.lineWidth = larg; g.strokeStyle = cor; g.beginPath(); g.arc(x, y, R * u, Math.min(a, b), Math.max(a, b)); g.stroke()
        if (frente) { g.strokeStyle = 'rgb(255 255 255 / 0.42)'; g.lineWidth = 0.06 * u; g.beginPath(); g.arc(x, y, (R + 0.09) * u, Math.min(a, b) + 0.04, Math.max(a, b) - 0.04); g.stroke() }
      })
      for (let c = 0; c < NCORES; c++) for (const k of [0.25, 0.75]) { const a = ang(g0 + (c + k) * q); this.simbolo(c, x + Math.cos(a) * R * u, y + Math.sin(a) * R * u, 0.3 * u) }
    }
  }
  capsula(c, x, y, w, h, gira = 0) { // bloco colorido com o desenho da cor no meio
    const u = this.u; this.grosso(CORES[c], (g, cor, frente) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x, y, w, h, Math.min(w, h) * 0.45); g.fill(); if (frente) { g.fillStyle = 'rgb(255 255 255 / 0.38)'; g.beginPath(); g.roundRect(x + 0.14 * u, y + 0.07 * u, w - 0.28 * u, 0.08 * u, 0.04 * u); g.fill() } }, 6)
    this.simbolo(c, x + w / 2, y + h / 2 + 0.02 * u, Math.min(w, h) * 0.62, gira)
  }
  brava(x, y, k, cor = '#201c28') { // carranca das armadilhas
    const g = this.g; for (const l of [-1, 1]) { disco(g, x + l * k * 0.42, y - k * 0.05, k * 0.26, '#fff'); disco(g, x + l * k * 0.36, y, k * 0.13, cor); g.strokeStyle = cor; g.lineWidth = k * 0.16; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + l * k * 0.76, y - k * 0.5); g.lineTo(x + l * k * 0.16, y - k * 0.24); g.stroke() }
    g.lineWidth = k * 0.13; g.beginPath(); g.arc(x, y + k * 0.62, k * 0.28, Math.PI * 1.15, Math.PI * 1.85); g.stroke()
  }
  obstaculo(o, r, t) {
    const g = this.g, u = this.u, x = this.W / 2, y = this.tela(o.y)
    if (y < -o.h * u || y > this.H + o.h * u) return
    if (o.tipo === 'roda') this.anel(x, y, RAIO.roda, giro(o, r))
    if (o.tipo === 'contas') this.anel(x, y, RAIO.contas, giro(o, r), false, true)
    if (o.tipo === 'duplo') { this.anel(x, y, RAIO.duplo[0], giro(o, r, 0.85)); this.anel(x, y, RAIO.duplo[1], giro(o, r, 0.85) - DUPLO * o.lado) }
    if (o.tipo === 'oito') { const d = (RAIO.oito + 0.1) * u; this.anel(x, y - d, RAIO.oito, giro(o, r)); this.anel(x, y + d, RAIO.oito, giro(o, r), true) }
    if (o.tipo === 'gemeos') for (const l of [-1, 1]) this.gemeo(x + l * (RAIO.gemeos + 0.1) * u, y, giro(o, r), l)
    if (o.tipo === 'cruz') {
      const cx = x + CRUZ.x * o.lado * u, R = RAIO.cruz * u
      this.grossoCores((g, c, cor, frente) => { const a = -giro(o, r) - (c / NCORES) * TAU; g.strokeStyle = cor; g.lineCap = 'round'; g.lineWidth = CRUZ.larg * 2 * u; g.beginPath(); g.moveTo(cx + Math.cos(a) * 0.3 * u, y + Math.sin(a) * 0.3 * u); g.lineTo(cx + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); if (frente) { g.strokeStyle = 'rgb(255 255 255 / 0.36)'; g.lineWidth = 0.07 * u; g.beginPath(); g.moveTo(cx + Math.cos(a) * 0.6 * u, y + Math.sin(a) * 0.6 * u - 0.1 * u); g.lineTo(cx + Math.cos(a) * R * 0.96, y + Math.sin(a) * R * 0.96 - 0.1 * u); g.stroke() } })
      for (let c = 0; c < NCORES; c++) { const a = -giro(o, r) - (c / NCORES) * TAU; this.simbolo(c, cx + Math.cos(a) * R * 0.72, y + Math.sin(a) * R * 0.72, 0.36 * u) }
      disco(g, cx, y, 0.4 * u, '#2c2a3d'); disco(g, cx, y, 0.27 * u, '#f3efe4'); disco(g, cx, y, 0.1 * u, '#2c2a3d')
    }
    if (o.tipo === 'trem') this.trem(tremX(o, r), y)
    if (o.tipo === 'trens') TRENS.forEach((k, n) => this.trem(tremX(o, r, n), y - k * u))
    if (o.tipo === 'porta') PISTOES.forEach((k, n) => {
      const c = corPistao(o, n), a = (pistao(o, r, n) - 0.3) * u, py = y - (k + 0.42) * u, h = 0.84 * u, w = 1.15 * u
      for (const l of [-1, 1]) { const x0 = l > 0 ? x + a : x - a - w; g.fillStyle = 'rgb(20 20 40 / 0.55)'; g.fillRect(l > 0 ? x0 + w * 0.7 : x - 3.3 * u, y - (k + 0.09) * u, Math.max(0, 3.3 * u - a - w * 0.7), 0.18 * u); this.capsula(c, x0, py, w, h) }
    })
    if (o.tipo === 'prensa') {
      const ab = prensa(o, r), mh = 0.6 * u, W2 = 3.3 * u
      for (const s of [-1, 1]) {
        const a = x + s * ab * u, b = x + s * W2, x0 = Math.min(a, b), w = Math.abs(b - a)
        this.grosso('#7d8296', (g, cor, frente) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x0, y - mh, w, mh * 2, 0.12 * u); g.fill(); if (!frente) return
          g.save(); g.beginPath(); g.rect(s > 0 ? a : a - 0.42 * u, y - mh, 0.42 * u, mh * 2); g.clip(); g.fillStyle = '#ffd23f'; g.fillRect(a - u, y - mh, u * 2, mh * 2); g.fillStyle = '#231f20'; for (let k = -4; k < 6; k++) { caminho(g, [a - u, y - mh + k * 0.4 * u, a + u, y - mh + (k + 2) * 0.4 * u, a + u, y - mh + (k + 2.5) * 0.4 * u, a - u, y - mh + (k + 0.5) * 0.4 * u]); g.fill() } g.restore()
          g.fillStyle = 'rgb(255 255 255 / 0.3)'; g.fillRect(x0 + 0.1 * u, y - mh + 0.07 * u, Math.max(0, w - 0.2 * u), 0.08 * u) })
        this.brava(a + s * 0.98 * u, y, 0.5 * u)
      }
    }
    if (o.tipo === 'laser') LASERS.forEach((k, n) => {
      const ly = y - k * u, l = laserLigado(o, r, n), L = 2.9 * u
      if (l === 1) for (const [w, c] of [[0.5, 'rgb(255 60 70 / 0.22)'], [0.26, 'rgb(255 70 80 / 0.6)'], [0.1, '#fff']]) { g.lineCap = 'round'; g.strokeStyle = c; g.lineWidth = w * u * (1 + Math.sin(t / 40) * 0.08); g.beginPath(); g.moveTo(x - L, ly); g.lineTo(x + L, ly); g.stroke() }
      else if (l) { g.strokeStyle = `rgb(255 110 120 / ${Math.sin(t / 45) > 0 ? 0.85 : 0.25})`; g.lineWidth = 0.06 * u; g.setLineDash([0.2 * u, 0.2 * u]); g.beginPath(); g.moveTo(x - L, ly); g.lineTo(x + L, ly); g.stroke(); g.setLineDash([]) }
      for (const s of [-1, 1]) { this.grosso('#565b74', (g, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(x + s * L - (s > 0 ? 0 : 0.7 * u), ly - 0.36 * u, 0.7 * u, 0.72 * u, 0.16 * u); g.fill() }); disco(g, x + s * (L + 0.3 * u), ly, 0.22 * u, '#201c28'); disco(g, x + s * (L + 0.26 * u), ly, 0.14 * u, l === 1 ? '#ff4655' : l ? '#ffb03a' : '#59d38c') }
    })
    if (o.tipo === 'serra') {
      g.strokeStyle = 'rgb(10 10 30 / 0.5)'; g.lineWidth = 0.16 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 2.7 * u, y); g.lineTo(x + 2.7 * u, y); g.stroke()
      const sx = x + serraX(o, r) * u, a = r * 7 * o.lado; this.grosso('#c3c9d6', (g, cor) => { g.fillStyle = cor; g.beginPath(); for (let k = 0; k < 28; k++) { const q = (k / 28) * TAU + a, R = (k % 2 ? 0.65 : 0.8) * u; g.lineTo(sx + Math.cos(q) * R, y + Math.sin(q) * R) } g.closePath(); g.fill() }); disco(g, sx, y, 0.5 * u, '#e9ecf3'); this.brava(sx, y, 0.42 * u)
    }
    if (o.tipo === 'pendulo') {
      const a = penduloAng(o, r), py = y - 2.25 * u, bx = x + Math.sin(a) * 2.9 * u, by = py + Math.cos(a) * 2.9 * u
      g.lineCap = 'round'; for (const [w, c] of [[0.2, '#2f3142'], [0.09, '#a5abc4']]) { g.strokeStyle = c; g.lineWidth = w * u; g.beginPath(); g.moveTo(x, py); g.lineTo(bx, by); g.stroke() } disco(g, x, py, 0.24 * u, '#565b74')
      this.grosso('#4b4f6b', (g, cor) => { g.fillStyle = cor; g.beginPath(); for (let k = 0; k < 20; k++) { const q = (k / 20) * TAU + a, R = (k % 2 ? 0.52 : 0.72) * u; g.lineTo(bx + Math.cos(q) * R, by + Math.sin(q) * R) } g.closePath(); g.fill() }); this.brava(bx, by, 0.44 * u)
    }
  }
  // par de anéis que se tocam no meio: o da esquerda gira como o mapa diz, o da direita é o espelho dele
  gemeo(x, y, g0, l) { const g = this.g; if (l < 0) return this.anel(x, y, RAIO.gemeos, g0); g.save(); this.anel(x, y, RAIO.gemeos, Math.PI + g0, true); g.restore() }
  trem(x0, y) {
    const { u, W } = this, passo = TREM.bloco + TREM.vao, meio = W / 2 / u + passo, g = this.g
    g.fillStyle = 'rgb(10 10 30 / 0.35)'; g.fillRect(0, y - 0.05 * u, W, 0.1 * u)
    for (let n = Math.floor((-meio - x0) / passo); x0 + n * passo < meio; n++) this.capsula(((n % NCORES) + NCORES) % NCORES, W / 2 + (x0 + n * passo) * u, y - 0.3 * u, TREM.bloco * u, 0.6 * u)
  }
  piso(n, t) {
    const g = this.g, { W, H, u, tema } = this, y = this.tela(this.mapa.pisos[n]); if (y < -u * 2 || y > H + u * 2) return
    if (n === 0) {
      const c = g.createLinearGradient(0, y, 0, y + 3 * u); c.addColorStop(0, clareia(tema.piso, -0.15)); c.addColorStop(1, clareia(tema.piso, -0.6)); g.fillStyle = c; g.fillRect(0, y, W, H - y + 60); g.fillStyle = tema.piso; g.fillRect(0, y, W, 0.34 * u); g.fillStyle = 'rgb(255 255 255 / 0.25)'; g.fillRect(0, y, W, 0.07 * u)
      g.fillStyle = clareia(tema.piso, 0.12); for (let k = 0; k < W / (0.5 * u); k++) { const x = k * 0.5 * u, h = (0.16 + ((k * 7) % 4) * 0.05) * u; caminho(g, [x, y + 1, x + 0.12 * u, y - h, x + 0.24 * u, y + 1]); g.fill() } return
    }
    const meu = n <= this.e.piso, L = 1.7 * u
    this.grosso(meu ? '#3fae6c' : tema.placa, (g, cor, frente) => { g.fillStyle = cor; g.beginPath(); g.roundRect(W / 2 - L, y, L * 2, 0.3 * u, 0.13 * u); g.fill(); if (frente) { g.fillStyle = 'rgb(255 255 255 / 0.35)'; g.fillRect(W / 2 - L + 0.15 * u, y + 0.05 * u, L * 2 - 0.3 * u, 0.06 * u) } })
    // bandeira do checkpoint
    const bx = W / 2 + L * 0.82, sobe = meu ? 1 : 0.45; g.strokeStyle = '#f4f1ea'; g.lineWidth = 0.08 * u; g.lineCap = 'round'; g.beginPath(); g.moveTo(bx, y); g.lineTo(bx, y - 1.3 * u); g.stroke()
    const by = y - 1.3 * u * sobe, on = Math.sin(t / 220 + n) * 0.06 * u; g.fillStyle = meu ? '#3fd08a' : '#b9bfd2'; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + 0.4 * u, by - 0.05 * u + on, bx + 0.8 * u, by + 0.22 * u); g.quadraticCurveTo(bx + 0.4 * u, by + 0.34 * u + on, bx, by + 0.48 * u); g.fill()
    if (this.brilhaPiso?.n === n && t - this.brilhaPiso.t < 600) { const p = (t - this.brilhaPiso.t) / 600; g.strokeStyle = `rgb(120 255 180 / ${1 - p})`; g.lineWidth = 4; g.beginPath(); g.ellipse(W / 2, y, L * (1 + p), 0.4 * u * (1 + p), 0, 0, 7); g.stroke() }
  }
  topo(t) {
    const g = this.g, { W, u } = this, y = this.tela(this.mapa.topo); if (y < -3 * u) return
    const q = 0.4 * u, n = Math.ceil((3.2 * u) / q)
    this.grosso('#f4c542', (g, cor) => { g.fillStyle = cor; g.beginPath(); g.roundRect(W / 2 - 3.2 * u, y, 6.4 * u, 0.22 * u, 0.06 * u); g.fill() })
    for (let k = -n; k < n; k++) for (let l = 0; l < 2; l++) { g.fillStyle = (k + l) & 1 ? '#fff' : '#1e1b22'; g.globalAlpha = 0.92; g.fillRect(W / 2 + k * q, y - (l + 1) * q * 0.7 - 1.5 * u + Math.sin(t / 260 + k * 0.6) * 0.05 * u, q + 0.5, q * 0.7 + 0.5) }
    g.globalAlpha = 1
    for (const s of [-1, 1]) { g.strokeStyle = '#f4f1ea'; g.lineWidth = 0.12 * u; g.beginPath(); g.moveTo(W / 2 + s * 3.2 * u, y); g.lineTo(W / 2 + s * 3.2 * u, y - 2.2 * u); g.stroke() }
  }
  estrela(n, t) { // gira com as quatro cores e mostra pra qual vai trocar
    const g = this.g, u = this.u, x = this.W / 2, y = this.tela(this.mapa.estrelas[n]) + Math.sin(t / 320 + n) * 0.06 * u; if (y < -u || y > this.H + u) return
    const c = this.mapa.cores[n + 1], R = 0.5 * u; disco(g, x, y, R * 1.5, 'rgb(255 255 255 / 0.13)')
    for (let k = 0; k < NCORES; k++) { g.strokeStyle = CORES[k]; g.lineWidth = 0.1 * u; g.beginPath(); g.arc(x, y, R * 1.06, t / 500 + k * TAU / 4, t / 500 + (k + 0.8) * TAU / 4); g.stroke() }
    disco(g, x, y, R * 0.8, CORES[c]); forma(g, DESENHO[c], x, y, R * 1.05, '#fff')
  }
  // o boneco dentro da bolha. A bolha mostra a cor que ele atravessa
  personagem(x, y, c, j, v, t, alfa = 1) {
    const g = this.g, R = BOLA * this.u * 1.75, est = limita(Math.abs(v) / 60, 0, 0.12), cor = CORES[c]
    g.save(); g.globalAlpha = alfa
    boneco(g, x, y + R * 0.05, R * 0.7, this.visuais?.[j], this.corDe(j), { v, t: t + j * 900 })
    g.translate(x, y); g.scale(1 - est, 1 + est)
    const b = g.createRadialGradient(0, 0, R * 0.55, 0, 0, R); b.addColorStop(0, `${cor}00`); b.addColorStop(0.7, `${cor}55`); b.addColorStop(1, `${cor}dd`); disco(g, 0, 0, R, b)
    g.strokeStyle = cor; g.lineWidth = Math.max(2, R * 0.15); g.beginPath(); g.arc(0, 0, R, 0, 7); g.stroke()
    g.strokeStyle = 'rgb(255 255 255 / 0.85)'; g.lineWidth = Math.max(1.4, R * 0.1); g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, R * 0.78, -2.6, -1.9); g.stroke()
    g.restore()
  }
  // o adversário, meio transparente, na mesma torre. Devolve onde ele está, pro painel do lado
  desenhaRivais(t) {
    const g = this.g, { W, H, u, e } = this, x = W / 2
    const d = this.posDele(), dy = this.tela(d.y), cor = corDele()
    if (this.nomes[1]) {
      if (dy > -30 && dy < H + 30) { this.personagem(x, dy, d.c || 0, this.outro, d.v || 0, t, d.m ? 0.12 : 0.42); this.etiqueta(this.nomes[1], x + BOLA * u * 1.7 + 34, dy, cor, 0.7) }
      else { const cima = dy < 0, yy = cima ? this.margem.topo + 26 : H - 26 - this.margem.base; this.etiqueta(`${this.nomes[1]} ${cima ? '+' : '-'}${Math.round(Math.abs(d.y - e.y))} m`, x, yy, cor, 0.85); g.fillStyle = cor; caminho(g, cima ? [x - 7, yy - 14, x + 7, yy - 14, x, yy - 22] : [x - 7, yy + 13, x + 7, yy + 13, x, yy + 21]); g.fill() }
    }
    return d
  }
  desenha(t, dt) {
    if (!this.fundo) this.pintaFundo()
    const g = this.g, { W, H, u, e } = this, r = Math.max(0, this.relogio), x = W / 2, c = corDaBolha(this.mapa, e)
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(this.fundo, 0, 0)
    const q = t - (this.bateuEm || -1e9), tr = q < 200 ? Math.sin((q / 200) * TAU * 1.5) * 4 * (1 - q / 200) : 0
    g.setTransform(this.z, 0, 0, this.z, tr * this.z, 0)
    this.cenario(t)
    this.mapa.pisos.forEach((_, n) => this.piso(n, t)); this.topo(t)
    for (const o of this.mapa.obs) this.obstaculo(o, r, t)
    for (let n = e.est; n < this.mapa.estrelas.length; n++) this.estrela(n, t)
    for (const it of this.mapa.itens) if (!this.pegou.has(it)) this.item(it, t)
    const d = this.desenhaRivais(t)
    const by = this.tela(this.yLiso)
    if (this.morto <= 0) {
      this.pintaRastro(x, t, CORES[c])
      if (this.pulou && t - this.pulou < 200) { const p = (t - this.pulou) / 200; g.strokeStyle = `rgb(255 255 255 / ${0.7 * (1 - p)})`; g.lineWidth = 3; g.beginPath(); g.ellipse(x, by + BOLA * u * 1.9, BOLA * u * (0.9 + p), BOLA * u * 0.4 * (0.6 + p), 0, 0, 7); g.stroke() }
      this.personagem(x, by, c, this.eu, e.v, t, this.solido && Math.sin(t / 40) > 0 ? 0.45 : 1)
      const tq = t - this.trocou; if (tq < 450) { g.strokeStyle = CORES[c]; g.globalAlpha = 1 - tq / 450; g.lineWidth = 6 * (1 - tq / 450) + 1; g.beginPath(); g.arc(x, by, BOLA * u * (1.8 + tq / 90), 0, 7); g.stroke(); g.globalAlpha = 1 }
      if (this.escudo) { g.strokeStyle = `rgb(255 255 255 / ${0.7 + Math.sin(t / 150) * 0.25})`; g.lineWidth = 3; g.setLineDash([7, 5]); g.beginPath(); g.arc(x, by, BOLA * u * 2.25, t / 400, t / 400 + 6.28); g.stroke(); g.setLineDash([]) }
    } else if (this.caiEm) { // a bolha estourou: ele cai tonto
      const p = 0.6 - this.morto; g.save(); g.translate(x + p * 30, this.tela(this.caiEm.y + this.caiEm.v * p - 14 * p * p)); g.rotate(p * 7); boneco(g, 0, 0, BOLA * u * 1.1, this.visuais?.[this.eu], AZUL, { t, tonto: true }); g.restore()
    }
    this.desenhaFaiscas(dt)
    this.painel(d, c, t)
    this.desenhaTinta(t)
    this.contagem(t); this.desenhaGritos(t)
  }
  pintaRastro(x, t, cor) {
    const g = this.g, u = this.u, tipo = item('rastro', this.visuais?.[this.eu]).id, dura = tipo === 'nada' ? 230 : 650
    if (!this.rastro.length || Math.abs(this.rastro.at(-1)[0] - this.e.y) > 0.16) this.rastro.push([this.e.y, t, (this.nRastro = (this.nRastro || 0) + 1)])
    while (this.rastro.length && t - this.rastro[0][1] > dura) this.rastro.shift()
    for (const [y, t0, n] of this.rastro) { const p = (t - t0) / dura; if (tipo === 'nada') { g.globalAlpha = (1 - p) * 0.3; disco(g, x, this.tela(y), BOLA * u * (1.3 - p * 0.8), cor); g.globalAlpha = 1 } else pedaco(g, tipo, n, x + Math.sin(n * 2.4) * u * 0.34 * (0.4 + p), this.tela(y) + p * u * 0.5, u * 0.26, p) }
  }
  item(it, t) {
    const g = this.g, u = this.u, x = this.W / 2, y = this.tela(it.y) + Math.sin(t / 300) * 0.1 * u, R = 0.4 * u; if (y < -u || y > this.H + u) return
    disco(g, x, y, R * 1.35, 'rgb(255 255 255 / 0.25)'); disco(g, x, y, R, it.tipo === 'tinta' ? '#2b2150' : '#e9eef7'); g.strokeStyle = '#fff'; g.lineWidth = 0.07 * u; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke()
    g.fillStyle = it.tipo === 'tinta' ? '#fff' : '#33406f'
    if (it.tipo === 'tinta') { g.beginPath(); g.moveTo(x, y - R * 0.62); g.quadraticCurveTo(x + R * 0.62, y + R * 0.1, x, y + R * 0.55); g.quadraticCurveTo(x - R * 0.62, y + R * 0.1, x, y - R * 0.62); g.fill() }
    else { g.beginPath(); g.moveTo(x, y - R * 0.55); g.lineTo(x + R * 0.5, y - R * 0.32); g.quadraticCurveTo(x + R * 0.45, y + R * 0.35, x, y + R * 0.6); g.quadraticCurveTo(x - R * 0.45, y + R * 0.35, x - R * 0.5, y - R * 0.32); g.fill() }
  }
  bolinhas(x, em, d) { const g = this.g; disco(g, x, em(d.y), 7, corDele()); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke() }
  painel(d, c, t) {
    const g = this.g, { W, H } = this, x = W - 20, y0 = this.margem.topo + 18, h = H - y0 - 26 - this.margem.base, topo = this.mapa.topo
    pilula(g, x - 4, y0, 8, h, 4, 'rgb(20 18 40 / 0.4)')
    for (const p of this.mapa.pisos.slice(1)) { g.fillStyle = 'rgb(255 255 255 / 0.8)'; g.fillRect(x - 6, y0 + h * (1 - p / topo) - 1, 12, 2) }
    g.fillStyle = '#fff'; g.fillRect(x - 1, y0 - 13, 2, 13); g.fillStyle = '#ffd166'; caminho(g, [x + 1, y0 - 13, x + 11, y0 - 9, x + 1, y0 - 5]); g.fill()
    const em = (y) => y0 + h * (1 - limita(y / topo, 0, 1))
    this.bolinhas(x, em, d); g.strokeStyle = '#fff'; disco(g, x, em(this.e.y), 8, this.corDe(this.eu)); g.lineWidth = 2; g.stroke()
    const r = this.relogio; if (r > -3.4 && r < 9 && this.f.fase === 0 && !this.acabou) {
      const pc = document.documentElement.classList.contains('pc'), s = r < 1.5 && !this.pulou ? (pc ? 'Clique ou aperte espaço' : 'Toque pra pular') : 'Passe só pela sua cor'
      g.textAlign = 'center'; g.font = '600 16px "Instrument Sans", sans-serif'; const w = g.measureText(s).width + 28; pilula(g, W / 2 - w / 2, H - 58 - this.margem.base, w, 34, 17, 'rgb(10 10 30 / 0.75)'); g.fillStyle = '#fff'; g.fillText(s, W / 2, H - 40 - this.margem.base)
    }
  }
}

