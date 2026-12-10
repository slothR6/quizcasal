// Banco de perguntas. Pode editar à vontade: cada pergunta precisa de um "id" único.
// clima: romantico | fofo | divertido | provocador (só para organizar, o jogo mistura tudo)

// Rodada 1 — "Quem me conhece mais"
// Cada um responde sobre si e tenta adivinhar o que o outro escolheu.
export const conhece = [
  { id: 'c01', clima: 'divertido', texto: 'Domingo livre, nada marcado. O plano ideal é:', opcoes: ['Não sair da cama até o almoço', 'Rolê na rua o dia inteiro', 'Série e comida pedida', 'Almoço de família'] },
  { id: 'c02', clima: 'divertido', texto: 'Caíram 10 mil reais na conta hoje. A primeira coisa que eu faço é:', opcoes: ['Guardo tudo e não conto pra ninguém', 'Marco uma viagem pro fim de semana', 'Compro aquilo que tô namorando faz tempo', 'Pago as contas e choro de alívio'] },
  { id: 'c03', clima: 'fofo', texto: 'Meu delivery de emergência é:', opcoes: ['Pizza', 'Hambúrguer', 'Japonês', 'Açaí'] },
  { id: 'c04', clima: 'divertido', texto: 'O que mais me tira do sério:', opcoes: ['Gente mastigando de boca aberta', 'Atraso', 'Áudio de cinco minutos', 'Ficar com fome'] },
  { id: 'c05', clima: 'divertido', texto: 'Em festa, eu sou quem:', opcoes: ['Dança até apagarem a luz', 'Fica num canto conversando com uma pessoa só', 'Cuida de todo mundo', 'Quer ir embora às onze'] },
  { id: 'c06', clima: 'romantico', texto: 'Do jeito que eu mais gosto de receber carinho:', opcoes: ['Abraço demorado', 'Mensagem fofa do nada', 'Presente surpresa', 'Você fazendo algo por mim sem eu pedir'] },
  { id: 'c07', clima: 'fofo', texto: 'Quando eu tô pra baixo, o que mais me ajuda:', opcoes: ['Colo e silêncio', 'Conversar até resolver', 'Comida', 'Um tempo no meu canto'] },
  { id: 'c08', clima: 'provocador', texto: 'O elogio que mais mexe comigo:', opcoes: ['Sobre o meu sorriso', 'Sobre o meu jeito', 'Sobre o meu corpo', 'Sobre a minha inteligência'] },
  { id: 'c09', clima: 'divertido', texto: 'Meu medo mais bobo:', opcoes: ['Barata voadora', 'Escuro', 'Altura', 'Ligação de número desconhecido'] },
  { id: 'c10', clima: 'romantico', texto: 'Se a gente viajasse amanhã, eu escolheria:', opcoes: ['Praia, pé na areia', 'Serra com lareira', 'Cidade grande pra bater perna', 'Exterior, nem que seja em 12 vezes'] },
  { id: 'c11', clima: 'provocador', texto: 'O que eu acho mais atraente em você:', opcoes: ['O jeito que você me olha', 'Sua voz', 'Quando você cuida de mim', 'Quando você se arruma pra sair'] },
  { id: 'c12', clima: 'divertido', texto: 'Quem canta no meu chuveiro:', opcoes: ['Sofrência sertaneja', 'Pagode', 'Pop gringo', 'MPB de alma sensível'] },
  { id: 'c13', clima: 'provocador', texto: 'Meu nível de ciúme, sendo bem sincero:', opcoes: ['Nenhum, juro', 'Um pouquinho, normal', 'Disfarço bem', 'Nem te conto'] },
  { id: 'c14', clima: 'divertido', texto: 'Quando a culpa da briga é minha, eu:', opcoes: ['Peço desculpa na hora', 'Faço um carinho pra disfarçar', 'Espero esfriar e finjo que nada aconteceu', 'Nunca é minha culpa'] },
  { id: 'c15', clima: 'fofo', texto: 'Café da manhã dos sonhos:', opcoes: ['Pão na chapa e café coado', 'Tapioca e fruta', 'Café puro e mais nada', 'Banquete de hotel'] },
  { id: 'c16', clima: 'romantico', texto: 'Uma noite perfeita a dois:', opcoes: ['Jantar fora, bem arrumados', 'Pijama, vinho e filme', 'Cozinhar juntos fazendo bagunça', 'Sair de carro sem destino'] },
  { id: 'c17', clima: 'provocador', texto: 'Se eu pudesse mudar uma coisa em você, seria:', opcoes: ['Nada, nadinha', 'Seu tempo no celular', 'Sua teimosia', 'Prefiro não responder'] },
]

