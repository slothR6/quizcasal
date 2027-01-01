// O que todos os jogos em grupo usam: cores de cada pessoa, rostos, pontos por ordem de chegada e pedaços de tela.
import { boneco } from '../boneco.js'
import { normalizar } from '../jogos.js'

export const LUGARES = 8
// uma cor por lugar na sala. Todas têm contraste com branco por cima e com o papel por baixo
export const CORES_GRUPO = ['#2f5d8a', '#b8481b', '#2a7a4d', '#7a4aa0', '#9a6a0c', '#b83a73', '#157a82', '#54504b']
export const cor = (j) => CORES_GRUPO[j % LUGARES]
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// o rosto da pessoa, com o personagem que ela escolheu na loja
const rostos = new Map()
export function rosto(visual, j) {
  const chave = [visual?.personagem, visual?.corpo, visual?.chapeu, j].join()
  if (!rostos.has(chave)) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 112
    boneco(cv.getContext('2d'), 56, 66, 33, visual, cor(j), { t: 1500 })
    rostos.set(chave, cv.toDataURL())
  }
  return rostos.get(chave)
}

// pontos por ordem de chegada. Quem empata leva o mesmo
export const PODIO = [5, 3, 2, 1]
export function porOrdem(lista, valor, tabela = PODIO, resto = 1) { // lista de lugares já em ordem; valor(j) decide empate
  const pts = {}
  let pos = 0
  lista.forEach((j, n) => { if (n && valor(j) !== valor(lista[n - 1])) pos = n; pts[j] = tabela[pos] ?? resto })
  return pts
}
// posição de cada um, com empate: [{ j, pts, pos }]
export function classificar(slots, pts) {
  const l = slots.map((j) => ({ j, pts: pts[j] || 0 })).sort((a, b) => b.pts - a.pts || a.j - b.j)
  l.forEach((x, n) => { x.pos = n && x.pts === l[n - 1].pts ? l[n - 1].pos : n + 1 })
  return l
}
export const embaralha = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1])
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
export const seg = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`
export const igualTexto = (a, b) => normalizar(a) === normalizar(b)

// ---------- pedaços de tela. `c` é o contexto da fase (ver motor.js)
export const caraDe = (c, j, extra = '') => `<img class="cara-g ${extra}" alt="" src="${c.rosto(j)}" style="--j:${cor(j)}">`
// lista de resultado: um por linha, com o rosto, o que fez e os pontos ganhos
export const linhas = (c, itens) => `<ol class="g-linhas">${itens.map(({ j, texto = '', pts, classe = '' }) => `<li class="${classe} ${j === c.eu ? 'sou' : ''}" style="--j:${cor(j)}">${caraDe(c, j)}<b>${c.nome(j)}</b><span>${texto}</span>${pts == null ? '' : `<i class="${pts > 0 ? 'ganhou' : ''}">${pts > 0 ? `+${pts}` : '0'}</i>`}</li>`).join('')}</ol>`
export const faixa = (titulo, fazer = '') => `<p class="faixa"><b>${titulo}</b><span>${fazer}</span></p>`
export const esperando = (texto = 'Esperando o resto da turma') => `<p class="espera"><span class="pulso"></span> ${texto}</p>`
export const guardado = (titulo, sub = '') => `<section class="tela g-guardado"><h1 class="pergunta">${titulo}</h1>${sub}${esperando()}</section>`
export const campo = (nome, texto, botao, extra = '') => `<form data-envio="${nome}" autocomplete="off" class="chute pe"><input name="t" enterkeyhint="send" placeholder="${texto}" aria-label="${texto}" ${extra}><button class="btn">${botao}</button></form>`
export function treme(el) { if (!el) return; el.classList.remove('treme'); void el.offsetWidth; el.classList.add('treme') }

// "Ana, Beto e Carol"
export const juntos = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`)
