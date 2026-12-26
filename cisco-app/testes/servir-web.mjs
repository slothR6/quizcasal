// Serve a versão web com os mesmos cabeçalhos de segurança do vercel.json: node testes/servir-web.mjs PASTA [porta]
import { createServer } from 'node:http'
import { readFileSync, existsSync } from 'node:fs'
import { join, extname, normalize } from 'node:path'
const [pasta, porta = 4175] = process.argv.slice(2)
const regra = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url))).headers.find((h) => h.source.startsWith('/cisco/app/'))
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wasm': 'application/wasm' }
createServer((q, r) => {
  // sem caminho de apoio aqui: quem testa isso é o rota.mjs
  if (q.url.startsWith('/api/rota')) return r.writeHead(200, { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization' }).end('{}')
  let c = normalize(new URL(q.url, 'http://x').pathname)
  if (c.endsWith('/')) c += 'index.html'
  const arq = join(pasta, c)
  if (!existsSync(arq)) return r.writeHead(404).end()
  // o Supabase do teste é local
  if (c.startsWith('/cisco/app/')) for (const h of regra.headers) r.setHeader(h.key, h.value.replaceAll('https://*.supabase.co', 'https://*.supabase.co http://127.0.0.1:54321').replace('wss://*.supabase.co', 'wss://*.supabase.co ws://127.0.0.1:54321').replaceAll('https://quizcasal.vercel.app', 'https://quizcasal.vercel.app http://localhost:4175'))
  r.setHeader('content-type', TIPOS[extname(arq)] ?? 'application/octet-stream')
  r.end(readFileSync(arq))
}).listen(+porta)
