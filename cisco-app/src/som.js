// Tratamento do som da ligação: filtro de ruído (roda aqui no PC) e volume acima de 100%.
// São dois filtros lado a lado, juntados em juntar.worklet.js. Atrasam a voz em 32 ms, por isso só entram quando a pessoa escolhe.
import { naWeb } from './nativo.js'

let binario = null
async function criarFiltro(ctx) {
  const [{ RnnoiseWorkletNode, loadRnnoise, GtcrnWorkletNode, loadGtcrn }, { default: codigo }, { default: url }, { default: simdUrl }, { default: codigoG }, { default: urlG }, { default: codigoJ }] = await Promise.all([
    import('@sapphi-red/web-noise-suppressor'),
    import('@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url'),
    import('@sapphi-red/web-noise-suppressor/rnnoise.wasm?url'),
    import('@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url'),
    import('@sapphi-red/web-noise-suppressor/gtcrnWorklet.js?url'),
    import('@sapphi-red/web-noise-suppressor/gtcrn.wasm?url'),
    import('./juntar.worklet.js?url&no-inline'),
  ])
  binario ??= Promise.all([loadRnnoise({ url, simdUrl }), loadGtcrn({ url: urlG })])
  binario.catch(() => (binario = null))
  const [[wasmBinary, wasmG]] = await Promise.all([binario, ctx.audioWorklet.addModule(codigo), ctx.audioWorklet.addModule(codigoG), ctx.audioWorklet.addModule(codigoJ)])
  // corta o ronco grave (ventilador, batida na mesa) antes, para o filtro só cuidar do resto
  // Um canal só: a voz chega em dois, os filtros tratam o primeiro e o outro ouvido ficaria mudo
  const grave = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 85, channelCount: 1, channelCountMode: 'explicit' })
  const rn = new RnnoiseWorkletNode(ctx, { wasmBinary, maxChannels: 1 })
  const gt = new GtcrnWorkletNode(ctx, { wasmBinary: wasmG, maxChannels: 1 })
  const junta = new AudioWorkletNode(ctx, 'juntar', { numberOfInputs: 2, outputChannelCount: [1] })
  grave.connect(rn).connect(junta, 0, 0)
  grave.connect(gt).connect(junta, 0, 1)
  return {
    entra: grave,
    sai: junta,
    fechar() {
      rn.destroy()
      gt.destroy()
      junta.port.postMessage('fim')
    },
  }
}

const pico = (medidor, d) => (medidor.getFloatTimeDomainData(d), d.reduce((m, x) => Math.max(m, Math.abs(x)), 0))

// A força da própria voz, do jeito que ela sai para o outro
export function criarOuvido() {
  let ctx = null
  let fonte = null
  let medidor = null
  const amostra = new Float32Array(1024)
  return {
    ouvir(faixa) {
      ctx ??= new AudioContext()
      medidor ??= new AnalyserNode(ctx, { fftSize: 1024 })
      fonte?.disconnect()
      fonte = ctx.createMediaStreamSource(new MediaStream([faixa]))
      fonte.connect(medidor)
      ctx.resume()
    },
    nivel: () => (medidor ? pico(medidor, amostra) : 0),
    fechar: () => ctx?.close(),
  }
}

// O filtro só entende 48 kHz
const novoContexto = () => new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })

// Devolve a faixa do microfone já limpa e com a voz mais nivelada, ou null se não deu
export async function limparMic(faixa) {
  const ctx = novoContexto()
  try {
    const f = await criarFiltro(ctx)
    const fonte = ctx.createMediaStreamSource(new MediaStream([faixa]))
    const nivela = new DynamicsCompressorNode(ctx, { threshold: -26, knee: 20, ratio: 2.5, attack: 0.005, release: 0.2 })
    const acerto = new GainNode(ctx, { gain: 0.85 })
    const fim = new MediaStreamAudioDestinationNode(ctx, { channelCount: 1 })
    fonte.connect(f.entra)
    f.sai.connect(nivela).connect(acerto).connect(fim)
    ctx.resume()
    return {
      faixa: fim.stream.getAudioTracks()[0],
      fechar() {
        f.fechar()
        ctx.close()
      },
    }
  } catch (e) {
    console.warn('filtro de ruído', e)
    ctx.close()
    return null
  }
}

