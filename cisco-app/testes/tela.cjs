// Transmissão rápida e desenho em cima da tela: node testes/tela.cjs PASTA_DAS_CAPTURAS
// Precisa do mesmo que o app.cjs. A escolha automática na janelinha e a camada por cima do Windows são testadas em windows.mjs.
const { chromium } = require('playwright')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--auto-select-desktop-capture-source=Entire screen', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  const abrir = async (nome, usuario) => {
    const ctx = await b.newContext({ viewport: { width: 1180, height: 746 }, permissions: ['microphone'] })
    await ctx.addInitScript(() => {
      window.janelasDeTeste = [
        { id: 1, titulo: 'Documento1 - Word' },
        { id: 2, titulo: 'VALORANT  ' },
        { id: 3, titulo: 'Início: Netflix - Google Chrome' },
        { id: 4, titulo: 'Gatinhos <b>fofos</b> - YouTube e mais 3 páginas - Pessoal - Microsoft\u200b Edge' },
      ]
    })
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => m.type() === 'error' && erros.push(nome + ' console: ' + m.text()))
    await p.goto('http://localhost:4173/')
    for (const [k, v] of Object.entries({ nome, usuario: usuario + s, email: usuario + s + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
    await p.click('.bt.cheio')
    await p.waitForSelector('.casa')
    return p
  }
  const foto = (p, n) => pasta && p.screenshot({ path: `${pasta}/${n}.png` })
  const ate = (p, f, a) => p.waitForFunction(f, a, { timeout: 9000 }).then(() => true, () => false)
  const [a, c] = [await abrir('Theo', 'theo'), await abrir('Lua', 'lua')]
  await a.click('[data-adicionar]:visible, #btAdicionar:visible'); await a.fill('.adicionar [name=quem]', 'lua' + s); await a.click('.adicionar .cheio'); await c.click('[data-aceita]')
  await a.click('[data-liga]'); await c.click('#sim'); await a.waitForSelector('.status[data-s=conectado]')

  // da menor janela que o programa aceita até a normal, nenhum botão da ligação pode ficar para fora
  const cortados = async () => {
    const fora = []
    for (const width of [820, 900, 1000, 1081, 1100, 1180, 1340]) {
      await a.setViewportSize({ width, height: 746 }); await a.waitForTimeout(150)
      fora.push(...(await a.evaluate(() => {
        const s = document.querySelector('.sala').getBoundingClientRect()
        return [...document.querySelectorAll('.controles :is(button, select), .tile :is(button, input)')].filter((x) => x.checkVisibility() && !x.closest('.rapida')).filter((x) => { const r = x.getBoundingClientRect(); return r.left < s.left || r.right > s.right || r.right > innerWidth }).map((x) => `${innerWidth} ${x.id || x.className || x.type}`)
      })))
      if (width === 820) await foto(a, `t0-estreito-${(await a.isVisible('#bTroca')) ? 'transmitindo' : 'parado'}`)
    }
    await a.setViewportSize({ width: 1180, height: 746 })
    return fora.join(', ')
  }
  const semCorte = async (n) => { const f = await cortados(); ok(n, !f, f) }
  await semCorte('nenhum botão cortado em janela pequena')
  ok('reconhece o que está aberto, na ordem certa', await ate(a, () => [...document.querySelectorAll('#rapida button')].map((x) => x.getAttribute('aria-label').replace('Transmitir ', '')).join() === 'Netflix,Valorant,YouTube'), await a.innerHTML('#rapida'))
  await a.waitForTimeout(700); await foto(a, 't1-rapida')
  await a.click('#bTela')
  ok('a lista mostra tudo, sem interpretar o título', (await a.$$('.o-que [data-id]')).length === 4 && !(await a.$('.o-que b b, .o-que small b')))
  await a.waitForTimeout(400); await foto(a, 't2-lista'); await a.keyboard.press('Escape')
  await a.click('#rapida button >> nth=0')
  ok('um clique transmite', await ate(c, () => document.querySelector('.com-tela #video')?.videoWidth > 0))
  ok('os atalhos somem e aparece trocar', (await a.isHidden('#rapida')) && (await a.isVisible('#bTroca')))
  await semCorte('nem transmitindo')
  await a.click('#bTroca'); await a.click('.o-que [data-id="2"]'); await a.waitForTimeout(1500)
  ok('trocar não derruba a transmissão', (await c.$('.sala.com-tela')) && (await a.isVisible('#bTroca')))

  // quem assiste desenha
  const pintados = () => c.evaluate(() => { const k = document.querySelector('#lousa'); const d = k.getContext('2d').getImageData(0, 0, k.width, k.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 200; return n })
  const riscar = async () => { const r = await (await c.$('#lousa')).boundingBox(); await c.mouse.move(r.x + r.width * 0.4, r.y + r.height * 0.4); await c.mouse.down(); for (let i = 0; i <= 10; i++) await c.mouse.move(r.x + r.width * (0.4 + i * 0.02), r.y + r.height * (0.4 + (i % 2) * 0.05)); await c.mouse.up(); await c.waitForTimeout(150) }
  await c.hover('#palco'); await c.click('#bCaneta')
  await riscar()
  ok('o traço aparece na hora', (await pintados()) > 200)
  await foto(c, 't3-desenho')
  await c.waitForTimeout(6000)
  ok('e some sozinho', (await pintados()) === 0)
  await c.click('[data-fica]'); await riscar(); await c.waitForTimeout(6000)
  ok('com "Deixar na tela" ele fica', (await pintados()) > 200)
  await c.click('[data-limpar]'); await c.waitForTimeout(200)
  ok('apagar limpa', (await pintados()) === 0)
  await c.keyboard.press('Escape')
  ok('Esc guarda a caneta', await c.isHidden('#ferramentas'))
  await riscar()
  ok('sem a caneta o mouse não risca', (await pintados()) === 0)
  await a.click('#bRisco')
  ok('fora do programa, avisa que não dá para riscar a própria tela', await ate(a, () => document.querySelector('#toast')?.textContent.includes('Só dá para desenhar')))
  await a.click('#bTela')
  ok('parar limpa tudo', (await ate(c, () => !document.querySelector('.com-tela'))) && (await a.isHidden('#bRisco')) && (await ate(a, () => !document.querySelector('#rapida').hidden)))
  await a.click('#bSair'); await c.click('#bSair'); await a.waitForTimeout(500)
  ok('nenhum erro no console', !erros.length, erros.slice(0, 6).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
