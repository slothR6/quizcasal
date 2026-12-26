// A ligação entre duas casas de verdade: cada navegador numa rede separada, atrás do próprio roteador.
//   node testes/rota.mjs PASTA_DO_BUILD [PASTA_DE_UM_BUILD_ANTIGO]     (Linux, como root, com iproute2, iptables, socat e coturn)
// Precisa do Supabase local do app.cjs. Usa a api/rota.js de verdade, com uma Cloudflare de mentira que entrega o coturn.
// Roteador "ruim": muda de porta a cada destino (NAT simétrico, comum em operadora), então o caminho direto não abre.
import { execSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname, join } from 'node:path'
const { chromium } = createRequire(import.meta.url)('playwright')
const [NOVO, VELHO] = process.argv.slice(2)
const K = process.env.K ?? '0' // para rodar várias ao mesmo tempo: K=1 SO=nova node testes/rota.mjs ...
const T = '/tmp/cisco-rota' + K
const IP = `10.9.${K}`
const sh = (c) => execSync(c, { stdio: ['ignore', 'pipe', 'pipe'] }).toString()
const tenta = (c) => { try { return sh(c) } catch { return '' } }
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
const filhos = []

function limpar() {
  filhos.forEach((f) => f.kill())
  for (const n of ['casaA', 'casaB', 'rotA', 'rotB', 'rua']) tenta(`ip netns del ${n + K}`)
  tenta('ip link del cvrua' + K)
}
process.on('exit', limpar)
process.on('SIGINT', () => process.exit(1))

// ---- as redes: casaX -> rotX -> rua (onde fica o servidor)
limpar()
mkdirSync(T, { recursive: true })
for (const n of ['rua', 'rotA', 'rotB', 'casaA', 'casaB']) sh(`ip netns add ${n + K} && ip -n ${n + K} link set lo up`)
sh(`ip -n rua${K} link add ponte type bridge && ip -n rua${K} link set ponte up`)
sh(`ip link add cvrua${K} type veth peer name serv netns rua${K} && ip addr add ${IP}.1/24 dev cvrua${K} && ip link set cvrua${K} up && ip -n rua${K} link set serv master ponte up`)
;['A', 'B'].forEach((x, i) => {
  const [r, c, lan] = ['rot' + x + K, 'casa' + x + K, `192.168.${10 + i}`]
  sh(`ip link add wan netns ${r} type veth peer name p${x} netns rua${K} && ip -n rua${K} link set p${x} master ponte up`)
  sh(`ip -n ${r} addr add ${IP}.${10 + i}/24 dev wan && ip -n ${r} link set wan up`)
  sh(`ip link add lan netns ${r} type veth peer name eth0 netns ${c}`)
  sh(`ip -n ${r} addr add ${lan}.1/24 dev lan && ip -n ${r} link set lan up && ip -n ${c} addr add ${lan}.2/24 dev eth0 && ip -n ${c} link set eth0 up && ip -n ${c} route add default via ${lan}.1`)
  sh(`ip netns exec ${r} sysctl -qw net.ipv4.ip_forward=1`)
  // uma segunda placa que não leva a lugar nenhum, como a de um VirtualBox
  sh(`ip -n ${c} link add vbox type veth peer name vbox2 && ip -n ${c} link set vbox2 up && ip -n ${c} addr add 10.55.${i}.2/24 dev vbox && ip -n ${c} link set vbox up`)
  // o app fala com o servidor de teste em localhost: cada casa tem um atalho até ele
  for (const p of [4173, 4174, 4175, 54321]) filhos.push(spawn('ip', ['netns', 'exec', c, 'socat', `TCP-LISTEN:${p},fork,reuseaddr,bind=127.0.0.1`, `TCP:${IP}.1:${p}`], { stdio: 'ignore' }))
  writeFileSync(`${T}/${c}.sh`, `#!/bin/sh\nexec ip netns exec ${c} ${chromium.executablePath()} "$@"\n`, { mode: 0o755 })
})
// tipo: 'boa' (a porta não muda), 'ruim' (muda a cada destino) ou 'trancada' (ruim e sem UDP nenhum)
function roteador(x, tipo) {
  const f = (c) => sh(`ip netns exec rot${x + K} iptables ${c}`)
  f('-t nat -F'); f('-F')
  f('-A INPUT -i wan -p udp -j DROP') // como todo roteador: o que ninguém pediu não entra
  f(`-t nat -A POSTROUTING -o wan -j MASQUERADE${tipo === 'boa' ? '' : ' --random-fully'}`)
  if (tipo === 'trancada') f('-A FORWARD -p udp -j DROP')
}

