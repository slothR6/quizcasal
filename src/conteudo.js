// Todo o conteúdo dos jogos. Pode editar à vontade.
// Um texto que começa com "c|" só sai no modo casal, com "a|" só no modo amigos. Sem marca, sai nos dois.
// {o} vira o nome da outra pessoa.

// ---------- Quem conhece quem, rodada 1.
// [ pergunta pra quem responde sobre si, a mesma pergunta pra quem adivinha, opções ]
export const CONHECE = [
  ['Domingo livre, sem nada marcado. Qual é o seu plano?', 'Domingo livre, sem nada marcado. Qual é o plano de {o}?', ['Não sair da cama até o almoço', 'Rua o dia inteiro', 'Série e comida pedida', 'Almoço de família']],
  ['Caíram 10 mil reais na sua conta. O que você faz primeiro?', 'Caíram 10 mil reais na conta de {o}. O que {o} faz primeiro?', ['Guarda tudo e não conta pra ninguém', 'Marca uma viagem', 'Compra algo que quer faz tempo', 'Paga as contas e chora de alívio']],
  ['Qual é o seu delivery de emergência?', 'Qual é o delivery de emergência de {o}?', ['Pizza', 'Hambúrguer', 'Japonês', 'Açaí']],
  ['O que mais tira você do sério?', 'O que mais tira {o} do sério?', ['Gente mastigando de boca aberta', 'Atraso', 'Áudio de cinco minutos', 'Ficar com fome']],
  ['Numa festa, você é a pessoa que...', 'Numa festa, {o} é a pessoa que...', ['Dança até apagarem a luz', 'Conversa num canto', 'Cuida de todo mundo', 'Quer ir embora às onze']],
  ['c|Que tipo de carinho você mais gosta de receber?', 'Que tipo de carinho {o} mais gosta de receber?', ['Abraço demorado', 'Mensagem fofa do nada', 'Presente surpresa', 'Ajuda sem precisar pedir']],
  ['O que mais ajuda quando você está pra baixo?', 'O que mais ajuda quando {o} está pra baixo?', ['Colo e silêncio', 'Conversar até resolver', 'Comida', 'Um tempo no próprio canto']],
  ['c|Que elogio mais mexe com você?', 'Que elogio mais mexe com {o}?', ['Sobre o sorriso', 'Sobre o jeito', 'Sobre o corpo', 'Sobre a inteligência']],
  ['Qual destes medos é mais seu?', 'Qual destes medos é mais a cara de {o}?', ['Barata voadora', 'Escuro', 'Altura', 'Ligação de número desconhecido']],
  ['Viagem amanhã, tudo pago. Pra onde você vai?', 'Viagem amanhã, tudo pago. Pra onde {o} vai?', ['Praia, pé na areia', 'Serra com lareira', 'Cidade grande', 'Outro país, sem pensar']],
  ['O que você canta no chuveiro?', 'O que {o} canta no chuveiro?', ['Sertanejo sofrido', 'Pagode', 'Pop gringo', 'MPB']],
  ['c|Sendo sincero, qual é o seu nível de ciúme?', 'Qual é o nível de ciúme de {o}?', ['Nenhum', 'Um pouquinho', 'Bastante, mas disfarça', 'Melhor nem comentar']],
  ['A culpa da briga é sua. O que você faz?', 'A culpa da briga é de {o}. O que {o} faz?', ['Pede desculpa na hora', 'Tenta agradar pra disfarçar', 'Espera esfriar', 'Garante que não tem culpa']],
  ['Qual é o seu café da manhã dos sonhos?', 'Qual é o café da manhã dos sonhos de {o}?', ['Pão na chapa e café', 'Tapioca e fruta', 'Só café puro', 'Banquete de hotel']],
  ['c|Qual é a sua noite perfeita a dois?', 'Qual é a noite perfeita a dois pra {o}?', ['Jantar fora', 'Pijama e filme', 'Cozinhar junto', 'Carro sem destino']],
  ['Qual superpoder você escolheria?', 'Qual superpoder {o} escolheria?', ['Ler pensamento', 'Voar', 'Ficar invisível', 'Voltar no tempo']],
  ['Que horas são o seu melhor momento do dia?', 'Qual é o melhor momento do dia pra {o}?', ['De manhã cedo', 'Depois do almoço', 'Fim de tarde', 'Madrugada']],
  ['O celular toca e é número desconhecido. E você?', 'O celular de {o} toca e é número desconhecido. E aí?', ['Atende na hora', 'Deixa tocar até cair', 'Recusa', 'Pesquisa o número antes']],
  ['Qual comida você não divide com ninguém?', 'Qual comida {o} não divide com ninguém?', ['Batata frita', 'Sobremesa', 'O último pedaço de pizza', 'Divide tudo, sem drama']],
  ['Como é o seu quarto num dia comum?', 'Como é o quarto de {o} num dia comum?', ['Impecável', 'Uma cadeira cheia de roupa', 'Bagunça organizada', 'Zona de guerra']],
  ['Que matéria da escola era o seu terror?', 'Que matéria da escola era o terror de {o}?', ['Matemática', 'Química', 'Educação física', 'Redação']],
  ['Numa viagem, qual é o seu papel?', 'Numa viagem, qual é o papel de {o}?', ['Faz a planilha', 'Tira as fotos', 'Escolhe onde comer', 'Só vai junto']],
  ['Que presente deixaria você mais feliz?', 'Que presente deixaria {o} mais feliz?', ['Algo caro', 'Algo feito à mão', 'Uma experiência', 'Dinheiro mesmo']],
  ['O que você faz quando não consegue dormir?', 'O que {o} faz quando não consegue dormir?', ['Mexe no celular', 'Assalta a geladeira', 'Pensa na vida inteira', 'Isso não acontece, dorme em pé']],
  ['Qual destes você apagaria do mundo?', 'Qual destes {o} apagaria do mundo?', ['Segunda-feira', 'Pernilongo', 'Trânsito', 'Reunião']],
  ['Filme escolhido por você. Qual é o gênero?', 'Filme escolhido por {o}. Qual é o gênero?', ['Comédia', 'Terror', 'Romance', 'Suspense']],
  ['Quanto tempo você leva pra responder uma mensagem?', 'Quanto tempo {o} leva pra responder uma mensagem?', ['Segundos', 'Algumas horas', 'Responde de cabeça e esquece', 'Depende de quem mandou']],
  ['Que animal combina com você?', 'Que animal combina com {o}?', ['Gato', 'Cachorro', 'Preguiça', 'Coruja']],
  ['Qual é o seu maior talento inútil?', 'Qual é o maior talento inútil de {o}?', ['Decorar música', 'Dormir em qualquer lugar', 'Achar defeito em filme', 'Lembrar de coisa que ninguém lembra']],
  ['O que não pode faltar na sua geladeira?', 'O que não pode faltar na geladeira de {o}?', ['Refrigerante', 'Queijo', 'Fruta', 'Algum doce']],
  ['No karaokê, você...', 'No karaokê, {o}...', ['Puxa o microfone', 'Vai se alguém for junto', 'Só bate palma', 'Some na hora']],
  ['Qual aplicativo come mais o seu tempo?', 'Qual aplicativo come mais o tempo de {o}?', ['TikTok', 'Instagram', 'WhatsApp', 'YouTube']],
  ['Você é mais...', '{o} é mais...', ['Calor e praia', 'Frio e coberta', 'Meia-estação', 'Ar-condicionado no 17']],
  ['Você ganhou um dia de folga surpresa. O que faz?', '{o} ganhou um dia de folga surpresa. O que faz?', ['Dorme', 'Resolve pendência', 'Sai de casa', 'Maratona uma série']],
  ['c|O que mais atraiu você no começo?', 'O que mais atraiu {o} no começo?', ['O sorriso', 'O papo', 'O olhar', 'O senso de humor']],
  ['c|Que defeito você confessa ter no namoro?', 'Que defeito {o} confessa ter no namoro?', ['Demora pra responder', 'Teimosia pura', 'Fica de cara fechada', 'Quer atenção o tempo todo']],
  ['c|O que faz você sentir mais amor?', 'O que faz {o} sentir mais amor?', ['Ouvir "eu te amo"', 'Tempo junto', 'Toque', 'Atitude no dia a dia']],
  ['c|Qual destes planos a dois você marcaria hoje?', 'Qual destes planos a dois {o} marcaria hoje?', ['Fim de semana fora', 'Massagem', 'Show', 'Dormir abraçado o dia todo']],
  ['c|Depois de uma briga, do que você precisa primeiro?', 'Depois de uma briga, do que {o} precisa primeiro?', ['Um abraço', 'Um pedido de desculpa', 'Uns minutos sem falar', 'Comida']],
  ['a|Que papel você tem no grupo de amigos?', 'Que papel {o} tem no grupo de amigos?', ['Organiza tudo', 'Faz todo mundo rir', 'Dá os conselhos', 'Some e volta do nada']],
  ['a|Rolê marcado pras oito. Que horas você chega?', 'Rolê marcado pras oito. Que horas {o} chega?', ['Dez pras oito', 'Oito em ponto', 'Nove, sem culpa', 'Cancela às sete e meia']],
  ['a|O que você faz quando a conta do bar chega?', 'O que {o} faz quando a conta do bar chega?', ['Divide igual', 'Calcula centavo por centavo', 'Paga e cobra depois', 'Vai ao banheiro']],
  ['a|Um amigo pede ajuda na mudança. E você?', 'Um amigo pede ajuda na mudança. E {o}?', ['Vai e carrega tudo', 'Vai pela pizza', 'Inventa um compromisso', 'Manda apoio moral']],
  ['a|Qual é a sua desculpa clássica pra não sair?', 'Qual é a desculpa clássica de {o} pra não sair?', ['Dor de cabeça', 'Trabalho', 'Sem dinheiro', 'Não inventa, só não responde']],
  ['Que profissão maluca combinaria com você?', 'Que profissão maluca combinaria com {o}?', ['Detetive', 'Provar sorvete', 'Coach de gente preguiçosa', 'Dublê de filme']],
  ['Você está com fome e de mau humor. O que resolve?', '{o} está com fome e de mau humor. O que resolve?', ['Um salgado', 'Um doce', 'Qualquer coisa em cinco minutos', 'Nada, é melhor sair de perto']],
  ['Na praia, você fica...', 'Na praia, {o} fica...', ['No mar o dia todo', 'Na sombra', 'Torrando no sol', 'Perguntando que horas vai embora']],
  ['Que matador de tempo é mais seu?', 'Que matador de tempo é mais a cara de {o}?', ['Joguinho no celular', 'Vídeo curto', 'Fofoca', 'Cochilo']],
]

