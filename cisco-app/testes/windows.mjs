// Roda no Windows (GitHub Actions), node testes/windows.mjs PASTA_DO_INSTALADOR (gerado com --features teste): instala em silêncio, abre o programa e conversa com ele pelo CDP do WebView2.
import { execFileSync, spawn } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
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
execFileSync(arquivo('1.9.1_x64-setup.exe'), ['/S'])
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

const recado = { nome: 'Bia', cor: '#9fd14a', texto: 'Chegou? <b>Ação</b> & "aspas"' }
ok('aviso de mensagem abre', (await inv('mostrar_recado', recado)) === 'ok')
await espera(2500)
const rec = ctx.pages().find((x) => x.url().includes('aviso'))
ok('mostra a mensagem como texto', (await rec?.textContent('#abrir span')) === recado.texto)
captura('2-recado')
ok('a segunda mensagem usa a mesma janelinha', (await p.evaluate((r) => window.__TAURI_INTERNALS__.invoke('mostrar_recado', r), recado)) === true)
await inv('plugin:event|emit_to', { target: { kind: 'AnyLabel', label: 'recado' }, event: 'recado', payload: { ...recado, texto: 'segunda' } })
await espera(400)
ok('e troca o texto', (await rec?.textContent('#abrir span')) === 'segunda')
await rec?.evaluate(() => document.querySelector('#abrir').click())
await espera(400)
ok('clicar no aviso responde para o programa', (await p.evaluate(() => window.resposta)) === 'abrir')
await inv('fechar_recado')
await espera(800)
ok('aviso de mensagem sumiu', !ctx.pages().some((x) => x.url().includes('aviso')))
// voz: grava um tom em vez do microfone, que o servidor de teste não tem
const voz = await p.evaluate(async () => {
  const a = new AudioContext()
  const o = a.createOscillator()
  const d = a.createMediaStreamDestination()
  o.connect(d)
  o.start()
  const tipo = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t))
  const g = new MediaRecorder(d.stream, { mimeType: tipo, audioBitsPerSecond: 48000 })
  const partes = []
  g.ondataavailable = (e) => partes.push(e.data)
  g.start(500)
  await new Promise((r) => setTimeout(r, 1600))
  await new Promise((r) => ((g.onstop = r), g.stop()))
  const b = new Blob(partes, { type: tipo })
  const som = new Audio(URL.createObjectURL(b))
  const abriu = await new Promise((r) => ((som.onloadeddata = () => r(true)), (som.onerror = () => r(false)), setTimeout(r, 4000, false)))
  return { tipo, bytes: b.size, abriu }
})
ok('grava e abre mensagem de voz', voz.abriu && voz.bytes > 1000, JSON.stringify(voz))

