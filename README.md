# Valendo

Jogos ao vivo pra duas pessoas ou pra turma toda, cada um no seu celular ou computador. Quem cria a sala escolhe **casal**, **dois amigos** (27 jogos cada, com o próprio conteúdo), **em grupo** (de 2 a 8 pessoas, 21 jogos) ou **contra o robô**.

Fluxo a dois: os dois votam na galeria (voto dos dois entra, sem voto sai), combinam os jogos que só um escolheu, tocam em "Começar" e jogam na ordem. No fim de cada jogo dá pra seguir pro próximo, jogar de novo, repetir a sequência ou escolher outros, sempre com o ok dos dois. A conversa continua entre um jogo e outro.

Em grupo: quem criou a sala manda o link, cada um entra com um apelido e pede o jogo que quer; quem comanda começa. Se essa pessoa cair, o comando passa pra outra e a partida continua. Quem chega no meio entra na hora ou assiste até a próxima partida.

Cores (a dois): azul é sempre você; o outro é vinho no modo casal (papel creme) e laranja no modo amigos (papel verde). A faixa no alto da tela diz de quem é a vez ou sobre quem é a pergunta.

## Onde fica cada coisa
- `src/conteudo.js`: todas as perguntas, palavras e cartas. `c|` no começo é só do modo casal, `a|` só do modo amigos, sem marca vale pros dois.
- `src/jogos.js`: lista de jogos e sorteio. Cada celular lembra o que já saiu e só repete quando acabar o que é novo.
- `src/main.js`: sala, sincronia, relógio e os jogos mais antigos. `src/novos.js` e `src/mais.js`: os outros jogos.
- `src/zerou.js`: Zerou, jogo de descarte com as regras clássicas (cor/número, Pula, Inverte, +2, Coringa, +4 com blefe e dúvida, aviso na última carta). Regras determinísticas a partir da semente do baralho, mesa animada, desenho das cartas e o lance do robô.
- `src/disputa.js`: jogos de disputa. Nas mesas (Quatro em linha, Batalha naval, Pontinhos, Velha, Memória) cada jogador guarda só os próprios lances e a partida é refeita a partir deles; Cor enganosa, Sequência e Cabo de guerra são ao mesmo tempo, com placar ao vivo.
- `src/aovivo.js`: base dos jogos ao vivo (posição pela transmissão direta, chegada no banco). `src/subida.js` é a Subida e `src/corrida.js` liga as duas corridas à partida. O Kart é 3D (Three.js): `src/kart-pista.js` tem pista e regras sem tela, `src/kart.js` os comandos e o painel, `src/kart3d.js` o mundo e a foto da loja e `src/kart-modelos.js` as peças; o 3D só é baixado quando alguém vai correr ou abre o Kart na loja. Nenhuma imagem é baixada: `src/kart-texturas.js` calcula cor, relevo e brilho do chão a partir de ruído, e `src/kart-luz.js` faz céu, névoa, brilho, borrão de velocidade, cor de filme, poeira e fachos. `Mundo.capricho(n)` escolhe a qualidade: 2 no computador, 1 no celular e 0 (sem relevo, sombra do sol nem lago espelhado) quando o aparelho não dá conta; a descida é automática. Regras e mapas em `src/subida-mapa.js` e `src/kart-pista.js`.
- `src/mira.js`: Dardos (só o arremesso) e Arco e flecha (segurar, mirar, soltar), em canvas. Guarda só onde cada tiro caiu; o voo é animado nos dois lados.
- `src/hud.js`: o que fica por cima dos jogos de disputa (placar pequeno, botões do canto, aviso "Sua vez") e a tela cheia do navegador. `bordas()` diz às cenas quanto espaço deixar pro placar e pro entalhe do celular.
- `src/loja.js`: a loja, separada por jogo. `abrirLoja(jogo)` abre direto na página de um jogo; é o que faz o "Trocar visual" da explicação. `src/visual.js` tem o catálogo (`LOJA`, cada item com `preco`), as escolhas da pessoa e as do outro, que chegam pela sala no passo -7. `src/boneco.js` desenha o personagem.
- `src/robo.js`: modo contra o robô. A sala fica só no aparelho (código `ROBO-`, `solo` em `src/backend.js`) e o robô é o jogador 2. `JOGOS_ROBO` diz em quais jogos ele entra; `src/robo-pilotos.js` dirige na Subida e no Kart com as mesmas regras da tela.
- `src/grupo/`: a sala em grupo, separada do jogo a dois. `motor.js` é a sala, a sincronia e o relógio (o mapa de como tudo é guardado nas mesmas duas tabelas está no começo do arquivo); `catalogo.js` lista os jogos e as fases; `rapidos.js`, `festa.js`, `mesa.js` e `cena.js` são os tipos de fase; `frases.js` tem o conteúdo próprio de grupo. **Praga na estufa** (de 4 a 8 pessoas, no estilo dos jogos de impostor com mapa) fica em `praga-mapa.js` (o mapa e as regras), `praga-tarefas.js` (as 14 tarefas) e `praga.js` (a cena, a reunião e o resultado). Kart, Batalha naval, Velha e Quatro em linha continuam só a dois.
- `src/festa.js`: comemoração do resultado final.
- `src/entrada.js`: tela inicial e os dois modos. `src/presenca.js`: aviso de quem saiu, trocou de app ou ficou sem sinal.
- `src/votacao.js`: votação, com os jogos separados por tipo (`TIPOS` em `src/jogos.js`). `src/chat.js`: conversa. `src/tela.js`: tamanho da tela, teclado do celular e o layout do computador (`.pc`, e `.largo` quando cabe em duas colunas).
- `src/som.js`: música, efeitos e os controles de volume. As músicas são próprias, feitas em `ferramentas/compor.js`.
- `src/backend.js`: Supabase. Cada jogada aparece na hora, vai direto pro outro celular (Realtime Broadcast) e é gravada no banco em seguida. Se a transmissão direta falhar, os avisos do banco e uma conferência a cada 2,5 s seguram.

