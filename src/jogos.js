// Conteúdo dos minigames. Pode editar à vontade.

export const JOGOS = {
  quiz: { nome: 'Quem conhece quem', desc: 'Perguntas sobre vocês em três rodadas. O clássico.' },
  stop: { nome: 'Stop', desc: 'Uma letra, seis categorias. Quem completar primeiro grita stop e o outro larga a caneta.' },
  reflexo: { nome: 'Mão rápida', desc: 'A tela muda de cor e quem tocar primeiro leva. Tocou antes, queimou.' },
  anagrama: { nome: 'Desembaralha', desc: 'Letras bagunçadas, uma palavra escondida. Quem achar primeiro ganha o ponto.' },
}

// ---------- Stop
export const STOP_LETRAS = 'ABCDEFGILMNOPRSTV'
export const STOP_CATEGORIAS = [
  'Nome', 'Cidade, estado ou país', 'Comida', 'Fruta', 'Animal', 'Objeto', 'Cor', 'Marca',
  'Profissão', 'Filme ou série', 'Parte do corpo', 'Algo que tem no quarto', 'Desculpa pra não sair de casa',
  'Lugar pra um encontro', 'Coisa que me irrita', 'Presente que eu adoraria', 'Música ou cantor',
]
export const STOP = { rodadas: 3, categorias: 6 }

// ---------- Desembaralha
export const PALAVRAS = [
  'Beijo', 'Abraço', 'Namoro', 'Saudade', 'Carinho', 'Cinema', 'Pipoca', 'Viagem', 'Praia', 'Chocolate',
  'Pizza', 'Paixão', 'Aliança', 'Romance', 'Cafuné', 'Sorvete', 'Domingo', 'Preguiça', 'Ciúme', 'Perfume',
  'Estrela', 'Serenata', 'Brigadeiro', 'Jantar', 'Coração', 'Encontro', 'Conchinha', 'Travesseiro', 'Pijama', 'Surpresa',
]
export const ANAGRAMA = { palavras: 8 }

// ---------- Mão rápida
export const REFLEXO = { rodadas: 5 }

// ---------- utilidades
export const normalizar = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim()
const embaralhar = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1])

function bagunca(p) {
  const letras = normalizar(p).replace(/ /g, '').split('')
  for (let t = 0; t < 20; t++) {
    const e = embaralhar(letras).join('')
    if (e !== letras.join('')) return e
  }
  return letras.reverse().join('')
}

export function gerarConteudo(tipo, sortearPerguntas) {
  if (tipo === 'quiz') return { perguntas: sortearPerguntas() }
  if (tipo === 'stop') return {
    letras: embaralhar(STOP_LETRAS.split('')).slice(0, STOP.rodadas),
    cats: embaralhar(STOP_CATEGORIAS).slice(0, STOP.categorias),
  }
  if (tipo === 'reflexo') return { esperas: Array.from({ length: REFLEXO.rodadas }, () => Math.round(1500 + Math.random() * 3500)) }
  if (tipo === 'anagrama') return { palavras: embaralhar(PALAVRAS).slice(0, ANAGRAMA.palavras).map((p) => ({ p, e: bagunca(p) })) }
}
