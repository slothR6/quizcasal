// A call em si: uma RTCPeerConnection entre os dois PCs, direta sempre que as redes deixam (rota.js).
// Três "trilhos" fixos criados logo no começo, para nunca precisar renegociar:
//   0 = microfone, 1 = vídeo da tela, 2 = som da tela
// Ligar/desligar mic ou tela é só trocar a faixa (replaceTrack): instantâneo e sem travadinha.
// Um canal de dados P2P leva o estado (mudo, transmitindo) e o aviso de desligar.
import { conectarSinal } from './sinal.js'
import { rotas, temApoio, prepararRotas } from './rota.js'

export const MIC = 0
export const TELA = 1
export const SOM_TELA = 2

// Qualidade da transmissão de tela
export const PRESETS = {
  filme: { nome: 'Filme 1080p 60', w: 1920, h: 1080, fps: 60, kbps: 8000, hint: 'motion', degr: 'maintain-framerate' },
  leve: { nome: 'Leve 720p 60', w: 1280, h: 720, fps: 60, kbps: 4000, hint: 'motion', degr: 'maintain-framerate' },
  nitido: { nome: 'Texto nítido 1080p 30', w: 1920, h: 1080, fps: 30, kbps: 5000, hint: 'detail', degr: 'maintain-resolution' },
}

// Som estéreo e com mais qualidade (vale para o som da tela; o mic continua leve)
function ajustarOpus(sdp) {
  return sdp.replace(/a=fmtp:(\d+) (.*minptime=\d+.*)/g, (linha, pt, params) => {
    const extra = ['stereo=1', 'sprop-stereo=1', 'maxaveragebitrate=192000', 'useinbandfec=1']
      .filter((p) => !params.includes(p.split('=')[0] + '='))
      .join(';')
    return extra ? `a=fmtp:${pt} ${params};${extra}` : linha
  })
}

// H.264 primeiro: quase toda placa de vídeo codifica em hardware, sobra CPU para o jogo
function preferirH264(transceiver) {
  const caps = RTCRtpReceiver.getCapabilities?.('video')
  if (!caps || !transceiver.setCodecPreferences) return
  const peso = (c) => {
    if (c.mimeType === 'video/H264') return c.sdpFmtpLine?.includes('packetization-mode=1') ? 0 : 1
    if (c.mimeType === 'video/VP9') return 2
    if (c.mimeType === 'video/VP8') return 3
    if (c.mimeType === 'video/AV1') return 4
    return 5 // rtx, red, ulpfec
  }
  try {
    transceiver.setCodecPreferences([...caps.codecs].sort((a, b) => peso(a) - peso(b)))
  } catch {}
}