Pra testar rápido: `?teste-rapido` encurta os tempos e `?lento=800` (só sem Supabase) simula internet ruim.

Sem login: um cria a sala e recebe um código de 4 letras, o outro entra com o código e um apelido.
Se fechar o navegador no meio, é só entrar de novo com o mesmo código e o mesmo apelido.

## Testar no computador (sem configurar nada)

```
npm install
npm run dev
```

Abra o endereço que aparecer em **duas abas** do mesmo navegador: uma cria a sala, a outra entra.
Sem as chaves do Supabase o jogo roda em "modo de teste" (só entre abas do mesmo navegador).

## Colocar no ar (uns 10 minutos)

### 1. Supabase (banco + tempo real, plano grátis)
1. Em https://supabase.com crie um projeto novo (ex.: `quiz-casal`). Pode usar outra senha qualquer, ela não vai no site.
2. Menu **SQL Editor** > New query > cole todo o arquivo `supabase.sql` > **Run**.
3. Menu **Project Settings > API Keys** (ou "Data API"): copie a **Project URL** e a **Publishable key** (ou a "anon public"). Nunca use a `service_role`/secret.

> Já está feito: as tabelas foram criadas no mesmo Supabase do estoque (migration 018 do repo gestaogyhj).

### 2. Vercel
1. Suba esta pasta para um repositório no GitHub e importe em https://vercel.com/new (ele reconhece que é Vite sozinho).
2. Antes de clicar em Deploy, em **Environment Variables** adicione:
   - `NEXT_PUBLIC_SUPABASE_URL` = a Project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = a Publishable key
   (os mesmos dois valores do projeto do estoque na Vercel; os nomes `VITE_...` também funcionam)
3. Deploy. Se adicionar as variáveis depois, faça um **Redeploy** (elas entram no momento do build).

## Observações
- Qualquer pessoa com o código consegue ver a sala. Para um jogo de casal está ótimo, só não escreva nada que não possa ser lido.
- Para limpar salas antigas, tem um `delete` comentado no fim do `supabase.sql`.
