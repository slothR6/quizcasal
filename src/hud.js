// Tela de jogo: a cena ocupa tudo e o placar é uma pílula pequena por cima, com o menu num canto.
// `cabecalho` (main.js) monta a casca; quem joga (disputa.js) atualiza os números com `acertarHud`.
const CENAS = ['dardos', 'arco', 'subida', 'kart', 'zerou'] // fundo próprio, de ponta a ponta
const MESAS = ['ligue', 'velha', 'pontinhos', 'pares', 'arma', 'batalha', 'cores', 'genius', 'puxa']
// o jogo que a pessoa escolheu na votação, pra saber antes de começar se ele é em tela cheia
const JOGOS_CHEIOS = [...CENAS, 'linha', 'velha', 'pontinhos', 'pares', 'batalha', 'cores', 'genius', 'puxa']
export const ehImerso = (f) => !!f && (CENAS.includes(f.tipo) || MESAS.includes(f.tipo))
export const jogoCheio = (id) => JOGOS_CHEIOS.includes(id)

const raiz = document.documentElement
export function vestirImerso(f) {
  raiz.classList.toggle('imerso', ehImerso(f))
  raiz.classList.toggle('em-cena', !!f && CENAS.includes(f.tipo))
}

const ICONES = {
  conversa: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
}
export const botoesDoTopo = (novas, soMenu) => `<div class="acoes-topo">${soMenu ? '' : `<button data-acao="conversa" class="bt-icone" aria-label="Conversa"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES.conversa}</svg><b data-novas ${novas ? '' : 'hidden'}>${novas}</b></button>`}<button data-acao="menu" class="bt-icone" aria-label="Menu"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONES.menu}</svg></button></div>`

export const placarHud = (nomes, pts, meio = '') => `<p class="hud-placar">
  <span class="lado meu"><i></i><em>${nomes[0]}</em><b>${pts[0]}</b></span><span class="meio" ${meio ? '' : 'hidden'}>${meio}</span><span class="lado dele"><b>${pts[1]}</b><em>${nomes[1]}</em><i></i></span></p>`

// pts: [meus, do outro]; vez: 'meu' | 'dele' | null; meio: texto ou HTML entre os dois
export function acertarHud({ pts, vez, meio }) {
  const el = document.querySelector('.hud-placar')
  if (!el) return
  ;['meu', 'dele'].forEach((q, n) => {
    const lado = el.querySelector('.' + q), b = lado.querySelector('b')
    if (vez !== undefined) lado.classList.toggle('vez', vez === q)
    if (pts && b.textContent !== String(pts[n])) { b.textContent = pts[n]; b.classList.remove('pula'); void b.offsetWidth; b.classList.add('pula') }
  })
  if (meio !== undefined) { const m = el.querySelector('.meio'); m.hidden = !meio; if (m.innerHTML !== meio) m.innerHTML = meio }
}

// Frase curta que aparece por um instante quando a vez muda, e some sozinha
export const aviso = '<p class="aviso-vez" aria-live="polite" hidden></p>'
export function avisar(texto, quem = '') {
  const el = document.querySelector('.aviso-vez')
  if (!el || (!texto && el.hidden)) return
  el.hidden = !texto
  el.className = `aviso-vez ${quem}`
  el.innerHTML = texto || ''
  if (texto) { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '' }
}

// quanto a barra do alto e as beiradas do aparelho tomam da cena, em px
export function bordas() {
  const h = document.querySelector('.hud')
  if (!h) return { topo: 0, entalhe: 0, base: 0 }
  const s = getComputedStyle(h)
  return { topo: h.offsetHeight, entalhe: Math.max(0, parseFloat(s.paddingTop) - 8), base: parseFloat(s.scrollPaddingBottom) || 0 }
}

// ---------- tela cheia de verdade (some a barra do navegador). O iPhone só deixa pelo ícone na tela inicial.
let recusou = false, saindo = false
export const podeEncher = () => !!raiz.requestFullscreen && !matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches
export const cheia = () => !!document.fullscreenElement
export function encher(insiste) { // só funciona dentro de um toque
  if (!podeEncher() || cheia() || (recusou && !insiste)) return
  recusou = false
  raiz.requestFullscreen({ navigationUI: 'hide' }).catch(() => {})
}
export function esvaziar(deVez) {
  if (deVez) recusou = true
  if (cheia()) { saindo = true; document.exitFullscreen().catch(() => {}) }
}
// saiu pelo gesto do aparelho: não insiste até a pessoa pedir pelo menu
document.addEventListener('fullscreenchange', () => { if (!cheia()) { if (!saindo) recusou = true; saindo = false } })
