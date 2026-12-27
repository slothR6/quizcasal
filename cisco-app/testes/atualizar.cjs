// Botão de atualizar, também no meio de uma ligação, com a ponte do Windows de mentira: node testes/atualizar.cjs [PASTA_DAS_CAPTURAS]
// Precisa do mesmo que o app.cjs. A atualização de verdade é testada no Windows (windows.mjs).
const { chromium } = require('playwright')
const pasta = process.argv[2]
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  const s = Date.now().toString(36).slice(-6)
  const abrir = async (nome, noPrograma) => {
    const x = await b.newContext({ viewport: { width: 1180, height: 760 }, permissions: ['microphone'] })
    const p = await x.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => m.type() === 'error' && erros.push(nome + ': ' + m.text()))
    // O programa de mentira: instalar "fecha e abre de novo", já na versão nova
    if (noPrograma) await p.addInitScript(() => {
      window.isTauri = true
      window.chamadas = []
      window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} }
      window.__TAURI_INTERNALS__ = { transformCallback: () => 1, unregisterCallback() {}, metadata: { currentWindow: { label: 'principal' }, currentWebview: { label: 'principal' } }, invoke: async (c, a) => {
        window.chamadas.push(c)
        if (c === 'vigiar_teclas') window.teclas = a.teclas
        if (c === 'plugin:updater|install') {
          if (window.semInternet) throw new Error('sem internet')
          sessionStorage.nova = 1
          location.reload()
          return new Promise(() => {})
        }
        return c === 'plugin:updater|check' ? (sessionStorage.nova ? null : { rid: 1, currentVersion: '1.10.0', version: '9.9.9' }) : c === 'plugin:updater|download' ? 2 : c === 'plugin:app|version' ? '1.2.0' : c.endsWith('is_enabled') ? false : c === 'janelas_abertas' ? [] : null
      } }
    })
    await p.goto('http://localhost:4173/')
    for (const [k, v] of Object.entries({ nome, usuario: nome.toLowerCase() + s, email: nome.toLowerCase() + s + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
    await p.click('.bt.cheio')
    await p.waitForSelector('.casa')
    return p
  }
  const ate = (p, f, arg, ms = 9000) => p.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false)
  const conectado = (p) => ate(p, () => document.querySelector('.status[data-s=conectado]'), null, 15000)
  const [p, o] = await Promise.all([abrir('Eva', true), abrir('Ivo')])
  ok('versão nova mostra o botão', await ate(p, () => document.querySelector('#btAtualizar')?.textContent.includes('9.9.9')))
  ok('já baixou sozinho, sem instalar', await p.evaluate(() => window.chamadas.includes('plugin:updater|download') && !window.chamadas.includes('plugin:updater|install')))
  await p.click('[data-adicionar]:visible, #btAdicionar:visible'); await p.fill('.adicionar [name=quem]', 'ivo' + s); await p.click('.adicionar .cheio')
  await o.click('[data-aceita]')
  await p.click('[data-liga]'); await o.click('#sim')
  ok('conectou', (await conectado(p)) && (await conectado(o)))
  await p.click('#bMic')
  ok('o botão aparece durante a ligação', await p.isVisible('#btAtualizar'))
  if (pasta) await p.screenshot({ path: pasta + '/13-atualizar.png' })

  await p.evaluate(() => { window.semInternet = true })
  await p.click('#btAtualizar')
  ok('se não der para atualizar, a ligação volta', (await ate(p, () => document.querySelector('#toast')?.textContent.includes('Não consegui atualizar'))) && (await conectado(p)) && (await conectado(o)))
  await p.waitForTimeout(500)
  await p.evaluate(() => { window.semInternet = false })
  const viu = ate(o, () => document.querySelector('#status')?.textContent.includes('está atualizando'))
  await p.click('#btAtualizar')
  ok('o outro sabe que é só atualização', await viu)
  ok('abriu de novo e voltou sozinho para a ligação', (await p.waitForSelector('.sala', { timeout: 15000 }).then(() => true, () => false)) && (await conectado(p)) && (await conectado(o)))
  ok('voltou mutado, como estava', (await ate(p, () => document.querySelector('#tEu.mudo'))) && (await ate(o, () => document.querySelector('#tOutro.mudo'))))
  ok('sem botão de atualizar na versão nova', !(await p.$('#btAtualizar')))

  // tecla solta: vai para a vigia do Windows, sem tomar a tecla do jogo
  await p.click('#btAjustes'); await p.click('[data-aba=app]')
  await p.focus('[data-atalho=mic]'); await p.keyboard.press('v')
  ok('tecla sozinha vai para a vigia', await ate(p, () => JSON.stringify(window.teclas) === '[{"acao":"mic","vk":86,"mods":[]}]'), await p.evaluate(() => JSON.stringify(window.teclas)))
  if (pasta) await p.screenshot({ path: pasta + '/14-aplicativo.png' })
  // com o mouse de verdade: a lista tem que abrir e aceitar o clique
  await p.click('[data-aba=audio]')
  for (const [lista, valor] of [['#ruido', 'forte'], ['#ruido', 'nao']]) {
    await p.locator(lista).scrollIntoViewIfNeeded()
    await p.click(lista)
    const abriu = await ate(p, (l) => document.querySelector(l).matches(':open'), lista, 2000)
    if (abriu) { await p.waitForTimeout(300); if (pasta) await p.screenshot({ path: `${pasta}/15${lista.slice(1)}.png` }); await p.click(`${lista} option[value=${valor}]`) }
    ok(`dá para escolher com o mouse em ${lista}`, abriu && (await p.inputValue(lista)) === valor)
  }
  ok('nenhum erro no console', !erros.length, erros.join('\n'))
  await b.close()
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