// ---- STUN e TURN: o coturn no lugar do Google e da Cloudflare, com as mesmas portas
sh(`openssl req -x509 -newkey rsa:2048 -nodes -days 2 -subj /CN=turn.cloudflare.com -keyout ${T}/k.pem -out ${T}/c.pem`)
{
  const base = ['-n', `--listening-ip=${IP}.1`, `--relay-ip=${IP}.1`, '--fingerprint', '--no-cli', '--allow-loopback-peers', `--cert=${T}/c.pem`, `--pkey=${T}/k.pem`]
  const abrir = (porta, extra) => filhos.push(spawn('turnserver', [...base, `--listening-port=${porta}`, `--pidfile=${T}/${porta}.pid`, `--db=${T}/${porta}.db`, `--log-file=${T}/${porta}.log`, '--simple-log', ...extra], { stdio: 'ignore' }))
  abrir(3478, ['--lt-cred-mech', '--realm=teste', '--user=joana:segredo', '--tls-listening-port=443', '--min-port=20000', '--max-port=24000'])
  abrir(19302, ['--stun-only', '--tls-listening-port=19303'])
}

// ---- a api/rota.js de verdade, com a Cloudflare de mentira e o banco local
const CHAVE = readFileSync(new URL('../.env.teste.local', import.meta.url), 'utf8').match(/VITE_CISCO_KEY=(.*)/)[1].trim()
const rede = globalThis.fetch
globalThis.fetch = (u, o = {}) => {
  u = String(u)
  if (u.startsWith('https://rtc.live.cloudflare.com/')) return Promise.resolve(Response.json({ iceServers: [{ urls: ['stun:x'] }, { urls: ['turn:x'], username: 'joana', credential: 'segredo' }] }, { status: 201 }))
  const local = u.replace(/^https:\/\/\w+\.supabase\.co/, 'http://127.0.0.1:54321')
  return rede(local, local === u ? o : { ...o, headers: { ...o.headers, apikey: CHAVE } })
}
process.env.TURN_KEY_ID = process.env.TURN_KEY_SECRET = 'teste'
const api = await import('../../api/rota.js')
let apoio = 'ligado' // 'ligado' | 'fora'
createServer(async (q, r) => {
  if (!q.url.startsWith('/api/rota') || apoio === 'fora') return r.writeHead(503).end()
  const resp = await api[q.method](new Request('http://x' + q.url, { headers: q.headers }))
  r.writeHead(resp.status, Object.fromEntries(resp.headers)).end(await resp.text())
}).listen(4175, IP + '.1')
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }
const servir = (pasta, porta) => createServer((q, r) => {
  const arq = join(pasta, q.url === '/' ? 'index.html' : q.url.split('?')[0])
  if (!existsSync(arq)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': TIPOS[extname(arq)] ?? 'application/octet-stream' }).end(readFileSync(arq))
}).listen(porta, IP + '.1')
servir(NOVO, 4173)
if (VELHO) servir(VELHO, 4174)

// ---- as ligações
const s = K + Date.now().toString(36).slice(-6)
let n = 0
let errosAgora = []
async function ligacao(nome, { redes, portas = [4173, 4173], servidor = 'ligado', espera = 15000, extra }) {
  n++
  roteador('A', redes[0]); roteador('B', redes[1])
  apoio = servidor
  const bs = []
  const erros = (errosAgora = [])
  try {
    const abrir = async (i) => {
      const b = await chromium.launch({ executablePath: `${T}/casa${'AB'[i]}${K}.sh`, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required', '--ignore-certificate-errors'] })
      bs.push(b)
      const p = await (await b.newContext({ viewport: { width: 1180, height: 746 }, permissions: ['microphone'] })).newPage()
      p.setDefaultTimeout(12000)
      // Os nomes dos servidores viram o endereço da rede de teste, onde não há DNS
      await p.addInitScript((ip) => {
        const RTC = window.RTCPeerConnection
        window.RTCPeerConnection = function (c) {
          const pc = new RTC({ ...c, iceServers: c.iceServers.map((s) => ({ ...s, urls: s.urls.map((u) => u.replace(/:[a-z0-9.]+\.com/, ':' + ip)) })) })
          pc.addEventListener('icecandidate', (e) => console.debug('achou', e.candidate?.candidate ?? 'fim'))
          pc.addEventListener('icecandidateerror', (e) => console.debug('erro', e.url, e.errorCode, e.errorText))
          pc.addEventListener('iceconnectionstatechange', () => console.debug('ice', pc.iceConnectionState))
          return pc
        }
      }, IP + '.1')
      if (process.env.VERBOSO) p.on('console', (m) => console.log('  ' + 'AB'[i], m.text()))
      p.on('pageerror', (e) => erros.push(e.message))
      await p.goto(`http://localhost:${portas[i]}/`)
      const u = `r${n}${'ab'[i]}${s}`
      for (const [k, v] of Object.entries({ nome: u, usuario: u, email: u + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
      await p.click('.bt.cheio')
      await p.waitForSelector('.casa')
      return p
    }
    const [a, c] = await Promise.all([abrir(0), abrir(1)])
    await a.click('[data-adicionar]:visible, #btAdicionar:visible'); await a.fill('.adicionar [name=quem]', `r${n}b${s}`); await a.click('.adicionar .cheio'); await c.click('[data-aceita]')
    await a.click('[data-liga]'); await c.click('#sim')
    const t0 = Date.now()
    const vistos = new Set()
    let em = null
    while (Date.now() - t0 < espera && !em) {
      for (const p of [a, c]) vistos.add(await p.textContent('#status').catch(() => ''))
      if ((await a.$('#status[data-s=conectado]')) && (await c.$('#status[data-s=conectado]'))) em = Date.now() - t0
      else await a.waitForTimeout(100)
    }
    let rota = ''
    if (em) {
      await a.waitForFunction(() => /ms/.test(document.querySelector('#ping').textContent)).catch(() => {})
      rota = await a.textContent('#ping')
    }
    await extra?.(a, c, { em, rota, vistos, nome })
    return { em, rota, vistos: [...vistos], erros }
  } finally {
    await Promise.all(bs.map((b) => b.close().catch(() => {})))
  }
}
const mostra = (r) => JSON.stringify({ ms: r.em, rota: r.rota, status: r.vistos })
const passaTudo = async (a, c, { em, nome }) => {
  if (!em) return
  const fala = (p) => p.waitForSelector('#tOutro.falando', { timeout: 6000 }).then(() => true, () => false)
  ok(nome + ': a voz chega dos dois lados', (await fala(a)) && (await fala(c)))
  await a.click('#bTela')
  ok(nome + ': a tela chega', await c.waitForFunction(() => document.querySelector('#video')?.videoWidth > 0, null, { timeout: 9000 }).then(() => true, () => false))
}

const quais = (process.env.SO ?? 'controle,velha,nova,mista,trancada,fora').split(',')
const faz = { // cada uma começa do zero, com duas contas novas
  async controle() {
    const r = await ligacao('redes boas', { redes: ['boa', 'boa'], extra: passaTudo })
    ok('redes boas: conecta direto, sem gastar o servidor', r.em && /direto/.test(r.rota) && !r.erros.length, mostra(r))
  },
  async velha() {
    if (!VELHO) return
    const r = await ligacao('versão antiga', { redes: ['ruim', 'ruim'], portas: [4174, 4174], espera: 40000 })
    ok('versão antiga, redes ruins: repete o defeito', !r.em, mostra(r))
  },
  async nova() {
    const r = await ligacao('redes ruins', { redes: ['ruim', 'ruim'], extra: passaTudo })
    ok('redes ruins: conecta pelo servidor', r.em && /servidor/.test(r.rota) && !r.erros.length, mostra(r))
  },
  async mista() {
    if (!VELHO) return
    for (const portas of [[4173, 4174], [4174, 4173]]) {
      const r = await ligacao('só um atualizou', { redes: ['ruim', 'ruim'], portas, espera: 20000 })
      ok('só um dos dois atualizou', r.em, mostra(r))
    }
  },
  async trancada() {
    const r = await ligacao('rede sem UDP', { redes: ['trancada', 'ruim'], extra: passaTudo })
    ok('rede sem UDP: conecta pela porta 443', r.em && /servidor/.test(r.rota) && !r.erros.length, mostra(r))
  },
  async fora() {
    const r = await ligacao('servidor de apoio fora', { redes: ['ruim', 'ruim'], servidor: 'fora', espera: 20000 })
    ok('servidor de apoio fora: diz o motivo', !r.em && r.vistos.some((x) => x.includes('Servidor de apoio')), mostra(r))
  },
}
await new Promise((r) => setTimeout(r, 1000))
for (const q of quais) await faz[q]().catch((e) => ok(q, false, 'PAROU ' + e.message.slice(0, 200) + errosAgora.join('\n')))
console.log(falhas ? falhas + ' falhas' : 'tudo certo')
process.exit(falhas ? 1 : 0)
