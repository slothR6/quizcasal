// Roda no Windows (GitHub Actions), node testes/windows.mjs PASTA_DO_INSTALADOR (gerado com --features teste): instala em silêncio, abre o programa e conversa com ele pelo CDP do WebView2.
import { execFileSync, spawn } from 'node:child_process'
import { readdirSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { chromium } from 'playwright-core'

const espera = (ms) => new Promise((r) => setTimeout(r, ms))
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
const ps = (c) => execFileSync('powershell', ['-NoProfile', '-Command', c], { encoding: 'utf8' }).trim()
// Captura vai para o log em JPEG (base64), além do arquivo
const captura = (n) => {
  const arq = join(process.cwd(), 'capturas', n)
  ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[Windows.Forms.Screen]::PrimaryScreen.Bounds; $i=New-Object Drawing.Bitmap $b.Width,$b.Height; [Drawing.Graphics]::FromImage($i).CopyFromScreen(0,0,0,0,$i.Size); $i.Save("${arq}.jpg",[Drawing.Imaging.ImageFormat]::Jpeg)`)
  console.log(`IMAGEM ${n} ${readFileSync(arq + '.jpg').toString('base64')}`)
}
mkdirSync('capturas', { recursive: true })

const pasta = process.argv[2]
const arquivo = (fim) => join(pasta, readdirSync(pasta).find((f) => f.endsWith(fim)))
execFileSync(arquivo('1.4.0_x64-setup.exe'), ['/S'])
const destino = join(process.env.LOCALAPPDATA, 'Cisco Voice')
const exe = join(destino, 'cisco-voice.exe')
ok('instalou sem pedir administrador', existsSync(exe), readdirSync(destino).join(', '))

const abrir = (...a) => spawn(exe, a, { stdio: 'ignore' })
const proc = abrir()
let nav
for (let i = 0; i < 40 && !nav; i++) {
  await espera(500)
  nav = await chromium.connectOverCDP('http://127.0.0.1:9333').catch(() => null)
}
ok('abriu e o WebView2 respondeu', nav)
if (!nav) {
  console.log('saída do processo:', proc.exitCode, proc.signalCode)
  console.log(ps("Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'cisco|webview' } | Select-Object ProcessId,ParentProcessId,Name,CommandLine | Format-List | Out-String -Width 1200"))
  console.log(ps("Get-WinEvent -FilterHashtable @{LogName='Application'; Level=2} -MaxEvents 4 -ErrorAction SilentlyContinue | Format-List Message | Out-String -Width 400"))
  captura('nao-abriu')
  process.exit(1)
}
const ctx = nav.contexts()[0]
// A porta responde um instante antes de a página existir
let p
for (let i = 0; i < 40 && !(p = ctx.pages().find((x) => x.url().includes('tauri.localhost'))); i++) await espera(250)
const erros = []
p.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
await p.waitForSelector('.conta')
await espera(1500)
captura('1-conta')
ok('endereço seguro (exigido para mic e tela)', await p.evaluate(() => isSecureContext && !!navigator.mediaDevices.getDisplayMedia), p.url())
const inv = (c, a) => p.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a).then(() => 'ok', (e) => 'erro: ' + e), [c, a])
const visivel = () => ps("(Get-Process cisco-voice | Where-Object MainWindowTitle -eq 'Cisco Voice' | Measure-Object).Count") !== '0'

ok('permissão de microfone liberada', await p.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'granted', (e) => e.name)).then((r) => (console.log('      mic:', r), r !== 'NotAllowedError')))

ok('aviso de ligação abre', (await inv('mostrar_aviso', { nome: 'Bia & Cão "ç"', cor: '#ff5c9a' })) === 'ok')
await espera(3000)
const av = ctx.pages().find((x) => x.url().includes('aviso'))
ok('aviso mostra o nome certo', (await av?.textContent('b')) === 'Bia & Cão "ç"')
captura('2-aviso')
await p.evaluate(() => {
  const I = window.__TAURI_INTERNALS__
  return I.invoke('plugin:event|listen', { event: 'resposta-aviso', target: { kind: 'Any' }, handler: I.transformCallback((e) => (window.resposta = e.payload)) })
})
await av?.evaluate(() => document.querySelector('#sim').click())
await espera(500)
ok('botão do aviso responde para o programa', (await p.evaluate(() => window.resposta)) === 'atender')
ok('aviso fecha', (await inv('fechar_aviso')) === 'ok')
await espera(800)
ok('aviso sumiu', !ctx.pages().some((x) => x.url().includes('aviso')))

for (const [nome, cmd] of [['liga início com o Windows', 'enable'], ['desliga início com o Windows', 'disable']]) {
  const r = await inv('plugin:autostart|' + cmd, {})
  ok(nome, r === 'ok', r)
  if (cmd === 'enable') console.log('      registro:', ps("(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run' | Out-String -Width 300) -split \"`n\" | Select-String isco"))
}

