// O personagem da pessoa, desenhado em canvas: de frente na Subida e de costas no Kart.
// (0, 0) é o meio do corpo e `R` o raio. O jeito dele muda com a velocidade: braços pra cima e boca aberta quando sobe,
// olhos arregalados quando cai.
import { item, forma } from './visual.js'

const TAU = Math.PI * 2
const tom = (cor, k) => { const n = parseInt(cor.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))).join(' ')})` }
const limita = (v, a, b) => Math.max(a, Math.min(b, v))

export function boneco(g, x, y, R, visual, corAuto, { v = 0, t = 0, costas = false, tonto = false, semPes = false } = {}) {
  const tipo = item('personagem', visual).id, chapeu = item('chapeu', visual).id, cor = item('corpo', visual).cor || corAuto
  const escuro = tom(cor, -0.3), claro = tom(cor, 0.45), linha = tom(cor, -0.55), sobe = limita(v / 8, -1, 1)
  const oval = (px, py, a, b, c, gi = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(px * R, py * R, a * R, b * R, gi, 0, TAU); g.fill() }
  const poli = (c, ...p) => { g.fillStyle = c; g.beginPath(); for (let n = 0; n < p.length; n += 2) g.lineTo(p[n] * R, p[n + 1] * R); g.closePath(); g.fill() }
  g.save(); g.translate(x, y); g.lineCap = g.lineJoin = 'round'
  const est = limita(Math.abs(v) / 45, 0, 0.14); if (!costas) g.scale(1 - est, 1 + est)

  // o que fica atrás do corpo
  if (tipo === 'gato') { g.strokeStyle = escuro; g.lineWidth = 0.2 * R; g.beginPath(); g.moveTo(0.6 * R, 0.6 * R); g.quadraticCurveTo(1.5 * R, 0.6 * R, (1.35 + Math.sin(t / 260) * 0.14) * R, -0.15 * R); g.stroke() }
  if (tipo === 'dino') { poli(escuro, 0.5, 0.75, 1.55, 0.7 + Math.sin(t / 200) * 0.06, 0.8, 0.15); for (const k of [-0.55, 0, 0.55]) poli('#ffd166', k - 0.2, -0.85 + Math.abs(k) * 0.3, k, -1.28 + Math.abs(k) * 0.45, k + 0.2, -0.85 + Math.abs(k) * 0.3) }
  if (tipo === 'coelho') for (const l of [-1, 1]) { g.save(); g.translate(l * 0.38 * R, -0.75 * R); g.rotate(l * (0.16 - sobe * 0.22)); oval(0, -0.5, 0.22, 0.62, cor); if (!costas) oval(0, -0.46, 0.11, 0.44, '#ffc2d1'); g.restore() }
  if (tipo === 'urso') for (const l of [-1, 1]) { oval(l * 0.68, -0.72, 0.32, 0.32, cor); if (!costas) oval(l * 0.68, -0.7, 0.18, 0.18, claro) }
  if (tipo === 'gato') for (const l of [-1, 1]) { poli(cor, l * 0.9, -0.3, l * 0.86, -1.24, l * 0.16, -0.86); if (!costas) poli('#ffc2d1', l * 0.78, -0.55, l * 0.77, -1.02, l * 0.36, -0.8) }
  if (tipo === 'sapo') for (const l of [-1, 1]) oval(l * 0.48, -0.78, 0.36, 0.36, cor)
  if (tipo === 'robo') { g.strokeStyle = linha; g.lineWidth = 0.09 * R; g.beginPath(); g.moveTo(0, -0.9 * R); g.lineTo(0, -1.3 * R); g.stroke(); oval(0, -1.34, 0.14, 0.14, Math.sin(t / 200) > 0 ? '#ff5964' : '#ffd166') }
  if (tipo === 'bolota' && chapeu === 'nada') { g.strokeStyle = '#3f8f4c'; g.lineWidth = 0.1 * R; const q = Math.sin(t / 300) * 0.06 - sobe * 0.1; g.beginPath(); g.moveTo(0, -0.9 * R); g.quadraticCurveTo(0, -1.15 * R, q * R, -1.24 * R); g.stroke(); oval(q - 0.2, -1.3, 0.24, 0.13, '#58b368', 0.45); oval(q + 0.22, -1.34, 0.26, 0.14, '#7cd07f', -0.5) }

  // pés e braços
  const corPe = tipo === 'pinguim' ? '#f59a23' : escuro
  if (!semPes && tipo !== 'fantasma') for (const l of [-1, 1]) oval(l * 0.38, 0.96 + (v < -1 ? 0.08 : 0) + Math.max(0, sobe) * 0.12, 0.29, 0.17, corPe, l * sobe * 0.5)
  if (!costas) for (const l of [-1, 1]) { const a = v > 0.5 ? -0.95 : v < -2 ? -0.5 + Math.sin(t / 45 + l) * 0.5 : 0.55 + Math.sin(t / 350) * 0.08; g.save(); g.translate(l * 0.88 * R, 0.12 * R); g.rotate(l * a); oval(l * 0.22, 0, 0.32, 0.15, tipo === 'pinguim' ? escuro : cor); g.restore() }

  // corpo com volume
  const luz = g.createRadialGradient(-0.35 * R, -0.45 * R, 0.1 * R, 0, 0, 1.15 * R); luz.addColorStop(0, claro); luz.addColorStop(0.45, cor); luz.addColorStop(1, escuro); g.fillStyle = luz; g.beginPath()
  if (tipo === 'robo') g.roundRect(-0.9 * R, -0.88 * R, 1.8 * R, 1.8 * R, 0.36 * R)
  else if (tipo === 'fantasma') { g.arc(0, -0.05 * R, 0.96 * R, Math.PI, 0); const b = 1.02 * R; g.lineTo(0.96 * R, b); for (let k = 0; k < 6; k++) { const x1 = (0.96 - (k + 0.5) * 0.32) * R, x2 = (0.96 - (k + 1) * 0.32) * R; g.quadraticCurveTo(x1, b + (k % 2 ? 0.24 : -0.3) * R + Math.sin(t / 130 + k) * 0.05 * R, x2, b) } }
  else g.ellipse(0, 0, R, 0.97 * R, 0, 0, TAU)
  g.closePath(); g.fill(); g.strokeStyle = linha; g.lineWidth = Math.max(0.8, 0.055 * R); g.stroke()
  if (tipo === 'pinguim' && !costas) { oval(0, 0.18, 0.74, 0.74, '#fbf8f1'); for (const l of [-1, 1]) oval(l * 0.32, -0.22, 0.4, 0.42, '#fbf8f1') }
  else if (!costas && tipo !== 'robo' && tipo !== 'fantasma') oval(0, 0.5, 0.52, 0.38, claro)
  if (tipo === 'sapo' && costas) for (const [a, b] of [[-0.4, 0], [0.35, -0.3], [0.2, 0.35]]) oval(a, b, 0.16, 0.13, escuro)
  if (tipo === 'coelho' && costas) oval(0, 0.6, 0.26, 0.26, '#fff')
  if (tipo === 'dino' && costas) for (const k of [-0.6, -0.1, 0.4]) poli('#ffd166', -0.17, k + 0.15, 0, k - 0.25, 0.17, k + 0.15)

  if (!costas) {
    const alto = tipo === 'sapo', ey = alto ? -0.8 : -0.14, ex = alto ? 0.48 : 0.34, olha = limita(-v / 9, -1, 1) * 0.1
    const pisca = (t % 3400) < 130 && !tonto, arregala = v < -5 ? 1.18 : 1
    if (tipo === 'robo') { g.fillStyle = '#1d2433'; g.beginPath(); g.roundRect(-0.7 * R, -0.52 * R, 1.4 * R, 0.86 * R, 0.24 * R); g.fill() }
    for (const l of [-1, 1]) {
      if (tonto) { g.strokeStyle = tipo === 'robo' ? '#7df0ff' : '#231c26'; g.lineWidth = 0.1 * R; g.beginPath(); for (const s of [-1, 1]) { g.moveTo((l * ex - 0.14) * R, (ey - 0.14 * s) * R); g.lineTo((l * ex + 0.14) * R, (ey + 0.14 * s) * R) } g.stroke(); continue }
      if (pisca) { g.strokeStyle = tipo === 'robo' ? '#7df0ff' : '#231c26'; g.lineWidth = 0.08 * R; g.beginPath(); g.arc(l * ex * R, (ey - 0.06) * R, 0.17 * R, 0.4, Math.PI - 0.4); g.stroke(); continue }
      if (tipo === 'robo') { g.fillStyle = '#7df0ff'; g.beginPath(); g.roundRect((l * ex - 0.13) * R, (ey - 0.18 + olha) * R, 0.26 * R, 0.36 * R, 0.08 * R); g.fill(); continue }
      oval(l * ex, ey, 0.25 * arregala, 0.29 * arregala, '#fff'); oval(l * ex, ey + olha, 0.155, 0.185, '#231c26'); oval(l * ex - 0.06, ey + olha - 0.08, 0.06, 0.07, '#fff')
    }
    if (tipo !== 'robo') for (const l of [-1, 1]) oval(l * 0.62, 0.17, 0.15, 0.09, 'rgb(255 110 130 / 0.5)')
    // boca, bico, focinho
    const by = alto ? 0.02 : 0.2; g.strokeStyle = tipo === 'robo' ? '#7df0ff' : '#231c26'; g.lineWidth = 0.075 * R
    if (tipo === 'urso') { oval(0, 0.2, 0.3, 0.23, claro); oval(0, 0.1, 0.12, 0.08, '#231c26') }
    if (tipo === 'gato' || tipo === 'coelho') { poli('#e8607e', -0.08, 0.06, 0.08, 0.06, 0, 0.14); g.save(); g.strokeStyle = 'rgb(30 20 30 / 0.55)'; g.lineWidth = 0.04 * R; for (const l of [-1, 1]) for (const k of [0, 0.13]) { g.beginPath(); g.moveTo(l * 0.62 * R, (0.18 + k) * R); g.lineTo(l * 1.08 * R, (0.1 + k * 1.8) * R); g.stroke() } g.restore() }
    if (tipo === 'pinguim') { poli('#f59a23', -0.17, 0.05, 0.17, 0.05, 0, v > 1 ? 0.18 : 0.26); if (v > 1) poli('#c9701a', -0.13, 0.2, 0.13, 0.2, 0, 0.36) }
    else if (tonto) { g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo((-0.24 + k * 0.08) * R, (by + 0.14 + (k % 2 ? 0.07 : 0)) * R); g.stroke() }
    else if (v > 1) { g.fillStyle = tipo === 'robo' ? '#7df0ff' : '#5a1626'; g.beginPath(); g.arc(0, (by + 0.05) * R, (alto ? 0.34 : 0.22) * R, 0, Math.PI); g.closePath(); g.fill(); if (tipo !== 'robo') oval(0, by + 0.19, 0.11, 0.06, '#ff7f93') }
    else if (v < -5) { oval(0, by + 0.16, 0.12, 0.15, tipo === 'robo' ? '#7df0ff' : '#5a1626') }
    else { g.beginPath(); g.arc(0, (by - 0.06) * R, (alto ? 0.42 : 0.22) * R, 0.35, Math.PI - 0.35); g.stroke() }
  }
  if (chapeu !== 'nada') porChapeu(g, R, chapeu, tipo, t, costas)
  g.restore()
}

function porChapeu(g, R, q, tipo, t, costas) {
  const topo = tipo === 'robo' ? -0.84 : tipo === 'sapo' ? -0.86 : -0.86
  g.save(); g.translate(0, topo * R); g.scale(R, R); g.lineJoin = 'round'
  const p = (c, d) => { g.fillStyle = c; g.fill(new Path2D(d)) }, bola = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
  const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill() }
  if (q === 'bone') { p('#d8414f', 'M-.68 .14C-.7 -.6 .7 -.6 .68 .14Z'); if (costas) p('#a92c3b', 'M-.3 .14C-.28 -.14 .28 -.14 .3 .14Z'); else p('#a92c3b', 'M-.62 .1C-.3 -.04 .3 -.04 .62 .1C.72 .3 -.72 .3 -.62 .1Z'); bola(0, -0.42, 0.08, '#fff') }
  if (q === 'coroa') { p('#f3c02f', 'M-.56 .14L-.64 -.5 -.3 -.2 0 -.66 .3 -.2 .64 -.5 .56 .14Z'); p('#c98d12', 'M-.56 .14H.56V0H-.57Z'); for (const [x, y, c] of [[-0.64, -0.52, '#ff5964'], [0, -0.68, '#4fb3ff'], [0.64, -0.52, '#ff5964'], [0, -0.12, '#ff5964']]) bola(x, y, 0.09, c) }
  if (q === 'laco') { g.translate(tipo === 'coelho' ? 0 : 0.42, 0); g.rotate(tipo === 'coelho' ? 0 : 0.3); p('#ff5f8d', 'M0 0C-.2 -.42 -.62 -.4 -.58 0C-.62 .36 -.2 .34 0 0C.2 -.42 .62 -.4 .58 0C.62 .36 .2 .34 0 0Z'); bola(0, 0, 0.14, '#d93a6b') }
  if (q === 'cartola') { oval(0, 0.06, 0.86, 0.17, '#1f1c26'); p('#2b2734', 'M-.5 .06L-.56 -.92H.56L.5 .06Z'); p('#c23b50', 'M-.51 -.08H.51L.5 -.27H-.52Z'); oval(0, -0.92, 0.56, 0.1, '#3b3646') }
  if (q === 'festa') { p('#5b7fe0', 'M-.44 .12L0 -1.02 .44 .12Z'); g.save(); g.clip(new Path2D('M-.44 .12L0 -1.02 .44 .12Z')); g.strokeStyle = '#ffd166'; g.lineWidth = 0.12; for (const y of [-0.6, -0.25, 0.1]) { g.beginPath(); g.moveTo(-0.6, y + 0.16); g.lineTo(0.6, y - 0.16); g.stroke() } g.restore(); bola(0, -1.04, 0.15, '#ff5f8d') }
  if (q === 'fone') { g.strokeStyle = '#23212b'; g.lineWidth = 0.15; g.beginPath(); g.arc(0, 0.72, 1.02, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); for (const l of [-1, 1]) { g.fillStyle = '#23212b'; g.beginPath(); g.roundRect(l * 1.02 - 0.17, 0.5, 0.34, 0.6, 0.14); g.fill(); bola(l * 1.02, 0.8, 0.1, '#5fe0a0') } }
  if (q === 'flor') { g.save(); g.translate(0.45, -0.02); forma(g, 'flor', 0, 0, 0.86, '#ff8fbc', Math.sin(t / 700) * 0.1); bola(0, 0, 0.13, '#ffd23c'); g.restore() }
  if (q === 'aureola') { g.strokeStyle = '#ffdf6b'; g.lineWidth = 0.13; g.beginPath(); g.ellipse(0, -0.42 + Math.sin(t / 380) * 0.05, 0.56, 0.17, 0, 0, TAU); g.stroke() }
  if (q === 'gorro') { p('#d0333f', 'M-.62 .06C-.5 -.66 .1 -.92 .74 -.62C.44 -.5 .52 -.2 .62 .06Z'); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-0.72, -0.06, 1.44, 0.27, 0.13); g.fill(); bola(0.78, -0.58, 0.17, '#fff') }
  if (q === 'viking') { for (const l of [-1, 1]) { g.save(); g.scale(l, 1); p('#f3ead2', 'M.5 -.14C.9 -.1 1.06 -.4 .96 -.78C1.3 -.4 1.2 .22 .52 .12Z'); g.restore() } p('#98a2b3', 'M-.68 .14C-.7 -.68 .7 -.68 .68 .14Z'); p('#c98d12', 'M-.7 .18V0H.7V.18ZM-.08 0V-.48H.08V0Z') }
  if (q === 'chef') { bola(-0.36, -0.5, 0.33, '#fff'); bola(0.36, -0.5, 0.33, '#fff'); bola(0, -0.62, 0.38, '#fff'); p('#f1ede4', 'M-.48 .12L-.5 -.44H.5L.48 .12Z'); p('#d6cfc0', 'M-.48 .12V.0H.48V.12Z') }
  g.restore()
}
