// Os jogos do menu, o sorteio do conteúdo e a memória do que já saiu.
import * as C from './conteudo.js'

// modos: em quais modos o jogo aparece (sem a chave, nos dois)
export const JOGOS = {
  cinco: { tipo: 'conhecer', nome: 'Cinco coisas', curta: 'Adivinhe as cinco coisas que o outro escreveu sobre você.' },
  desenho: { tipo: 'dupla', nome: 'Desenha aí', curta: 'Um desenha, o outro vê ao vivo e chuta.' },
  kart: { tipo: 'disputa', nome: 'Kart', curta: 'Corrida ao vivo em 3D, com derrapagem, turbo e caixa surpresa.' },
  subida: { tipo: 'disputa', nome: 'Subida', curta: 'Pule pelos obstáculos e chegue primeiro no topo.' },
  dardos: { tipo: 'disputa', nome: 'Dardos', curta: 'Arremesse e some mais pontos. A mosca vale 50.' },
  arco: { tipo: 'disputa', nome: 'Arco e flecha', curta: 'Segure a mira firme, conte com o vento e solte.' },
  zerou: { tipo: 'disputa', nome: 'Zerou', curta: 'Combine cor ou número e fique sem cartas primeiro.' },
  linha: { tipo: 'disputa', nome: 'Quatro em linha', curta: 'Junte quatro peças antes do outro.' },
  batalha: { tipo: 'disputa', nome: 'Batalha naval', curta: 'Esconda seus navios e afunde os do outro.' },
  pontinhos: { tipo: 'disputa', nome: 'Pontinhos', curta: 'Ligue os pontos e feche mais quadrados.' },
  velha: { tipo: 'disputa', nome: 'Velha que some', curta: 'Jogo da velha em que a peça antiga desaparece.' },
  pares: { tipo: 'disputa', nome: 'Jogo da memória', curta: 'Vire as cartas e ache mais pares.' },
  puxa: { tipo: 'disputa', nome: 'Cabo de guerra', curta: 'Quem toca mais rápido puxa a corda.' },
  cores: { tipo: 'disputa', nome: 'Cor enganosa', curta: 'Está escrito azul, mas a tinta é verde.' },
  genius: { tipo: 'disputa', nome: 'Sequência', curta: 'Repita a ordem das cores sem errar.' },
  dilema: { tipo: 'conhecer', nome: 'Isso ou aquilo', curta: 'Escolha o seu e adivinhe o do outro.' },
  escala: { tipo: 'dupla', nome: 'Sintonia fina', curta: 'Uma dica, um ponto na escala. Acerte a posição.' },
  emoji: { tipo: 'dupla', nome: 'Só emoji', curta: 'Explique usando só emoji. O outro adivinha.' },
  lista: { tipo: 'disputa', nome: 'Lista relâmpago', curta: 'Escreva o máximo que der. Repetido não vale.' },
  vd: { tipo: 'conhecer', nome: 'Verdade ou desafio', curta: 'O clássico. O outro julga se você cumpriu.' },
  mentira: { tipo: 'conhecer', nome: 'Duas verdades e uma mentira', curta: 'Ache a mentira no meio das verdades.' },
  sintonia: { tipo: 'dupla', nome: 'Mesma palavra', curta: 'Um tema, uma palavra. Tentem escrever igual.' },
  quiz: { tipo: 'conhecer', nome: 'Quem conhece quem', curta: 'Perguntas sobre vocês em três rodadas.' },
  stop: { tipo: 'disputa', nome: 'Stop', curta: 'Uma letra, seis categorias, um grito.' },
  reflexo: { tipo: 'disputa', nome: 'Mão rápida', curta: 'Ficou vermelho, toque. Cuidado com a pegadinha.' },
  anagrama: { tipo: 'disputa', nome: 'Desembaralha', curta: 'Letras bagunçadas, uma palavra escondida.' },
  ciume: { tipo: 'conhecer', nome: 'Termômetro do ciúme', curta: 'Quem estourar o termômetro primeiro perde.', modos: ['casal'] },
  treta: { tipo: 'conhecer', nome: 'Termômetro da treta', curta: 'Quem perder a paciência primeiro perde.', modos: ['amigos'] },
}
export const TIPOS = {
  conhecer: { nome: 'Conhecer', frase: 'Perguntas sobre vocês. Ganha quem conhece mais o outro.' },
  disputa: { nome: 'Disputa', frase: 'Um contra o outro: rapidez, vocabulário e estratégia.' },
  dupla: { nome: 'Em dupla', frase: 'Um dá a pista e o outro entende. Vale a sintonia.' },
}
const FIGURAS_PARES = ['sol', 'lua', 'coracao', 'peixe', 'folha', 'barco', 'chave', 'chuva', 'xicara', 'estrela']
export const jogosDoModo = (modo) => Object.keys(JOGOS).filter((id) => !JOGOS[id].modos || JOGOS[id].modos.includes(modo))

