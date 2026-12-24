// Conteúdo dos minigames. Pode editar à vontade.

export const JOGOS = {
  cinco: { nome: 'Cinco coisas', desc: 'Escreva cinco coisas que são a cara do outro. O outro tenta adivinhar quais foram.' },
  desenho: { nome: 'Desenha aí', desc: 'Um desenha e o outro vê o traço ao vivo, tentando adivinhar antes do tempo acabar.' },
  mentira: { nome: 'Duas verdades e uma mentira', desc: 'Conte três coisas sobre você, sendo uma falsa. Ponto pra quem pega a mentira ou engana.' },
  sintonia: { nome: 'Mesma palavra', desc: 'Aparece um tema e os dois escrevem uma palavra. Aqui vocês jogam juntos: tem que ser igual.' },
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

// ---------- Cinco coisas ({o} vira o nome da outra pessoa). A primeira rodada é sempre a primeira da lista.
export const CINCO_TEMAS = [
  'Cinco coisas que lembram {o}',
  'Cinco comidas ou bebidas que são a cara de {o}',
  'Cinco coisas que {o} faz ou fala o tempo todo',
  'Cinco coisas que {o} levaria pra uma ilha deserta',
  'Cinco coisas que deixam {o} feliz na hora',
  'Cinco coisas que irritam {o}',
  'Cinco coisas que {o} compraria se ficasse rico amanhã',
]
export const CINCO = { rodadas: 2 }

// ---------- Desenha aí
export const DESENHOS = [
  'Gato', 'Cachorro', 'Pizza', 'Praia', 'Beijo', 'Casamento', 'Avião', 'Chuveiro', 'Cama', 'Celular',
  'Sorvete', 'Guarda-chuva', 'Dinossauro', 'Hambúrguer', 'Violão', 'Bicicleta', 'Castelo', 'Vulcão', 'Fantasma', 'Aliança',
  'Fogueira', 'Pipoca', 'Girafa', 'Óculos', 'Foguete', 'Sereia', 'Polvo', 'Churrasco', 'Travesseiro', 'Coração partido',
  'Ronco', 'Ciúme', 'Ressaca', 'Preguiça', 'Futebol', 'Banheira', 'Pinguim', 'Cacto', 'Abacaxi', 'Montanha-russa',
]
export const DESENHO = { rodadas: 6 } // número par: metade pra cada um desenhar

// ---------- Duas verdades e uma mentira
export const MENTIRA_TEMAS = ['Sobre a sua infância', 'Sobre a vida antes de vocês se conhecerem', 'Sobre coisas que você já comeu', 'Sobre micos que você já pagou', 'Sobre manias que você tem', 'Sobre qualquer coisa', 'Sobre viagens e lugares', 'Sobre escola e trabalho']
export const MENTIRA = { rodadas: 2 }

// ---------- Mesma palavra
export const SINTONIA_TEMAS = [
  'Uma cor', 'Um lugar pra viajar a dois', 'Um sabor de pizza', 'Uma coisa que tem na geladeira', 'Um animal',
  'Uma palavra que descreve vocês', 'Um programa de sexta à noite', 'Um doce', 'Um filme pra ver debaixo da coberta', 'Um cômodo da casa',
  'Um presente clichê', 'Uma coisa que se faz na cama', 'Um nome de bebê', 'Um nome de cachorro', 'Uma música de vocês',
  'Uma coisa que se leva pra praia', 'Um motivo pra brigar', 'Um mês do ano', 'Uma bebida', 'Uma parte do corpo',
]
export const SINTONIA = { rodadas: 8 }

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
  if (tipo === 'cinco') return { temas: [CINCO_TEMAS[0], ...embaralhar(CINCO_TEMAS.slice(1))].slice(0, CINCO.rodadas) }
  if (tipo === 'desenho') return { palavras: embaralhar(DESENHOS).slice(0, DESENHO.rodadas), comeca: Math.random() < 0.5 ? 1 : 2 }
  if (tipo === 'mentira') return { rodadas: embaralhar(MENTIRA_TEMAS).slice(0, MENTIRA.rodadas).map((tema) => ({ tema, ordem: { 1: embaralhar([0, 1, 2]), 2: embaralhar([0, 1, 2]) } })) }
  if (tipo === 'sintonia') return { temas: embaralhar(SINTONIA_TEMAS).slice(0, SINTONIA.rodadas) }
  if (tipo === 'ciume') return { cartas: embaralhar(SITUACOES).slice(0, CIUME.cartas) }
  if (tipo === 'anagrama') return { palavras: embaralhar(PALAVRAS).slice(0, ANAGRAMA.palavras).map((p) => ({ p, e: bagunca(p) })) }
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
export function parecida(chute, certa) {
  const c = normalizar(chute), w = normalizar(certa)
  if (!c || !w) return false
  const cj = semPlural(c.replace(/ /g, '')), wj = semPlural(w.replace(/ /g, ''))
  if (cj === wj) return true
  if (Math.min(cj.length, wj.length) >= 5 && distancia1(cj, wj)) return true
  // "banho" acerta "banho quente"
  return w.includes(' ') && w.split(' ').some((p) => p.length >= 4 && semPlural(p) === cj)
}