// rodada 2: quem dos dois tem mais a ver com a frase
export const EU_VOCE = [
  'Quem dorme primeiro no meio do filme?', 'c|Quem tem mais ciúme?', 'Quem demora mais pra se arrumar?', 'c|Quem se apaixonou primeiro?',
  'c|Quem rouba a coberta de madrugada?', 'c|Quem é mais do romance?', 'Quem fica mais insuportável com fome?', 'c|Quem tomou a iniciativa do primeiro beijo?',
  'Quem sobreviveria mais tempo num apocalipse zumbi?', 'Quem chora vendo filme?', 'Quem pede mais atenção?', 'Quem dá a última palavra numa discussão?',
  'Quem gasta mais com besteira?', 'Quem provoca mais?', 'Quem manda "chegou bem?" primeiro?', 'c|Quem pensa mais no futuro de vocês dois?',
  'Quem ronca e jura que não ronca?', 'Quem pede desculpa primeiro depois de uma briga?', 'Quem dirige melhor?', 'Quem cozinha melhor?',
  'Quem se perderia num shopping?', 'Quem conta a mesma história várias vezes?', 'Quem ri na hora errada?', 'Quem é pior pra guardar segredo?',
  'Quem ficaria famoso primeiro?', 'Quem esquece aniversário?', 'Quem acorda com mais mau humor?', 'Quem faz mais drama por causa de um resfriado?',
  'Quem ganharia num reality show?', 'Quem gastaria tudo no primeiro dia de viagem?', 'Quem manda mais áudio?', 'Quem perde o celular dentro de casa?',
  'Quem é mais competitivo num jogo como este?', 'Quem puxaria assunto com um desconhecido no elevador?', 'Quem tem o pior gosto musical?', 'Quem adotaria dez bichos se pudesse?',
  'Quem ficaria com medo num filme de terror?', 'Quem tem mais teimosia?', 'Quem fala dormindo?', 'Quem deixaria a louça pra amanhã?',
  'c|Quem disse "eu te amo" primeiro?', 'c|Quem fica com mais saudade?', 'c|Quem sabe mais o que o outro está pensando só de olhar?', 'c|Quem ocupa mais espaço na cama?',
  'a|Quem some do grupo por uma semana?', 'a|Quem dá o pior conselho amoroso?', 'a|Quem chega sempre depois de todo mundo?', 'a|Quem inventaria a maior mentira pra se livrar de um rolê?',
  'a|Quem terminaria a noite dançando em cima da mesa?', 'a|Quem voltaria com ex?', 'a|Quem ligaria às três da manhã pedindo ajuda?', 'a|Quem apanharia do outro num videogame?',
]