// O som que chega. Até 100% e sem filtro, quem toca é o próprio <audio>; passou disso, vai para o contexto de áudio.
// O <audio> continua ligado, mudo: é ele que puxa o som da conexão.
export function criarSaida(el) {
  let ctx = null
  let fonte = null
  let filtro = null
  let ganho = null
  let medidor = null // com o <audio> mudo, o navegador deixa de informar o nível de quem fala
  const amostra = new Float32Array(1024)
  let montando = null
  let falhou = false
  let fechado = false
  const quer = { volume: 1, limpar: false, surdo: false, saida: '' }

  async function montar() {
    ctx = novoContexto()
    ganho = new GainNode(ctx, { gain: 0 })
    // segura os picos, para o volume alto não estourar. O 0.82 desfaz o reforço que ele dá sozinho
    const teto = new DynamicsCompressorNode(ctx, { threshold: -3, knee: 0, ratio: 20, attack: 0.003, release: 0.15 })
    medidor = new AnalyserNode(ctx, { fftSize: 1024 })
    ganho.connect(teto).connect(new GainNode(ctx, { gain: 0.82 })).connect(ctx.destination)
    if (quer.saida) await ctx.setSinkId?.(quer.saida).catch(() => {})
    ctx.resume()
  }
  function ligarFonte() {
    fonte?.disconnect()
    fonte = el.srcObject?.getAudioTracks().length ? ctx.createMediaStreamSource(el.srcObject) : null
    if (quer.limpar && filtro) {
      filtro.sai.disconnect()
      fonte?.connect(filtro.entra)
      filtro.sai.connect(ganho)
      filtro.sai.connect(medidor)
    } else {
      fonte?.connect(ganho)
      fonte?.connect(medidor)
    }
  }
  async function acertar() {
    if (fechado) return
    if (!ctx && !falhou && (quer.volume > 1 || quer.limpar || (naWeb && quer.volume !== 1))) await (montando ??= montar().catch(() => (falhou = true)))
    if (fechado) return
    if (quer.limpar && ctx && !falhou && filtro === null) {
      filtro = false // tentando
      filtro = await criarFiltro(ctx).catch((e) => (console.warn('filtro de ruído', e), undefined))
      if (fechado) return
    }
    const porAqui = ctx && !falhou
    if (porAqui) {
      ligarFonte()
      ganho.gain.setTargetAtTime(quer.surdo ? 0 : quer.volume, ctx.currentTime, 0.02)
    }
    el.volume = Math.min(1, quer.volume)
    el.muted = porAqui || quer.surdo
  }
  return {
    mudar(parcial) {
      Object.assign(quer, parcial)
      return acertar()
    },
    faixaNova: () => ctx && !falhou && ligarFonte(),
    usar(id) {
      quer.saida = id
      el.setSinkId?.(id).catch(() => {})
      ctx?.setSinkId?.(id).catch(() => {})
    },
    nivel() {
      if (!medidor || falhou) return null
      return pico(medidor, amostra)
    },
    acordar: () => ctx?.resume(),
    fechar() {
      fechado = true
      if (filtro) filtro.fechar()
      ctx?.close()
    },
  }
}

// Percebe quem fala com o microfone desligado. O som não sai daqui: só o nível é medido, e só enquanto está mudo.
export function criarVigia({ aoFalar }) {
  let ctx = null
  let faixa = null
  let timer = null
  function parar() {
    clearInterval(timer)
    faixa?.stop()
    ctx?.close()
    ctx = faixa = null
  }
  return {
    parar,
    vigiar(mic) {
      parar()
      if (!mic) return
      faixa = mic.clone()
      faixa.enabled = true
      ctx = new AudioContext()
      const ouvido = ctx.createAnalyser()
      ouvido.fftSize = 2048
      ctx.createMediaStreamSource(new MediaStream([faixa])).connect(ouvido)
      ctx.resume()
      const d = new Float32Array(ouvido.fftSize)
      let chao = 0.01 // barulho de fundo deste microfone
      let conta = 0
      let ate = 0
      let falando = false
      timer = setInterval(() => {
        ouvido.getFloatTimeDomainData(d)
        const v = Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length)
        chao = Math.min(0.05, v < chao ? chao * 0.8 + v * 0.2 : chao * 1.01)
        // precisa durar: um espirro ou uma tecla não avisa
        conta = v > Math.max(0.018, chao * 3) ? Math.min(6, conta + 1) : Math.max(0, conta - 0.5)
        if (conta >= 4) ate = Date.now() + 3000
        const agora = Date.now() < ate
        if (agora !== falando) aoFalar((falando = agora))
      }, 150)
    },
  }
}
