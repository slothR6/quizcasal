// Fluxo completo com quatro contas: node testes/app.cjs PASTA_DAS_CAPTURAS
// Precisa do Supabase local com as duas migrations e do "npm run preview" (porta 4173).
const { chromium } = require('playwright')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6) // usuários novos a cada rodada: não precisa zerar o banco
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
const GIF = Buffer.from('R0lGODlhAgACAPAAAP9pnP///yH/C05FVFNDQVBFMi4wAwEAAAAh+QQAMgAAACwAAAAAAgACAAACAoRRACH5BAAyAAAALAAAAAACAAIAAAICjFMAOw==', 'base64')
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  const abrir = async (nome) => {
    const ctx = await b.newContext({ viewport: { width: 1180, height: 760 }, permissions: ['microphone'] })
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => m.type() === 'error' && erros.push(nome + ' console: ' + m.text()))
    p.on('dialog', (d) => d.accept())
    await p.goto('http://localhost:4173/')
    return p
  }
  const criar = async (p, nome, usuario) => {
    for (const [k, v] of Object.entries({ nome, usuario, email: usuario + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
    await p.click('.bt.cheio')
    await p.waitForSelector('.casa')
  }
  const foto = (p, n) => pasta && p.screenshot({ path: `${pasta}/${n}.png` })
  const tem = (p, sel, t = 9000) => p.waitForSelector(sel, { timeout: t }).then(() => true, () => false)

  const a = await abrir('A')
  await foto(a, '01-conta')
  await criar(a, 'Pedro', 'pedro' + s)
  ok('sozinho mostra o próprio usuário', (await tem(a, '.sozinho')) && (await a.textContent('.meu-arroba')).includes('@pedro' + s))
  await foto(a, '02-sozinho')
  const c = await abrir('B')
  await criar(c, 'Bia', 'bia' + s)
  await a.waitForTimeout(1500)
  ok('conta nova não aparece sozinha para ninguém', !(await a.$('#pessoas [data-id]')) && !(await c.$('#pessoas [data-id]')))

  // amizade
  const pedir = async (p, quem) => { await p.click('[data-adicionar]:visible, #btAdicionar:visible'); await p.fill('.adicionar [name=quem]', quem); await p.click('.adicionar .cheio') }
  const texto = (p, sel, t, ms = 9000) => p.waitForFunction(([sel, t]) => document.querySelector(sel)?.textContent.includes(t), [sel, t], { timeout: ms }).then(() => true, () => false)
  await pedir(a, 'ninguem')
  ok('usuário que não existe explica', await texto(a, '.adicionar .erro', 'Não achei @ninguem'))
  await foto(a, '03-adicionar')
  await a.fill('.adicionar [name=quem]', '@PEDRO' + s); await a.click('.adicionar .cheio')
  ok('não dá para adicionar a si mesmo', await texto(a, '.adicionar .erro', 'próprio'))
  await a.fill('.adicionar [name=quem]', '@Bia' + s); await a.click('.adicionar .cheio')
  ok('pedido enviado aparece', await texto(a, '#pessoas', 'Pedidos enviados'))
  ok('pedido chega na hora do outro lado', (await tem(c, '[data-aceita]')) && (await texto(c, '#toast', 'quer ser seu amigo')))
  await foto(c, '04-pedido')
  await c.click('[data-remove]')
  ok('recusar some dos dois lados', await a.waitForFunction(() => !document.querySelector('.pedido')).then(() => true, () => false))
  const abrirAmigo = (p, nome) => p.click(`#pessoas [data-id]:has-text("${nome}")`).then(() => p.click('.msg-quem'))
  await pedir(a, 'bia' + s); await c.click('[data-aceita]')
  ok('abre no início, sem perfil de ninguém', (await tem(a, '.inicio .vaga [data-liga]')) && !(await a.$('.pagina')))
  await foto(a, '04b-inicio')
  await abrirAmigo(a, 'Bia'); await abrirAmigo(c, 'Pedro')
  ok('aceitou: vira amigo nos dois', (await tem(a, '#ligar')) && (await tem(c, '#ligar')))
  ok('online dos dois lados', (await tem(a, '.presenca.on')) && (await tem(c, '.presenca.on')))

  // perfil
  // o próprio cartão, do jeito que os outros veem
  await c.click('#btEu')
  ok('ver o próprio perfil', await tem(c, '.ver-perfil .cartao'))
  await c.click('[data-editar]')
  let [fc] = await Promise.all([c.waitForEvent('filechooser'), c.click('[data-img=avatar]')])
  await fc.setFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: GIF })
  ;[fc] = await Promise.all([c.waitForEvent('filechooser'), c.click('[data-img=capa]')])
  await fc.setFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  ok('arquivo que não é imagem avisa por cima dos ajustes', await tem(c, '#toast:popover-open'))
  await c.fill('[name=frase]', 'ouvindo música <b>alto</b>')
  await c.fill('[name=bio]', 'Gatos, café e Valorant.\nNão nessa ordem.')
  await c.fill('[name=pronomes]', 'ela/dela')
  for (const [k, v] of [['moldura', 'laco'], ['efeito', 'coracoes'], ['fonteNome', 'cursiva']]) await c.click(`label:has([name=${k}][value=${v}])`)
  await c.fill('[name=cor1]', '#ff5c9a'); await c.fill('[name=cor2]', '#ffc2d9')
  await foto(c, '05-perfil')
  await c.click('#f .cheio')
  ok('perfil novo chega no outro sem reabrir', await a.waitForFunction(() => document.querySelector('.pagina .frase')?.textContent.includes('<b>alto'), null, { timeout: 9000 }).then(() => true, () => false))
  ok('foto GIF chega no outro', await a.waitForFunction(() => { const i = document.querySelector('.pagina .miolo img'); return i?.src.endsWith('.gif') && i.naturalWidth === 2 }, null, { timeout: 9000 }).then(() => true, () => false))
  await a.waitForTimeout(500)
  await foto(a, '06-perfil-do-outro')

  // loja: resgatar, usar, e o outro vê
  await c.click('#fecha'); await c.click('[data-tela=loja]')
  await c.click('[data-col="6"]'); await c.click('[data-tipo=moldura][data-k=fogo]'); await c.click('[data-resgatar]'); await c.click('[data-usar]')
  ok('resgatou e está usando', (await tem(c, '[data-tirar]')) && (await tem(c, '.item[data-k=fogo][data-tipo=moldura] .usando')))
  await c.click('[data-col="2"]'); await c.click('[data-levar="2"]'); await texto(c, '#toast', 'resgatado')
  await c.click('[data-tipo=placa][data-k=varal]'); await c.click('[data-usar]')
  ok('moldura e placa chegam no outro', (await tem(a, '.pagina .mold-fogo')) && (await tem(a, '#pessoas .amigo .placa')))
  await foto(c, '06b-loja')
  await c.reload(); await c.waitForSelector('.casa'); await c.click('[data-tela=loja]'); await c.click('[data-prat=meus]')
  ok('o que resgatou volta da conta', (await tem(c, '.item[data-k=natal]')) && !(await c.$('.item[data-k=aura]')))
  await c.click('#btAjustes')
  ok('o resgatado aparece no editor de perfil', (await tem(c, 'label:has([name=moldura][value=gorro])')) && !(await c.$('[name=moldura][value=aura]')))

  // tema
  await c.click('[data-aba=tema]')
  await c.click('[data-tema=lacinho]')
  await foto(c, '07-tema')
  await c.click('#f .cheio'); await c.waitForTimeout(500)
  await c.click('#fecha'); await c.waitForTimeout(500)
  await foto(c, '08-lacinho')
  await c.evaluate(() => localStorage.removeItem('cv-tema')); await c.reload(); await c.waitForSelector('.casa')
  ok('tema volta da conta', await c.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--destaque') === 'rgb(217, 32, 62)', null, { timeout: 5000 }).then(() => true, () => false))

  // minigames: convite chega e é confirmado
  await tem(a, '.presenca.on'); await a.click('[data-tela=jogos]'); await a.fill('[name=codigo]', 'https://quizcasal.vercel.app/?sala=ab3d&modo=casal'); await a.click('.chamar .cheio')
  ok('convite para o jogo chega', (await texto(c, '.convite', 'AB3D')) && (await texto(a, '#toast', 'Convite entregue')))
  await c.click('.convite [data-nao]'); await abrirAmigo(a, 'Bia'); await abrirAmigo(c, 'Pedro')

  // ligar com os ajustes abertos do outro lado, atender
  await tem(a, '.presenca.on'); await c.click('#btAjustes')
  await a.click('#ligar')
  ok('toca no outro por cima dos ajustes', await c.waitForSelector('#sim').then((e) => e.click({ trial: true })).then(() => true, () => false))
  await foto(c, '09-tocando')
  await c.click('#sim'); await c.click('#fecha')
  const conectado = (p) => tem(p, '.status[data-s=conectado]', 15000)
  ok('conectou nos dois', (await conectado(a)) && (await conectado(c)))
  ok('voz do outro chega', await tem(a, '#tOutro.falando', 12000))
  await foto(a, '10-call')
  await c.click('#bMic'); ok('mudo aparece no outro', await tem(a, '#tOutro.mudo')); await c.click('#bMic')
  await c.click('#bTela')
  ok('tela chega no outro', await a.waitForFunction(() => document.querySelector('.com-tela #video')?.videoWidth >= 640, null, { timeout: 12000 }).then(() => true, () => false))
  await a.waitForTimeout(2500)
  await a.hover('#palco'); await a.waitForTimeout(300)
  await foto(a, '11-tela')
  console.log('      recebendo:', await a.textContent('#infoTela'), '|', await a.textContent('#ping'))
  await a.click('[data-tela=loja]'); ok('loja abre por cima da ligação', await tem(a, '.por-cima .loja')); await a.click('.por-cima .fecha')
  await c.click('#bTela'); ok('parar a tela limpa o palco', await a.waitForSelector('.sala:not(.com-tela)').then(() => true, () => false))
  await c.click('#bSair')
  ok('um desliga: o outro continua esperando', (await tem(c, '#ligar')) && (await texto(a, '#status', 'Esperando voltar')) && (await tem(c, '#volta')))
  await foto(c, '11a-volta')
  await a.click('#bSair')
  ok('o outro desliga: acabou para os dois', (await tem(a, '#ligar')) && (await tem(c, '#ligar')) && (await c.waitForSelector('#volta', { state: 'detached' }).then(() => true, () => false)))

  ok('estatísticas aparecem nos dois', (await texto(a, '.nos-dois', 'Bia transmitiu')) && (await texto(c, '.nos-dois', 'Você transmitiu')))
  await foto(a, '11b-estatisticas')

  // recusar, cancelar, os dois ao mesmo tempo
  await a.click('#ligar'); await c.click('#nao')
  ok('recusar avisa quem ligou', await a.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('não pode atender')).then(() => true, () => false))
  await a.click('#ligar'); await c.waitForSelector('#sim'); await a.click('#nao')
  ok('cancelar vira ligação perdida', await c.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('perdida')).then(() => true, () => false))
  const hora = Date.now() + 700
  await Promise.all([a, c].map((p) => p.evaluate((h) => new Promise((r) => setTimeout(() => (document.querySelector('#ligar').click(), r()), h - Date.now())), hora)))
  ok('os dois ligando juntos: conecta', (await conectado(a)) && (await conectado(c)))
  // outra dupla, com outra call ao mesmo tempo
  const d = await abrir('C'); await criar(d, 'Caio', 'caio' + s)
  const e = await abrir('D'); await criar(e, 'Duda', 'duda' + s)
  await pedir(d, 'duda' + s); await e.click('[data-aceita]'); await abrirAmigo(d, 'Duda')
  await tem(d, '.presenca.on'); await tem(e, '.presenca.on'); await d.click('#ligar'); await e.click('#sim')
  ok('segunda dupla conecta', (await conectado(d)) && (await conectado(e)))
  await a.waitForTimeout(3000)
  ok('a primeira continua', (await conectado(a)) && (await conectado(c)))
  ok('uma dupla não vê a outra', (await a.$$('#pessoas [data-id]')).length === 1 && (await d.$$('#pessoas [data-id]')).length === 1)
  // quem está em call recebe outro pedido e outra ligação sem cair
  await d.click('#bSair'); await e.click('#bSair'); await d.waitForSelector('#ligar'); await d.waitForSelector('#volta', { state: 'detached' })
  await pedir(d, 'pedro' + s); await a.waitForSelector('[data-aceita]', { state: 'attached' }); await a.$eval('[data-aceita]', (x) => x.click()) // o dock fica escondido na ligação
  await abrirAmigo(d, 'Pedro')
  await tem(d, '.presenca.on'); await d.click('#ligar')
  ok('amigo ocupado avisa quem ligou', await texto(d, '#toast', 'outra ligação'), await d.textContent('#toast'))
  ok('e a call dele não cai', await conectado(a))

  // fechar o app de um no meio da call
  await c.close()
  ok('se o app do outro fecha, a call espera por ele', await texto(a, '#status', 'Esperando voltar', 40000))
  await a.click('#bSair'); await tem(a, '#ligar')
  await abrirAmigo(a, 'Bia')
  ok('e ele aparece offline', await a.waitForSelector('.presenca:not(.on)').then(() => true, () => false))
  await foto(a, '12-dois-amigos')
  // botão direito: menu nosso, e o do navegador não aparece
  ok('menu do navegador barrado', await a.evaluate(() => !document.querySelector('aside h2').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }))))
  ok('Ctrl+P barrado', await a.evaluate(() => !document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true }))))
  await a.click('#pessoas [data-id]:has-text("Bia")', { button: 'right' })
  await foto(a, '13-menu')
  await a.click('.menu button:has-text("Desfazer")'); await a.click('dialog [data-sim]')
  ok('desfazer a amizade tira da lista', await a.waitForFunction(() => document.querySelectorAll('#pessoas [data-id]').length === 1).then(() => true, () => false))
  ok('nenhum erro no console', !erros.length, erros.slice(0, 6).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