// rodada 3: memórias dos dois
export const MEMORIAS = [
  'c|Onde foi o primeiro encontro de vocês?', 'c|Onde foi o primeiro beijo de vocês?', 'Qual foi a primeira mensagem que vocês trocaram, mais ou menos?', 'c|Que roupa {o} usava no primeiro encontro?',
  'Qual foi a primeira viagem ou passeio de vocês?', 'Qual foi o primeiro filme ou série que vocês viram juntos?', 'c|Qual é a música de vocês?', 'c|Qual foi a primeira briga de vocês, e por quê?',
  'O que vocês comeram na primeira vez que saíram pra comer?', 'Qual é a melhor piada interna de vocês?', 'c|Em que dia vocês começaram a namorar?', 'Qual foi o primeiro apelido que {o} ganhou de você?',
  'Qual foi o maior mico que vocês passaram juntos?', 'Qual foi o lugar mais bonito onde vocês já estiveram juntos?', 'c|Qual foi o primeiro presente que {o} deu pra você?', 'Qual foi a vez em que vocês mais riram?',
  'c|O que {o} disse quando conheceu a sua família?', 'Qual foi a última foto que vocês tiraram juntos?', 'Qual foi o perrengue mais memorável de vocês?', 'c|Quem disse "eu te amo" primeiro, e onde?',
  'a|Como vocês se conheceram?', 'a|Qual foi a primeira impressão que você teve de {o}?', 'a|Qual foi o melhor rolê de vocês até hoje?', 'a|Qual foi a pior ideia que vocês já tiveram juntos?',
  'a|Que segredo ou história só vocês dois sabem? Dê uma pista.', 'a|Qual foi a última vez que {o} salvou a sua pele?', 'O que vocês fizeram no último fim de semana em que se viram?', 'Qual comida lembra vocês dois?',
]

// ---------- Isso ou aquilo
export const DILEMAS = [
  ['Doce', 'Salgado'], ['Praia', 'Montanha'], ['Acordar cedo', 'Dormir tarde'], ['Gato', 'Cachorro'], ['Calor de 40 graus', 'Frio de 5 graus'], ['Café', 'Chá'],
  ['Mensagem', 'Ligação'], ['Cinema', 'Sofá de casa'], ['Pizza doce', 'Pizza de abacaxi'], ['Ficar sem música', 'Ficar sem filme'], ['Voltar ao passado', 'Conhecer o futuro'], ['Ser famoso', 'Ser rico em segredo'],
  ['Nunca mais comer queijo', 'Nunca mais comer chocolate'], ['Falar todas as línguas', 'Falar com animais'], ['Janela do avião', 'Corredor do avião'], ['Banho quente no verão', 'Banho frio no inverno'], ['Perder o celular', 'Perder a carteira'], ['Festa grande', 'Quatro amigos numa mesa'],
  ['Viajar com roteiro', 'Viajar sem plano'], ['Morar no centro', 'Morar no interior'], ['Cantar em público', 'Dançar em público'], ['Um mês sem internet', 'Um mês sem doce'], ['Ler a mente dos outros', 'Ninguém nunca ler a sua'], ['Coxinha', 'Pastel'],
  ['Feijão por cima', 'Feijão por baixo'], ['Chegar uma hora antes', 'Chegar dez minutos depois'], ['Filme dublado', 'Filme legendado'], ['Lavar a louça', 'Limpar o banheiro'], ['Tatuagem no rosto', 'Cabeça raspada'], ['Esquecer todos os nomes', 'Esquecer todos os rostos'],
  ['Trabalhar de casa', 'Trabalhar na rua'], ['Hambúrguer', 'Sushi'], ['Contar um segredo', 'Pagar a conta de todo mundo'], ['Montanha-russa', 'Roda-gigante'], ['Sempre dizer a verdade', 'Nunca poder reclamar'], ['Sorvete de creme', 'Sorvete de chocolate'],
  ['Uma semana acampando', 'Uma semana num hotel sem janela'], ['Rir numa hora séria', 'Chorar numa hora feliz'], ['Ter um clone', 'Ter um dia de 30 horas'], ['Biscoito', 'Bolacha'],
  ['c|Conchinha de fora', 'Conchinha de dentro'], ['c|Jantar à luz de velas', 'Lanche na calçada'], ['c|Casamento grande', 'Casamento só pra dez pessoas'], ['c|Surpresa', 'Escolher o próprio presente'], ['c|Beijo na testa', 'Beijo na mão'], ['c|Carta de amor', 'Playlist de amor'],
  ['c|Ganhar flores', 'Ganhar comida'], ['c|Dormir brigados', 'Conversar até as quatro da manhã'], ['a|Dividir apê com amigos', 'Morar só'], ['a|Emprestar dinheiro', 'Emprestar o carro'], ['a|Ser padrinho', 'Ser DJ do casamento'], ['a|Show lotado', 'Churrasco em casa'],
]