// Rodada 2 — "Eu ou você?"
// Os dois votam em quem tem mais a ver com a frase. Ponto de sintonia se votarem na mesma pessoa.
export const euVoce = [
  { id: 'e01', clima: 'divertido', texto: 'Quem dorme primeiro no meio do filme?' },
  { id: 'e02', clima: 'provocador', texto: 'Quem é mais ciumento?' },
  { id: 'e03', clima: 'divertido', texto: 'Quem demora mais pra se arrumar?' },
  { id: 'e04', clima: 'romantico', texto: 'Quem se apaixonou primeiro?' },
  { id: 'e05', clima: 'divertido', texto: 'Quem rouba a coberta de madrugada?' },
  { id: 'e06', clima: 'romantico', texto: 'Quem é mais romântico?' },
  { id: 'e07', clima: 'divertido', texto: 'Quem fica mais insuportável com fome?' },
  { id: 'e08', clima: 'provocador', texto: 'Quem tomou a iniciativa do primeiro beijo?' },
  { id: 'e09', clima: 'divertido', texto: 'Quem sobreviveria mais tempo num apocalipse zumbi?' },
  { id: 'e10', clima: 'fofo', texto: 'Quem chora vendo filme?' },
  { id: 'e11', clima: 'fofo', texto: 'Quem é mais carente?' },
  { id: 'e12', clima: 'provocador', texto: 'Quem dá a última palavra numa discussão?' },
  { id: 'e13', clima: 'divertido', texto: 'Quem gasta mais com besteira?' },
  { id: 'e14', clima: 'provocador', texto: 'Quem provoca mais?' },
  { id: 'e15', clima: 'fofo', texto: 'Quem manda "chegou bem?" primeiro?' },
  { id: 'e16', clima: 'romantico', texto: 'Quem pensa mais no futuro de vocês dois?' },
  { id: 'e17', clima: 'divertido', texto: 'Quem ronca e jura que não ronca?' },
  { id: 'e18', clima: 'provocador', texto: 'Quem pede desculpa primeiro depois de uma briga?' },
]

// Rodada 3 — "Memórias"
// Os dois escrevem a resposta, depois um dá nota pra resposta do outro.
export const memorias = [
  { id: 'm01', clima: 'romantico', texto: 'Onde foi o nosso primeiro encontro?' },
  { id: 'm02', clima: 'romantico', texto: 'Onde foi o nosso primeiro beijo?' },
  { id: 'm03', clima: 'fofo', texto: 'Qual foi a primeira mensagem que a gente trocou, mais ou menos?' },
  { id: 'm04', clima: 'provocador', texto: 'Que roupa eu tava usando no nosso primeiro encontro?' },
  { id: 'm05', clima: 'romantico', texto: 'Qual foi a nossa primeira viagem juntos?' },
  { id: 'm06', clima: 'fofo', texto: 'Qual foi o primeiro filme ou série que a gente viu junto?' },
  { id: 'm07', clima: 'romantico', texto: 'Qual é a nossa música?' },
  { id: 'm08', clima: 'divertido', texto: 'Qual foi a nossa primeira briga, e por causa de quê?' },
  { id: 'm09', clima: 'fofo', texto: 'O que a gente comeu na primeira vez que saiu pra comer junto?' },
  { id: 'm10', clima: 'divertido', texto: 'Qual é a nossa piada interna favorita?' },
  { id: 'm11', clima: 'romantico', texto: 'Em que dia a gente começou a namorar?' },
  { id: 'm12', clima: 'fofo', texto: 'Qual foi o primeiro apelido que um deu pro outro?' },
]

// Quantas perguntas de cada rodada entram numa partida
export const POR_PARTIDA = { conhece: 6, euVoce: 6, memorias: 4 }
