// A loja: escolhe a categoria, vê a prévia em movimento, pega e usa. Tudo de graça por enquanto (o preço vem de visual.js).
import { LOJA, FORMA_DA_FESTA, item, meuVisual, tenho, pegar, forma, pedaco } from './visual.js'
import { boneco } from './boneco.js'
import { carro } from './carro.js'
import { desenhaArco } from './mira.js'
import { desenhoNavio } from './disputa.js'
import { AZUL } from './aovivo.js'
import { som } from './som.js'

const EM_HTML = ['cartas', 'frota'] // desenhados pelo CSS, como no jogo

// o dardo de lado, com a ponta pra cima
function dardoEmPe(g, x, y, L, gira, v) {
  const penas = item('penas', v).cores || [AZUL], [claro, escuro, meio] = item('metal', v).tons
  g.save(); g.translate(x, y); g.rotate(gira); g.scale(L / 100, L / 100)
  g.fillStyle = '#c9ced3'; g.beginPath(); g.moveTo(0, -50); g.lineTo(2, -28); g.lineTo(-2, -28); g.fill()
  g.fillStyle = '#3b3535'; g.fillRect(-2, 6, 4, 20)
  const c = g.createLinearGradient(-7, 0, 7, 0); c.addColorStop(0, claro); c.addColorStop(0.45, meio); c.addColorStop(1, escuro); g.fillStyle = c; g.beginPath(); g.roundRect(-6.5, -29, 13, 37, 4); g.fill()
  g.strokeStyle = escuro; g.lineWidth = 1.4; for (let n = 0; n < 6; n++) { g.beginPath(); g.moveTo(-6, -23 + n * 5); g.lineTo(6, -23 + n * 5); g.stroke() }
  for (const [n, l] of [[0, -1], [1, 1]]) { g.fillStyle = penas[n % penas.length]; g.beginPath(); g.moveTo(0, 16); g.lineTo(l * 20, 28); g.lineTo(l * 20, 46); g.lineTo(0, 52); g.fill() }
  g.fillStyle = penas[2 % penas.length]; g.beginPath(); g.moveTo(-3.5, 18); g.lineTo(3.5, 18); g.lineTo(5, 50); g.lineTo(-5, 50); g.fill()
  g.restore()
}