// ---------- Cinco coisas
export const CINCO_TEMAS = [
  'Cinco coisas que lembram {o}', 'Cinco comidas ou bebidas que são a cara de {o}', 'Cinco coisas que {o} faz ou fala o tempo todo', 'Cinco coisas que {o} levaria pra uma ilha deserta',
  'Cinco coisas que deixam {o} feliz na hora', 'Cinco coisas que irritam {o}', 'Cinco coisas que {o} compraria se ficasse rico amanhã', 'Cinco palavras que descrevem {o}',
  'Cinco lugares onde é fácil achar {o}', 'Cinco coisas que {o} faz bem', 'Cinco coisas que {o} faz mal', 'Cinco coisas que tem no quarto de {o}',
  'Cinco músicas ou cantores que lembram {o}', 'Cinco coisas que {o} nunca faria', 'Cinco coisas de que {o} tem medo ou nojo', 'Cinco coisas que {o} faz antes de dormir',
  'Cinco coisas que {o} sempre esquece', 'Cinco presentes que {o} adoraria', 'Cinco assuntos que fazem {o} falar sem parar', 'Cinco coisas que estariam num museu sobre {o}',
  'c|Cinco coisas que fizeram você gostar de {o}', 'c|Cinco coisas pra fazer com {o} num fim de semana', 'c|Cinco lugares pra viajar com {o}', 'a|Cinco micos que são a cara de {o}', 'a|Cinco motivos pra chamar {o} pro rolê',
]

// ---------- Desenha aí
export const DESENHOS = `Gato Cachorro Pizza Praia Avião Chuveiro Cama Celular Sorvete Guarda-chuva Dinossauro Hambúrguer Violão Bicicleta Castelo Vulcão Fantasma Fogueira Pipoca Girafa
Óculos Foguete Sereia Polvo Churrasco Travesseiro Ronco Ressaca Preguiça Futebol Banheira Pinguim Cacto Abacaxi Montanha-russa Elefante Tubarão Borboleta Aranha Caracol
Tartaruga Coruja Jacaré Canguru Abelha Galinha Sapo Baleia Cobra Unicórnio Dragão Vampiro Bruxa Robô Múmia Pirata Astronauta Palhaço Bombeiro Médico
Escada Tesoura Martelo Relógio Vela Chave Mala Mochila Garrafa Xícara Geladeira Fogão Ventilador Televisão Câmera Microfone Tambor Piano Guitarra Trem
Barco Submarino Helicóptero Caminhão Moto Patins Semáforo Ponte Farol Igreja Escola Hospital Cinema Circo Fazenda Deserto Ilha Cachoeira Floresta Lua
Sol Arco-íris Raio Neve Tornado Nuvem Estrela Planeta Banana Melancia Uva Cenoura Milho Ovo Queijo Sushi Cachorro-quente Brigadeiro Bolo Coxinha
Pastel Café Cerveja Espelho Escova Pente Batom Chinelo Bota Gravata Vestido Boné Biquíni Meia Luva Coroa Anel Balão Pipa Dado
Baralho Xadrez Skate Surfe Boxe Vôlei Basquete Pescaria Acampamento Piquenique Aniversário Natal Carnaval Halloween Trânsito Elevador Insônia Fome Susto Espirro
Academia Dentista Ladrão Detetive Sonho Terremoto Labirinto Tesouro Bússola Mapa Âncora Escorpião Pavão Flamingo Morcego Camelo Zebra Leão Macaco Porco`.split(/\s+/)
  .concat(['c|Beijo', 'c|Casamento', 'c|Aliança', 'c|Coração partido', 'c|Ciúme', 'c|Abraço', 'c|Pedido de namoro', 'c|Lua de mel', 'c|Cupido', 'c|Conchinha', 'a|Fofoca', 'a|Selfie', 'a|Karaokê', 'a|Balada', 'Banho de chuva', 'Filme de terror', 'Boneco de neve', 'Papai Noel', 'Casa na árvore', 'Homem-Aranha', 'Pé de meia', 'Dor de barriga', 'Fila de banco', 'Chá de sumiço'])

