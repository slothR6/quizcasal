// Mensagem de voz: gravar e tocar.
import { $, $$, svg, toast } from './util.js'

export const relogio = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, '0')}`
const MAX = 300 // 5 minutos
const BARRAS = 40
// mp4 primeiro: o iPhone toca em qualquer versão. O outro é o reserva.
const FORMATO = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm']

export function criarGravador(el, { aoSair, aoEnviar }) {
  let fluxo = null
  let gravador = null
  let ctx = null
  let reloginho = null
  let inicio = 0
  let picos = []
  const pedacos = []
  el.innerHTML = `<button type="button" class="ctl" data-x aria-label="Descartar gravação" title="Descartar">${svg('lixo')}</button>
    <span class="msg-rec"><i></i><time>0:00</time><span class="msg-onda ao-vivo"></span></span>
    <button type="button" class="ctl ligado" data-ok aria-label="Enviar gravação" title="Enviar">${svg('mandar')}</button>`
  function parar() {
    clearInterval(reloginho)
    fluxo?.getTracks().forEach((t) => t.stop())
    ctx?.close()
    ctx = null
  }
  const cancelar = () => {
    if (gravador) gravador.onstop = null
    if (gravador?.state === 'recording') gravador.stop()
    parar()
    aoSair()
  }
  function terminar() {
    if (gravador?.state !== 'recording') return
    const dur = Math.min(MAX, (performance.now() - inicio) / 1000)
    if (dur < 0.6) return cancelar() // clique sem querer
    gravador.onstop = () => {
      parar()
      const tipo = gravador.mimeType || 'audio/webm'
      const onda = Array.from({ length: BARRAS }, (_, i) => {
        const p = picos.slice(Math.floor((i * picos.length) / BARRAS), Math.max(Math.floor(((i + 1) * picos.length) / BARRAS), Math.floor((i * picos.length) / BARRAS) + 1))
        return Math.max(0, ...p)
      })
      const alto = Math.max(0.05, ...onda) // quem fala baixo também vê o desenho da voz
      aoEnviar({ blob: new Blob(pedacos, { type: tipo }), dur: Math.round(dur * 10) / 10, onda: onda.map((p) => Math.round((p / alto) * 100)), ext: tipo.includes('mp4') ? 'm4a' : 'webm' })
    }
    gravador.stop()
  }
  $('[data-x]', el).onclick = cancelar
  $('[data-ok]', el).onclick = terminar
  return {
    cancelar,
    async comecar(deviceId) {
      try {
        fluxo = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: deviceId || undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } })
        gravador = new MediaRecorder(fluxo, { mimeType: FORMATO.find((f) => MediaRecorder.isTypeSupported(f)), audioBitsPerSecond: 48000 })
      } catch {
        parar()
        return false
      }
      gravador.ondataavailable = (e) => e.data.size && pedacos.push(e.data)
      gravador.start(1000)
      inicio = performance.now()
      ctx = new AudioContext()
      const ouvido = ctx.createAnalyser()
      ctx.createMediaStreamSource(fluxo).connect(ouvido)
      const dados = new Float32Array(ouvido.fftSize)
      const onda = $('.msg-onda', el)
      reloginho = setInterval(() => {
        ouvido.getFloatTimeDomainData(dados)
        const p = Math.min(1, Math.sqrt(dados.reduce((s, x) => s + x * x, 0) / dados.length) * 5)
        picos.push(p)
        onda.insertAdjacentHTML('beforeend', `<b style="--h:${p}"></b>`)
        if (onda.childElementCount > 60) onda.firstChild.remove()
        const s = (performance.now() - inicio) / 1000
        $('time', el).textContent = relogio(s)
        if (s >= MAX) terminar()
      }, 100)
      return true
    },
  }
}

let tocando = null // um de cada vez
// arquivo: função que devolve o endereço do áudio, baixado só quando alguém toca
export function criarVoz(el, arquivo, { dur, onda }) {
  const total = Number(dur) || 0
  const barras = (Array.isArray(onda) ? onda : []).slice(0, BARRAS).map((h) => `<b style="--h:${Math.min(1, Math.max(0, +h / 100 || 0))}"></b>`).join('')
  el.innerHTML = `<button class="ctl ligado" aria-label="Tocar">${svg('play')}</button><span class="msg-onda" role="slider" tabindex="0" aria-label="Ponto do áudio" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="0">${barras}</span><time>${relogio(total)}</time><button class="msg-vel" aria-label="Velocidade">1x</button>`
  const [play, vel] = $$('button', el)
  const faixa = $('.msg-onda', el)
  let a = null
  let ponto = 0
  const pintar = () => {
    const t = a ? a.currentTime : ponto
    $$('b', faixa).forEach((b, i) => b.classList.toggle('foi', i / BARRAS < t / total))
    $('time', el).textContent = relogio(t || total)
    faixa.setAttribute('aria-valuenow', Math.round(t))
    const on = a && !a.paused
    if (play.on !== on) {
      play.on = on
      play.innerHTML = svg(on ? 'pausa' : 'play')
      play.setAttribute('aria-label', on ? 'Pausar' : 'Tocar')
    }
  }
  const abrir = async () => {
    if (a) return a
    const url = await arquivo()
    if (a) return a
    a = new Audio(url)
    a.playbackRate = parseFloat(vel.textContent.replace(',', '.'))
    a.currentTime = ponto
    a.ontimeupdate = a.onpause = a.onplay = pintar
    a.onended = () => {
      a.currentTime = 0
      pintar()
    }
    return a
  }
  play.onclick = async () => {
    try {
      await abrir()
    } catch (e) {
      return toast(e.message)
    }
    if (!a.paused) return a.pause()
    if (tocando !== a) tocando?.pause()
    tocando = a
    a.play().catch(() => {})
  }
  const ir = (t) => {
    ponto = Math.min(total, Math.max(0, t))
    if (a) a.currentTime = ponto
    pintar()
  }
  faixa.onclick = (e) => {
    const r = faixa.getBoundingClientRect()
    ir(((e.clientX - r.left) / r.width) * total)
  }
  faixa.onkeydown = (e) => {
    const p = { ArrowLeft: -3, ArrowRight: 3 }[e.key]
    if (p) ir((a?.currentTime ?? 0) + p)
  }
  vel.onclick = () => {
    const v = { '1x': '1,5x', '1,5x': '2x', '2x': '1x' }[vel.textContent]
    vel.textContent = v
    if (a) a.playbackRate = parseFloat(v.replace(',', '.'))
  }
}
criarVoz.parar = () => tocando?.pause()
