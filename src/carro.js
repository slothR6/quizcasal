// O kart visto por trás, com o personagem no volante. (x, y) é o chão no meio e `w` a largura na tela.
// Usado na corrida e na loja.
import { caminho, disco, pilula, clareia } from './aovivo.js'
import { boneco } from './boneco.js'
import { item, forma, pedaco } from './visual.js'

const RODA = '#1d1a24', ESCURO = '#17151d'

// estampa por cima da lataria; `traco` desenha o contorno onde ela pode aparecer
function estampa(g, q, traco) {
  if (!['chamas', 'listras', 'xadrez', 'onca', 'galaxia'].includes(q)) return
  g.save(); traco(); g.clip()
  if (q === 'listras') { g.fillStyle = '#c8303f'; g.fillRect(-15, -70, 10, 70); g.fillRect(5, -70, 10, 70) }
  if (q === 'xadrez') { g.fillStyle = '#1e1c25'; for (let a = -6; a < 6; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2) g.fillRect(a * 9, -70 + b * 9, 9, 9) }
  if (q === 'chamas') for (const [c, k] of [['#e8402a', 1], ['#ff9d2e', 0.68], ['#ffe066', 0.36]]) { g.fillStyle = c; g.beginPath(); g.moveTo(-60, -8); for (let n = 0; n <= 8; n++) { const x = -48 + n * 12; g.quadraticCurveTo(x - 7, -14 - 8 * k, x, -14 - (n % 2 ? 40 : 26) * k); g.quadraticCurveTo(x + 2, -16 - 8 * k, x + 6, -13) } g.lineTo(60, -8); g.fill() }
  if (q === 'onca') for (let n = 0; n < 26; n++) { const x = -44 + ((n * 37) % 90), y = -64 + ((n * 23) % 54); g.strokeStyle = '#4a2c14'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 4.2, n, n + 4.4); g.stroke(); disco(g, x, y, 1.8, '#a8641f') }
  if (q === 'galaxia') { const c = g.createLinearGradient(-45, -60, 45, 0); c.addColorStop(0, '#6b2fb5'); c.addColorStop(0.5, '#2b2262'); c.addColorStop(1, '#1f74b8'); g.fillStyle = c; g.fillRect(-60, -80, 120, 80); for (let n = 0; n < 26; n++) disco(g, -44 + ((n * 41) % 88), -66 + ((n * 29) % 58), n % 5 ? 0.9 : 1.9, '#fff') }
  g.restore()
}