// ---------- Duas verdades e uma mentira ("Conte sobre ...")
export const MENTIRA_TEMAS = [
  'a sua infância', 'coisas que você já comeu', 'micos que você já pagou', 'manias que você tem', 'qualquer coisa', 'viagens e lugares', 'a escola', 'medos que você tem',
  'coisas que você já quebrou', 'trabalhos que você já teve', 'a sua família', 'bichos na sua vida', 'coisas que você já perdeu', 'encontros com gente famosa', 'coisas que você faz sem ninguém ver', 'machucados e cicatrizes',
  'mentiras que você já contou', 'talentos escondidos', 'coisas que você já ganhou', 'festas e noitadas', 'o que você já fez por dinheiro', 'coisas que você nunca fez', 'a última semana',
  'c|a vida antes de vocês se conhecerem', 'c|o que você pensou quando vocês se conheceram', 'c|coisas que você já fez escondido por amor', 'a|paixões antigas', 'a|roubadas em que você já se meteu',
]

// ---------- Mesma palavra
export const SINTONIA_TEMAS = [
  'Uma cor', 'Um sabor de pizza', 'Uma coisa que tem na geladeira', 'Um animal', 'Um programa de sexta à noite', 'Um doce', 'Um cômodo da casa', 'Um presente clichê', 'Um nome de cachorro', 'Uma coisa que se leva pra praia',
  'Um mês do ano', 'Uma bebida', 'Uma parte do corpo', 'Uma fruta', 'Um esporte', 'Um país', 'Uma cidade do Brasil', 'Uma profissão', 'Um super-herói', 'Uma coisa redonda',
  'Uma coisa que faz barulho', 'Uma coisa que cheira bem', 'Uma coisa que cheira mal', 'Um instrumento musical', 'Uma marca de carro', 'Uma rede social', 'Uma peça de roupa', 'Um tempero', 'Um eletrodoméstico', 'Uma matéria da escola',
  'Uma coisa que quebra fácil', 'Um motivo pra chegar atrasado', 'Uma coisa que dá medo', 'Um inseto', 'Uma coisa que tem na bolsa', 'Um dia da semana', 'Um número de 1 a 10', 'Uma comida de festa junina', 'Um recheio de pastel', 'Uma coisa azul',
  'Uma coisa que se faz no domingo', 'Um sabor de sorvete', 'Uma flor', 'Um signo', 'Um personagem de desenho', 'Uma coisa que se perde sempre', 'Uma comida que gruda no dente', 'Um cantor ou cantora do Brasil', 'Uma coisa que tem no banheiro', 'Um lanche de madrugada',
  'Uma coisa que se pede emprestado', 'Um lugar com fila', 'Uma palavra pra "legal"', 'Uma coisa que todo mundo tem em casa', 'Um vilão', 'Uma coisa que voa', 'Uma coisa gelada', 'Um brinquedo de criança', 'Uma coisa que se compra na farmácia', 'Uma desculpa',
  'c|Um lugar pra viajar a dois', 'c|Uma palavra que descreve vocês', 'c|Um filme pra ver debaixo da coberta', 'c|Uma coisa que se faz na cama', 'c|Um nome de bebê', 'c|Uma música de vocês', 'c|Um motivo pra brigar', 'c|Um apelido de casal', 'c|Uma coisa romântica', 'c|Um lugar pra um beijo',
  'a|Um lugar pra ir com amigos', 'a|Uma palavra que descreve essa amizade', 'a|Uma coisa que se faz no churrasco', 'a|Um motivo pra sair do grupo',
]

// ---------- Stop
export const STOP_LETRAS = 'ABCDEFGHIJLMNOPQRSTUV'.replace('Q', '').split('')
export const STOP_CATEGORIAS = [
  'Nome', 'Cidade, estado ou país', 'Comida', 'Fruta ou verdura', 'Animal', 'Objeto', 'Cor', 'Marca', 'Profissão', 'Filme ou série', 'Parte do corpo', 'Algo que tem no quarto', 'Desculpa pra não sair de casa', 'Coisa que me irrita', 'Presente que eu adoraria', 'Música ou cantor',
  'Bebida', 'Personagem famoso', 'Coisa que tem na cozinha', 'Peça de roupa', 'Esporte ou brincadeira', 'Coisa que dá medo', 'Adjetivo', 'Verbo', 'Coisa que se acha na rua', 'Matéria ou assunto', 'Palavrão leve ou xingamento fofo', 'Nome de bicho de estimação', 'Coisa que cabe no bolso', 'Lugar pra se esconder',
  'Coisa de criança', 'Doença ou dor', 'Nome de banda inventada', 'Coisa que se leva na viagem', 'Motivo pra pedir demissão', 'Coisa que tem na praia', 'Apelido', 'Coisa cara', 'Coisa barulhenta', 'Sabor de sorvete',
  'c|Lugar pra um encontro', 'c|Apelido carinhoso', 'c|Motivo de ciúme', 'c|Coisa que o outro faz', 'a|Motivo pra brigar com amigo', 'a|Lugar pra um rolê',
]

// ---------- Desembaralha
export const PALAVRAS = `Cinema Pipoca Viagem Praia Chocolate Pizza Sorvete Domingo Preguiça Perfume Estrela Brigadeiro Jantar Travesseiro Pijama Surpresa Janela Cadeira Espelho Escada
Montanha Cachoeira Floresta Tempestade Relâmpago Oceano Deserto Planeta Foguete Telescópio Biblioteca Hospital Padaria Mercado Farmácia Cozinha Banheiro Varanda Garagem Elevador
Bicicleta Caminhão Helicóptero Submarino Tartaruga Elefante Borboleta Formiga Jacaré Golfinho Papagaio Coelho Abacaxi Morango Melancia Laranja Cenoura Tomate Batata Macarrão
Feijoada Churrasco Lasanha Panqueca Torrada Manteiga Guitarra Violino Bateria Microfone Palhaço Mágico Bombeiro Professor Dentista Cientista Astronauta Fantasma Vampiro Dragão
Tesouro Castelo Princesa Pirata Segredo Mistério Aventura Coragem Alegria Vergonha Paciência Silêncio Gargalhada Memória Caderno Mochila Lanterna Martelo Parafuso Tesoura`.split(/\s+/)
  .concat(['Beijo', 'Abraço', 'Namoro', 'Saudade', 'Carinho', 'Paixão', 'Aliança', 'Romance', 'Cafuné', 'Ciúme', 'Serenata', 'Coração', 'Encontro', 'Conchinha', 'Casamento'].map((p) => 'c|' + p), ['Amizade', 'Fofoca', 'Balada', 'Zoeira', 'Parceria', 'Resenha', 'Conselho', 'Karaokê'].map((p) => 'a|' + p))