await p.evaluate(() => {
  const I = window.__TAURI_INTERNALS__
  const c = I.transformCallback((e) => (window.atalho = JSON.stringify(e)))
  return I.invoke('plugin:global-shortcut|register', { shortcuts: ['Ctrl+Shift+M'], handler: '__CHANNEL__:' + c })
}).then(() => ok('atalho global registrado', true), (e) => ok('atalho global registrado', false, e.message))
ok('barra própria com os três botões', (await p.$$('#barra button')).length === 3)
const largura = () => p.evaluate(() => innerWidth)
const normal = await largura()
await p.click('#barra [aria-label=Maximizar]')
await espera(700)
ok('maximizar pela barra', (await largura()) > normal || normal >= 1000, `${normal} -> ${await largura()}`)
await p.click('#barra [aria-label=Maximizar]')
await espera(500)
await p.evaluate(() => navigator.clipboard.writeText('colou'))
await p.click('[name=email]', { button: 'right' })
await p.click('.menu button:has-text("Colar")')
await espera(400)
ok('colar pelo menu do botão direito', (await p.inputValue('[name=email]')) === 'colou', await p.inputValue('[name=email]'))
await p.click('#barra [aria-label=Fechar]')
await espera(1200)
ok('X esconde e o programa continua', proc.exitCode === null && !visivel())
ps("(New-Object -ComObject WScript.Shell).SendKeys('^+m')")
await espera(700)
ok('atalho funciona com a janela escondida', await p.evaluate(() => window.atalho), await p.evaluate(() => window.atalho))

const mb = () => Number(ps(`$t=0; $ids=@(${proc.pid}); $todos=Get-CimInstance Win32_Process; do { $n=$ids.Count; $ids+=@($todos | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object ProcessId) } while ($ids.Count -gt $n); foreach($i in $ids){ $t+=(Get-CimInstance Win32_PerfFormattedData_PerfProc_Process -Filter "IDProcess=$i").WorkingSetPrivate }; [math]::Round($t/1MB)`))
console.log('      memória privada na bandeja:', mb(), 'MB')
abrir()
await espera(2500)
ok('abrir de novo traz a mesma janela', visivel())
captura('3-reaberto')
console.log('      memória privada com a janela aberta:', mb(), 'MB')
ok('sem erro no console', !erros.filter((e) => !/teste\.supabase\.co|ERR_NAME/.test(e)).length, erros.join('\n'))

// Escolha do que transmitir: o que a janelinha do Windows mostra
const bloco = spawn('notepad.exe', { stdio: 'ignore' })
await espera(2500)
await p.evaluate(() => {
  window.faixa = null
  const b = document.createElement('button')
  b.id = 'testeTela'
  b.style = 'position:fixed;left:0;top:60px;z-index:99;width:80px;height:40px'
  b.onclick = () => navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'window' }, audio: true, selfBrowserSurface: 'exclude', monitorTypeSurfaces: 'include' }).then((f) => (window.faixa = f.getVideoTracks()[0].label + ' ' + JSON.stringify(f.getVideoTracks()[0].getSettings())), (e) => (window.faixa = 'erro ' + e))
  document.body.append(b)
})
await p.click('#testeTela')
await espera(4000)
captura('4-seletor')
console.log(ps(`Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$raiz=[Windows.Automation.AutomationElement]::RootElement; $a=[Windows.Automation.TreeWalker]::ControlViewWalker
function Mostrar($e,$n){ if($n -gt 14){return}; $c=$e.Current; $pad=' '*$n; "$pad$($c.ControlType.ProgrammaticName) [$($c.Name)] $($c.ClassName) $($c.ProcessId) on=$($c.IsEnabled) $($e.GetSupportedPatterns().ProgrammaticName -join ',')"; $f=$a.GetFirstChild($e); while($f){ Mostrar $f ($n+1); $f=$a.GetNextSibling($f) } }
$j=$a.GetFirstChild($raiz); while($j){ if($j.Current.ClassName -match 'Chrome|Tauri|Window Class|Notepad'){ Mostrar $j 0 }; $j=$a.GetNextSibling($j) }`))
console.log('      faixa:', await p.evaluate(() => window.faixa))
ps("(New-Object -ComObject WScript.Shell).SendKeys('{ESC}')")
await espera(800)
console.log('      depois do Esc:', await p.evaluate(() => (document.querySelector('#testeTela').remove(), window.faixa)))
bloco.kill()