export function carro(g, x, y, w, corAuto, visual, { vira = 0, gira = 0, turbo = false, t = 0, fuma = null, anda = false } = {}) {
  const s = w / 100, modelo = item('carro', visual).id, pintura = item('pintura', visual), rastro = item('rastro', visual).id
  const cor = pintura.cor || corAuto, escuro = clareia(cor, -0.38), claro = clareia(cor, 0.3), dx = vira * 5
  g.save(); g.translate(x, y); g.scale(s, s)
  g.fillStyle = 'rgb(10 8 24 / 0.35)'; g.beginPath(); g.ellipse(0, 0, 56, 11, 0, 0, 7); g.fill()
  g.translate(0, Math.sin(t / 45) * 0.7); g.rotate(vira * 0.05)
  if (gira) g.scale(Math.cos(t / 75) * 0.85 || 0.1, 1)
  const fogo = (px, py, k = 1) => { if (!turbo) return; const c = (26 + Math.random() * 20) * k; caminho(g, [px - 8 * k, py, px + 8 * k, py, px, py + c]); g.fillStyle = '#ff9d2e'; g.fill(); caminho(g, [px - 4 * k, py, px + 4 * k, py, px, py + c * 0.55]); g.fillStyle = '#fff3b0'; g.fill() }
  const roda = (l, px, larg, alt) => { pilula(g, l * px - larg / 2, -alt, larg, alt, 6, RODA); pilula(g, l * px - larg / 2 + 4, -alt + 5, larg - 8, 4, 2, '#45404f'); g.fillStyle = '#322e3b'; for (let k = 0; k < 3; k++) g.fillRect(l * px - larg / 2 + 1, -alt + 10 + ((k * 8 + t / 18) % (alt - 13)), larg - 2, 2.2) }
  const frente = (px) => { for (const l of [-1, 1]) pilula(g, l * px - 7 + dx * 1.6, -34, 14, 18, 4, ESCURO) }
  const canos = (px, py) => { for (const l of [-1, 1]) { disco(g, l * px, py, 5.5, '#8d93a3'); disco(g, l * px, py, 3, ESCURO); fogo(l * px, py + 2) } }
  const piloto = (py, R = 19) => boneco(g, dx * 1.6, py, R, visual, corAuto, { costas: true, semPes: true, t })
  const corpo = (traco, tinta = cor) => { traco(); g.fillStyle = tinta; g.fill(); estampa(g, pintura.id, traco) }

  if (modelo === 'formula') {
    frente(39)
    corpo(() => caminho(g, [-14 + dx, -50, 14 + dx, -50, 24, -12, -24, -12]))
    piloto(-68, 17)
    corpo(() => { g.beginPath(); g.moveTo(-20 + dx * 0.6, -52); g.quadraticCurveTo(dx * 0.6, -62, 20 + dx * 0.6, -52); g.lineTo(27, -14); g.lineTo(-27, -14); g.closePath() })
    g.strokeStyle = '#6f7484'; g.lineWidth = 4; g.beginPath(); g.moveTo(-40, -22); g.lineTo(40, -22); g.stroke()
    for (const l of [-1, 1]) roda(l, 43, 25, 36)
    pilula(g, -20, -26, 40, 13, 4, escuro); canos(0, -19); disco(g, 0, -38, 3, Math.sin(t / 90) > 0 ? '#ff4d4d' : '#8f2020')
    pilula(g, -46, -52, 92, 11, 3, escuro); pilula(g, -46, -52, 92, 4, 2, claro); for (const l of [-1, 1]) pilula(g, l * 46 - 3, -60, 6, 27, 2, cor)
  } else if (modelo === 'fusca') {
    frente(35)
    for (const l of [-1, 1]) roda(l, 37, 17, 25)
    piloto(-78, 19)
    corpo(() => { g.beginPath(); g.moveTo(-44, -12); g.bezierCurveTo(-46, -34, -38, -40, -32 + dx * 0.5, -46); g.bezierCurveTo(-26 + dx, -74, 26 + dx, -74, 32 + dx * 0.5, -46); g.bezierCurveTo(38, -40, 46, -34, 44, -12); g.closePath() })
    g.fillStyle = '#26303f'; g.beginPath(); g.ellipse(dx * 0.9, -54, 18, 8, 0, 0, 7); g.fill(); g.strokeStyle = 'rgb(255 255 255 / 0.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-9 + dx, -57); g.lineTo(-3 + dx, -51); g.stroke()
    for (const l of [-1, 1]) { g.fillStyle = escuro; g.beginPath(); g.ellipse(l * 37, -20, 11, 15, 0, Math.PI, 0); g.fill(); disco(g, l * 36, -27, 5, '#ffd9d0'); disco(g, l * 36, -27, 3.4, '#ff4d4d') }
    g.strokeStyle = escuro; g.lineWidth = 1.8; for (const k of [-6, 0, 6]) { g.beginPath(); g.moveTo(-9, -36 + k * 0.6); g.lineTo(9, -36 + k * 0.6); g.stroke() }
    pilula(g, -46, -15, 92, 7, 3.5, '#d6dbe2'); pilula(g, -46, -15, 92, 2.5, 1.2, '#fff'); canos(12, -7)
    pilula(g, -13, -26, 26, 9, 2, '#f4f1ea')
  } else if (modelo === 'foguete') {
    for (const l of [-1, 1]) { caminho(g, [l * 20, -46, l * 52, -20, l * 52, -4, l * 20, -14]); g.fillStyle = escuro; g.fill(); disco(g, l * 38, -7, 8, RODA) }
    piloto(-76, 18)
    corpo(() => { g.beginPath(); g.ellipse(dx * 0.4, -36, 31, 31, 0, 0, 7) })
    g.fillStyle = 'rgb(255 255 255 / 0.22)'; g.beginPath(); g.ellipse(-12, -52, 11, 6, -0.6, 0, 7); g.fill()
    disco(g, 0, -32, 21, '#6f7484'); disco(g, 0, -32, 17, '#2a2733'); disco(g, 0, -32, 11 + Math.sin(t / 40) * 1.5, turbo ? '#fff3b0' : '#ff9d2e'); disco(g, 0, -32, 6, '#fff3b0')
    fogo(0, -26, 1.9)
    caminho(g, [-4, -72, 4, -72, 6, -46, -6, -46]); g.fillStyle = claro; g.fill()
  } else {
    frente(37)
    corpo(() => caminho(g, [-30 + dx, -46, 30 + dx, -46, 40, -14, -40, -14]))
    caminho(g, [-30 + dx, -46, 30 + dx, -46, 32 + dx * 0.7, -40, -32 + dx * 0.7, -40]); g.fillStyle = claro; g.fill()
    for (const l of [-1, 1]) roda(l, 42, 22, 32)
    pilula(g, -30, -24, 60, 14, 4, escuro); canos(20, -17)
    piloto(-74); pilula(g, -17 + dx, -60, 34, 24, 8, escuro); pilula(g, -12 + dx, -55, 24, 16, 5, '#26232c')
    pilula(g, -38, -47, 76, 9, 3, escuro); pilula(g, -38, -47, 76, 3, 1.5, claro); for (const l of [-1, 1]) pilula(g, l * 38 - 3, -54, 6, 20, 2, cor)
  }
  g.restore()
  if (anda && rastro !== 'nada') for (let k = 0; k < 10; k++) { const p = (t / 620 + k / 10) % 1, l = k % 2 ? 1 : -1; pedaco(g, rastro, k, x + l * (40 + p * 14) * s, y + (p * 34 - 6) * s, 7 * s * (1 + p), p) }
  if (fuma) for (let k = 0; k < 5; k++) { const p = (t / 380 + k / 5) % 1, l = k % 2 ? 1 : -1; g.globalAlpha = 0.45 * (1 - p); disco(g, x + l * 40 * s + Math.sin(k * 9) * 12 * s, y - p * 26 * s, (5 + p * 16) * s, fuma) }
  g.globalAlpha = 1
}