// ---------- Termômetro do ciúme (casal). A frase completa fica: "E se {o} ..."
export const CIUME_SITUACOES = [
  'curtisse uma foto de três anos atrás de alguém do passado?', 'recebesse um "oi, sumido" às 23h47 e respondesse "kkkk oi"?', 'deixasse o celular virado pra baixo na mesa o jantar inteiro?', 'salvasse o contato de alguém do trabalho com um coração do lado?',
  'passasse dez minutos rindo pro celular e, quando você perguntasse, dissesse "nada não"?', 'fosse num happy hour "rapidinho" e voltasse às duas da manhã?', 'seguisse de volta aquela pessoa que você não suporta?', 'elogiasse o perfume de alguém na sua frente?',
  'tivesse uma amizade que manda bom dia todo santo dia?', 'mandasse áudio de quatro minutos pra outra pessoa e pra você só "kkk"?', 'deixasse sua mensagem sem resposta, mas postasse story nesse meio tempo?', 'chamasse você pelo nome de outra pessoa, sem querer?',
  'recebesse convite pro casamento de alguém do passado e quisesse ir?', 'dissesse que tem um crush famoso "sem defeito nenhum"?', 'curtisse quinze stories seguidos da mesma pessoa?', 'trocasse a senha do celular do nada?',
  'dançasse a noite toda com a mesma pessoa na festa da firma?', 'lembrasse de cabeça o aniversário de alguém do passado?', 'ganhasse um presente "do nada" de alguém do trabalho?', 'dissesse "essa pessoa me entende muito" sobre alguém que não é você?',
  'emprestasse o SEU moletom pra outra pessoa?', 'respondesse o grupo da faculdade em dois segundos e você em duas horas?', 'curtisse uma foto às três da manhã?', 'aparecesse sorrindo do lado da mesma pessoa em todas as fotos da festa?',
  'deixasse alguém usar aquele apelido que só você usa?', 'combinasse de ir na academia sempre no mesmo horário de uma pessoa muito bonita?', 'contasse um segredo pra alguém antes de contar pra você?', 'dissesse que alguém do seu passado "até que é gente boa"?',
  'ficasse meia hora conversando com alguém na fila do mercado?', 'pedisse a sua opinião sobre a roupa... pra sair sem você?', 'aceitasse carona de alguém do trabalho todo dia?', 'guardasse uma carta antiga de amor numa gaveta?',
  'dissesse "você não conhece" quando você perguntasse quem é?', 'assistisse ao episódio novo da série de vocês com outra pessoa?', 'recebesse um elogio na rua e contasse pra você com orgulho?', 'fizesse par com outra pessoa numa aula de dança?',
  'comentasse "que isso, hein" na foto de alguém?', 'desse risada demais da piada sem graça de outra pessoa?', 'levasse alguém no restaurante de vocês?', 'apagasse uma conversa e dissesse que era pra liberar espaço?',
  'tivesse uma foto antiga com alguém do passado ainda no perfil?', 'virasse melhor amigo ou amiga de quem já deu em cima?', 'recebesse mensagem com "saudade" de um número sem nome?', 'fosse viajar com a turma e esquecesse de avisar que chegou?',
  'dissesse que no relacionamento anterior "isso não acontecia"?', 'elogiasse a comida da pessoa que namorou antes de você?', 'mandasse a mesma música que é de vocês pra outra pessoa?', 'colocasse foto nova no perfil e a primeira curtida fosse sempre da mesma pessoa?',
  'marcasse um café com alguém "só pra botar o papo em dia"?', 'sonhasse com outra pessoa e resolvesse contar?', 'dissesse que gosta mais do cabelo de outra pessoa?', 'esquecesse o aniversário de namoro, mas lembrasse o de um colega?',
]
// ---------- Termômetro da treta (amigos)
export const TRETA_SITUACOES = [
  'lesse sua mensagem e respondesse só três dias depois?', 'cancelasse o rolê dez minutos antes?', 'comesse o último pedaço da sua pizza sem perguntar?', 'contasse o final da série que você está vendo?', 'pegasse seu carregador emprestado e nunca mais devolvesse?',
  'postasse a sua pior foto e marcasse você?', 'contasse um segredo seu no meio da roda?', 'chegasse uma hora depois e dissesse "tô chegando"?', 'esquecesse o seu aniversário?', 'marcasse um churrasco e avisasse você só no dia?',
  'devolvesse sua roupa manchada?', 'fizesse as pazes com quem você não suporta?', 'pedisse dinheiro emprestado e aparecesse com tênis novo?', 'furasse a sua fila no videogame a noite toda?', 'roubasse a sua ideia e levasse o crédito?',
  'usasse o seu streaming e mudasse a senha?', 'ficasse no celular enquanto você conta uma coisa séria?', 'dissesse "eu avisei" bem na pior hora?', 'levasse uma pessoa chata pro rolê sem avisar?', 'dormisse no seu sofá e deixasse tudo bagunçado?',
  'mandasse um áudio de nove minutos sem contexto?', 'saísse sem pagar a parte da conta?', 'criasse um grupo sem você?', 'desse em cima da pessoa de quem você gosta?', 'corrigisse o seu português na frente de todo mundo?',
  'arranhasse o seu carro e contasse uma semana depois?', 'risse na hora em que você caiu?', 'pedisse sua opinião e fizesse exatamente o contrário?', 'vendesse o presente que você deu?', 'falasse mal da sua comida?',
  'colocasse você no viva-voz sem avisar?', 'escolhesse a playlist da viagem inteira?', 'contasse a sua história como se fosse outra pessoa?', 'dissesse que você está igualzinho a dez anos atrás, com aquela cara?', 'prometesse ajudar na mudança e sumisse?',
  'jogasse o seu jogo e salvasse por cima do seu progresso?', 'respondesse "k" pro seu textão?', 'combinasse de não gastar e aparecesse com presente caro?', 'acordasse você às seis da manhã de sábado sem motivo?', 'ganhasse de você neste jogo e passasse a semana lembrando?',
]
export const TERMO = {
  ciume: { cartas: 20, limite: 10, titulo: 'Ciúme', lista: CIUME_SITUACOES, reacoes: [{ v: 0, t: 'De boa' }, { v: 1, t: 'Reparei' }, { v: 2, t: 'Fiquei de cara' }, { v: 10, t: 'Senti ciúme' }] },
  treta: { cartas: 20, limite: 10, titulo: 'Treta', lista: TRETA_SITUACOES, reacoes: [{ v: 0, t: 'De boa' }, { v: 1, t: 'Respirei fundo' }, { v: 2, t: 'Fechei a cara' }, { v: 10, t: 'Deu treta' }] },
}

