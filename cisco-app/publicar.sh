#!/usr/bin/env bash
# Gera o instalador assinado e põe na página: ./publicar.sh CHAVE_DE_ATUALIZACAO "o que mudou"
# Antes, suba a versão em src-tauri/tauri.conf.json, Cargo.toml e package.json.
# Vai ao ar quando a mudança em public/cisco/ chega na main; os programas instalados oferecem a atualização sozinhos.
set -euo pipefail
cd "$(dirname "$0")"
grep -q VITE_CISCO_KEY=. .env.production.local
export TAURI_SIGNING_PRIVATE_KEY="$(cat "$1")" TAURI_SIGNING_PRIVATE_KEY_PASSWORD=""
npx tauri build --target x86_64-pc-windows-gnu
versao=$(node -p "require('./src-tauri/tauri.conf.json').version")
gerado="src-tauri/target/x86_64-pc-windows-gnu/release/bundle/nsis/Cisco Voice_${versao}_x64-setup.exe"
mkdir -p ../public/cisco
cp "$gerado" ../public/cisco/CiscoVoice-Instalador.exe
node -e '
  const [versao, assinatura, notas] = process.argv.slice(1)
  const url = "https://quizcasal.vercel.app/cisco/CiscoVoice-Instalador.exe"
  console.log(JSON.stringify({ version: versao, notes: notas, pub_date: new Date().toISOString(), platforms: { "windows-x86_64": { signature: assinatura, url } } }, null, 2))
' "$versao" "$(cat "$gerado.sig")" "${2:-}" > ../public/cisco/versao.json
echo "pronto: $versao"