// baixar um anexo: ele é decifrado aqui dentro, então sai de um endereço blob:
// (o Playwright desvia os downloads para uma pasta dele: volta ao normal antes)
await (await nav.newBrowserCDPSession()).send('Browser.setDownloadBehavior', { behavior: 'default' }).catch((e) => console.log('      download:', e.message))
p.on('download', (d) => console.log('      download começou:', d.suggestedFilename()))
await p.evaluate(() => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['conteúdo'], { type: 'application/octet-stream' }))
  a.download = 'Relatório final (2).pdf'
  a.click()
})
await espera(4000)
const baixado = join(process.env.USERPROFILE, 'Downloads', 'Relatório final (2).pdf')
ok('baixar anexo salva em Downloads com o nome certo', existsSync(baixado) && readFileSync(baixado, 'utf8') === 'conteúdo', readdirSync(join(process.env.USERPROFILE, 'Downloads')).join(', '))
captura('2-baixou')
const chaves = await p.evaluate(async () => {
  const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits'])
  const b = await new Promise((r) => { const q = indexedDB.open('teste', 1); q.onupgradeneeded = () => q.result.createObjectStore('c'); q.onsuccess = () => r(q.result) })
  await new Promise((r) => { const t = b.transaction('c', 'readwrite'); t.objectStore('c').put(k, 'k'); t.oncomplete = r })
  const v = await new Promise((r) => { const q = b.transaction('c').objectStore('c').get('k'); q.onsuccess = () => r(q.result) })
  const sai = await crypto.subtle.exportKey('pkcs8', v.privateKey).then(() => true, () => false)
  b.close()
  indexedDB.deleteDatabase('teste')
  return { guardou: v.privateKey.type === 'private', sai }
})
ok('chave privada fica guardada e não dá para exportar', chaves.guardou && !chaves.sai, JSON.stringify(chaves))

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
const desenhando = () => p.evaluate(() => window.__TAURI_INTERNALS__.invoke('desenhando'))
// Quanto cada parte do programa gasta: memória privada e fatia de um núcleo, em 4 s
const gasto = async (nome) => {
  const ver = () => JSON.parse(ps(`$ids=@(${proc.pid}); $todos=Get-CimInstance Win32_Process; do { $n=$ids.Count; $ids+=@($todos | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object ProcessId) } while ($ids.Count -gt $n); ConvertTo-Json -Compress @($todos | Where-Object { $ids -contains $_.ProcessId } | ForEach-Object { @{ id=$_.ProcessId; tipo=$(if ($_.CommandLine -match '--type=([a-z-]+)(.*--utility-sub-type=([a-z_.]+))?') { $Matches[1] + ' ' + $Matches[3] } else { $_.Name }); cpu=($_.KernelModeTime+$_.UserModeTime)/1e5; t=(Get-Date).Ticks/1e5; mb=[math]::Round((Get-CimInstance Win32_PerfFormattedData_PerfProc_Process -Filter "IDProcess=$($_.ProcessId)").WorkingSetPrivate/1MB) } })`))
  const x = ver()
  await espera(4000)
  const y = ver()
  const cada = y.map((p) => { const q = x.find((o) => o.id === p.id); return { ...p, usa: q ? (100 * (p.cpu - q.cpu)) / (p.t - q.t) : 0 } })
  console.log(`      GASTO ${nome}: ${cada.reduce((s, p) => s + p.mb, 0)} MB, ${cada.reduce((s, p) => s + p.usa, 0).toFixed(1)}% de um núcleo |`, cada.map((p) => `${p.tipo.trim()} ${p.mb}MB ${p.usa.toFixed(1)}%`).join(', '))
  return cada
}
console.log('      memória privada na bandeja:', mb(), 'MB')
ok('escondida, a janela para de ser desenhada', !(await desenhando()))
abrir()
await espera(2500)
ok('abrir de novo traz a mesma janela', visivel() && (await desenhando()))
await gasto('na frente')
captura('3-reaberto')
console.log('      memória privada com a janela aberta:', mb(), 'MB')
ok('sem erro no console', !erros.filter((e) => !/teste\.supabase\.co|ERR_NAME/.test(e)).length, erros.join('\n'))

// Transmissão com um clique: um navegador com "Netflix" aberto e o Bloco de Notas
const pagina = join(process.cwd(), 'netflix.html')
writeFileSync(pagina, '<meta charset=utf-8><title>Início - Netflix</title><body style="background:#a00">')
const edge = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const navegador = spawn(edge, ['--no-first-run', '--user-data-dir=' + join(process.cwd(), 'edge-teste'), '--window-size=700,500', '--window-position=20,20', 'file:///' + pagina.replaceAll('\\', '/')], { stdio: 'ignore' })
const bloco = spawn('notepad.exe', { stdio: 'ignore' })
await espera(6000)
const pegar = (c, a = {}) => p.evaluate(([c, a]) => window.__TAURI_INTERNALS__.invoke(c, a), [c, a])
const janelas = await pegar('janelas_abertas')
console.log('      janelas:', JSON.stringify(janelas))
const netflix = janelas.find((j) => j.titulo.includes('Netflix'))
const notas = janelas.find((j) => j.titulo.includes('Notepad'))
ok('lista o navegador e o Bloco de Notas', netflix && notas)
ok('não lista o próprio programa', !janelas.some((j) => j.titulo === 'Cisco Voice'))
await p.evaluate(() => {
  const b = document.createElement('button')
  b.id = 'testeTela'
  b.style = 'position:fixed;left:0;top:60px;z-index:99;width:80px;height:40px'
  b.onclick = async () => {
    const t0 = performance.now()
    window.__TAURI_INTERNALS__.invoke('escolher_no_seletor', { janela: window.alvo }).then((v) => (window.escolheu = v))
    try {
      const f = await navigator.mediaDevices.getDisplayMedia({ video: { displaySurface: 'window' }, audio: true, systemAudio: 'include', windowAudio: 'window', selfBrowserSurface: 'exclude', monitorTypeSurfaces: 'include' })
      window.faixa = { rotulo: f.getVideoTracks()[0].label, som: f.getAudioTracks().length, ms: Math.round(performance.now() - t0) }
      f.getTracks().forEach((t) => t.stop())
    } catch (e) { window.faixa = { erro: String(e) } }
  }
  document.body.append(b)
})
for (const [nome, j] of [['Netflix', netflix], ['Bloco de Notas', notas]]) {
  if (!j) continue
  await p.evaluate((id) => { window.faixa = window.escolheu = null; window.alvo = id }, j.id)
  await p.click('#testeTela')
  for (let i = 0; i < 40 && !(await p.evaluate(() => window.faixa)); i++) await espera(200)
  const faixa = await p.evaluate(() => window.faixa)
  ok('transmite ' + nome + ' com um clique', faixa?.rotulo?.startsWith(`window:${j.id}:`), JSON.stringify(faixa))
  if (faixa) { await espera(600); continue }
  captura('4-seletor')
  console.log(ps(`Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$raiz=[Windows.Automation.AutomationElement]::RootElement; $a=[Windows.Automation.TreeWalker]::RawViewWalker
function Mostrar($e,$n){ if($n -gt 24){return}; $c=$e.Current; $pad=' '*$n; "$pad$($c.ControlType.ProgrammaticName) [$($c.Name)] $($c.ClassName) on=$($c.IsEnabled) $($e.GetSupportedPatterns().ProgrammaticName -join ',')"; $f=$a.GetFirstChild($e); while($f){ Mostrar $f ($n+1); $f=$a.GetNextSibling($f) } }
$j=$a.GetFirstChild($raiz); while($j){ if($j.Current.ClassName -match 'Tauri'){ Mostrar $j 0 }; $j=$a.GetNextSibling($j) }`))
  ps("(New-Object -ComObject WScript.Shell).SendKeys('{ESC}')")
  await espera(800)
}
await p.evaluate(() => document.querySelector('#testeTela').remove())

