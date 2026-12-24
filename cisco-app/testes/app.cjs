// Fluxo completo com duas contas: node testes/app.cjs PASTA_DAS_CAPTURAS
// Precisa do Supabase local com 001_cisco_voice.sql e do "npm run preview" (porta 4173).
const { chromium } = require('playwright')
const pasta = process.argv[2]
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
  await criar(a, 'Pedro', 'pedro')
  ok('sozinho mostra que falta a outra pessoa', await tem(a, '.sozinho'))
  const c = await abrir('B')
  await criar(c, 'Bia', 'bia')
  ok('conta nova aparece para quem já estava aberto', await tem(a, '#ligar'))
  ok('online dos dois lados', (await tem(a, '.presenca.on')) && (await tem(c, '.presenca.on')))

  // perfil
  await c.click('#btEu')
  let [fc] = await Promise.all([c.waitForEvent('filechooser'), c.click('[data-img=avatar]')])
  await fc.setFiles({ name: 'a.gif', mimeType: 'image/gif', buffer: GIF })
  ;[fc] = await Promise.all([c.waitForEvent('filechooser'), c.click('[data-img=capa]')])
  await fc.setFiles({ name: 'x.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') })
  ok('arquivo que não é imagem avisa por cima dos ajustes', await tem(c, '#toast:popover-open'))
  await c.fill('[name=frase]', 'ouvindo música <b>alto</b>')
  await c.fill('[name=bio]', 'Gatos, café e Valorant.\nNão nessa ordem.')
  await c.fill('[name=pronomes]', 'ela/dela')
  await c.selectOption('[name=moldura]', 'laco'); await c.selectOption('[name=efeito]', 'coracoes'); await c.selectOption('[name=fonteNome]', 'cursiva')
  await c.fill('[name=cor1]', '#ff5c9a'); await c.fill('[name=cor2]', '#ffc2d9')
  await foto(c, '02-perfil')
  await c.click('#f .cheio')
  ok('perfil novo chega no outro sem reabrir', await a.waitForFunction(() => document.querySelector('.cartao .frase')?.textContent.includes('<b>alto'), null, { timeout: 9000 }).then(() => true, () => false))
  ok('foto GIF chega no outro', await a.waitForFunction(() => { const i = document.querySelector('.cartao .miolo img'); return i?.src.endsWith('.gif') && i.naturalWidth === 2 }, null, { timeout: 9000 }).then(() => true, () => false))
  await a.waitForTimeout(500)
  await foto(a, '03-perfil-do-outro')

  // tema
  await c.click('[data-aba=tema]')
  await c.click('[data-tema=lacinho]')
  await foto(c, '04-tema')
  await c.click('#f .cheio'); await c.waitForTimeout(500)
  await c.click('#fecha')
  await foto(c, '05-lacinho')
  await c.evaluate(() => localStorage.removeItem('cv-tema')); await c.reload(); await c.waitForSelector('.casa')
  ok('tema volta da conta', await c.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--destaque') === '#d9203e', null, { timeout: 5000 }).then(() => true, () => false))

  // ligar com os ajustes abertos do outro lado, atender
  await tem(a, '.presenca.on'); await c.click('#btAjustes')
  await a.click('#ligar')
  ok('toca no outro por cima dos ajustes', await c.waitForSelector('#sim').then((e) => e.click({ trial: true })).then(() => true, () => false))
  await foto(c, '06-tocando')
  await c.click('#sim'); await c.click('#fecha')
  const conectado = (p) => tem(p, '.status[data-s=conectado]', 15000)
  ok('conectou nos dois', (await conectado(a)) && (await conectado(c)))
  ok('voz do outro chega', await tem(a, '#tOutro.falando', 12000))
  await foto(a, '07-call')
  await c.click('#bMic'); ok('mudo aparece no outro', await tem(a, '#tOutro.mudo')); await c.click('#bMic')
  await c.click('#bTela')
  ok('tela chega no outro', await a.waitForFunction(() => document.querySelector('.com-tela #video')?.videoWidth >= 640, null, { timeout: 12000 }).then(() => true, () => false))
  await a.waitForTimeout(2500)
  await a.hover('#palco'); await a.waitForTimeout(300)
  await foto(a, '08-tela')
  console.log('      recebendo:', await a.textContent('#infoTela'), '|', await a.textContent('#ping'))
  await c.click('#bTela'); ok('parar a tela limpa o palco', await a.waitForSelector('.sala:not(.com-tela)').then(() => true, () => false))
  await c.click('#bSair')
  ok('desligar encerra nos dois', (await tem(a, '#ligar')) && (await tem(c, '#ligar')))

  // recusar, cancelar, os dois ao mesmo tempo
  await a.click('#ligar'); await c.click('#nao')
  ok('recusar avisa quem ligou', await a.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('não pode atender')).then(() => true, () => false))
  await a.click('#ligar'); await c.waitForSelector('#sim'); await a.click('#nao')
  ok('cancelar vira ligação perdida', await c.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('perdida')).then(() => true, () => false))
  const hora = Date.now() + 700
  await Promise.all([a, c].map((p) => p.evaluate((h) => new Promise((r) => setTimeout(() => (document.querySelector('#ligar').click(), r()), h - Date.now())), hora)))
  ok('os dois ligando juntos: conecta', (await conectado(a)) && (await conectado(c)))
  // fechar o app de um no meio da call
  await c.close()
  ok('se o app do outro fecha, a call termina', await tem(a, '#ligar', 40000))
  ok('e ele aparece offline', await a.waitForSelector('.presenca:not(.on)').then(() => true, () => false))

  const d = await abrir('C')
  for (const [k, v] of Object.entries({ nome: 'X', usuario: 'xis', email: 'x@teste.dev', senha: 'senha-teste' })) await d.fill(`[name=${k}]`, v)
  await d.click('.bt.cheio')
  ok('terceira conta recebe explicação', await d.waitForFunction(() => document.querySelector('#erro').textContent.includes('já foram criadas')).then(() => true, () => false))
  ok('nenhum erro no console', !erros.length, erros.slice(0, 6).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
