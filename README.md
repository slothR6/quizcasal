# Quem conhece quem?

Na sala, os dois votam nos jogos ao vivo (`src/votacao.js`): voto dos dois entra, sem voto sai, e com um voto só quem não votou decide se topa. Se nada sobrar, sorteia um jogo de cada um. Jogos: Cinco coisas, Desenha aí, Duas verdades e uma mentira, Mesma palavra, Quem conhece quem, Stop, Mão rápida, Desembaralha e Termômetro do ciúme. Tem chat da partida, que continua ao trocar de jogo. Conteúdo em `src/jogos.js`.

Jogo para casal, cada um no seu celular. Três rodadas:

1. **Quem me conhece mais**: cada um responde sobre si e tenta adivinhar a resposta do outro. 1 ponto por acerto.
2. **Eu ou você?**: os dois votam em quem tem mais a ver com a frase. Se baterem, ponto de sintonia do casal.
3. **Memórias**: os dois escrevem o que lembram e um dá nota pra resposta do outro (acertou 1, quase 0,5, errou 0).

O jogo é ao vivo: os dois clicam em "Tô pronto", tem contagem 3, 2, 1 e as perguntas aparecem juntas nos dois celulares, com o mesmo tempo (30s; 60s pra escrever as memórias). Passa sozinho quando os dois respondem ou o tempo acaba. Dá pra encerrar e recomeçar (ou pedir revanche no final) se os dois toparem.
Tempos: `TEMPO` no topo de `src/main.js`.

No final: "Vocês se conhecem X%" e quem conhece mais.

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

## Mudar as perguntas
Tudo fica em `src/perguntas.js`. Cada pergunta tem um `id` único; na rodada 1 são sempre 4 opções.
Quantas entram em cada partida: `POR_PARTIDA` no fim do arquivo (hoje 6 + 6 + 4).

## Observações
- Qualquer pessoa com o código consegue ver a sala. Para um jogo de casal está ótimo, só não escreva nada que não possa ser lido.
- Para limpar salas antigas, tem um `delete` comentado no fim do `supabase.sql`.