// Quadrinho por cima do jogo, com o Bloco de Notas na frente
await p.evaluate(() => {
  const I = window.__TAURI_INTERNALS__
  window.ouvidos = []
  for (const event of ['sobre-pronto', 'tecla']) I.invoke('plugin:event|listen', { event, target: { kind: 'Any' }, handler: I.transformCallback((e) => window.ouvidos.push([event, e.payload])) })
})
ok('abre o quadrinho por cima do jogo', (await inv('abrir_sobre', { canto: 'cima-direita' })) === 'ok')
for (let i = 0; i < 30 && !(await p.evaluate(() => window.ouvidos.some((x) => x[0] === 'sobre-pronto'))); i++) await espera(200)
const sobre = ctx.pages().find((x) => x.url().includes('sobre'))
const pessoa = (nome, mais) => ({ nome, foto: null, cor: '#9fd14a', mudo: false, surdo: false, falando: false, ...mais })
await inv('plugin:event|emit_to', { target: { kind: 'AnyLabel', label: 'sobre' }, event: 'sobre', payload: { canto: 'cima-direita', modo: 'sempre', alerta: true, eu: pessoa('Pedrinho', { mudo: true }), outro: pessoa('Licoly', { falando: true }) } })
await inv('ver_sobre', { ver: true })
await inv('deixar_fotografar')
await espera(900)
ok('mostra quem fala e o aviso de mutado', await sobre?.evaluate(() => document.querySelector('.fala b').textContent === 'Licoly' && document.querySelector('strong').textContent.includes('Você está mutado')))
ok('cabe no quadrinho', await sobre?.evaluate(() => { const r = document.querySelector('#sobre').getBoundingClientRect(); return r.right <= innerWidth && r.bottom <= innerHeight && r.left >= 0 }))
const estiloSobre = ps(`Add-Type -Namespace W -Name S -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string t); [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i); [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();'; $h=[W.S]::FindWindow([NullString]::Value,'Cisco Voice, por cima do jogo'); "$([W.S]::GetWindowLong($h,-20) -band 0x20) $([W.S]::GetWindowLong($h,-20) -band 0x8) $($h -eq [W.S]::GetForegroundWindow())"`)
ok('os cliques atravessam, fica por cima e não rouba o foco', estiloSobre === '32 8 False', estiloSobre)
captura('4-sobre')
// ligação de mentira dentro do programa (a voz vai e volta por uma conexão de verdade), com o Bloco de Notas na frente
await p.evaluate(async () => {
  const c = (window.som = new AudioContext())
  const o = c.createOscillator()
  const d = c.createMediaStreamDestination()
  o.connect(d)
  o.start()
  const [x, y] = [new RTCPeerConnection(), new RTCPeerConnection()]
  x.onicecandidate = (e) => y.addIceCandidate(e.candidate)
  y.onicecandidate = (e) => x.addIceCandidate(e.candidate)
  y.ontrack = (e) => { const s = (window.alto = new Audio()); s.srcObject = new MediaStream([e.track]); s.play().catch(() => {}) }
  x.addTrack(d.stream.getAudioTracks()[0], d.stream)
  await x.setLocalDescription(); await y.setRemoteDescription(x.localDescription); await y.setLocalDescription(); await x.setRemoteDescription(y.localDescription)
  window.chega = async () => { let n = null; (await y.getStats()).forEach((s) => s.type === 'inbound-rtp' && (n = { total: s.totalSamplesReceived, tampado: s.concealedSamples, parado: s.interruptionCount })); return n }
})
await espera(2500)
await inv('aliviar_memoria', { sim: false })
await gasto('jogo na frente, com o quadrinho')
const voz1 = await p.evaluate(() => window.chega())
ok('com outro programa na frente, solta a memória', (await inv('aliviar_memoria', { sim: true })) === 'ok')
await espera(4000)
const voz2 = await p.evaluate(() => window.chega())
ok('sem cortar a voz', voz2.total - voz1.total > 150000 && voz2.tampado - voz1.tampado < 2400, JSON.stringify([voz1, voz2]))
await gasto('jogo na frente, memória solta, com o quadrinho')
await inv('vigiar_teclas', { teclas: [{ acao: 'mic', vk: 0x76, mods: [] }] })
await espera(300)
ps("(New-Object -ComObject WScript.Shell).SendKeys('{F7}')")
await espera(500)
const teclas = await p.evaluate(() => window.ouvidos.filter((x) => x[0] === 'tecla'))
ok('tecla sozinha funciona como atalho', teclas.length === 1 && teclas[0][1] === 'mic', JSON.stringify(teclas))
await inv('vigiar_teclas', { teclas: [] })
await inv('fechar_sobre')
await espera(800)
ok('quadrinho fecha', !ctx.pages().some((x) => x.url().includes('sobre')))
await gasto('jogo na frente, sem o quadrinho')
await inv('plugin:window|minimize', { label: 'main' })
await espera(1200)
ok('minimizada, a janela para de ser desenhada', !(await desenhando()))
await gasto('minimizada')
const voz3 = await p.evaluate(() => window.chega())
ok('a voz continua com a janela minimizada', voz3.total - voz2.total > 150000, JSON.stringify(voz3))
abrir()
await espera(2000)
ok('voltou a ser desenhada', (await desenhando()))
await inv('aliviar_memoria', { sim: false })

