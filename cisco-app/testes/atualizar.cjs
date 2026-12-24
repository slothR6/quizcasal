// Botão de atualizar, com a ponte do Windows de mentira: node testes/atualizar.cjs [PASTA_DAS_CAPTURAS]
// Precisa do mesmo que o app.cjs. A atualização de verdade é testada no Windows (windows.mjs).
const { chromium } = require('playwright')
const pasta = process.argv[2]
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--no-proxy-server'] })
  const p = await b.newPage({ viewport: { width: 1180, height: 760 } })
  p.setDefaultTimeout(8000)
  const erros = []
  p.on('pageerror', (e) => erros.push(e.message))
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
  await p.addInitScript(() => {
    window.isTauri = true
    window.chamadas = []
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} }
    window.__TAURI_INTERNALS__ = { transformCallback: () => 1, unregisterCallback() {}, metadata: { currentWindow: { label: 'principal' }, currentWebview: { label: 'principal' } }, invoke: async (c) => {
      window.chamadas.push(c)
      return c === 'plugin:updater|check' ? { rid: 1, currentVersion: '1.5.0', version: '9.9.9' } : c === 'plugin:app|version' ? '1.2.0' : c.endsWith('is_enabled') ? false : null
    } }
  })
  await p.goto('http://localhost:4173/')
  const u = 'eva' + Date.now().toString(36).slice(-6)
  for (const [k, v] of Object.entries({ nome: 'Eva', usuario: u, email: u + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
  await p.click('.bt.cheio')
  await p.waitForSelector('.casa')
  ok('versão nova mostra o botão', await p.waitForFunction(() => document.querySelector('#btAtualizar')?.textContent.includes('9.9.9')).then(() => true, () => false))
  if (pasta) await p.screenshot({ path: pasta + '/13-atualizar.png' })
  await p.click('#btAtualizar').catch(() => {})
  ok('um clique baixa e instala', await p.waitForFunction(() => window.chamadas.includes('plugin:updater|download_and_install')).then(() => true, () => false), await p.evaluate(() => window.chamadas.join(' ')))
  ok('nenhum erro no console', !erros.length, erros.join('\n'))
  await b.close()
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