export function criarCall({ canalDaCall, contas, eventos }) {
  const eu = { id: crypto.randomUUID(), desde: Date.now() }
  const faixas = [null, null, null] // faixas locais por trilho
  let preset = PRESETS.filme
  let pc = null
  let dc = null
  let outro = null // { id }
  let sumiu = null
  let conexao = null // id desta tentativa de conexão
  let pendentes = []
  let vigia = null
  let abriu = false // esta tentativa chegou a conectar
  let motivo = null // por que a tentativa anterior não deu certo: fica na tela no lugar de "Conectando"
  let estadoLocal = { mudo: false, tela: false, v: 3 } // v: 2 = sabe tocar música junto, 3 = sabe desenhar na tela

  const souQuemLiga = () => outro && eu.id < outro.id

  const sinal = conectarSinal(canalDaCall, eu, contas, {
    onStatus(s) {
      if (s === 'SUBSCRIBED' && !outro) {
        eventos.status?.('conectando')
        clearTimeout(sumiu)
        sumiu = setTimeout(() => {
          eventos.status?.('esperando')
          sumiu = setTimeout(() => eventos.caiu?.(), 45000)
        }, 8000)
      }
      if ((s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') && pc?.connectionState !== 'connected') eventos.status?.('erro-sinal')
    },
    onPresenca(lista) {
      if (!lista.some((p) => p.id === eu.id)) return // a minha entrada ainda está chegando
      const dois = [...lista].sort((a, b) => a.desde - b.desde || (a.id < b.id ? -1 : 1)).slice(0, 2)
      if (!dois.some((p) => p.id === eu.id)) return eventos.status?.('ocupada')
      const o = dois.find((p) => p.id !== eu.id) || null
      if (!o) {
        // O servidor de sinal pode oscilar com a call direta funcionando: só desiste se a call também caiu
        if (outro) {
          clearTimeout(sumiu)
          sumiu = setTimeout(() => pc?.connectionState !== 'connected' && eventos.caiu?.(), 20000)
        }
        return
      }
      clearTimeout(sumiu)
      if (outro?.id === o.id) return
      outro = o
      novaConexao()
      if (souQuemLiga()) ligar()
    },
    async onMsg(m) {
      if (m.tipo === 'oferta') {
        if (outro?.id !== m.de) {
          outro = { id: m.de }
        }
        if (!pc || conexao !== m.conexao) novaConexao(m.conexao)
        await pc.setRemoteDescription({ type: 'offer', sdp: m.sdp })
        const ts = pc.getTransceivers()
        ts.forEach((t, i) => {
          t.direction = 'sendrecv'
          if (faixas[i]) t.sender.replaceTrack(faixas[i])
        })
        if (ts[TELA]) preferirH264(ts[TELA])
        await usarPendentes()
        const resp = await pc.createAnswer()
        resp.sdp = ajustarOpus(resp.sdp)
        await pc.setLocalDescription(resp)
        sinal.enviar({ tipo: 'resposta', para: m.de, conexao, sdp: pc.localDescription.sdp })
      } else if (m.tipo === 'resposta' && m.conexao === conexao && pc?.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription({ type: 'answer', sdp: m.sdp })
        await usarPendentes()
      } else if (m.tipo === 'ice' && m.conexao === conexao && pc) {
        if (pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => {})
        else pendentes.push(m.c)
      }
    },
  })

  async function usarPendentes() {
    for (const c of pendentes.splice(0)) await pc.addIceCandidate(c).catch(() => {})
  }

  function fechar() {
    clearTimeout(vigia)
    if (pc) {
      pc.onconnectionstatechange = pc.onicecandidate = pc.ontrack = null
      pc.close()
    }
    pc = dc = null
    pendentes = []
    eventos.remoto?.({ mudo: false, tela: false })
    eventos.faixaRemota?.(TELA, null)
  }

  function novaConexao(id) {
    if (pc?.localDescription) {
      motivo = abriu ? 'falhou' : !pc.remoteDescription ? 'sem-resposta' : temApoio() ? 'sem-caminho' : 'sem-apoio'
      prepararRotas(true) // o acesso pode ter vencido, ou não ter chegado: vale para a próxima tentativa
    }
    fechar()
    abriu = false
    conexao = id || crypto.randomUUID()
    pc = new RTCPeerConnection({ iceServers: rotas(), bundlePolicy: 'max-bundle' })
    dc = pc.createDataChannel('estado', { negotiated: true, id: 0 })
    dc.onopen = () => (enviarEstado(), eventos.abriu?.())
    dc.onmessage = ({ data }) => {
      try {
        const m = JSON.parse(data)
        if (m.tchau) eventos.desligou?.()
        else if (m.musica !== undefined) eventos.musica?.(m.musica)
        else if (m.desenho) eventos.desenho?.(m.desenho)
        else eventos.remoto?.({ mudo: !!m.mudo, tela: !!m.tela, v: m.v || 1 })
      } catch {}
    }
    pc.onicecandidate = ({ candidate }) => {
      if (candidate && outro) sinal.enviar({ tipo: 'ice', para: outro.id, conexao, c: candidate.toJSON() })
    }
    pc.ontrack = ({ track, transceiver }) => {
      const i = pc.getTransceivers().indexOf(transceiver)
      // Menos espera no buffer = menos atraso (voz sempre; tela fica com um colchão mínimo pra não picotar)
      try {
        transceiver.receiver.jitterBufferTarget = i === MIC ? 0 : 40
      } catch {}
      eventos.faixaRemota?.(i, track)
    }
    const meu = pc
    pc.onconnectionstatechange = () => {
      if (meu !== pc) return
      const s = pc.connectionState
      eventos.status?.(s === 'connected' ? 'conectado' : s === 'failed' ? 'falhou' : s === 'disconnected' ? 'instavel' : (motivo ?? 'conectando'))
      if (s === 'connected') {
        abriu = true
        motivo = null
        clearTimeout(vigia)
        configurarEnvio()
      }
      if (s === 'failed' && souQuemLiga()) {
        novaConexao()
        ligar()
      }
      if (s === 'disconnected' && souQuemLiga()) {
        clearTimeout(vigia)
        vigia = setTimeout(() => {
          if (meu === pc && pc.connectionState !== 'connected') reiniciarIce()
        }, 3000)
      }
    }
    eventos.status?.(motivo ?? 'conectando')
  }

  async function ligar() {
    if (!souQuemLiga()) return
    for (let i = 0; i < 3; i++) {
      const t = pc.addTransceiver(i === TELA ? 'video' : 'audio', { direction: 'sendrecv' })
      if (faixas[i]) t.sender.replaceTrack(faixas[i])
    }
    preferirH264(pc.getTransceivers()[TELA])
    await oferecer()
  }

  async function oferecer(opcoes) {
    const meu = pc
    const oferta = await pc.createOffer(opcoes)
    oferta.sdp = ajustarOpus(oferta.sdp)
    await pc.setLocalDescription(oferta)
    sinal.enviar({ tipo: 'oferta', para: outro.id, conexao, sdp: pc.localDescription.sdp })
    // Se em 12 s não conectar, recomeça do zero (o outro pode ter perdido a mensagem)
    clearTimeout(vigia)
    vigia = setTimeout(() => {
      if (meu === pc && pc.connectionState !== 'connected' && outro) {
        novaConexao()
        ligar()
      }
    }, 12000)
  }

  function reiniciarIce() {
    if (pc?.signalingState === 'stable') oferecer({ iceRestart: true })
  }

  async function configurarEnvio() {
    if (!pc) return
    const ts = pc.getTransceivers()
    const ajustes = [
      [MIC, { maxBitrate: 64000, priority: 'high', networkPriority: 'high' }],
      [TELA, { maxBitrate: preset.kbps * 1000, maxFramerate: preset.fps, priority: 'medium', networkPriority: 'medium' }],
      [SOM_TELA, { maxBitrate: 192000, priority: 'high', networkPriority: 'high' }],
    ]
    for (const [i, enc] of ajustes) {
      const sender = ts[i]?.sender
      if (!sender) continue
      try {
        const p = sender.getParameters()
        if (!p.encodings?.length) p.encodings = [{}]
        Object.assign(p.encodings[0], enc)
        if (i === TELA) p.degradationPreference = preset.degr
        await sender.setParameters(p)
      } catch {}
    }
  }

  function enviarEstado() {
    if (dc?.readyState === 'open') dc.send(JSON.stringify(estadoLocal))
  }

  function trocarFaixa(i, faixa) {
    faixas[i] = faixa
    const t = pc?.getTransceivers()[i]
    if (t) t.sender.replaceTrack(faixa).then(configurarEnvio).catch(() => {})
  }

  return {
    eu,
    trocarFaixa,
    enviar: (m) => dc?.readyState === 'open' && dc.send(JSON.stringify(m)),
    tenhoPrioridade: () => souQuemLiga(),
    setEstado(parcial) {
      estadoLocal = { ...estadoLocal, ...parcial }
      enviarEstado()
    },
    setPreset(p) {
      preset = p
      configurarEnvio()
    },
    // ping, tipo de rota, e o que está chegando da tela
    async stats() {
      if (!pc || pc.connectionState !== 'connected') return null
      const r = await pc.getStats()
      const out = { rtt: null, rota: null, tela: null, nivelOutro: 0, nivelMeu: 0 }
      let par = null
      r.forEach((s) => {
        if (s.type === 'transport' && s.selectedCandidatePairId) par = r.get(s.selectedCandidatePairId)
      })
      if (!par) r.forEach((s) => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded' && (par = s))
      if (par) {
        out.rtt = par.currentRoundTripTime != null ? Math.round(par.currentRoundTripTime * 1000) : null
        const local = r.get(par.localCandidateId)
        const remoto = r.get(par.remoteCandidateId)
        out.rota = local?.candidateType === 'relay' || remoto?.candidateType === 'relay' ? 'relay' : 'direta'
      }
      const ts = pc.getTransceivers()
      const midTela = ts[TELA]?.mid
      const midMic = ts[MIC]?.mid
      r.forEach((s) => {
        if (s.type === 'inbound-rtp' && s.kind === 'video' && s.mid === midTela && s.framesDecoded) out.tela = s
        if (s.type === 'inbound-rtp' && s.kind === 'audio' && s.mid === midMic) out.nivelOutro = s.audioLevel || 0
        if (s.type === 'media-source' && s.kind === 'audio' && s.trackIdentifier === faixas[MIC]?.id) out.nivelMeu = s.audioLevel || 0
      })
      return out
    },
    desligar() {
      if (dc?.readyState === 'open') dc.send('{"tchau":1}')
      clearTimeout(sumiu)
      // um instante para o "tchau" sair antes de fechar
      const fim = () => (fechar(), sinal.sair())
      dc?.readyState === 'open' ? setTimeout(fim, 150) : fim()
    },
  }
}
