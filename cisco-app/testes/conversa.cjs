// Conversa entre dois PCs e um celular da mesma conta: node testes/conversa.cjs PASTA_DAS_CAPTURAS
// Precisa do mesmo que o celular.cjs. Com video.webm na pasta, testa o envio de vídeo também.
const { chromium, devices } = require('playwright')
const fs = require('fs')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  const pagina = async (nome, url, opcoes) => {
    const ctx = await b.newContext({ ...opcoes, permissions: ['microphone', 'clipboard-read', 'clipboard-write'] })
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED/.test(m.text()) && erros.push(nome + ' console: ' + m.text()))
  await p.goto(url)
    return p
  }
  const criar = async (p, nome, usuario) => {
    for (const [k, v] of Object.entries({ nome, usuario: usuario + s, email: usuario + s + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
  await p.click('.bt.cheio')
  await p.waitForSelector('.casa')
  }
  const foto = (p, n) => p.waitForTimeout(450).then(() => p.screenshot({ path: `${pasta}/${n}.png` }))
  const ate = (p, f, arg, ms = 9000) => p.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false)
  const ultima = (p, t) => ate(p, (t) => [...document.querySelectorAll('.msg-texto')].at(-1)?.textContent.startsWith(t) && !document.querySelector('.msg.indo, .msg.falhou'), t)
  const escrever = async (p, t) => { await p.fill('.conversa textarea', t); await p.press('.conversa textarea', 'Enter') }
  const PC = { viewport: { width: 1180, height: 746 } }
  const [a, c] = await Promise.all([pagina('A', 'http://localhost:4173/', PC), pagina('C', 'http://localhost:4173/', PC)])
  await Promise.all([criar(a, 'Theo', 'theo'), criar(c, 'Bia', 'bia')])
  await a.click('#btAdicionar'); await a.fill('.adicionar [name=quem]', 'bia' + s); await a.click('.adicionar .cheio')
  await c.click('[data-aceita]')

  // abrir e escrever
  await a.click('.amigo')
  ok('clicar no amigo abre a conversa, não o perfil', (await ate(a, () => document.querySelector('.msg-vazio'))) && !(await a.$('.pagina')))
  await foto(a, 'm1-vazia')
  await a.waitForSelector('.amigo .ponto.on')
  await escrever(a, 'Oi! <b>chegou</b>?')
  ok('mensagem enviada', await ultima(a, 'Oi! <b>chegou</b>?'))
  ok('com a conversa fechada, o outro vê o aviso e o número', (await ate(c, () => document.querySelector('.amigo .novas-n')?.textContent === '1')) && (await ate(c, () => document.querySelector('#toast')?.textContent.includes('Theo: Oi!'))))
  await foto(c, 'm2-aviso')
  await c.click('.amigo')
  ok('abrir mostra a mensagem e tira o número', (await ultima(c, 'Oi! <b>')) && (await ate(c, () => !document.querySelector('.amigo .novas-n'))))
  await c.type('.conversa textarea', 'Chegou')
  ok('aparece que está digitando', await ate(a, () => document.querySelector('.msg-digita').textContent.includes('Bia está digitando')))
  await c.press('.conversa textarea', 'Shift+Enter'); await c.type('.conversa textarea', 'tudo certo, olha https://exemplo.com/a?b=1.'); await c.press('.conversa textarea', 'Enter')
  ok('chega na hora, com quebra de linha e link', (await ultima(a, 'Chegou\ntudo certo')) && (await a.getAttribute('.msg-texto a', 'href')) === 'https://exemplo.com/a?b=1')
  await escrever(a, '😂😂')

  // responder, editar, fixar
  await a.hover('.msg >> nth=1'); await a.click('.msg >> nth=1 >> [data-a=responder]')
  await escrever(a, 'Que bom')
  ok('resposta mostra a original', (await ultima(c, 'Que bom')) && (await ate(c, () => document.querySelector('.msg-cita')?.textContent.includes('Chegou'))))
  await a.press('.conversa textarea', 'ArrowUp')
  ok('seta para cima edita a última', (await a.inputValue('.conversa textarea')) === 'Que bom')
  await a.fill('.conversa textarea', 'Que ótimo, a reunião é amanhã'); await a.press('.conversa textarea', 'Enter')
  ok('edição chega no outro', await ate(c, () => [...document.querySelectorAll('.msg-texto')].at(-1).textContent === 'Que ótimo, a reunião é amanhã (editada)'))
  await c.hover('.msg >> nth=0'); await c.click('.msg >> nth=0 >> [data-a=fixar]')
  await a.click('[data-painel=fixadas]')
  ok('fixada por um aparece para o outro', (await ate(a, () => document.querySelector('.msg-achados')?.textContent.includes('Oi!'))) && (await ate(a, () => document.querySelector('.msg-pino'))))
  await foto(a, 'm3-fixadas')

  // anexos
  const png = Buffer.from(await a.evaluate(async () => { const k = new OffscreenCanvas(2400, 1500); const x = k.getContext('2d'); const g = x.createLinearGradient(0, 0, 2400, 1500); g.addColorStop(0, '#1d5c63'); g.addColorStop(1, '#f2b880'); x.fillStyle = g; x.fillRect(0, 0, 2400, 1500); x.fillStyle = '#fff'; x.font = '200px sans-serif'; x.fillText('Praia', 900, 800); return [...new Uint8Array(await (await k.convertToBlob()).arrayBuffer())] }))
  const escolher = async (p, arquivos) => { const [e] = await Promise.all([p.waitForEvent('filechooser'), p.click('[data-anexar]')]); await e.setFiles(arquivos) }
  const temVideo = fs.existsSync(pasta + '/video.webm')
  await escolher(a, [{ name: 'praia.png', mimeType: 'image/png', buffer: png }, { name: 'Relatório final (2).pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(300000, 65) }, ...(temVideo ? [{ name: 'gravação.webm', mimeType: 'video/webm', buffer: fs.readFileSync(pasta + '/video.webm') }] : [])])
  await a.waitForSelector('.msg-fila > div')
  await foto(a, 'm4-fila')
  await escrever(a, 'Olha a foto')
  ok('foto chega reduzida e aparece', await ate(c, () => { const i = document.querySelector('.msg-foto img'); return i?.naturalWidth === 1920 && i.src.includes('/sign/') }))
  ok('arquivo chega com nome e tamanho', await ate(c, () => document.querySelector('.msg-arq')?.textContent.includes('Relatório final (2).pdf293 KB')))
  if (temVideo) ok('vídeo chega e abre', await ate(c, () => document.querySelector('.msg-video')?.videoWidth === 640))
  const pedido = c.context().waitForEvent('request', (r) => r.url().includes('download='))
  await c.click('[data-baixar]')
  const cabecalho = await (await fetch((await pedido).url())).headers.get('content-disposition')
  ok('baixar salva com o nome original', decodeURIComponent(cabecalho).includes('Relatório final (2).pdf'), cabecalho)
  await escolher(a, [{ name: 'grande.zip', mimeType: 'application/zip', buffer: Buffer.alloc(26 * 1024 * 1024) }])
  ok('arquivo grande demais explica o limite', (await ate(a, () => document.querySelector('#toast')?.textContent.includes('25 MB'))) && !(await a.isVisible('.msg-fila')))
  await foto(c, 'm5-anexos')
  await c.click('.msg-foto'); await foto(c, 'm6-foto'); await c.click('.msg-ver [data-f]')
  // colar um print
  await a.evaluate(async () => { const k = new OffscreenCanvas(80, 60); k.getContext('2d').fillRect(0, 0, 80, 60); const d = new DataTransfer(); d.items.add(new File([await k.convertToBlob()], 'image.png', { type: 'image/png' })); document.querySelector('.conversa textarea').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })) })
  ok('Ctrl+V de um print vira anexo', await ate(a, () => document.querySelector('.msg-fila')?.textContent.includes('print-')))
  await a.click('.msg-fila [data-i]')

  // voz
  await a.click('[data-gravar]'); await a.waitForTimeout(2300); await foto(a, 'm7-gravando'); await a.click('[data-ok]')
  ok('mensagem de voz chega', await ate(c, () => document.querySelector('.msg-voz time')?.textContent === '0:02'))
  await c.click('.msg-voz .ctl')
  ok('mensagem de voz toca', await ate(c, () => document.querySelector('.msg-voz .foi')))
  await c.waitForTimeout(500); await foto(c, 'm8-voz')

  // sem internet
  await a.context().setOffline(true); await escrever(a, 'sem internet')
  ok('sem internet avisa e guarda', await ate(a, () => document.querySelector('.msg.falhou')))
  await foto(a, 'm9-falhou')
  await a.context().setOffline(false); await a.click('[data-denovo]')
  ok('tentar de novo envia uma vez só', (await ultima(c, 'sem internet')) && (await c.$$eval('.msg-texto', (l) => l.filter((x) => x.textContent === 'sem internet').length)) === 1)

  // conversa comprida, busca e celular
  const sql = `insert into cv_mensagens (id, de, para, texto) select gen_random_uuid(), case when i % 3 = 0 then x.id else y.id end, case when i % 3 = 0 then y.id else x.id end, 'Mensagem antiga ' || i || case when i = 7 then ' com a palavra Coração' else '' end from generate_series(1, 150) i, cv_perfis x, cv_perfis y where x.usuario = 'theo${s}' and y.usuario = 'bia${s}'`
  require('child_process').execFileSync('psql', ['-q', 'postgres://postgres:postgres@127.0.0.1:54322/postgres', '-c', sql])
  ok('150 mensagens de uma vez', await ultima(a, 'Mensagem antiga 150'))
  const c2 = await pagina('A2', 'http://localhost:4175/cisco/app/', devices['Pixel 7'])
  await c2.click('.troca button').catch(() => {})
  await c2.fill('[name=email]', 'theo' + s + '@teste.dev'); await c2.fill('[name=senha]', 'senha-teste'); await c2.click('.bt.cheio'); await c2.waitForSelector('.casa')
  await c2.tap('[data-tela=amigos]'); await c2.tap('.amigo')
  ok('celular abre a conversa no fim', (await ultima(c2, 'Mensagem antiga 150')) && (await ate(c2, () => { const r = document.querySelector('.msg-rola'); return r.scrollHeight - r.scrollTop - r.clientHeight < 5 })))
  await foto(c2, 'm10-cel')
  for (let i = 0; i < 5; i++) { await c2.evaluate(() => (document.querySelector('.msg-rola').scrollTop = 0)); await c2.waitForTimeout(400) }
  ok('subir carrega as antigas até a primeira', await ate(c2, () => document.querySelector('.msg-texto').textContent.startsWith('Oi!')))
  await foto(c2, 'm11-cel-cima')
  const estreito = await c2.evaluate(() => [...document.querySelectorAll('.conversa *')].filter((e) => e.checkVisibility() && e.getBoundingClientRect().right > innerWidth + 1).map((e) => e.className).join())
  ok('nada passa da largura no celular', !estreito, estreito)
  // segurar o dedo
  const alvo = await c2.locator('.msg-texto').nth(1).boundingBox()
  const cdp = await c2.context().newCDPSession(c2)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: alvo.x + 30, y: alvo.y + 10 }] }); await c2.waitForTimeout(700)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await c2.waitForTimeout(300)
  ok('segurar o dedo abre o menu e ele fica', await c2.isVisible('.menu'))
  await foto(c2, 'm12-cel-menu')
  await c2.tap('.menu button:has-text("Fixar")')
  ok('fixar pelo celular', await ate(c2, () => document.querySelectorAll('.msg-pino').length === 2))
  await c2.tap('[data-painel=busca]'); await c2.fill('.msg-painel input', 'coracao')
  ok('busca acha sem acento', await ate(c2, () => document.querySelector('.msg-achados mark')?.textContent === 'Coração'))
  await foto(c2, 'm13-cel-busca')
  await c2.fill('.msg-painel input', 'relatorio'); await ate(c2, () => document.querySelector('.msg-achados')?.textContent.includes('Relatório'))
  await c2.tap('[data-vai]')
  ok('tocar no resultado leva até a mensagem', await ate(c2, () => { const n = document.querySelector('.achada'); const r = n?.getBoundingClientRect(); return n?.textContent.includes('Relatório') && r.top > 0 && r.bottom < innerHeight }))
  await c2.tap('[data-voltar]'); ok('a seta volta para os amigos', await ate(c2, () => document.querySelector('.casa.lista') && !document.querySelector('.conversa')))
  // no PC: resultado longe do que está carregado
  await c.keyboard.press('Control+f'); await c.fill('.msg-painel input', 'reuniao'); await c.click('[data-vai]')
  ok('no PC a busca também leva até lá', await ate(c, () => document.querySelector('.achada')?.textContent.includes('reunião')))
  await foto(c, 'm14-busca'); await c.click('[data-painel=busca]')
  await escrever(c, 'Voltei para o fim')
  ok('escrever volta para o fim', await ultima(c, 'Voltei para o fim'))

  // apagar
  await c.hover('.msg >> nth=-1'); await c.click('.msg >> nth=-1 >> [data-a=apagar]'); await c.click('[data-sim]')
  ok('apagar some dos dois', await ate(a, () => ![...document.querySelectorAll('.msg-texto')].some((x) => x.textContent === 'Voltei para o fim')))
  ok('não dá para apagar a do outro', !(await a.$('.msg:has-text("Mensagem antiga 149") [data-a=apagar]')))

  // perfil e volta
  await a.click('.msg-quem'); ok('o perfil abre pela conversa', await a.isVisible('.pagina .nos-dois')); await foto(a, 'm15-perfil')
  await a.click('#conversar'); await a.waitForSelector('.conversa')

  // na ligação
  await a.click('#ligar'); await c.click('#sim'); await a.waitForSelector('#status[data-s=conectado]')
  await c.click('#bPapo'); await c.waitForSelector('.na-call .msg'); await escrever(c, 'Falando na ligação')
  ok('na ligação, o botão da conversa mostra o número', await ate(a, () => document.querySelector('#bPapo .novas-n:not([hidden])')?.textContent === '1'))
  await a.click('#pessoas .amigo'); ok('clicar no amigo abre a conversa ao lado', await ultima(a, 'Falando na ligação'))
  await foto(a, 'm16-call')
  await a.setViewportSize({ width: 1500, height: 850 }); await c.click('#bTela'); await c.click('.menu button >> nth=0').catch(() => {})
  await a.waitForSelector('.com-tela'); await a.waitForTimeout(800); await foto(a, 'm17-call-tela')
  await a.click('#bMusica'); ok('música toma o lugar da conversa', (await a.isVisible('#musica')) && !(await a.isVisible('#papo')))
  await a.click('#bPapo'); ok('e a conversa volta', (await ate(a, () => document.querySelector('#papo .msg'))) && !(await a.isVisible('#musica')))
  await a.click('#bSair')
  await a.waitForSelector('.msg-topo #ligar'); ok('desligar volta para a conversa', true)
  ok('nenhum erro no console', !erros.length, erros.slice(0, 8).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