// Música juntos: o tocador da web dentro do programa, com o YouTube de verdade. Se o YouTube barrar o servidor do GitHub, só fica no registro.
const { GET } = await import('../../api/musica.js')
for (const q of ['v=aqz-KE-bpKQ', 'lista=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI']) console.log('      ', q, (await (await GET(new Request('http://x/?' + q))).text()).slice(0, 220))
const site = createServer((q, r) => r.setHeader('Content-Type', 'text/html').end(readFileSync('../public/cisco/tocador.html'))).listen(8788)
const antesDaMusica = mb()
await p.evaluate(() => {
  const f = document.createElement('iframe')
  f.allow = 'autoplay; encrypted-media'
  f.style = 'position:fixed;right:20px;bottom:20px;width:360px;height:202px;z-index:99;border:0'
  f.src = 'http://localhost:8788/cisco/tocador.html'
  window.ditos = []
  addEventListener('message', (e) => e.data?.tocador && ditos.push(e.data))
  document.body.append(f)
  const oi = setInterval(() => {
    if (!ditos.length) return f.contentWindow.postMessage({ cmd: 'oi' }, '*')
    clearInterval(oi)
    f.contentWindow.postMessage({ cmd: 'carregar', id: 'aqz-KE-bpKQ', pos: 30, tocar: true }, '*')
  }, 500)
})
await espera(15000)
const ditos = await p.evaluate(() => window.ditos)
ok('o tocador do YouTube abre dentro do programa', ditos.some((d) => d.ev === 'pronto'))
console.log('      YouTube:', JSON.stringify(ditos.filter((d) => d.ev !== 'tique')), JSON.stringify(ditos.at(-1)))
console.log('      memória antes e com música:', antesDaMusica, mb(), 'MB')
captura('5-musica')
site.close()

// Atualização de verdade: acha a versão nova, baixa, confere a assinatura, instala e abre de novo
const versao = () => ps(`(Get-Item '${exe}').VersionInfo.ProductVersion`)
let assinatura = readFileSync(arquivo('1.4.0_x64-setup.exe.sig'), 'utf8') // primeiro com a assinatura errada
const servidor = createServer((q, r) => {
  if (q.url === '/versao.json') return r.end(JSON.stringify({ version: '9.9.9', platforms: { 'windows-x86_64': { url: 'http://127.0.0.1:8787/novo.exe', signature: assinatura } } }))
  r.end(readFileSync(arquivo('9.9.9_x64-setup.exe')))
}).listen(8787, '127.0.0.1')
const atualizar = () => p.evaluate(async () => {
  const I = window.__TAURI_INTERNALS__
  const nova = await I.invoke('plugin:updater|check', {})
  if (!nova) return 'nada novo'
  return I.invoke('plugin:updater|download_and_install', { rid: nova.rid, onEvent: '__CHANNEL__:' + I.transformCallback(() => {}) }).then(() => 'instalou', (e) => 'erro: ' + e)
}).catch((e) => 'fechou: ' + e.message.split('\n')[0])
const recusa = await atualizar()
ok('recusa arquivo com assinatura errada', recusa.startsWith('erro') && versao().startsWith('1.4.0'), recusa)
assinatura = readFileSync(arquivo('9.9.9_x64-setup.exe.sig'), 'utf8')
console.log('      atualizar:', await atualizar())
const processos = () => ps("(Get-Process cisco-voice -ErrorAction SilentlyContinue | ForEach-Object Id) -join ','")
for (let i = 0; i < 60 && !(versao().startsWith('9.9.9') && processos() && proc.exitCode !== null); i++) await espera(500)
ok('instalou a versão nova', versao().startsWith('9.9.9'), versao())
ok('abriu de novo sozinho', processos() && proc.exitCode !== null, processos())
await espera(3000)
captura('4-atualizado')
servidor.close()
console.log(falhas ? falhas + ' falhas' : 'tudo certo')
await nav.close().catch(() => {})
ps("Stop-Process -Name cisco-voice -Force -ErrorAction SilentlyContinue")
process.exit(falhas ? 1 : 0)
