// Versão web num celular ligando para o PC: node testes/celular.cjs PASTA_DAS_CAPTURAS
// Precisa do mesmo que o app.cjs e da versão web servida na porta 4175, em /cisco/app/.
const { chromium, devices } = require('playwright')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--no-proxy-server'] })
  const erros = []
  const abrir = async (nome, usuario, url, opcoes) => {
    const ctx = await b.newContext({ ...opcoes, permissions: ['microphone'] })
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => m.type() === 'error' && erros.push(nome + ' console: ' + m.text()))
    if (opcoes.isMobile) await p.addInitScript(() => (MediaDevices.prototype.getDisplayMedia = undefined)) // como nos celulares de verdade
    await p.goto(url)
    if (opcoes.isMobile) { await p.waitForSelector('.conta'); await foto(p, 'c0-conta') }
    for (const [k, v] of Object.entries({ nome, usuario: usuario + s, email: usuario + s + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
    await p.click('.bt.cheio')
    await p.waitForSelector('.casa')
    return p
  }
  const foto = (p, n) => p.screenshot({ path: `${pasta}/${n}.png` })
  const ate = async (p, f, ms = 9000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false)
  // nada pode passar da largura da tela
  const cabe = (p) => p.evaluate(() => { const l = innerWidth; return [...document.querySelectorAll('#app *, dialog[open] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.right > l + 1 && e.checkVisibility() && !e.closest('.filtros, .abas, .colecoes, #pessoas, .ajustes nav, .efeito, svg, .avatar, .capa') }).slice(0, 4).map((e) => e.className || e.tagName).join(', ') })
  const c = await abrir('Bia', 'bia', 'http://localhost:4175/cisco/app/', devices['Pixel 7'])
  const a = await abrir('Theo', 'theo', 'http://localhost:4173/', { viewport: { width: 1180, height: 746 } })
  await foto(c, 'c1-vazio')
  await a.click('[data-adicionar]:visible, #btAdicionar:visible'); await a.fill('[name=quem]', 'bia' + s); await a.click('dialog .cheio')
  ok('pedido acende a aba Amigos', await ate(c, () => document.querySelector('[data-tela=amigos].tem')))
  await c.tap('[data-tela=amigos]'); await c.waitForTimeout(400); await foto(c, 'c2-amigos')
  await c.tap('[data-aceita]'); await ate(c, () => document.querySelector('.amigo'))
  for (const [t, n] of [['inicio', 'c3-inicio'], ['loja', 'c4-loja'], ['jogos', 'c5-jogos']]) {
    await c.tap(`[data-tela=${t}]`); await c.waitForTimeout(700); await foto(c, n)
    ok('cabe na tela: ' + t, !(await cabe(c)), await cabe(c))
  }
  await c.tap('[data-tela=loja]'); await c.tap('.item >> nth=1'); await c.waitForTimeout(400); await foto(c, 'c6-item')
  await c.tap('[data-tela=amigos]'); await c.tap('#btAjustes'); await c.waitForTimeout(600); await foto(c, 'c7-ajustes')
  ok('cabe na tela: ajustes', !(await cabe(c)), await cabe(c))
  await c.tap('[data-aba=app]'); await c.waitForTimeout(400); ok('sem opções do Windows no celular', !(await c.$('#auto')) && !(await c.$('[data-atalho]')))
  await c.tap('#fecha'); await c.waitForTimeout(400)
  await c.tap('.amigo'); await c.waitForTimeout(500); await foto(c, 'c8-amigo')
  ok('cabe na tela: amigo', !(await cabe(c)), await cabe(c))
  await c.tap('#ligar'); await a.click('#sim')
  ok('celular e PC conectam', await ate(c, () => document.querySelector('.status[data-s=conectado]')))
  await c.waitForTimeout(1500); await foto(c, 'c9-ligacao')
  ok('cabe na tela: ligação', !(await cabe(c)), await cabe(c))
  ok('o som do PC chega no celular', await ate(c, () => document.querySelector('#tOutro.falando')))
  ok('celular não oferece transmitir', await c.isHidden('#bTela'))
  await a.click('#bTela')
  ok('a tela do PC chega no celular', await ate(c, () => document.querySelector('.com-tela #video')?.videoWidth > 0))
  await c.waitForTimeout(700); await foto(c, 'c10-tela')
  await c.tap('#bCaneta'); await c.waitForTimeout(300); await foto(c, 'c11-caneta')
  ok('cabe na tela: caneta', !(await cabe(c)), await cabe(c))
  await c.tap('[data-sair]')
  await c.setViewportSize({ width: 840, height: 390 }); await c.waitForTimeout(500); await foto(c, 'c12-deitado')
  await c.setViewportSize({ width: 412, height: 839 })
  await c.tap('#bSair'); await c.waitForTimeout(700); await foto(c, 'c13-depois')
  ok('depois de desligar volta para a conversa', await c.isVisible('.conversa'))
  ok('nenhum erro no console', !erros.length, erros.slice(0, 6).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