// ---------- utilidades
export const normalizar = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
export const embaralhar = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1])

// ---------- o que já saiu
// Cada celular guarda o que apareceu, mesmo trocando de sala. O sorteio pega primeiro o que nunca saiu
// e, quando a lista acaba, o que saiu há mais tempo.
const CHAVE = 'quiz-casal:usados'
const lerUsados = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {} } catch { return {} } }

export function anotarUsados(conteudo) {
  if (!conteudo?.usados) return
  const u = lerUsados()
  for (const [banco, itens] of Object.entries(conteudo.usados)) {
    const b = (u[banco] ||= [])
    for (const x of itens) { const i = b.indexOf(x); if (i >= 0) b.splice(i, 1); b.push(x) }
  }
  try { localStorage.setItem(CHAVE, JSON.stringify(u)) } catch {}
}

const semMarca = (t) => t.replace(/^[ca]\|/, '')
export const textoDoItem = (x) => (Array.isArray(x) ? x[0] : x)
function doModo(lista, modo) {
  const fora = modo === 'amigos' ? 'c|' : 'a|'
  return lista.filter((x) => !textoDoItem(x).startsWith(fora)).map((x) => (Array.isArray(x) ? [semMarca(x[0]), ...x.slice(1)] : semMarca(x)))
}
export function escolher(lista, n, usados = []) {
  const quando = new Map(usados.map((t, i) => [t, i]))
  const novos = embaralhar(lista.filter((x) => !quando.has(textoDoItem(x))))
  const velhos = lista.filter((x) => quando.has(textoDoItem(x))).sort((a, b) => quando.get(textoDoItem(a)) - quando.get(textoDoItem(b)))
  return embaralhar([...novos, ...velhos].slice(0, n))
}

function bagunca(p) {
  const letras = normalizar(p).replace(/ /g, '').split('')
  for (let t = 0; t < 20; t++) {
    const e = embaralhar(letras).join('')
    if (e !== letras.join('')) return e
  }
  return letras.reverse().join('')
}

export const RODADAS = { cinco: 2, desenho: 6, mentira: 2, sintonia: 8, stop: 3, reflexo: 7, anagrama: 8, dilema: 8, escala: 3, emoji: 3, lista: 3, vd: 8, linha: 3, batalha: 1, pontinhos: 1, velha: 5, pares: 1, puxa: 3, cores: 2, genius: 2, zerou: 3, dardos: 1, arco: 1, subida: 3, kart: 3 }
export const POR_PARTIDA = { conhece: 6, euVoce: 6, memorias: 4 }

