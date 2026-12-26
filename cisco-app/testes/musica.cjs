// Música juntos numa ligação de verdade entre duas contas, com o YouTube de mentira: node testes/musica.cjs [PASTA_DAS_CAPTURAS]
// Precisa do mesmo que o app.cjs, com VITE_CISCO_SITE=http://localhost:4175 no .env.teste.local.
const { chromium } = require('playwright')
const http = require('node:http')
const { readFileSync } = require('node:fs')
const { join } = require('node:path')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }

const M = (n, titulo, canal, dur = 200) => ({ id: String(n).repeat(11), titulo, canal, dur })
const LISTA = [M(1, 'Banda Azul - Fim de tarde', 'Banda Azul'), M(2, 'Nina Prado - Janela aberta', 'Nina Prado', 187), M(3, 'Os Vizinhos - <b>Quintal</b>', 'Os Vizinhos', 241), M(4, 'Trio Maré - Areia', 'Trio Maré', 3)]
const buscas = []
const site = http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x')
  r.setHeader('Access-Control-Allow-Origin', '*')
  r.setHeader('Access-Control-Allow-Headers', 'authorization')
  if (u.pathname === '/api/rota') return r.end('{}')
  if (u.pathname === '/cisco/tocador.html') return r.setHeader('Content-Type', 'text/html'), r.end(readFileSync(join(__dirname, '../../public/cisco/tocador.html')))
  const p = u.searchParams
  if (p.get('q')) buscas.push(p.get('q'))
  if (p.get('playlist')) return r.end(JSON.stringify({ itens: ['Sol', 'Lua', 'Mar', 'Rio'].map((titulo, i) => ({ id: '', titulo, canal: 'Coral', dur: 200 + i })) }))
  if (/^(sol|lua|mar|rio) coral$/i.test(p.get('q'))) return r.end(JSON.stringify({ itens: [M(6, 'Outra versão', 'X', 900), M({ s: 5, l: 7, m: 8, r: 'a' }[p.get('q')[0].toLowerCase()], p.get('q') + ' (clipe)', 'Coral', 203)] }))
  if (p.get('q') === 'Fim Cota') return r.end(JSON.stringify({ erro: 'cota' }))
  r.end(JSON.stringify(p.get('q') === 'semchave' ? { erro: 'sem-chave' } : p.get('v') ? { itens: [M(p.get('v')[0], 'Colada pelo link', 'Alguém')] } : { itens: LISTA }))
}).listen(4175)

// Imita o tocador oficial: um relógio que anda, pausa e acaba. Como no de verdade, getPlayerState() demora a mudar, trocar de
// música passa por "não começou" e "carregando", e o fim avisa duas vezes. O vídeo 9 não deixa tocar fora do YouTube.
const YT = `window.YT = { Player: function (id, o) {
  let v = null, pos = 0, s = -1, dito = -1, t = Date.now()
  const contar = (n, ms) => setTimeout(() => { o.events.onStateChange({ data: n }); setTimeout(() => (dito = n), 60) }, ms)
  const mudar = (n) => { if (s === 1) pos += (Date.now() - t) / 1000; t = Date.now(); s = n; contar(n, 20); if (n === 0) contar(0, 40) }
  const agora = () => pos + (s === 1 ? (Date.now() - t) / 1000 : 0)
  const dur = () => (v && v[0] === '4' ? 3 : 200)
  Object.assign(this, { getPlayerState: () => dito, getCurrentTime: agora, getDuration: () => (v ? dur() : 0), setVolume: (x) => (window.volume = x),
    loadVideoById(i, p) { v = i; pos = p; s = 3; document.body.style.background = 'linear-gradient(135deg,#1f5c66,#e88a5a)'; if (i[0] === '9') return setTimeout(() => o.events.onError({ data: 150 }), 50); contar(-1, 10); contar(3, 30); setTimeout(() => mudar(1), 200) },
    cueVideoById(i, p) { v = i; pos = p; mudar(5) }, playVideo: () => s !== 1 && mudar(1), pauseVideo: () => s === 1 && mudar(2), seekTo(p) { pos = p; t = Date.now() } })
  window.fake = { agora, id: () => v, s: () => s, torto: (d) => (pos += d) }
  setInterval(() => s === 1 && agora() >= dur() && mudar(0), 100)
  setTimeout(() => o.events.onReady(), 100)
} }; onYouTubeIframeAPIReady()`

