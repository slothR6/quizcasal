# Cisco Voice

Aplicativo de Windows para duas pessoas: ligação de voz e transmissão de tela direto de um PC para o outro, com perfil e tema personalizáveis.

- `src/`: interface e call (Vite, sem framework). `call.js` é a conexão WebRTC, `ligacao.js` é chamar/tocar/atender, `sala.js` a tela da call, `visual.js` temas e enfeites.
- `src-tauri/`: casca do Windows (Tauri 2, usa o WebView2 que já vem no sistema).
- `supabase/001_cisco_voice.sql`: contas, perfis, fotos e canais. Já aplicado. O limite de contas fica em `cv_config.max_contas`.

Gerar o instalador (Linux com `mingw-w64`, `nsis` e o target `x86_64-pc-windows-gnu`, ou Windows):

```
cp .env.example .env.production.local   # preencher com o projeto do Supabase
npm ci && npx tauri build --target x86_64-pc-windows-gnu
```

Testes: `testes/banco.mjs` e `testes/app.cjs` num Supabase local (`npx vite build --mode teste` com `.env.teste.local`); `testes/windows.mjs` roda sozinho no GitHub Actions.