// Uma peça da loja numa caixa W x H. `t` é o tempo; nos quadradinhos da lista ele fica parado.
export function pinta(g, cat, v, W, H, t, grande) {
  const m = Math.min(W, H), x = W / 2, y = H / 2
  if (['personagem', 'corpo', 'chapeu'].includes(cat) || (cat === 'rastro' && grande)) {
    const pulo = grande ? Math.abs(Math.sin(t / 420)) : 0, R = m * (grande ? 0.25 : 0.29), py = y + m * (grande ? 0.16 : 0.09) - pulo * m * 0.2, q = item('rastro', v).id
    if (q !== 'nada' && grande) for (let k = 0; k < 14; k++) { const p = (t / 900 + k / 14) % 1; pedaco(g, q, k, x + Math.sin(k * 2.4) * R * 0.8, py + R + p * m * 0.3, R * 0.2, p) }
    if (grande) { g.fillStyle = 'rgb(20 20 40 / 0.18)'; g.beginPath(); g.ellipse(x, y + m * 0.44, R * (1 - pulo * 0.35), R * 0.17, 0, 0, 7); g.fill() }
    boneco(g, x, py, R, v, AZUL, { v: grande ? Math.cos(t / 420) * Math.sign(Math.sin(t / 420)) * 7 : 0, t })
  } else if (cat === 'rastro') {
    const q = item(cat, v).id; if (q === 'nada') { g.strokeStyle = '#8a8178'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, m * 0.2, 0, 7); g.moveTo(x - m * 0.14, y + m * 0.14); g.lineTo(x + m * 0.14, y - m * 0.14); g.stroke() }
    else for (let k = 5; k >= 0; k--) pedaco(g, q, k, x - m * 0.28 + k * m * 0.11, y + m * 0.25 - k * m * 0.1, m * (0.05 + k * 0.014), 0.5 - k * 0.09)
  } else if (cat === 'carro' || cat === 'pintura') {
    const vira = grande ? Math.sin(t / 800) : 0
    if (grande) { g.fillStyle = '#4b4a58'; g.beginPath(); g.moveTo(x - W * 0.12, H * 0.3); g.lineTo(x + W * 0.12, H * 0.3); g.lineTo(x + W * 0.52, H); g.lineTo(x - W * 0.52, H); g.fill(); for (let k = 0; k < 5; k++) { const p = ((k + t / 260) % 5) / 5, z = p * p, a = H * (0.3 + 0.7 * z), e = 1 + z * 8; g.fillStyle = '#f4f1ea'; g.fillRect(x - e, a, e * 2, e * 3) } }
    carro(g, x + vira * W * 0.06, y + m * (grande ? 0.4 : 0.34), m * (grande ? 0.68 : 0.76), AZUL, v, { vira, t, anda: grande, turbo: grande && t % 4200 < 1100 })
  } else if (cat === 'penas' || cat === 'metal') dardoEmPe(g, x, y + (grande ? Math.sin(t / 500) * m * 0.04 : 0), m * 0.86, 0.6 + (grande ? Math.sin(t / 900) * 0.25 : 0), v)
  else if (cat === 'arco') { const e = m * 0.0017, k = grande ? (Math.sin(t / 700) + 1) / 2 : 0.2; g.save(); g.translate(x - 8 * e, y); g.rotate(0.35); desenhaArco(g, e, k, item('arco', v).tons); g.restore() }
  else if (cat === 'marca') {
    const q = item(cat, v).id, uma = (cx, cy, r, cor) => { if (q !== 'auto') return forma(g, q, cx, cy, r * 2, cor); g.strokeStyle = cor; g.lineWidth = r * 0.26; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - r * 0.55, cy - r * 0.55); g.lineTo(cx + r * 0.55, cy + r * 0.55); g.moveTo(cx + r * 0.55, cy - r * 0.55); g.lineTo(cx - r * 0.55, cy + r * 0.55); g.stroke() }
    if (!grande) return uma(x, y, m * 0.3, AZUL)
    const L = m * 0.84, c = L / 3, ox = x - L / 2, oy = y - L / 2, n = Math.floor(t / 600) % 5
    g.strokeStyle = 'rgb(31 26 23 / 0.75)'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (const k of [1, 2]) { g.moveTo(ox + k * c, oy + 6); g.lineTo(ox + k * c, oy + L - 6); g.moveTo(ox + 6, oy + k * c); g.lineTo(ox + L - 6, oy + k * c) } g.stroke()
    ;[[0, 0], [1, 1], [2, 2]].slice(0, Math.max(1, n)).forEach(([a, b]) => uma(ox + (a + 0.5) * c, oy + (b + 0.5) * c, c * 0.36, AZUL))
  } else if (cat === 'festa') {
    const q = FORMA_DA_FESTA[item(cat, v).id], cores = [AZUL, '#7fa6c9', '#d99a1c'], N = grande ? 26 : 7
    for (let k = 0; k < N; k++) { const px = grande ? ((k * 61) % 100) / 100 : 0.2 + ((k * 37) % 62) / 100, py = grande ? ((k * 0.37 + t / 2600) % 1.15) - 0.07 : 0.2 + ((k * 53) % 62) / 100, tam = m * (grande ? 0.1 : 0.2); if (q) forma(g, q, px * W, py * H, tam, cores[k % 3], k + (grande ? t / 700 : 0)); else { g.save(); g.translate(px * W, py * H); g.rotate(k + (grande ? t / 500 : 0)); g.fillStyle = cores[k % 3]; g.fillRect(-tam / 2.4, -tam / 4, tam / 1.2, tam / 2); g.restore() } }
  }
}
const emHtml = (cat, id, grande) => cat === 'cartas'
  ? `<div class="prova-cartas" data-cartas="${id}">${'<i class="costas"></i>'.repeat(grande ? 3 : 1)}</div>`
  : `<div class="prova prova-mar" data-frota="${id}">${(grande ? [5, 3, 2] : [2]).map((n) => `<div style="--n:${n}">${desenhoNavio(n, true)}</div>`).join('')}</div>`

function pronta(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height
  if (!W) return null
  if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d) }
  const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H)
  return { g, W, H }
}

