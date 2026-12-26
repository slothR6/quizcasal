# Cisco Voice

Aplicativo de Windows para falar com amigos: ligação a dois de voz e transmissão de tela, direto de um PC para o outro sempre que as redes deixam, com perfil e tema personalizáveis.

- `src/`: interface e call (Vite, sem framework). `call.js` é a conexão WebRTC, `ligacao.js` é chamar/tocar/atender, `sala.js` a tela da call, `visual.js` temas e enfeites, `musica.js` a música juntos, `conversa.js` o chat (o mesmo no centro e ao lado da ligação) e `voz.js` as mensagens de voz, `inicio.js` o início e as estatísticas, `loja.js` a loja (os itens e as coleções ficam em `visual.js`, os desenhos em `enfeites.js`), `jogos.js` os minigames, `transmitir.js` reconhece o que está aberto para transmitir com um clique, `lousa.js` o desenho em cima da tela transmitida (`risco.html` é a camada transparente no PC de quem transmite; o lado Windows está em `src-tauri/src/tela.rs`).
- `../public/cisco/tocador.html` e `../api/musica.js`: tocador do YouTube e busca, servidos pela Vercel. A busca por nome precisa da variável `YOUTUBE_KEY` na Vercel; colar link funciona sem ela.
- `src/rota.js` e `../api/rota.js`: caminho de apoio. Quando a internet de um dos dois não deixa a conexão direta abrir, a ligação passa pelo TURN da Cloudflare, sem perder a criptografia de ponta a ponta. Precisa de `TURN_KEY_ID` e `TURN_KEY_SECRET` na Vercel (chave criada em Realtime > TURN Server, não no Serverless SFU). `https://quizcasal.vercel.app/api/rota` aberto no navegador diz se está funcionando. Grátis até 1.000 GB por mês; um filme gasta uns 3,6 GB por hora.
- `src-tauri/`: casca do Windows (Tauri 2, usa o WebView2 que já vem no sistema).
- `supabase/001_cisco_voice.sql`: contas, perfis, fotos e canais. Já aplicado. A trava de contas fica em `cv_config.max_contas`.
- `supabase/002_amizades.sql`: amizades por nome de usuário; cada um só vê, liga e escuta quem aceitou.
- `supabase/003_ligacoes.sql`: estatísticas de cada dupla (só números). `cv_estatisticas` aceita um período, para a retrospectiva do ano.
- `supabase/004_conversas.sql`: chat. Só os dois leem; escrever, só pelas funções `cv_enviar`, `cv_editar`, `cv_apagar` e `cv_fixar`. Anexos no bucket privado `cv-anexos`: 25 MB por arquivo, e a trava `cv_cabe_mais` para em 900 MB (o plano grátis dá 1 GB para o projeto todo).
- `supabase/006_criptografia.sql`: criptografia de ponta a ponta. O banco guarda só o pacote cifrado e as chaves públicas de cada aparelho (`cv_aparelhos`). Quem cifra e decide em quem confiar é `src/cofre.js`, e as telas de confirmação ficam em `src/seguranca.js`. Regras: a chave privada nunca sai do aparelho; aparelho novo não abre o que veio antes dele; na própria conta só vale aparelho confirmado nos dois lados; num amigo vale o primeiro visto e os que ele assinou, e o código do cadeado tira a dúvida. O servidor ainda sabe quem fala com quem, quando e o tamanho; perfil e estatísticas não são cifrados. Não há sigilo futuro (*forward secrecy*): quem roubar um aparelho desbloqueado lê o que ele lê. `testes/conversa.cjs` ataca com o banco inteiro na mão.
- `supabase/005_seguranca.sql`: limite de ritmo e de espaço por conta. `testes/banco.mjs` tem os ataques de um amigo em comum tentando ver a conversa dos outros: rode sempre que mexer no banco. `testes/servir-web.mjs` serve a versão do celular com os cabeçalhos de segurança do `vercel.json`.

Gerar o instalador (Linux com `mingw-w64`, `nsis` e o target `x86_64-pc-windows-gnu`, ou Windows):

```
cp .env.example .env.production.local   # preencher com o projeto do Supabase
npm ci && npx tauri build --target x86_64-pc-windows-gnu
```

Publicar uma versão: `./publicar.sh CHAVE "o que mudou"`, commit e merge na main. A chave privada de atualização **nunca** entra no repositório; sem ela os programas instalados não aceitam versões novas.

Testes: `testes/banco.mjs`, `testes/app.cjs`, `testes/musica.cjs` e `testes/atualizar.cjs` num Supabase local (`npx vite build --mode teste` com `.env.teste.local`); `testes/windows.mjs` roda sozinho no GitHub Actions. `testes/rota.mjs` põe cada pessoa numa rede separada, com roteador bom, ruim ou sem UDP, e confere se a ligação abre: rode sempre que mexer em `call.js`, `sinal.js` ou `rota.js`.

## Versão web (celular)

`npm run web` gera `public/cisco/app/`, que vai ao ar em https://ciscovoice.vercel.app/cisco/app/ quando chega na main. É o mesmo programa, com `src/web.css` para telas pequenas. Usa `.env.web.local` (mesmos nomes do `.env.example`), e **só a chave publicável** do Supabase pode ir ali, porque o resultado é público. Rode de novo a cada versão, para o celular não ficar para trás. Teste: `testes/celular.cjs`.

**Limite da Vercel:** o plano grátis aceita 100 publicações por dia, e cada push em qualquer branch gasta uma. Junte as mudanças em poucos pushes. Se a versão nova depender de uma migração, confira antes se a Vercel está publicando: o status do último commit não pode dizer `rate limited`.