export function gerarConteudo(tipo, modo) {
  const antes = lerUsados()
  const usados = {}
  const tirar = (banco, lista, n) => {
    const r = escolher(doModo(lista, modo), n, antes[banco])
    usados[banco] = [...(usados[banco] || []), ...r.map(textoDoItem)]
    return r
  }
  const n = RODADAS[tipo]
  const um = () => (Math.random() < 0.5 ? 1 : 2)
  const c = {
    quiz: () => ({
      conhece: tirar('conhece', C.CONHECE, POR_PARTIDA.conhece).map(([voce, dele, opcoes]) => ({ voce, dele, opcoes })),
      euVoce: tirar('euvoce', C.EU_VOCE, POR_PARTIDA.euVoce),
      memorias: tirar('memorias', C.MEMORIAS, POR_PARTIDA.memorias),
    }),
    dilema: () => ({ perguntas: tirar('dilema', C.DILEMAS, n).map(([a, b]) => ({ voce: 'O que você prefere?', dele: 'O que {o} prefere?', opcoes: [a, b] })) }),
    stop: () => {
      const cats = tirar('stopcat', C.STOP_CATEGORIAS, n * 6)
      return { rodadas: tirar('stopletra', C.STOP_LETRAS, n).map((letra, k) => ({ letra, cats: cats.slice(k * 6, k * 6 + 6) })) }
    },
    // isca: antes de ficar vermelho a tela pode mudar pra uma cor errada
    reflexo: () => ({ rodadas: Array.from({ length: n }, () => {
      const espera = Math.round(1800 + Math.random() * 4200)
      return { espera, isca: espera > 2600 && Math.random() < 0.5 ? Math.round(900 + Math.random() * (espera - 1900)) : null }
    }) }),
    cinco: () => ({ temas: tirar('cinco', C.CINCO_TEMAS, n) }),
    desenho: () => ({ palavras: tirar('desenho', C.DESENHOS, n), comeca: um() }),
    mentira: () => ({ rodadas: tirar('mentira', C.MENTIRA_TEMAS, n).map((tema) => ({ tema, ordem: { 1: embaralhar([0, 1, 2]), 2: embaralhar([0, 1, 2]) } })) }),
    sintonia: () => ({ temas: tirar('sintonia', C.SINTONIA_TEMAS, n) }),
    ciume: () => ({ cartas: tirar('ciume', C.TERMO.ciume.lista, C.TERMO.ciume.cartas) }),
    treta: () => ({ cartas: tirar('treta', C.TERMO.treta.lista, C.TERMO.treta.cartas) }),
    anagrama: () => ({ palavras: tirar('anagrama', C.PALAVRAS, n).map((p) => ({ p, e: bagunca(p) })) }),
    escala: () => {
      const e = tirar('escala', C.ESCALAS, n * 2).map(([a, b]) => ({ a, b, alvo: Math.round(6 + Math.random() * 88) }))
      return { rodadas: Array.from({ length: n }, (_, k) => ({ 1: e[2 * k], 2: e[2 * k + 1] })) }
    },
    emoji: () => {
      const t = tirar('emoji', C.EMOJI_TITULOS, n * 2)
      return { rodadas: Array.from({ length: n }, (_, k) => ({ 1: t[2 * k], 2: t[2 * k + 1] })) }
    },
    lista: () => ({ temas: tirar('lista', C.LISTA_TEMAS, n) }),
    vd: () => {
      const v = tirar('verdade', C.VERDADES, n), d = tirar('desafio', C.DESAFIOS, n)
      return { comeca: um(), rodadas: v.map((x, k) => ({ v: x, d: d[k] })) }
    },
    ...Object.fromEntries(['linha', 'batalha', 'pontinhos', 'velha', 'puxa', 'dardos'].map((t) => [t, () => ({ rodadas: n, comeca: um() })])),
    ...Object.fromEntries(['subida', 'kart', 'zerou'].map((t) => [t, () => ({ rodadas: n, comeca: um(), sementes: Array.from({ length: n }, () => Math.floor(Math.random() * 1e9)) })])),
    // vento de cada flecha, igual pros dois: a primeira é sem vento
    arco: () => ({ rodadas: n, comeca: um(), ventos: [0, 1, 2, 3, 4].map((v) => (v && v + Math.floor(Math.random() * 2)) * (Math.random() < 0.5 ? -1 : 1) || 0) }),
    pares: () => ({ rodadas: n, comeca: um(), cartas: embaralhar([...FIGURAS_PARES, ...FIGURAS_PARES]) }),
    // cada item: [cor escrita, cor da tinta], quase sempre diferentes e sem repetir o anterior
    cores: () => ({ rodadas: n, comeca: um(), series: Array.from({ length: n }, () => {
      const l = []
      while (l.length < 90) {
        const p = Math.floor(Math.random() * 4), t = Math.random() < 0.12 ? p : (p + 1 + Math.floor(Math.random() * 3)) % 4
        if (l.at(-1)?.[0] !== p || l.at(-1)?.[1] !== t) l.push([p, t])
      }
      return l
    }) }),
    genius: () => ({ rodadas: n, comeca: um(), ordens: Array.from({ length: n }, () => Array.from({ length: 60 }, () => Math.floor(Math.random() * 4))) }),
  }[tipo]()
  return { ...c, usados }
}

// palavra quase igual também vale: acento, plural e um errinho de digitação não atrapalham
function distancia1(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const r = (x, n) => x.slice(i + n)
  return r(a, 1) === r(b, 1) || r(a, 1) === r(b, 0) || r(a, 0) === r(b, 1)
}
const semPlural = (x) => (x.length > 3 ? x.replace(/S$/, '') : x)
export const mesma = (a, b) => { const f = (x) => semPlural(normalizar(x).replace(/ /g, '')); return !!f(a) && f(a) === f(b) }
export function parecida(chute, certa) {
  const c = normalizar(chute), w = normalizar(certa)
  if (!c || !w) return false
  const cj = semPlural(c.replace(/ /g, '')), wj = semPlural(w.replace(/ /g, ''))
  if (cj === wj) return true
  if (Math.min(cj.length, wj.length) >= 5 && distancia1(cj, wj)) return true
  // "banho" acerta "banho quente"
  return w.includes(' ') && w.split(' ').some((p) => p.length >= 4 && semPlural(p) === cj)
}