;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  const abrir = async (nome, usuario) => {
    const ctx = await b.newContext({ viewport: { width: 1180, height: 746 }, permissions: ['microphone'], deviceScaleFactor: 1.5 })
    await ctx.route('https://www.youtube.com/iframe_api', (r) => r.fulfill({ contentType: 'text/javascript', body: YT }))
    await ctx.route('https://i.ytimg.com/**', (r) => r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><path fill="hsl(${r.request().url().match(/vi\/(.)/)[1] * 70},55%,45%)" d="M0 0h16v9H0z"/></svg>` }))
    const p = await ctx.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => m.type() === 'error' && erros.push(nome + ' console: ' + m.text()))
    // programa de mentira: guarda quem escuta os atalhos, para apertar daqui
    await p.addInitScript(() => {
      const retornos = []
      window.isTauri = true
      window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} }
      window.__TAURI_INTERNALS__ = { transformCallback: (f) => retornos.push(f) - 1, unregisterCallback() {}, metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main' } }, invoke: async (c, a) => {
        if (c === 'plugin:event|listen' && a.event === 'tecla') window.atalho = (payload) => { document.activeElement?.blur(); retornos[a.handler]({ payload }) }
        return c === 'plugin:app|version' ? '1.0.0' : c.endsWith('is_enabled') ? false : c === 'janelas_abertas' ? [] : null
      } }
    })
    await p.goto('http://localhost:4173/')
    for (const [k, v] of Object.entries({ nome, usuario, email: usuario + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
    await p.click('.bt.cheio')
    await p.waitForSelector('.casa')
    return p
  }
  const foto = (p, n) => pasta && p.screenshot({ path: `${pasta}/${n}.png` })
  const espera = (ms) => new Promise((r) => setTimeout(r, ms))
  const ate = async (f, ms = 8000) => { for (const fim = Date.now() + ms; Date.now() < fim; await espera(100)) if (await f().catch(() => false)) return true; return false }
  const tocador = (p) => p.frames().find((f) => f.url().includes('tocador.html'))
  const estado = async (p) => { const f = tocador(p); return f ? f.evaluate(() => window.fake && { id: fake.id()?.[0], s: fake.s(), pos: fake.agora(), v: window.volume }) : null }
  const juntos = (id, st = 1, folga = 1.3) => ate(async () => { const [x, y] = [await estado(a), await estado(c)]; return x.id === id && y.id === id && x.s === st && y.s === st && Math.abs(x.pos - y.pos) < folga })
  const nomes = (p) => p.$$eval('.m-item[data-n] b', (l) => l.map((x) => x.textContent.split(' ')[0]).join())
  // pega pelo número e leva até a ponta da lista, que rola sozinha
  const arrastar = async (p, de, praCima, foto) => {
    const alca = p.locator('.m-item[data-n] .m-alca').nth(de)
    await alca.scrollIntoViewIfNeeded()
    const [x, l] = [await alca.boundingBox(), await p.locator('#mLista').boundingBox()]
    await p.mouse.move(x.x + 12, x.y + 15); await p.mouse.down()
    await p.mouse.move(x.x + 12, x.y + 15 + (praCima ? -40 : 40), { steps: 4 }); await espera(80); await foto?.()
    await p.mouse.move(x.x + 12, praCima ? l.y + 8 : l.y + l.height - 4, { steps: 6 }); await espera(500); await p.mouse.up()
  }
  const buscar = async (p, t) => { await p.fill('#mBusca', t); await p.press('#mBusca', 'Enter') }
  const toast = (p, t) => ate(async () => (await p.textContent('#toast')).includes(t))

  const [a, c] = await Promise.all([abrir('Pedro', 'pedro' + s), abrir('Bia', 'bia' + s)])
  await a.click('[data-adicionar]:visible, #btAdicionar:visible'); await a.fill('.adicionar [name=quem]', 'bia' + s); await a.click('.adicionar .cheio')
  await c.click('[data-aceita]')
  await a.click('#pessoas [data-id]'); await a.waitForSelector('.msg-topo .ponto.on'); await a.click('#ligar'); await c.click('#sim')
  await Promise.all([a, c].map((p) => p.waitForSelector('.status[data-s=conectado]', { timeout: 15000 })))
  await espera(600)

  await a.click('#bMusica'); await espera(600)
  ok('abre só em quem clicou', (await a.isVisible('#musica')) && !(await c.isVisible('#musica')))
  await foto(a, 'm1-vazio')
  await buscar(a, 'semchave')
  ok('sem a chave, explica que dá para colar o link', await toast(a, 'Cole o link'))
  await buscar(a, 'https://open.spotify.com/track/1')
  ok('link do Spotify explica', await toast(a, 'Cole um link do YouTube'))
  await buscar(a, 'banda')
  await a.waitForSelector('[data-novo]')
  await foto(a, 'm2-busca')
  await a.click('[data-novo="0"]')
  ok('toca nos dois, no mesmo ponto', await juntos('1'))
  ok('vira um playerzinho nos dois, sem tomar a tela', (await ate(async () => (await a.isVisible('#miniMusica')) && (await c.isVisible('#miniMusica')))) && !(await a.isVisible('#musica')) && !(await c.isVisible('#musica')))
  await foto(c, 'm2b-player')
  await Promise.all([a, c].map((p) => p.click('[data-mm=lupa]')))
  ok('a lupa abre a busca, com quem controla', (await c.isVisible('#mBusca')) && (await c.textContent('#mQuem')) === 'Os dois controlam' && (await a.textContent('#mQuem')) === 'Os dois controlam')
  ok('os dois sempre podem mexer', (await c.isEnabled('[data-mm=tocar]')) && (await c.isEnabled('[data-mm=pular]')) && (await c.isEnabled('#mBarra')))

  await buscar(c, 'https://youtu.be/22222222222?si=abc')
  ok('quem ouve coloca na fila', (await ate(async () => (await a.$$('.m-item')).length === 1)) && (await toast(a, 'Bia colocou')))
  await buscar(a, 'https://music.youtube.com/watch?v=33333333333&list=PLabcdefghijklmnop')
  ok('playlist entra inteira, no fim da fila e na ordem dela', await ate(async () => (await nomes(c)) === 'Colada,Banda,Nina,Os,Trio' && (await nomes(a)) === (await nomes(c))), await nomes(c))
  await espera(500)
  await foto(a, 'm3-dono'); await foto(c, 'm4-ouvinte')
  await arrastar(c, 4, true, () => foto(c, 'm4b-arrastando'))
  ok('quem não começou a música arrasta a última para o topo', await ate(async () => (await nomes(a)) === 'Trio,Colada,Banda,Nina,Os' && (await nomes(c)) === (await nomes(a))), await nomes(a))
  await arrastar(a, 0, false)
  ok('e o outro arrasta de volta para o fim', await ate(async () => (await nomes(c)) === 'Colada,Banda,Nina,Os,Trio' && (await nomes(a)) === (await nomes(c))), await nomes(c))
  await a.locator('.m-item[data-n] .m-alca').nth(1).focus(); await a.keyboard.press('ArrowUp')
  ok('as setas do teclado também mudam a ordem', await ate(async () => (await nomes(c)) === 'Banda,Colada,Nina,Os,Trio')); await a.keyboard.press('ArrowDown')
  await ate(async () => (await nomes(c)) === 'Colada,Banda,Nina,Os,Trio')
  await buscar(c, 'nina'); await c.waitForSelector('[data-novo]'); await espera(300); await foto(c, 'm4c-resultados')
  await c.click('[data-novo="1"] [data-ja]')
  ok('tocar agora toca na hora nos dois', await juntos('2'))
  await c.click('[data-volta]')
  ok('e a fila continua na mesma ordem', (await nomes(c)) === 'Colada,Banda,Nina,Os,Trio' && (await nomes(a)) === (await nomes(c)), await nomes(c))
  await a.click('[data-mm=voltar]'); await juntos('1'); await a.click('.m-item[data-n] >> nth=0 >> .m-tira')
  await ate(async () => (await nomes(c)) === 'Nina,Colada,Banda,Nina,Os,Trio' || (await nomes(c)) === 'Colada,Banda,Nina,Os,Trio')

  await tocador(c).evaluate(() => fake.torto(9))
  ok('atrasou: volta para o mesmo ponto sozinho', await juntos('1'))
  await a.click('[data-mm=tocar]')
  ok('pausar vale para os dois', await juntos('1', 2))
  await a.click('[data-mm=tocar]')
  ok('voltar a tocar também', await juntos('1'))
  await a.$eval('#mBarra', (x) => { x.value = 120; x.dispatchEvent(new Event('change')) })
  ok('pular para um ponto', (await juntos('1')) && (await ate(async () => (await estado(c)).pos > 119)))

  ok('o outro pausa', (await c.click('[data-mm=tocar]'), await juntos('1', 2)))
  await c.click('[data-mm=tocar]'); await juntos('1'); await c.click('.m-item[data-n]:has-text("Os Vizinhos") .m-toca')
  ok('o outro escolhe uma da fila', await juntos('3'))
  await a.click('[data-mm=voltar]')
  ok('voltar traz a anterior', await juntos('1'))

  ok('volume e ponto da música à vista na lupa', (await c.isVisible('#mVol')) && (await c.isVisible('#mBarra')))
  await c.$eval('#mVol', (x) => { x.value = 0.2; x.dispatchEvent(new Event('input')) })
  ok('volume é de cada um', await ate(async () => (await estado(c)).v === 20 && (await estado(a)).v === 60))
  await c.click('#bFone'); ok('parar de ouvir cala a música', await ate(async () => (await estado(c)).v === 0)); await c.click('#bFone')
  await c.click('#mCalar')
  ok('calar só de um lado', (await ate(async () => (await estado(c)).v === 0)) && (await estado(a)).v === 60 && (await estado(a)).s === 1)
  await c.click('#mCalar')
  ok('e voltar no mesmo volume', await ate(async () => (await estado(c)).v === 20))

  await buscar(c, 'https://youtu.be/99999999999')
  await ate(async () => (await a.$$('.m-item')).length === 6)
  await a.click('.m-item:last-of-type .m-toca')
  ok('vídeo bloqueado avisa e pula', (await toast(a, 'não toca fora do YouTube')) && (await ate(async () => ['3', '2', '1'].includes((await estado(a)).id))))
  // música de 3 segundos acaba e a próxima entra
  const i4 = await a.$$eval('.m-item', (l) => l.findIndex((x) => x.textContent.includes('Areia')))
  await a.click(`.m-item >> nth=${i4} >> .m-toca`)
  ok('toca a escolhida', await ate(async () => (await estado(a)).id === '4'))
  const naFila = await a.$$eval('.m-item[data-n]', (l) => l.length)
  ok('acabou: entra a próxima', await ate(async () => (await estado(a)).id !== '4' && (await estado(a)).s === 1))
  await espera(700)
  ok('e só uma: o resto da fila continua lá', (await a.$$eval('.m-item[data-n]', (l) => l.length)) === naFila - 1 && naFila > 1, `${naFila} antes`)

  await c.setViewportSize({ width: 820, height: 600 }); await espera(500)
  await foto(c, 'm5-estreito')
  await a.click('#mFim')
  ok('parar encerra nos dois', (await toast(c, 'parou a música')) && !(await c.isVisible('#musica')) && !tocador(a) && !tocador(c))
  // parou sem querer: a fila volta com um clique, em qualquer um dos dois
  await c.click('#bMusica'); await espera(400); await foto(c, 'm6-guardada')
  await c.click('[data-continua]')
  ok('parou sem querer: Continuar traz a fila de volta', (await ate(async () => (await estado(a))?.s === 1 && (await estado(c))?.s === 1)) && (await a.click('.mm-lupa'), await a.$$eval('.m-item[data-n]', (l) => l.length)) === naFila - 1, naFila)
  await c.click('.mm-lupa').catch(() => {}); await c.click('#mFim')
  ok('parar funciona dos dois lados', (await toast(a, 'parou a música')) && (await ate(async () => !tocador(a) && !tocador(c))))
  await espera(400)
  await c.setViewportSize({ width: 1180, height: 746 })

  // os dois começam no mesmo instante
  await Promise.all([a, c].map((p) => p.click('#bMusica')))
  await Promise.all([[a, '1'], [c, '2']].map(([p, n]) => buscar(p, 'https://youtu.be/' + n.repeat(11))))
  ok('os dois juntos: toca a de um e a do outro vai para a fila', await ate(async () => (await a.$$('.m-item')).length === 1 && (await c.$$('.m-item')).length === 1 && (await estado(a)).id === (await estado(c)).id))
  await espera(300)
  // quem controlava cai: a fila continua com o outro, e ninguém perde nada quando ele volta
  const [dono, outro] = (await estado(a)).id === '1' ? [a, c] : [c, a]
  const fila = (p) => p.$$eval('.m-item', (l) => l.map((x) => x.querySelector('b, span').textContent.trim().replace(/, (você|Pedro|Bia) colocou$/, '')).join('|'))
  await ate(async () => (await estado(a))?.id === (await estado(c))?.id && (await estado(a)).s === 1 && (await estado(c)).s === 1)
  const antes = [(await estado(dono)).id, await fila(dono)]
  await dono.reload()
  ok('quem controlava caiu: o outro espera, com a música tocando', (await ate(async () => (await outro.textContent('#status')).includes('Esperando voltar'), 25000)) && (await estado(outro)).id === antes[0], JSON.stringify([antes, await estado(outro), await outro.textContent('#status')]))
  ok('e ela segue andando', await ate(async () => (await estado(outro)).s === 1 && (await estado(outro)).pos > 1))
  await dono.click('#volta .bt')
  ok('voltou: a mesma música, no mesmo ponto', await ate(async () => (await estado(dono))?.id === antes[0] && (await estado(dono)).s === 1 && Math.abs((await estado(dono)).pos - (await estado(outro)).pos) < 1.5, 15000), JSON.stringify([await estado(dono), await estado(outro)]))
  await dono.click('.mm-lupa').catch(() => {})
  ok('e a fila não perdeu nem repetiu nada', (await fila(outro)) === antes[1], (await fila(outro)) + ' <> ' + antes[1])
  await dono.click('#bMusica').catch(() => {})
  if (!(await a.isVisible('#mFim'))) await a.click('.mm-lupa')
  await a.click('#mFim'); await espera(500); if (!(await a.isVisible('#mBusca'))) await a.click('#bMusica')

  // playlist do Spotify: vem só com os nomes, e cada uma é procurada quando está para tocar
  buscas.length = 0
  await buscar(a, 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x')
  ok('Spotify: toca a primeira, com a duração certa', await juntos('5'), JSON.stringify(await estado(a)))
  if (!(await a.isVisible('#mBusca'))) await a.click('.mm-lupa'); if (!(await c.isVisible('#mBusca'))) await c.click('.mm-lupa')
  await espera(400); await foto(a, 'm7-spotify')
  ok('na ordem da playlist', (await nomes(a)) === 'Lua,Mar,Rio' && (await nomes(c)) === 'Lua,Mar,Rio', await nomes(c))
  ok('só gastou as buscas da que toca e da seguinte', buscas.length === 2, buscas.join())
  await c.click('[data-mm=pular]')
  ok('pular cai na segunda', await juntos('7'))
  await a.click('.m-item[data-n]:has-text("Rio") .m-toca')
  ok('escolher uma lá embaixo procura e toca', await juntos('a'))
  ok('sem mexer na ordem das outras', (await nomes(a)) === 'Mar', await nomes(a))
  const aperta = (p, qual) => p.evaluate((q) => window.atalho(q), qual)
  const parada = async (p) => (await tocador(p).evaluate(() => window.fake.s())) === 2
  await aperta(c, 'musTocar')
  ok('atalho pausa para os dois', await ate(async () => (await parada(a)) && (await parada(c))))
  await aperta(c, 'musTocar')
  ok('e continua no segundo toque', await ate(async () => !(await parada(a)) && !(await parada(c))))
  const vol = (p) => tocador(p).evaluate(() => window.volume)
  const antesDeCalar = [await vol(a), await vol(c)]
  await aperta(c, 'musCalar')
  ok('atalho tira o som da música só para quem apertou', (await ate(async () => (await vol(c)) === 0)) && (await vol(a)) === antesDeCalar[0], antesDeCalar.join())
  await aperta(c, 'musCalar')
  ok('e devolve no mesmo volume', await ate(async () => (await vol(c)) === antesDeCalar[1]))
  await aperta(a, 'musPular')
  ok('atalho passa para a próxima', await juntos('8'))
  await aperta(a, 'musVoltar')
  ok('atalho volta para a anterior', await juntos('a'))

  await a.click('#bSair'); await c.click('#bSair')
  ok('desligar fecha tudo', (await ate(() => a.evaluate(() => !document.querySelector('.sala')))) && (await ate(async () => !tocador(a) && !tocador(c))))
  ok('nenhum erro no console', !erros.length, erros.slice(0, 6).join('\n'))
  await b.close(); site.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