// O motor do navegador não pode mexer no volume do microfone do Windows
ok('não mexe no volume do microfone', ps(`(Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'").CommandLine -match 'disable-features=[^ ]*WebRtcAllowInputVolumeAdjustment' | Select-Object -First 1`).trim().length > 0)

// Filtro de ruído: as regras de segurança do programa têm que deixar ele carregar
const filtro = await p.evaluate(async () => {
  const js = await (await fetch(document.querySelector('script[type=module]').src)).text()
  const achar = async (r) => Promise.all([...new Set(js.match(r))].map(async (parte) => (await import('/assets/' + parte)).default))
  const codigos = await achar(/workletProcessor-[\w-]+\.js/g)
  const wasms = [...(await achar(/rnnoise_simd-[\w-]+\.js/g)), ...(await achar(/gtcrn-[\w-]+\.js/g))]
  const c = new AudioContext({ sampleRate: 48000 })
  for (const codigo of codigos) await c.audioWorklet.addModule(codigo)
  for (const wasm of wasms) await WebAssembly.compile(await (await fetch(wasm)).arrayBuffer())
  for (const junta of await achar(/juntar\.worklet-[\w-]+\.js/g)) await c.audioWorklet.addModule(junta), new AudioWorkletNode(c, 'juntar', { numberOfInputs: 2 })
  await c.close()
  return `${codigos.length} + ${wasms.length}`
}).catch((e) => 'erro: ' + e.message.split('\n')[0])
ok('os dois filtros de ruído carregam no programa', filtro === '2 + 2', filtro)

