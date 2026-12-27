// Conversa entre dois PCs e um celular da mesma conta: node testes/conversa.cjs PASTA_DAS_CAPTURAS
// Precisa do mesmo que o celular.cjs. Com video.webm na pasta, testa o envio de vídeo também.
const { chromium, devices } = require('playwright')
const fs = require('fs')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' }, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  const fios = [] // tudo o que saiu para o servidor de avisos
  const pagina = async (nome, url, opcoes) => {
    const ctx = await b.newContext({ ...opcoes, permissions: ['microphone', 'clipboard-read', 'clipboard-write'] })
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    p.on('websocket', (w) => w.on('framesent', (f) => fios.push(f.payload.toString())))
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
  await a.click('[data-adicionar]:visible, #btAdicionar:visible'); await a.fill('.adicionar [name=quem]', 'bia' + s); await a.click('.adicionar .cheio')
  await c.click('[data-aceita]')

  // o celular dele entra depois do PC: precisa ser confirmado nos dois
  const entrar = async (p) => { await p.click('.troca button').catch(() => {}); await p.fill('[name=email]', 'theo' + s + '@teste.dev'); await p.fill('[name=senha]', 'senha-teste'); await p.click('.bt.cheio'); await p.waitForSelector('.casa') }
  const c2 = await pagina('A2', 'http://localhost:4175/cisco/app/', devices['Pixel 7'])
  await entrar(c2)
  await a.waitForSelector('.seguranca .codigo')
  await c2.tap('[data-tela=amigos]'); await c2.tap('.amigo'); await c2.waitForSelector('.msg-cofre .numero b')
  const [n1, n2] = [await a.textContent('.seguranca .codigo'), await c2.textContent('.msg-cofre .numero b')]
  ok('aparelho novo: o mesmo número aparece nos dois', /^(\d{5}\s){5}\d{5}$/.test(n1) && n1.replace(/\s/g, ' ') === n2, n1)
  await foto(a, 's1-confirmar'); await foto(c2, 's2-cel-confirmar')
  await c2.fill('.conversa textarea', 'antes da hora'); await c2.tap('[data-mandar]')
  ok('antes de confirmar, o celular não manda nada', await ate(c2, () => document.querySelector('.msg.falhou')))
  await a.route('**/rpc/cv_aparelho_avalizar', (r) => r.fulfill({ status: 500, body: '{}' }), { times: 1 })
  await a.click('[data-sim]')
  ok('se confirmar falhar, avisa e dá para tentar de novo', (await ate(a, () => document.querySelector('#toast')?.textContent.includes('tente de novo'))) && (await a.isVisible('.seguranca [data-sim]')))
  await a.click('[data-sim]'); await c2.waitForTimeout(500)
  ok('confirmar só de um lado não basta', await c2.isVisible('.msg-cofre [data-igual]'))
  await c2.tap('.msg-cofre [data-igual]')
  ok('confirmado nos dois, o aviso some', await ate(c2, () => document.querySelector('.msg-cofre').hidden))
  await c2.tap('.msg.falhou [data-denovo]'); ok('e o celular manda', await ultima(c2, 'antes da hora'))
  ok('o amigo confia sozinho no aparelho confirmado', await ate(c, () => document.querySelector('#toast')?.textContent.includes('antes da hora')))
  await a.click('.amigo'); await ultima(a, 'antes da hora'); await a.hover('.msg'); await a.click('.msg [data-a=apagar]'); await a.click('[data-sim]')
  await c2.tap('[data-voltar]')
  await a.waitForSelector('.msg-vazio'); await a.keyboard.press('Escape'); await a.click('[data-tela=inicio]').catch(() => {})
  // um arquivo de antes da criptografia, aberto no servidor, é apagado por quem mandou
  const [ta, tc] = await Promise.all([a, c].map((p) => p.evaluate(() => JSON.parse(localStorage[Object.keys(localStorage).find((x) => x.endsWith('auth-token'))]))))
  const velho = [ta.user.id, tc.user.id].sort().join('_') + '/' + tc.user.id + '/velha.png'
  const loja = (m, corpo) => fetch('http://127.0.0.1:54321/storage/v1/object/' + (m === 'POST' ? '' : 'authenticated/') + 'cv-anexos/' + velho, { method: m, headers: { authorization: 'Bearer ' + tc.access_token, 'content-type': 'image/png' }, body: corpo })
  const subiu = (await loja('POST', 'aberta')).ok
  await c.reload(); await c.waitForSelector('.casa'); await c.waitForTimeout(700)
  ok('arquivo de antes da criptografia some do servidor', subiu && !(await loja('GET')).ok)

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
  ok('foto chega reduzida e aparece', await ate(c, () => { const i = document.querySelector('.msg-foto img'); return i?.naturalWidth === 1920 && i.src.startsWith('blob:') }))
  ok('arquivo chega com nome e tamanho', await ate(c, () => document.querySelector('.msg-arq')?.textContent.includes('Relatório final (2).pdf293 KB')))
  if (temVideo) await c.click('button.msg-video')
  if (temVideo) ok('vídeo chega e abre', await ate(c, () => document.querySelector('.msg-video')?.videoWidth === 640))
  const [baixado] = await Promise.all([c.waitForEvent('download'), c.click('[data-baixar]')])
  ok('baixar devolve o arquivo certo, com o nome original', baixado.suggestedFilename() === 'Relatório final (2).pdf' && fs.readFileSync(await baixado.path()).equals(Buffer.alloc(300000, 65)), baixado.suggestedFilename())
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
  const sql = (q) => require('child_process').execFileSync('psql', ['-qAt', 'postgres://postgres:postgres@127.0.0.1:54322/postgres', '-c', q], { maxBuffer: 1 << 28 }).toString().trim()
  for (let k = 1; k <= 75; k++) {
    const p = k % 3 ? a : c
    if (k % 25 === 0) { await p.waitForTimeout(400); sql("update cv_mensagens set criada = criada - interval '1 minute'") } // passa por baixo da trava de 30 em 10 s
    await escrever(p, 'Mensagem antiga ' + k + (k === 7 ? ' com a palavra Coração' : ''))
    if (p === c || k % 3 === 2) await ultima(p, 'Mensagem antiga ' + k)
  }
  ok('75 mensagens seguidas', (await ultima(a, 'Mensagem antiga 75')) && (await ultima(c, 'Mensagem antiga 75')))
  await c2.tap('[data-tela=amigos]'); await c2.tap('.amigo')
  ok('celular abre a conversa no fim', (await ultima(c2, 'Mensagem antiga 75')) && (await ate(c2, () => { const r = document.querySelector('.msg-rola'); return r.scrollHeight - r.scrollTop - r.clientHeight < 5 })))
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

  // quem tem o banco inteiro na mão não lê nada
  const tudo = sql(`select coalesce(string_agg(m::text, ' '), '') from cv_mensagens m`) + sql(`select coalesce(string_agg(name || coalesce(metadata::text, ''), ' '), '') from storage.objects where bucket_id = 'cv-anexos' and owner_id = (select id::text from cv_perfis where usuario = 'theo${s}')`) + sql('select coalesce(string_agg(m::text, chr(32)), chr(32)) from realtime.messages m where m.topic like (select $$%$$ || id || $$%$$ from cv_perfis where usuario = $$theo' + s + '$$)')
  ok('no banco, nos arquivos e nos avisos não há nada legível', tudo.length > 1e4 && !/Chegou|Coração|antiga|praia|Relat|gravação|application\/pdf|image\/|video\/|reunião/.test(tudo), tudo.match(/.{40}(Chegou|Coração|antiga|praia|Relat|gravação|application\/pdf|image\/|video\/|reunião).{20}/)?.[0])

  // a janela do cadeado
  await a.click('[data-cadeado]'); await c.click('[data-cadeado]')
  const [k1, k2] = [await a.textContent('.seguranca .codigo'), await c.textContent('.seguranca .codigo')]
  ok('código de segurança igual nos dois', k1.replace(/\D/g, '').length === 60 && k1 === k2)
  await foto(a, 's3-codigo'); await a.click('.seguranca [data-ok]'); await c.click('.seguranca [data-f]')
  ok('conferido vira escudo', await ate(a, () => document.querySelector('.msg-cadeado.conferido')))

  // aparelho falso posto direto no banco, com assinatura e tudo: ninguém confia
  const { webcrypto: { subtle } } = require('crypto')
  const ec = await subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']); const ds = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign'])
  const pub = async (k) => Buffer.from(await subtle.exportKey('raw', k.publicKey)).toString('base64')
  const falso = require('crypto').randomUUID(); const dono = sql(`select id from cv_perfis where usuario = 'bia${s}'`)
  const [ac, as] = [await pub(ec), await pub(ds)]
  const sig = Buffer.from(await subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, ds.privateKey, Buffer.from(['cv1-aval', dono, falso, ac, as].join('|')))).toString('base64')
  sql(`insert into cv_aparelhos (id, dono, acordo, assina, nome, aval) values ('${falso}', '${dono}', '${ac}', '${as}', 'PC', jsonb_build_object('por', (select id from cv_aparelhos where dono = '${dono}' limit 1), 'sig', '${sig}'))`)
  ok('aparelho enfiado no banco vira aviso, não confiança', (await ate(a, () => document.querySelector('.msg-cofre')?.textContent.includes('aparelho novo'))) && (await ate(c, () => document.querySelector('.seguranca')?.textContent.includes('aparelho novo'))))
  await foto(a, 's4-amigo-novo')
  await escrever(a, 'segredo depois do falso'); await ultima(a, 'segredo depois')
  ok('e as mensagens não vão para ele', !sql(`select chaves::text from cv_mensagens order by n desc limit 1`).includes(falso))
  await c.click('[data-nao]')
  ok('"não fui eu" tira o falso da conta', await ate(a, () => document.querySelector('.msg-cofre').hidden))
  ok('o escudo continua, porque as chaves são as mesmas', !!(await a.$('.msg-cadeado.conferido')))
  // mexer no que está guardado
  const ids = sql(`select id from cv_mensagens where de = '${dono}' order by n desc limit 3`).split('\n')
  sql(`update cv_mensagens x set cifra = y.cifra, chaves = y.chaves from cv_mensagens y where x.id = '${ids[0]}' and y.id = '${ids[1]}'`)
  sql(`update cv_mensagens set cifra = overlay(cifra placing (case when substr(cifra, 30, 1) = 'A' then 'B' else 'A' end) from 30 for 1) where id = '${ids[2]}'`)
  ok('mensagem trocada ou alterada no banco é recusada', await ate(a, () => document.querySelectorAll('.msg-fechada').length === 2 && document.querySelector('.msg-fechada').textContent.includes('alterada')))
  await foto(a, 's5-alterada'); sql(`delete from cv_mensagens where id in ('${ids[0]}', '${ids[2]}')`)
  // terceiro aparelho: nada de antes abre
  const a3 = await pagina('A3', 'http://localhost:4173/', PC); await entrar(a3); await a3.click('.amigo')
  ok('aparelho novo não abre o que veio antes dele', (await ate(a3, () => document.querySelectorAll('.msg-fechada').length === 1)) && !(await a3.$('.msg-texto')))
  await foto(a3, 's6-antes'); await a.click('.seguranca [data-nao]')
  ok('"não fui eu" derruba o aparelho', await ate(a3, () => document.querySelector('[name=senha]')))
  await a3.close()

  // apagar
  await escrever(c, 'Voltei para o fim'); await ultima(c, 'Voltei para o fim')
  await c.hover('.msg >> nth=-1'); await c.click('.msg >> nth=-1 >> [data-a=apagar]'); await c.click('[data-sim]')
  ok('apagar some dos dois', await ate(a, () => ![...document.querySelectorAll('.msg-texto')].some((x) => x.textContent === 'Voltei para o fim')))
  ok('não dá para apagar a do outro', !(await a.$('.msg:has-text("Mensagem antiga 72") [data-a=apagar]')))

  // perfil e volta
  await a.click('.msg-quem'); ok('o perfil abre pela conversa', await a.isVisible('.pagina .nos-dois')); await foto(a, 'm15-perfil')
  await a.click('#conversar'); await a.waitForSelector('.conversa')

  // na ligação
  await a.click('#ligar'); await c.click('#sim'); await a.waitForSelector('#status[data-s=conectado]')
  await c.click('#bPapo'); await c.waitForSelector('.na-call .msg'); await escrever(c, 'Falando na ligação')
  ok('na ligação, o botão da conversa mostra o número', await ate(a, () => document.querySelector('#bPapo .novas-n:not([hidden])')?.textContent === '1'))
  ok('na ligação a lista de amigos continua à esquerda', await a.isVisible('#pessoas .amigo'))
  await a.click('#bPapo'); ok('o botão abre a conversa ao lado', await ultima(a, 'Falando na ligação'))
  await foto(a, 'm16-call')
  await a.setViewportSize({ width: 1500, height: 850 }); await c.click('#bTela'); await c.click('.menu button >> nth=0').catch(() => {})
  await a.waitForSelector('.com-tela'); await a.waitForTimeout(800); await foto(a, 'm17-call-tela')
  await a.click('#bMusica'); ok('música toma o lugar da conversa', (await a.isVisible('#musica')) && !(await a.isVisible('#papo')))
  await a.click('#bPapo'); ok('e a conversa volta', (await ate(a, () => document.querySelector('#papo .msg'))) && !(await a.isVisible('#musica')))
  await a.click('#bSair')
  await a.waitForSelector('.msg-topo #ligar'); ok('desligar volta para a conversa', true)
  const daCall = fios.filter((f) => f.includes('sinal') && f.includes('cifra'))
  ok('o começo da ligação também vai lacrado', daCall.length > 3 && !fios.some((f) => /candidate:|fingerprint|a=ice|v=0/.test(f)), daCall.length)
  ok('nenhum erro no console', !erros.filter((e) => !/status of 500/.test(e)).length, erros.slice(0, 8).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