// os personagens na chamada da loja (tela inicial e votação)
export function pintarVitrine(raiz, lista) {
  raiz.querySelectorAll('.vitrine canvas').forEach((cv) => {
    const p = pronta(cv); if (!p) return
    const R = p.H * 0.27, n = lista.length
    lista.forEach(([v, cor], k) => boneco(p.g, p.W / 2 + (k - (n - 1) / 2) * R * 2.3, p.H * 0.6, R, v, cor, { t: 1500 }))
  })
}
export const vitrine = '<button class="vitrine" data-acao="loja"><canvas></canvas><span><b>Loja</b><small>Personagem, kart, navios e mais</small></span></button>'

const janela = document.createElement('dialog')
janela.className = 'loja'
document.body.append(janela)
let cat = 'personagem', prova = {}, aoFechar = null

export function abrirLoja(depois) {
  aoFechar = depois; prova = { ...meuVisual() }
  janela.innerHTML = `
    <header><h2>Loja</h2><p>Tudo grátis por enquanto</p><button class="bt-topo" data-l="fechar">Pronto</button></header>
    <nav aria-label="Categorias">${Object.entries(LOJA).map(([c, l]) => `<button data-cat="${c}">${l.nome}</button>`).join('')}</nav>
    <div class="palco"><canvas></canvas><div class="palco-html"></div></div>
    <div class="leva"><div><b></b><small></small></div><button class="btn" data-l="pegar"></button></div>
    <div class="itens"></div>`
  janela.showModal(); mostrar(); requestAnimationFrame(quadro)
}
const usando = () => meuVisual()[cat] === prova[cat]
function mostrar() {
  janela.querySelectorAll('nav button').forEach((b) => { const on = b.dataset.cat === cat; b.setAttribute('aria-pressed', on); if (on) { const n = b.parentElement; n.scrollTo({ left: b.offsetLeft - n.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }) } })
  const caixa = janela.querySelector('.itens')
  caixa.innerHTML = LOJA[cat].itens.map((i) => `<button data-item="${i.id}">${EM_HTML.includes(cat) ? emHtml(cat, i.id) : '<canvas></canvas>'}<b>${i.nome}</b><small></small></button>`).join('')
  caixa.scrollTop = 0
  if (!EM_HTML.includes(cat)) caixa.querySelectorAll('button').forEach((b) => { const p = pronta(b.querySelector('canvas')); if (p) pinta(p.g, cat, { ...prova, [cat]: b.dataset.item }, p.W, p.H, 1500, false) })
  acertar()
}
function acertar() {
  const i = item(cat, prova), meu = tenho(cat, i.id), html = EM_HTML.includes(cat)
  janela.querySelector('.leva b').textContent = i.nome; janela.querySelector('.leva small').textContent = LOJA[cat].onde
  const b = janela.querySelector('[data-l=pegar]'); b.textContent = usando() ? 'Usando' : meu ? 'Usar' : i.preco ? `Comprar por ${i.preco}` : 'Pegar grátis'; b.disabled = usando()
  janela.querySelectorAll('.itens button').forEach((x) => { const id = x.dataset.item, uso = meuVisual()[cat] === id; x.setAttribute('aria-pressed', id === prova[cat]); x.classList.toggle('uso', uso); x.querySelector('small').textContent = uso ? 'Usando' : tenho(cat, id) ? 'Seu' : 'Grátis' })
  janela.querySelector('.palco').classList.toggle('em-html', html)
  janela.querySelector('.palco-html').innerHTML = html ? emHtml(cat, prova[cat], true) : ''
}
function quadro(t) {
  if (!janela.open) return
  requestAnimationFrame(quadro)
  if (EM_HTML.includes(cat)) return
  const p = pronta(janela.querySelector('.palco canvas'))
  if (p) pinta(p.g, cat, prova, p.W, p.H, t, true)
}
janela.addEventListener('click', (ev) => {
  const b = ev.target.closest('button')
  if (ev.target === janela || b?.dataset.l === 'fechar') return janela.close()
  if (!b) return
  if (b.dataset.cat) { prova = { ...meuVisual() }; cat = b.dataset.cat; mostrar() }
  else if (b.dataset.item) { prova = { ...prova, [cat]: b.dataset.item }; acertar() }
  else if (b.dataset.l === 'pegar') { pegar(cat, prova[cat]); som('certo'); acertar() }
})
janela.addEventListener('close', () => { janela.innerHTML = ''; aoFechar?.() })
export const lojaAberta = () => janela.open
export const fecharLoja = () => janela.close()