// ---------- Sintonia fina: as duas pontas de cada escala
export const ESCALAS = [
  ['Frio', 'Quente'], ['Barato', 'Caro'], ['Fácil', 'Difícil'], ['Feio', 'Bonito'], ['Chato', 'Divertido'], ['Lento', 'Rápido'], ['Leve', 'Pesado'], ['Silencioso', 'Barulhento'], ['Inútil', 'Essencial'], ['Seguro', 'Perigoso'],
  ['Comida ruim', 'Comida boa'], ['Cheira mal', 'Cheira bem'], ['Coisa de criança', 'Coisa de idoso'], ['Brega', 'Chique'], ['Normal', 'Esquisito'], ['Pequeno', 'Gigante'], ['Fora de moda', 'Na moda'], ['Ninguém conhece', 'Todo mundo conhece'], ['Triste', 'Feliz'], ['Não dá medo', 'Dá pavor'],
  ['Desculpa ruim', 'Desculpa boa'], ['Presente ruim', 'Presente bom'], ['Mole', 'Duro'], ['Seco', 'Molhado'], ['Pecado leve', 'Pecado grave'], ['Filme ruim', 'Filme bom'], ['Música de velório', 'Música de festa'], ['Dura pouco', 'Dura pra sempre'], ['Animal calmo', 'Animal bravo'], ['Trabalho tranquilo', 'Trabalho estressante'],
  ['Superestimado', 'Subestimado'], ['Doce', 'Salgado'], ['Dá sono', 'Dá energia'], ['Coisa de rico', 'Coisa de pobre'], ['Pouco saudável', 'Muito saudável'], ['Só faço sem ninguém ver', 'Faço na frente de todo mundo'],
  ['c|Nada romântico', 'Muito romântico'], ['c|Primeiro encontro ruim', 'Primeiro encontro perfeito'], ['c|Motivo bobo pra brigar', 'Motivo sério pra brigar'], ['a|Rolê furado', 'Rolê inesquecível'], ['a|Perdoo na hora', 'Não perdoo nunca'],
]

// ---------- Só emoji
export const EMOJI_TITULOS = [
  'Titanic', 'O Rei Leão', 'Procurando Nemo', 'Homem-Aranha', 'Harry Potter', 'Jurassic Park', 'Frozen', 'Shrek', 'Toy Story', 'Tubarão', 'Batman', 'Branca de Neve', 'A Bela e a Fera', 'Rocky', 'Piratas do Caribe', 'Ratatouille', 'Up', 'King Kong', 'O Mágico de Oz', 'Cinderela',
  'Chuva de verão', 'Dor de cabeça', 'Fim de semana na praia', 'Dormir no ponto', 'Lua de mel', 'Noite de pizza', 'Dia de faxina', 'Pagar mico', 'Matar a saudade', 'Engolir sapo', 'Chutar o balde', 'Cabeça nas nuvens', 'Coração de pedra', 'Tempestade em copo d’água', 'Pé na jaca', 'Quem tem boca vai a Roma', 'Gato escaldado tem medo de água fria', 'Tirar o cavalinho da chuva', 'Viajar de avião', 'Festa de aniversário',
  'Show de rock', 'Corrida de carro', 'Jantar romântico', 'Filme de terror', 'Ressaca de domingo', 'Café da manhã na cama', 'Banho de cachorro', 'Pescar no rio', 'Trânsito na chuva', 'Acampar na floresta', 'Passar vergonha', 'Ganhar na loteria', 'Perder o voo', 'Primeiro beijo', 'Casamento na praia', 'Dormir de conchinha', 'Carnaval', 'Copa do Mundo', 'Natal em família', 'Dieta na segunda',
]

