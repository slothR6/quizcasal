// A tela da ligação: palco, mic, som, transmissão. A conexão fica em call.js.
import { criarCall, PRESETS, MIC, TELA, SOM_TELA } from './call.js'
import { $, esc, ler, gravar, svg, toast } from './util.js'
import { criarMusica } from './musica.js'
import { avatar, estiloCapa, nomeEnfeitado, normalizarVisual } from './visual.js'

const TEXTOS = {
  esperando: 'Conectando',
  conectando: 'Conectando',
  conectado: 'Conectado',
  instavel: 'Conexão instável, reconectando',
  falhou: 'A conexão caiu, tentando de novo',
  'erro-sinal': 'Sem internet, tentando de novo',
}

export function abrirSala(el, { canalDaCall, eu, outro, aoDesligar, aoCair, aoSumir }) {
  let presetAtual = ler('preset', 'filme')
  if (!PRESETS[presetAtual]) presetAtual = 'filme'
  let mic = null
  let tela = null
  let mudo = false
  let surdo = false
  let fechada = false
  let remoto = { mudo: false, tela: false }
  let musica = null
  let conectou = 0 // quando a voz conectou, e o tempo de tela transmitida: viram estatística da dupla
  let telaDesde = 0
  let telaMs = 0

  const pessoa = (p, id) => {
    const v = normalizarVisual(p.visual)
    return `<div class="tile" id="${id}" style="--c1:${v.cor1};--c2:${v.cor2}">
      <div class="tile-capa" style="${estiloCapa(p)}"></div>
      ${avatar(p, { tamanho: 'g' })}
      <div class="tile-nome">${nomeEnfeitado(p)}<span class="mut" title="Microfone desligado">${svg('micOff')}</span></div>
    </div>`
  }
  el.innerHTML = `
    <div class="sala">
      <div class="sala-topo">
        <span class="com-quem">${avatar(outro, { tamanho: 'p' })}<b>${nomeEnfeitado(outro)}</b><time id="relogio"></time></span>
        <span class="status" id="status" data-s="conectando" role="status">${TEXTOS.conectando}</span>
        <span class="ping" id="ping"></span>
      </div>
      <div class="palco" id="palco">
        <video id="video" autoplay playsinline muted></video>
        <span class="info-tela" id="infoTela"></span>
        <button class="bt-cheia" id="cheia" aria-label="Tela cheia">${svg('cheia')}</button>
      </div>
      <div class="tiles">${pessoa(outro, 'tOutro')}${pessoa(eu, 'tEu')}</div>
      <section class="musica" id="musica" aria-label="Música juntos" hidden></section>
      <div class="controles">
        <button class="ctl" id="bMic"></button>
        <button class="ctl" id="bFone"></button>
        <div class="junto">
          <button class="ctl largo" id="bTela"></button>
          <select id="preset" aria-label="Qualidade da transmissão">${Object.entries(PRESETS)
            .map(([k, p]) => `<option value="${k}" ${k === presetAtual ? 'selected' : ''}>${p.nome}</option>`)
            .join('')}</select>
        </div>
        <button class="ctl largo" id="bMusica">${svg('nota')}<span>Música</span></button>
        <label class="vol" title="Volume da voz">${svg('som')}<span>Voz</span><input type="range" id="volVoz" min="0" max="1" step="0.01" value="${ler('volVoz', 1)}"></label>
        <label class="vol" id="lVolTela" hidden title="Volume do som da tela">${svg('tela')}<span>Tela</span><input type="range" id="volTela" min="0" max="1" step="0.01" value="${ler('volTela', 1)}"></label>
        <button class="ctl desligar" id="bSair" aria-label="Desligar" title="Desligar">${svg('desligar')}</button>
      </div>
      <audio id="aVoz" autoplay></audio><audio id="aTela" autoplay></audio>
    </div>`

  const video = $('#video', el)
  const aVoz = $('#aVoz', el)
  const aTela = $('#aTela', el)
  const fluxos = [new MediaStream(), new MediaStream(), new MediaStream()]
  aVoz.srcObject = fluxos[MIC]
  video.srcObject = fluxos[TELA]
  aTela.srcObject = fluxos[SOM_TELA]
  const tocarTudo = () => [aVoz, aTela, video].forEach((m) => m.play().catch(() => {}))

  const call = criarCall({
    canalDaCall,
    eventos: {
      status(s) {
        if (fechada) return
        const st = $('#status', el)
        st.dataset.s = s
        st.textContent = TEXTOS[s] || s
        if (s === 'conectado') conectou ||= Date.now()
        if (s !== 'conectado') $('#ping', el).textContent = ''
      },
      remoto(r) {
        if (fechada) return
        remoto = { ...remoto, ...r }
        $('#tOutro', el).classList.toggle('mudo', remoto.mudo)
        palco()
      },
      abriu: () => musica?.reenviar(),
      musica: (m) => !fechada && musica.receber(m),
      faixaRemota(i, faixa) {
        fluxos[i].getTracks().forEach((t) => fluxos[i].removeTrack(t))
        if (faixa) fluxos[i].addTrack(faixa)
        tocarTudo()
      },
      desligou: () => !fechada && aoDesligar(),
      caiu: () => !fechada && aoCair(),
    },
  })

  musica = criarMusica($('#musica', el), {
    nomeOutro: outro.nome,
    enviar: call.enviar,
    outroTem: () => remoto.v >= 2,
    prioridade: call.tenhoPrioridade,
    aoMudar: () => {
      $('.sala', el).classList.toggle('com-musica', musica.aberta)
      $('#bMusica', el).classList.toggle('ligado', musica.tocando)
    },
  })
  $('#bMusica', el).onclick = musica.alternar

  function palco() {
    const mudar = () => {
      if (fechada) return
      $('.sala', el).classList.toggle('com-tela', remoto.tela)
      $('#lVolTela', el).hidden = !remoto.tela
    }
    // os dois quadros deslizam para o lugar novo quando a tela entra ou sai
    if ($('.sala', el).classList.contains('com-tela') !== remoto.tela && document.hasFocus() && !document.fullscreenElement) document.startViewTransition(mudar).finished.catch(() => {})
    else mudar()
    if (!remoto.tela) {
      $('#infoTela', el).textContent = ''
      if (document.fullscreenElement) document.exitFullscreen()
    }
  }

  // ---- microfone e som
  async function abrirMic(deviceId) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })
      if (fechada) return s.getTracks().forEach((t) => t.stop())
      mic?.stop()
      mic = s.getAudioTracks()[0]
      mic.onended = () => !fechada && abrirMic() // fone desconectado: cai para o microfone padrão
      call.trocarFaixa(MIC, mic)
      pintarMic()
    } catch {
      if (deviceId) return abrirMic()
      toast('Não consegui usar o microfone. Confira em Configurações do Windows > Privacidade > Microfone.', 9000)
    }
  }
  const botao = (id, icone, dica, ruim) => {
    const b = $(id, el)
    b.innerHTML = svg(icone)
    b.title = dica
    b.setAttribute('aria-label', dica)
    b.classList.toggle('ruim', ruim)
  }
  function pintarMic() {
    const calado = mudo || surdo
    if (mic) mic.enabled = !calado
    aVoz.muted = aTela.muted = surdo
    musica.setSurdo(surdo)
    botao('#bMic', calado ? 'micOff' : 'mic', calado ? 'Ligar microfone' : 'Desligar microfone', calado)
    botao('#bFone', surdo ? 'foneOff' : 'fone', surdo ? 'Voltar a ouvir' : 'Parar de ouvir', surdo)
    $('#tEu', el).classList.toggle('mudo', calado)
    call.setEstado({ mudo: calado })
  }
  function alternarMic() {
    if (surdo) surdo = mudo = false
    else mudo = !mudo
    pintarMic()
  }
  function alternarSom() {
    surdo = !surdo
    pintarMic()
  }
  $('#bMic', el).onclick = alternarMic
  $('#bFone', el).onclick = alternarSom

  const volumes = () => {
    aVoz.volume = +$('#volVoz', el).value
    aTela.volume = +$('#volTela', el).value
    gravar('volVoz', aVoz.volume)
    gravar('volTela', aTela.volume)
  }
  $('#volVoz', el).oninput = $('#volTela', el).oninput = volumes
  volumes()
  const usarSaida = (id) => [aVoz, aTela].forEach((a) => a.setSinkId?.(id || '').catch(() => {}))
  usarSaida(ler('saida', ''))

  // ---- transmitir a tela
  const restricoes = (p) => ({ width: { ideal: p.w }, height: { ideal: p.h }, frameRate: { ideal: p.fps, max: p.fps } })
  function pintarTela() {
    $('#bTela', el).innerHTML = svg('tela') + `<span>${tela ? 'Parar transmissão' : 'Transmitir tela'}</span>`
    $('#bTela', el).classList.toggle('ligado', !!tela)
    $('#tEu', el).classList.toggle('transmitindo', !!tela)
  }
  async function transmitir() {
    const p = PRESETS[presetAtual]
    let fluxo
    try {
      fluxo = await navigator.mediaDevices.getDisplayMedia({
        video: restricoes(p),
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
          restrictOwnAudio: true, // não devolve a voz da ligação para quem está falando
        },
        systemAudio: 'include',
        windowAudio: 'window', // ao transmitir uma janela, leva só o som dela
        selfBrowserSurface: 'exclude',
        monitorTypeSurfaces: 'include',
      })
    } catch {
      return // fechou a janelinha de escolha
    }
    if (fechada) return fluxo.getTracks().forEach((t) => t.stop())
    tela = fluxo
    telaDesde = Date.now()
    const v = tela.getVideoTracks()[0]
    const a = tela.getAudioTracks()[0] || null
    v.contentHint = p.hint
    if (a) a.contentHint = 'music'
    v.onended = pararTela
    call.trocarFaixa(TELA, v)
    call.trocarFaixa(SOM_TELA, a)
    call.setEstado({ tela: true })
    pintarTela()
    if (!a) toast('Transmitindo sem som. Para ir com som, marque a opção de compartilhar áudio ao escolher a tela.', 8000)
  }
  function pararTela() {
    if (tela) telaMs += Date.now() - telaDesde
    tela?.getTracks().forEach((t) => t.stop())
    tela = null
    if (fechada) return
    call.trocarFaixa(TELA, null)
    call.trocarFaixa(SOM_TELA, null)
    call.setEstado({ tela: false })
    pintarTela()
  }
  $('#bTela', el).onclick = () => (tela ? pararTela() : transmitir())
  $('#preset', el).onchange = (e) => {
    presetAtual = e.target.value
    gravar('preset', presetAtual)
    const p = PRESETS[presetAtual]
    call.setPreset(p)
    const v = tela?.getVideoTracks()[0]
    if (v) {
      v.contentHint = p.hint
      v.applyConstraints(restricoes(p)).catch(() => {})
    }
  }
  call.setPreset(PRESETS[presetAtual])

  const cheia = () => (document.fullscreenElement ? document.exitFullscreen() : $('#palco', el).requestFullscreen())
  $('#cheia', el).onclick = cheia
  video.ondblclick = cheia
  $('#bSair', el).onclick = aoSumir

  // ---- ping, quem fala e qualidade recebida. Para com a janela escondida: nada a mais durante o jogo.
  let antes = null
  let desde = 0
  const timer = setInterval(async () => {
    if (document.hidden) return
    if ($('#status', el).dataset.s === 'conectado') desde ||= Date.now()
    if (desde) {
      const seg = Math.floor((Date.now() - desde) / 1000)
      const h = Math.floor(seg / 3600)
      $('#relogio', el).textContent = `${h ? h + ':' : ''}${String(Math.floor(seg / 60) % 60).padStart(h ? 2 : 1, '0')}:${String(seg % 60).padStart(2, '0')}`
    }
    const s = await call.stats().catch(() => null)
    if (!s || fechada) return
    $('#ping', el).textContent = s.rtt != null ? `${s.rtt} ms, ${s.rota === 'relay' ? 'via servidor' : 'direto'}` : ''
    $('#tOutro', el).classList.toggle('falando', s.nivelOutro > 0.02 && !remoto.mudo)
    $('#tEu', el).classList.toggle('falando', s.nivelMeu > 0.02 && !mudo && !surdo)
    if (s.tela && remoto.tela) {
      const t = s.tela
      const mbps = antes && t.timestamp > antes.timestamp && ((t.bytesReceived - antes.bytesReceived) * 8) / ((t.timestamp - antes.timestamp) * 1000)
      antes = t
      $('#infoTela', el).textContent = [
        t.frameWidth && `${t.frameWidth}×${t.frameHeight}`,
        t.framesPerSecond && `${Math.round(t.framesPerSecond)} fps`,
        mbps > 0 && mbps.toFixed(1).replace('.', ',') + ' Mbps',
      ]
        .filter(Boolean)
        .join(', ')
    }
  }, 400)

  pintarMic()
  pintarTela()
  abrirMic(ler('mic', ''))

  return {
    alternarMic,
    alternarSom,
    trocarMic: abrirMic,
    usarSaida,
    numeros: () => conectou && { segundos: Math.round((Date.now() - conectou) / 1000), tela: Math.round((telaMs + (tela ? Date.now() - telaDesde : 0)) / 1000), musicas: musica.tocadas },
    fechar() {
      fechada = true
      clearInterval(timer)
      if (document.fullscreenElement) document.exitFullscreen()
      mic?.stop()
      pararTela()
      musica.fechar()
      call.desligar()
      // devolve a tela já parada, para quem chamou animar a saída
      const resto = $('.sala', el)
      resto.className = 'sala fantasma'
      resto.inert = true
      resto.querySelectorAll('[id], [data-s]').forEach((x) => (x.removeAttribute('id'), x.removeAttribute('data-s')))
      resto.remove()
      return resto
    },
  }
}
