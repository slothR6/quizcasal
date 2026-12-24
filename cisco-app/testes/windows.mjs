// Roda no Windows (GitHub Actions), node testes/windows.mjs PASTA_DO_INSTALADOR: instala em silêncio, abre o programa e conversa com ele pelo CDP do WebView2.
import { execFileSync, spawn } from 'node:child_process'
import { readdirSync, readFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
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
execFileSync(join(pasta, readdirSync(pasta).find((f) => f.endsWith('.exe'))), ['/S'])
const destino = join(process.env.LOCALAPPDATA, 'Cisco Voice')
const exe = join(destino, 'cisco-voice.exe')
ok('instalou sem pedir administrador', existsSync(exe), readdirSync(destino).join(', '))

// O valor vindo do ambiente é somado aos argumentos do programa
const abrir = (...a) => spawn(exe, a, { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=9333' }, stdio: 'ignore' })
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
const p = ctx.pages().find((x) => !x.url().includes('aviso'))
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
ps("(Get-Process cisco-voice).CloseMainWindow() | Out-Null")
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
console.log(falhas ? falhas + ' falhas' : 'tudo certo')
await nav.close().catch(() => {})
proc.kill()
process.exit(falhas ? 1 : 0)
