// Conteúdo dos minigames. Pode editar à vontade.

export const JOGOS = {
  quiz: { nome: 'Quem conhece quem', desc: 'Perguntas sobre vocês em três rodadas. O clássico.' },
  stop: { nome: 'Stop', desc: 'Uma letra, seis categorias. Quem completar primeiro grita stop e o outro larga a caneta.' },
  reflexo: { nome: 'Mão rápida', desc: 'A tela muda de cor e quem tocar primeiro leva. Tocou antes, queimou.' },
  anagrama: { nome: 'Desembaralha', desc: 'Letras bagunçadas, uma palavra escondida. Quem achar primeiro ganha o ponto.' },
  ciume: { nome: 'Termômetro do ciúme', desc: 'Situações que provocam. Cada um enche o seu termômetro, e quem estourar primeiro perde.' },
}

// ---------- Termômetro do ciúme
// {o} vira o nome da outra pessoa. A frase completa fica: "E se {o} ..."
export const CIUME = { cartas: 20, limite: 10 }
export const SITUACOES = [
  'curtisse uma foto de três anos atrás de alguém do passado?',
  'recebesse um "oi, sumido" às 23h47 e respondesse "kkkk oi"?',
  'deixasse o celular virado pra baixo na mesa o jantar inteiro?',
  'salvasse o contato de alguém do trabalho com um emoji do lado?',
  'passasse dez minutos rindo pro celular e, quando você perguntasse, dissesse "nada não"?',
  'fosse num happy hour "rapidinho" e voltasse às duas da manhã?',
  'seguisse de volta aquela pessoa que você não suporta?',
  'elogiasse o perfume de alguém na sua frente?',
  'tivesse uma amizade que manda bom dia todo santo dia?',
  'mandasse áudio de quatro minutos pra outra pessoa e pra você só "kkk"?',
  'deixasse sua mensagem sem resposta, mas postasse story nesse meio tempo?',
  'te chamasse pelo nome de outra pessoa, sem querer?',
  'recebesse convite pro casamento de alguém do passado e quisesse ir?',
  'dissesse que tem um crush famoso "perfeito, sem defeito nenhum"?',
  'curtisse quinze stories seguidos da mesma pessoa?',
  'trocasse a senha do celular do nada?',
  'dançasse a noite toda com a mesma pessoa na festa da firma?',
  'lembrasse de cabeça o aniversário de alguém do passado?',
  'ganhasse um presente "do nada" de alguém do trabalho?',
  'dissesse "essa pessoa me entende muito" sobre alguém que não é você?',
  'emprestasse o SEU moletom pra outra pessoa?',
  'respondesse o grupo da faculdade em dois segundos e você em duas horas?',
  'curtisse uma foto às três da manhã?',
  'aparecesse sorrindo do lado da mesma pessoa em todas as fotos da festa?',
  'deixasse alguém chamar por aquele apelido que só você usa?',
  'combinasse de ir na academia sempre no mesmo horário que uma pessoa muito bonita?',
  'contasse um segredo pra alguém antes de contar pra você?',
  'dissesse que o ex de alguém amigo "até que é gente boa"?',
  'ficasse meia hora conversando com alguém na fila do mercado?',
  'pedisse a sua opinião sobre a roupa... pra encontrar os amigos sem você?',
  'mandasse "kkkkkkkk" pra piada de outra pessoa que você contou igualzinho ontem?',
  'aceitasse carona de alguém do trabalho todo dia?',
]
export const REACOES = [
  { v: 0, t: 'De boa' },
  { v: 1, t: 'Reparei' },
  { v: 2, t: 'Fiquei de cara' },
  { v: 10, t: 'Senti ciúme' },
]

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
  if (tipo === 'ciume') return { cartas: embaralhar(SITUACOES).slice(0, CIUME.cartas) }
  if (tipo === 'anagrama') return { palavras: embaralhar(PALAVRAS).slice(0, ANAGRAMA.palavras).map((p) => ({ p, e: bagunca(p) })) }
}
