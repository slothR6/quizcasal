// Um cai e volta, som acima de 100%, filtro de ruído, aviso de mutado e atalhos: node testes/volta.cjs [PASTA_DAS_CAPTURAS]
// Precisa do mesmo que o app.cjs.
const { chromium } = require('playwright')
const pasta = process.argv[2]
const s = Date.now().toString(36).slice(-6)
let falhas = 0
const ok = (n, v, extra = '') => { if (!v) falhas++; console.log(v ? 'ok   ' : 'FALHOU', n, extra) }
;(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] })
  const erros = []
  // chiado contínuo (window.chiado) e, por cima, três tons que vão e voltam, no ritmo de quem fala
  const abrir = async (nome, usuario) => {
    const x = await b.newContext({ viewport: { width: 1180, height: 746 }, permissions: ['microphone'] })
    await x.addInitScript(() => {
      window.contextos = 0
      const A = window.AudioContext
      window.AudioContext = class extends A { constructor(...a) { super(...a); window.contextos++ } close() { window.contextos--; return super.close() } }
      // ouve o que vai de verdade para a caixa de som pelo contexto de áudio
      const ligar = AudioNode.prototype.connect
      AudioNode.prototype.connect = function (d, ...r) {
        if (d instanceof AudioDestinationNode) ligar.call(this, (window.escuta = new AnalyserNode(this.context, { fftSize: 8192 })))
        return ligar.call(this, d, ...r)
      }
      const R = window.RTCPeerConnection
      window.RTCPeerConnection = class extends R { constructor(...a) { super(...a); window.pc = this } }
      // cada ouvido, medido no que vai para a caixa de som
      window.ouvidos = async () => {
        const separa = new ChannelSplitterNode(window.escuta.context, { numberOfOutputs: 2 })
        const lados = [0, 1].map((i) => { const l = new AnalyserNode(window.escuta.context, { fftSize: 8192 }); ligar.call(separa, l, i); return l })
        ligar.call(window.escuta, separa)
        const s = [0, 0]
        for (let n = 0; n < 8; n++) { await new Promise((r) => setTimeout(r, 170)); lados.forEach((l, i) => { const d = new Float32Array(8192); l.getFloatTimeDomainData(d); s[i] += Math.sqrt(d.reduce((t, x) => t + x * x, 0) / d.length) / 8 }) }
        window.escuta.disconnect(separa)
        return s.map((x) => +x.toFixed(3))
      }
      window.nivelReal = async (vezes = 8) => {
        const d = new Float32Array(8192)
        let s = 0
        for (let i = 0; i < vezes; i++) { window.escuta.getFloatTimeDomainData(d); s += Math.sqrt(d.reduce((t, x) => t + x * x, 0) / d.length); await new Promise((r) => setTimeout(r, 170)) }
        return s / vezes
      }
      navigator.mediaDevices.getUserMedia = async (r) => {
        window.pedidoMic = r.audio
        const c = new A({ sampleRate: 48000 })
        const d = c.createMediaStreamDestination()
        const mestre = (window.mestre = c.createGain())
        mestre.connect(d)
        const n = c.createBufferSource()
        n.buffer = c.createBuffer(1, 48000 * 2, 48000)
        const v = n.buffer.getChannelData(0)
        for (let i = 0; i < v.length; i++) v[i] = (Math.random() * 2 - 1) * (window.chiado ?? 0)
        n.loop = true
        n.connect(mestre)
        n.start()
        if (!window.semVoz) for (const f of [180, 360, 1100]) { const o = c.createOscillator(); const g = c.createGain(); o.frequency.value = f; g.gain.value = 0.05; const l = c.createOscillator(); const p = c.createGain(); l.frequency.value = 2.3; p.gain.value = 0.04; l.connect(p).connect(g.gain); l.start(); o.connect(g).connect(mestre); o.start() }
        return d.stream
      }
    })
    const p = await x.newPage()
    p.setDefaultTimeout(9000)
    p.on('pageerror', (e) => erros.push(nome + ': ' + e.message))
    p.on('console', (m) => ['error', 'warning'].includes(m.type()) && erros.push(nome + ' console: ' + m.text()))
    await p.goto('http://localhost:4173/')
    for (const [k, v] of Object.entries({ nome, usuario: usuario + s, email: usuario + s + '@teste.dev', senha: 'senha-teste' })) await p.fill(`[name=${k}]`, v)
    await p.click('.bt.cheio')
    await p.waitForSelector('.casa')
    return p
  }
  const foto = (p, n) => pasta && p.screenshot({ path: `${pasta}/${n}.png` })
  const ate = (p, f, arg, ms = 9000) => p.waitForFunction(f, arg, { timeout: ms }).then(() => true, () => false)
  const conectado = (p) => ate(p, () => document.querySelector('.status[data-s=conectado]'), null, 15000)
  const diz = (p, t, ms) => ate(p, (t) => document.querySelector('#status')?.textContent.includes(t), t, ms)
  const [a, c] = await Promise.all([abrir('Ana', 'ana'), abrir('Bia', 'bia')])
  await a.click('[data-adicionar]:visible, #btAdicionar:visible'); await a.fill('.adicionar [name=quem]', 'bia' + s); await a.click('.adicionar .cheio')
  await c.click('[data-aceita]')
  await a.click('[data-liga]'); await c.click('#sim')
  ok('conectou', (await conectado(a)) && (await conectado(c)))

  // o verde acende junto com a fala, dos dois lados (os dois navegadores usam o mesmo relógio)
  const acendeu = (p, quem) => p.evaluate((q) => new Promise((r) => { const ver = () => (document.querySelector(q).classList.contains('falando') ? r(Date.now()) : setTimeout(ver, 5)); ver() }), quem)
  const demoras = []
  for (let i = 0; i < 4; i++) {
    await c.evaluate(() => (window.mestre.gain.value = 0))
    await Promise.all([ate(c, () => !document.querySelector('#tEu.falando')), ate(a, () => !document.querySelector('#tOutro.falando'))])
    await a.waitForTimeout(300)
    const [meu, outro, zero] = await Promise.all([acendeu(c, '#tEu'), acendeu(a, '#tOutro'), c.evaluate(() => new Promise((r) => setTimeout(() => { window.mestre.gain.value = 1; r(Date.now()) }, 100)))])
    demoras.push([meu - zero, outro - zero])
  }
  const meio = (n) => demoras.map((d) => d[n]).sort((x, y) => x - y)[1]
  ok('o verde acende na hora', meio(0) < 200 && meio(1) < 350, demoras.map((d) => d.join(' e ')).join(' | ') + ' ms, em quem fala e no outro')

  // volume da voz
  ok('o volume da voz está à vista', await a.isVisible('#tOutro [data-voz]'))
  const muda = (v) => a.$eval('#tOutro [data-voz]', (i, v) => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })) }, v)
  await muda(0.4)
  ok('abaixar mexe só no volume', await a.evaluate(() => { const x = document.querySelector('#aVoz'); return Math.abs(x.volume - 0.4) < 0.01 && !x.muted }))
  await muda(1.8)
  ok('acima de 100% passa pelo reforço', (await ate(a, () => document.querySelector('#aVoz').muted && window.contextos > 0)) && (await a.textContent('#tOutro output')) === '180%')
  await a.waitForTimeout(400)
  const alto = await a.evaluate(() => nivelReal())
  await muda(0.9); await a.waitForTimeout(400)
  const baixo = await a.evaluate(() => nivelReal())
  await muda(1.8)
  ok('e sai mesmo mais alto na caixa de som', baixo > 0.01 && alto > baixo * 1.35, `${baixo.toFixed(3)} a 90%, ${alto.toFixed(3)} a 180%`)
  ok('quem fala continua acendendo', await ate(a, () => document.querySelector('#tOutro.falando')))
  await a.click('#tOutro [data-limpar]')
  ok('tirar o ruído de quem fala liga sem erro', (await ate(a, () => document.querySelector('#tOutro [data-limpar]').getAttribute('aria-pressed') === 'true')) && !erros.length, erros.join('\n'))
  await a.waitForTimeout(1500)
  const lados = await a.evaluate(() => ouvidos())
  ok('com o filtro, a voz sai igual nos dois ouvidos', lados[0] > 0.01 && Math.abs(lados[0] - lados[1]) < 0.003, lados.join(' e '))
  const vozVai = await Promise.all([a, c].map((p) => p.evaluate(() => pc.getSenders()[0].getParameters().codecs[0].mimeType + (pc.localDescription.sdp.split('m=')[1].includes('stereo=1') ? ' estéreo' : ''))))
  ok('a voz vai em um canal e com cópia, para não picotar', vozVai.join() === 'audio/red,audio/red', vozVai.join())
  await foto(a, 'v1-volume')
  await a.click('#bFone')
  ok('parar de ouvir cala tudo', await ate(a, () => document.querySelector('#aVoz').muted && document.querySelector('#tEu').classList.contains('mudo')))
  await a.click('#bFone')

  // falando mutado
  await a.click('#bMic')
  ok('falar mutado avisa', await ate(a, () => !document.querySelector('#avisoMudo').hidden))
  await foto(a, 'v2-mutado')
  await a.click('#bMic')
  ok('ligar o microfone tira o aviso', await a.isHidden('#avisoMudo'))

  // filtro forte no microfone
  await c.click('#btAjustes'); await c.click('[data-aba=audio]')
  await c.selectOption('#ruido', 'forte'); await c.waitForTimeout(1500)
  await foto(c, 'v3-audio')
  ok('filtro forte: o navegador não filtra junto', await c.evaluate(() => window.pedidoMic.noiseSuppression === false))
  await c.click('#ouvir'); ok('dá para se ouvir', (await c.textContent('#ouvir')) === 'Parar de me ouvir'); await c.click('#ouvir')

  // atalhos
  await c.click('[data-aba=app]')
  const campo = c.locator('[data-atalho=mic]')
  ok('o atalho antigo que mutava sozinho não existe mais', !(await c.$$eval('[data-atalho]', (l) => l.map((x) => x.value).join())).includes('Shift'))
  for (const [tecla, nome] of [['v', 'V'], ['CapsLock', 'Caps Lock'], ['F6', 'F6'], ['Control+Alt+k', 'Ctrl+Alt+K'], ['AltRight', 'Alt direito']]) {
    await campo.focus(); await c.keyboard.press(tecla)
    ok('atalho aceita ' + nome, (await campo.inputValue()) === nome, await campo.inputValue())
  }
  await campo.dispatchEvent('mousedown', { button: 4 })
  ok('atalho aceita botão lateral do mouse', (await campo.inputValue()).includes('mouse (avançar)'))
  await campo.scrollIntoViewIfNeeded(); await foto(c, 'v4-atalhos')
  await campo.focus(); await c.keyboard.press('Backspace')
  ok('Backspace deixa sem atalho', (await campo.inputValue()) === '')
  await c.click('#fecha')
  // só chiado de ventilador: sem filtro ele passa como se fosse voz; com o filtro forte, some
  const chiado = async (modo) => {
    await c.evaluate(() => { window.chiado = 0.12; window.semVoz = true })
    await c.click('#btAjustes'); await c.click('[data-aba=audio]'); await c.selectOption('#ruido', modo); await c.click('#fecha'); await c.waitForTimeout(1500)
    return a.evaluate(async () => { let n = 0; for (let i = 0; i < 10; i++) { n += document.querySelector('#tOutro').classList.contains('falando'); await new Promise((r) => setTimeout(r, 150)) } return n })
  }
  const limpo = await chiado('nao') // aqui quem limpa é o outro lado
  await a.click('#tOutro [data-limpar]')
  const [sem, com] = [await chiado('nao'), await chiado('forte')]
  ok('"Tirar ruído" limpa a voz que chega', sem >= 8 && limpo <= 1, `${limpo} de 10`)
  ok('filtro forte tira o chiado do microfone', sem >= 8 && com <= 1, `${sem} de 10 sem, ${com} de 10 com`)

  // um cai (a página fecha sem avisar) e volta
  await a.click('#bMic')
  await c.reload()
  ok('caiu: a ligação continua aberta', await diz(a, 'Esperando voltar', 25000))
  await foto(a, 'v5-esperando')
  ok('quem caiu pode voltar', await c.waitForSelector('#volta').then(() => true, () => false))
  await c.click('#volta .bt')
  ok('voltou e conectou', (await conectado(a)) && (await conectado(c)))
  ok('quem ficou não mudou nada', await a.evaluate(() => document.querySelector('#tEu').classList.contains('mudo') && document.querySelector('#tOutro output').textContent === '180%'))
  await a.click('#bMic')

  ok('desligar de propósito também espera', (await c.click('#bSair'), await diz(a, 'Esperando voltar')))
  await c.waitForSelector('#volta')
  await a.click('#bSair')
  ok('os dois saíram: acabou', (await a.waitForSelector('[data-liga]').then(() => true, () => false)) && (await c.waitForSelector('#volta', { state: 'detached' }).then(() => true, () => false)))
  await a.waitForTimeout(700)
  ok('nenhum som fica ligado depois', (await a.evaluate(() => window.contextos)) <= 1, await a.evaluate(() => window.contextos))
  ok('nenhum erro no console', !erros.length, erros.slice(0, 6).join('\n'))
  await b.close()
  console.log(falhas ? falhas + ' falhas' : 'tudo certo')
  process.exit(falhas ? 1 : 0)
})().catch((e) => { console.log('PAROU', e.message); process.exit(1) })
