// Troca de senha e saída dos outros aparelhos: node testes/senha.cjs PASTA_DAS_CAPTURAS (mesmo preparo do app.cjs)
const { chromium } = require('playwright')
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--no-proxy-server'] })
  const abrir = async () => { const p = await (await b.newContext({ viewport: { width: 1180, height: 760 } })).newPage(); p.setDefaultTimeout(8000); await p.goto('http://localhost:4173/'); await p.waitForSelector('#f'); return p }
  const toast = (p, t) => p.waitForFunction((t) => document.querySelector('#toast')?.textContent.includes(t), t).then(() => true, () => false)
  const entrar = async (p, senha) => { if (await p.$('[name=nome]')) await p.click('#troca'); await p.fill('[name=email]', s + '@teste.dev'); await p.fill('[name=senha]', senha); await p.click('.bt.cheio') }
  const a = await abrir()
  for (const [k, v] of Object.entries({ nome: 'Theo', usuario: 't' + s, email: s + '@teste.dev', senha: 'curta123' })) await a.fill(`[name=${k}]`, v)
  await a.click('.bt.cheio'); ok('senha curta não cria conta', (await a.textContent('#erro')).includes('10 caracteres'))
  await a.fill('[name=senha]', 'senha-antiga-1'); await a.click('.bt.cheio'); await a.waitForSelector('.casa')
  // o segundo aparelho entra enquanto o primeiro está sem internet
  await a.context().setOffline(true); await a.evaluate(() => dispatchEvent(new Event('offline')))
  const c = await abrir(); await entrar(c, 'senha-antiga-1'); await c.waitForSelector('.casa'); await c.waitForTimeout(1500)
  console.log('      aviso antes de voltar:', await a.isVisible('.seguranca')); await a.context().setOffline(false)
  ok('ao voltar a internet, avisa do aparelho novo', await a.waitForSelector('.seguranca [data-sim]', { timeout: 45000 }).then((x) => x.click()).then(() => true, () => false))
  await a.waitForSelector('.seguranca', { state: 'detached' })
  await a.click('#btAjustes'); await a.click('[data-aba=app]')
  const antigo = await c.evaluate(() => JSON.parse(localStorage[Object.keys(localStorage).find((x) => x.endsWith('auth-token'))]).refresh_token)
  const trocar = async (x, y) => { await a.fill('#atual', x); await a.fill('#senha', y); await a.click('#fs button') }
  await trocar('errada-errada', 'senha-nova-22'); ok('sem a senha atual não troca', await toast(a, 'não confere'))
  await trocar('senha-antiga-1', 'senha-nova-22'); ok('troca com a senha atual', await toast(a, 'Senha trocada'))
  await a.screenshot({ path: process.argv[2] + '/senha.png' })
  await a.reload(); ok('este aparelho continua dentro', await a.waitForSelector('.casa').then(() => true, () => false))
  ok('o outro aparelho sai na hora e apaga a chave', (await c.waitForSelector('[name=senha]').then(() => true, () => false)) && (await c.evaluate(() => new Promise((r) => { const p = indexedDB.open('cv-cofre', 1); p.onsuccess = () => { const k = p.result.transaction('c').objectStore('c').getAllKeys(); k.onsuccess = () => r(!k.result.some((x) => x.startsWith('eu-'))) } }))))
  const renova = await c.evaluate(async (t) => { return (await fetch('http://127.0.0.1:54321/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { 'content-type': 'application/json', apikey: 'x' }, body: JSON.stringify({ refresh_token: t }) })).status }, antigo)
  ok('o outro aparelho não renova mais', renova >= 400, renova)
  const d = await abrir(); await entrar(d, 'senha-antiga-1'); await d.waitForTimeout(1200); ok('a senha antiga não entra', (await d.textContent('#erro')).includes('não conferem'))
  await entrar(d, 'senha-nova-22'); ok('a nova entra', await d.waitForSelector('.casa').then(() => true, () => false))
  await b.close(); console.log(falhas ? falhas + ' falhas' : 'tudo certo'); process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message.slice(0, 400)); process.exit(1) })