// Desenho por cima da janela transmitida
if (notas) {
  ok('abre a camada de desenho', (await inv('abrir_risco', { janela: notas.id, tela: null })) === 'ok')
  await espera(2500)
  const camada = ctx.pages().find((x) => x.url().includes('risco'))
  const area = () => camada.evaluate(() => [screenX, screenY, innerWidth, innerHeight].join())
  ok('camada aberta', camada, camada && (await area()))
  const pts = Array.from({ length: 30 }, (_, i) => [0.2 + i * 0.02, 0.5 + Math.sin(i / 2) * 0.12]).flat()
  await inv('plugin:event|emit_to', { target: { kind: 'AnyLabel', label: 'risco' }, event: 'risco-entrou', payload: { id: 'a', cor: '#ff4757', fica: true, pts } })
  await espera(700)
  ok('o risco do outro chega na camada', await camada?.evaluate(() => {
    const c = document.querySelector('#lousa')
    return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v)
  }))
  const estilo = () => ps(`Add-Type -Namespace W -Name U -MemberDefinition '[DllImport("user32.dll")] public static extern IntPtr FindWindow(string c, string t); [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i); [DllImport("user32.dll")] public static extern bool GetWindowDisplayAffinity(IntPtr h, out int a);'; $h=[W.U]::FindWindow([NullString]::Value,'Cisco Voice, desenho'); $a=0; [void][W.U]::GetWindowDisplayAffinity($h,[ref]$a); "$([W.U]::GetWindowLong($h,-20) -band 0x20) $a"`)
  const solto = await estilo()
  ok('cliques atravessam e a camada não sai na transmissão', solto === '32 17', solto)
  await inv('deixar_fotografar')
  await espera(500)
  captura('4-desenho')
  await inv('riscar', { ativo: true })
  await espera(700)
  ok('caneta de quem transmite recebe o mouse', (await estilo()).startsWith('0 ') && (await camada?.isVisible('#ferramentas')))
  captura('4-caneta')
  await inv('riscar', { ativo: false })
  const antes = await area()
  ps(`Add-Type -Namespace W -Name M -MemberDefinition '[DllImport("user32.dll")] public static extern bool MoveWindow(IntPtr h, int x, int y, int l, int a, bool r);'; [void][W.M]::MoveWindow([IntPtr]${notas.id},200,150,600,400,$true)`)
  await espera(1200)
  const depois = await area()
  ok('a camada acompanha a janela', antes !== depois, `${antes} -> ${depois}`)
  await inv('fechar_risco')
  await espera(800)
  ok('camada fecha', !ctx.pages().some((x) => x.url().includes('risco')))
}
bloco.kill()
navegador.kill()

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
let assinatura = readFileSync(arquivo('1.9.1_x64-setup.exe.sig'), 'utf8') // primeiro com a assinatura errada
const servidor = createServer((q, r) => {
  if (q.url === '/versao.json') return r.end(JSON.stringify({ version: '9.9.9', platforms: { 'windows-x86_64': { url: 'http://127.0.0.1:8787/novo.exe', signature: assinatura } } }))
  r.end(readFileSync(arquivo('9.9.9_x64-setup.exe')))
}).listen(8787, '127.0.0.1')
const atualizar = () => p.evaluate(async () => {
  const I = window.__TAURI_INTERNALS__
  const nova = await I.invoke('plugin:updater|check', {})
  if (!nova) return 'nada novo'
  // como o programa faz: baixa antes, em silêncio, e instala no clique
  return I.invoke('plugin:updater|download', { rid: nova.rid, onEvent: '__CHANNEL__:' + I.transformCallback(() => {}) })
    .then((bytesRid) => I.invoke('plugin:updater|install', { updateRid: nova.rid, bytesRid }))
    .then(() => 'instalou', (e) => 'erro: ' + e)
}).catch((e) => 'fechou: ' + e.message.split('\n')[0])
const recusa = await atualizar()
ok('recusa arquivo com assinatura errada', recusa.startsWith('erro') && versao().startsWith('1.9.1'), recusa)
assinatura = readFileSync(arquivo('9.9.9_x64-setup.exe.sig'), 'utf8')
const clicou = Date.now()
console.log('      atualizar:', await atualizar())
const processos = () => ps("(Get-Process cisco-voice -ErrorAction SilentlyContinue | ForEach-Object Id) -join ','")
for (let i = 0; i < 60 && !(versao().startsWith('9.9.9') && processos() && proc.exitCode !== null); i++) await espera(500)
ok('instalou a versão nova', versao().startsWith('9.9.9'), versao())
ok('abriu de novo sozinho', processos() && proc.exitCode !== null, processos())
console.log('      do clique até abrir de novo:', Math.round((Date.now() - clicou) / 1000), 's')
await espera(3000)
captura('4-atualizado')
servidor.close()
console.log(falhas ? falhas + ' falhas' : 'tudo certo')
await nav.close().catch(() => {})
ps("Stop-Process -Name cisco-voice -Force -ErrorAction SilentlyContinue")
process.exit(falhas ? 1 : 0)
