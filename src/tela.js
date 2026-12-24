// Tamanho útil da tela. O teclado do celular encolhe só a parte visível, então o jogo e a conversa
// são medidos por ela, e não pela altura da página.
const raiz = document.documentElement
const vv = window.visualViewport
const maior = {} // maior altura já vista, por orientação: serve pra saber se o teclado abriu
let aoMudar = () => {}

export const celular = () => matchMedia('(max-width: 640px), (orientation: landscape) and (max-height: 520px)').matches
const digitando = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') && !['radio', 'range'].includes(document.activeElement.type)

export function medir() {
  const alt = Math.round(vv?.height || innerHeight), larg = Math.round(vv?.width || innerWidth)
  const jeito = innerWidth + ''
  maior[jeito] = Math.max(maior[jeito] || 0, alt, innerHeight)
  const teclado = celular() && digitando() && (alt < maior[jeito] * 0.8 || alt < 300)
  const deitado = celular() && larg > alt * 1.25 && larg > 520
  const comChat = raiz.classList.contains('com-chat')
  // no computador, com espaço sobrando, a tela se divide: texto de um lado, jogo grande do outro
  const livre = larg - (comChat ? 356 : 0)
  raiz.classList.toggle('pc', !celular())
  raiz.classList.toggle('largo', !celular() && livre >= 860 && livre > alt * 0.95)
  // conversa aberta em pé: com teclado sobra pouco, então ela fica em três linhas e o jogo continua à vista
  const chat = !comChat || !celular() || deitado ? 0 : teclado ? Math.round(Math.min(190, alt * 0.46)) : Math.round(alt * 0.42)
  raiz.classList.toggle('cel', celular())
  raiz.classList.toggle('teclado', teclado)
  raiz.classList.toggle('deitado', deitado)
  raiz.style.setProperty('--alt', alt + 'px')
  raiz.style.setProperty('--topo', Math.round(vv?.offsetTop || 0) + 'px')
  raiz.style.setProperty('--chat', chat + 'px')
  aoMudar()
}

export function vigiarTela(fn) {
  aoMudar = fn
  vv?.addEventListener('resize', medir)
  vv?.addEventListener('scroll', medir)
  addEventListener('resize', medir)
  addEventListener('focusin', () => requestAnimationFrame(medir))
  addEventListener('focusout', () => setTimeout(medir, 60))
  medir()
}