// ---------- Lista relâmpago
export const LISTA_TEMAS = [
  'Coisas que tem na geladeira', 'Sabores de pizza', 'Animais com quatro patas', 'Coisas vermelhas', 'Países', 'Marcas de carro', 'Coisas pra levar na praia', 'Frutas', 'Filmes de animação', 'Cantores brasileiros', 'Coisas que tem no banheiro', 'Profissões', 'Coisas que fazem barulho', 'Esportes', 'Cidades do Brasil',
  'Comidas de festa', 'Super-heróis', 'Coisas que cabem na mão', 'Aplicativos de celular', 'Instrumentos musicais', 'Coisas que tem na escola', 'Bebidas', 'Coisas que se faz no domingo', 'Partes do corpo', 'Coisas brancas', 'Animais que vivem na água', 'Séries de TV', 'Coisas que quebram', 'Peças de roupa', 'Doces',
  'Coisas que dão medo', 'Desculpas pra faltar no trabalho', 'Coisas que se perde', 'Personagens de desenho', 'Coisas que tem na cozinha', 'Motivos pra acordar cedo', 'Coisas que voam', 'Jogos e brincadeiras', 'Coisas de festa junina', 'Coisas que custam menos de 10 reais',
  'c|Apelidos de casal', 'c|Programas a dois', 'c|Motivos bobos pra brigar', 'c|Músicas de amor', 'a|Coisas pra levar num churrasco', 'a|Frases que todo grupo de amigos fala',
]

// ---------- Verdade ou desafio
export const VERDADES = [
  'Qual foi a última mentira que você contou?', 'Qual foi o maior mico da sua vida?', 'O que você nunca contou pros seus pais?', 'Qual é a coisa mais boba que já fez você chorar?', 'Qual foi a compra mais inútil que você já fez?', 'O que você pesquisou por último no celular?',
  'Que hábito seu você esconde de todo mundo?', 'De quem você já teve inveja, e por quê?', 'Qual foi a pior nota ou bronca que você já levou?', 'Se você ficasse invisível por um dia, o que faria primeiro?', 'Qual música você ama e tem vergonha de admitir?', 'Qual foi a última coisa que você fez escondido?',
  'Qual é o seu maior arrependimento deste ano?', 'O que você faria se tivesse certeza de que ninguém ia descobrir?', 'Que elogio você nunca esqueceu?', 'Qual parte do seu dia você mais gosta e nunca falou?',
  'c|O que você pensou de {o} no primeiro dia?', 'c|Qual foi a última vez que {o} deixou você com ciúme?', 'c|O que {o} faz que derrete você na hora?', 'c|Que mania de {o} você finge que não incomoda?', 'c|Qual foi o beijo de vocês que você mais lembra?', 'c|Em que momento você percebeu que gostava de verdade de {o}?', 'c|O que você ainda quer viver com {o}?', 'c|Qual roupa de {o} você mais gosta?', 'c|Já fuçou o celular de {o}? Vale a verdade.', 'c|Qual foi a coisa mais bonita que {o} já fez por você?', 'c|Que mensagem de {o} você já releu várias vezes?', 'c|O que você contou pros amigos quando conheceu {o}?',
  'a|Qual foi a pior impressão que você já teve de {o}?', 'a|Já falou mal de {o}? Do quê?', 'a|Quem do grupo você ligaria por último numa emergência?', 'a|Que conselho de {o} foi péssimo?', 'a|De quem você já gostou e nunca contou pra {o}?', 'a|Que história você aumenta toda vez que conta?', 'a|O que você faria se {o} namorasse alguém que você não suporta?', 'a|Que favor você deve pra {o}?', 'a|Qual foi o rolê em que você quis ir embora e fingiu que estava ótimo?', 'a|O que {o} tem que você queria ter?',
]
export const DESAFIOS = [
  'Mande um áudio cantando o refrão da última música que você ouviu.', 'Mostre ou mande a décima foto da sua galeria.', 'Fale o alfabeto de trás pra frente até onde conseguir, em voz alta.', 'Faça sua melhor imitação de {o}.', 'Fale por 20 segundos sem parar sobre pão.', 'Tire a careta mais feia que conseguir e mostre pra {o}.',
  'Fique em um pé só até o outro julgar. Se encostar, perdeu.', 'Fale uma frase inteira com sotaque de outro estado.', 'Mostre sua última conversa com figurinha.', 'Faça dez polichinelos agora.', 'Diga um trava-língua três vezes, bem rápido.', 'Imite um animal até {o} adivinhar qual é.', 'Conte uma piada. Se {o} não rir, não cumpriu.', 'Escreva o nome de {o} com o cotovelo no celular e mande.', 'Dance por 15 segundos sem música.', 'Narre o que está acontecendo agora como se fosse um jogo de futebol.',
  'c|Faça uma declaração de amor em voz de locutor de rádio.', 'c|Dê um beijo em {o}. Se estiver longe, mande um áudio de beijo.', 'c|Olhe nos olhos de {o} por 20 segundos sem rir. De longe, vale por vídeo.', 'c|Diga três coisas que você ama em {o} em dez segundos.', 'c|Faça uma massagem na mão de {o} por 30 segundos, ou fique devendo.', 'c|Invente agora um apelido novo pra {o} e use até o fim da noite.', 'c|Reencene a primeira conversa de vocês.', 'c|Mande a sua foto favorita com {o}.', 'c|Cante um trecho de música romântica olhando pra {o}.', 'c|Convide {o} pra um encontro como se fosse a primeira vez.',
  'a|Mande "preciso contar uma coisa" pra alguém do grupo e espere cinco minutos pra responder.', 'a|Deixe {o} escolher sua foto de perfil até amanhã.', 'a|Elogie {o} por 20 segundos sem brincar.', 'a|Mostre a foto mais antiga que você tem de {o}.', 'a|Mande um áudio de bom dia motivacional pro último contato da sua lista.', 'a|Conte o seu pior encontro como se fosse trailer de filme.', 'a|Fale mal de você como se fosse {o}.', 'a|Invente um grito de guerra pra essa amizade.',
]
