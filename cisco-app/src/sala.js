// A tela da ligação: palco, mic, som, transmissão. A conexão fica em call.js.
import { criarCall, PRESETS, MIC, TELA, SOM_TELA } from './call.js'
import { $, esc, ler, gravar, svg, toast } from './util.js'
import { criarLousa, ligarCaneta, criarFerramentas } from './lousa.js'
import { marca } from './marcas.js'
import { menuDeTransmissao, reconhecer } from './transmitir.js'
import { naWeb, janelasAbertas, escolherNoSeletor, criarRisco } from './nativo.js'
import { criarMusica } from './musica.js'
import { avatar, estiloCapa, nomeEnfeitado, normalizarVisual } from './visual.js'

const TEXTOS = {
  esperando: 'Esperando o outro lado entrar',
  conectando: 'Conectando',
  conectado: 'Conectado',
  instavel: 'Conexão instável, reconectando',
  falhou: 'A conexão caiu, tentando de novo',
  'sem-resposta': 'Sem resposta do outro lado, tentando de novo',
  'sem-caminho': 'As redes não se acharam, tentando de novo',
  'sem-apoio': 'Servidor de apoio não respondeu, tentando de novo',
  'erro-sinal': 'Sem internet, tentando de novo',
}

export function abrirSala(el, { canalDaCall, eu, outro, aoDesligar, aoCair, aoSumir, abrirPapo, fecharPapo }) {
  let presetAtual = ler('preset', 'filme')
  if (!PRESETS[presetAtual]) presetAtual = 'filme'
  let mic = null
  let tela = null
  let mudo = false
  let surdo = false
  let fechada = false
  let remoto = { mudo: false, tela: false }
  let musica = null
  let rapidas = [] // o que está aberto e dá para transmitir com um clique
  let papo = false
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
        <canvas id="lousa"></canvas>
        <div id="ferramentas" hidden></div>
        <button class="bt-palco" id="bCaneta">${svg('caneta')} Desenhar</button>
        <span class="info-tela" id="infoTela"></span>
        <button class="bt-cheia" id="cheia" aria-label="Tela cheia">${svg('cheia')}</button>
      </div>
      <div class="tiles">${pessoa(outro, 'tOutro')}${pessoa(eu, 'tEu')}</div>
      <section class="musica" id="musica" aria-label="Música juntos" hidden></section>
      <div class="papo" id="papo" hidden></div>
      <div class="mini-musica" id="miniMusica" hidden></div>
      <div class="controles">
        <button class="ctl" id="bMic"></button>
        <button class="ctl" id="bFone"></button>
        <div class="junto">
          <div class="rapida" id="rapida" hidden></div>
          <button class="ctl largo" id="bTela"></button>
          <button class="ctl" id="bTroca" aria-label="Trocar o que transmite" title="Trocar o que transmite" hidden>${svg('troca')}</button>
          <button class="ctl" id="bRisco" aria-label="Desenhar na tela" title="Desenhar na tela" hidden>${svg('caneta')}</button>
          <select id="preset" aria-label="Qualidade da transmissão">${Object.entries(PRESETS)
            .map(([k, p]) => `<option value="${k}" ${k === presetAtual ? 'selected' : ''}>${p.nome}</option>`)
            .join('')}</select>
        </div>
        <button class="ctl largo" id="bMusica" aria-label="Música" title="Música">${svg('nota')}<span>Música</span></button>
        <button class="ctl largo" id="bPapo" aria-label="Conversa" title="Conversa">${svg('papo')}<span>Conversa</span><b class="novas-n" hidden></b></button>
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
    contas: { conta: eu.id, amigo: outro.id },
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
      desenho: (m) => !fechada && desenhoDoOutro(m),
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
    mini: $('#miniMusica', el),
    prioridade: call.tenhoPrioridade,
    aoMudar: () => {
      if (papo && musica.aberta) return musica.alternar() // a música começa a tocar sem tirar a conversa da frente
      $('.sala', el).classList.toggle('com-musica', musica.aberta && !musica.tocando) // tocando, a busca abre numa caixinha em cima do player
      $('#bMusica', el).classList.toggle('ligado', musica.tocando)
      pintarRapidas()
    },
  })
  $('#bMusica', el).onclick = () => {
    mostrarPapo(false)
    musica.alternar()
  }
  // a conversa usa o mesmo lugar da música: abre uma, a outra sai da frente (e continua tocando)
  function mostrarPapo(v) {
    if (fechada || v === papo) return
    if (v && musica.aberta) musica.alternar()
    papo = v
    $('#papo', el).hidden = !v
    $('.sala', el).classList.toggle('com-papo', v)
    $('#bPapo', el).classList.toggle('ligado', v)
    if (v) abrirPapo($('#papo', el), () => mostrarPapo(false))
    else fecharPapo()
  }
  $('#bPapo', el).onclick = () => mostrarPapo(!papo)

  // ---- desenhar em cima da tela. Quem assiste desenha no palco; quem transmite, na camada por cima do Windows.
  const lousaEl = $('#lousa', el)
  // onde a imagem está dentro do palco, tirando as faixas pretas
  const caixa = () => {
    const [L, A] = [lousaEl.clientWidth, lousaEl.clientHeight]
    const k = Math.min(L / (video.videoWidth || 16), A / (video.videoHeight || 9))
    const [w, h] = [(video.videoWidth || 16) * k, (video.videoHeight || 9) * k]
    return { x: (L - w) / 2, y: (A - h) / 2, w, h }
  }
  const lousa = criarLousa(lousaEl, caixa)
  const daqui = (m) => {
    lousa.receber(m)
    call.enviar({ desenho: m })
  }
  let desenhando = false
  function caneta(v) {
    desenhando = v && remoto.tela
    $('#ferramentas', el).hidden = !desenhando
    $('.sala', el).classList.toggle('desenhando', desenhando)
  }
  const ferramentas = criarFerramentas($('#ferramentas', el), { aoLimpar: () => daqui({ limpa: true }), aoSair: () => caneta(false) })
  ligarCaneta(lousaEl, caixa, { estilo: ferramentas.estilo, enviar: daqui })
  const outroDesenha = () => remoto.v >= 3 || void toast(`Para desenhar, ${outro.nome} precisa atualizar o Cisco Voice.`)
  $('#bCaneta', el).onclick = () => outroDesenha() && caneta(true)
  const escSai = (e) => e.key === 'Escape' && caneta(false)
  addEventListener('keydown', escSai)
  const medir = new ResizeObserver(lousa.redesenhar)
  medir.observe(lousaEl)
  video.onresize = lousa.redesenhar

  const ondeTransmito = () => tela?.getVideoTracks()[0]?.label ?? ''
  let riscando = false
  const risco = criarRisco({ aoRiscar: (m) => call.enviar({ desenho: m }), aoParar: () => riscar(false) })
  async function riscar(v) {
    if (v && !outroDesenha()) return
    const ok = await risco.caneta(ondeTransmito(), v)
    if (v && !ok) return toast('Só dá para desenhar transmitindo uma janela ou a tela inteira.')
    riscando = v
    $('#bRisco', el)?.classList.toggle('ligado', v)
  }
  $('#bRisco', el).onclick = () => riscar(!riscando)
  function desenhoDoOutro(m) {
    if (tela) risco.receber(ondeTransmito(), m)
    else if (remoto.tela) lousa.receber(m)
  }

  function palco() {
    const mudar = () => {
      if (fechada) return
      $('.sala', el).classList.toggle('com-tela', remoto.tela)
      $('#lVolTela', el).hidden = !remoto.tela
    }
    // os dois quadros deslizam para o lugar novo quando a tela entra ou sai
    if ($('.sala', el).classList.contains('com-tela') !== remoto.tela && document.hasFocus() && !document.fullscreenElement && document.startViewTransition) document.startViewTransition(mudar).finished.catch(() => {})
    else mudar()
    if (!remoto.tela) {
      caneta(false)
      lousa.receber({ limpa: true })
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
      toast(naWeb ? 'Não consegui usar o microfone. Libere o microfone para este site nas permissões do navegador.' : 'Não consegui usar o microfone. Confira em Configurações do Windows > Privacidade > Microfone.', 9000)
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
    $('#bTroca', el).hidden = $('#bRisco', el).hidden = !tela
    $('#tEu', el).classList.toggle('transmitindo', !!tela)
  }
  // janela: o que a pessoa escolheu no botão rápido, ou null para escolher na lista do Windows
  async function transmitir(janela) {
    const p = PRESETS[presetAtual]
    if (janela) escolherNoSeletor(janela.id)
    let fluxo
    try {
      fluxo = await navigator.mediaDevices.getDisplayMedia({
        video: { ...restricoes(p), ...(janela && { displaySurface: 'window' }) },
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
    if (tela) soltarTela() // trocou: a transmissão continua, com outra imagem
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
    verRapidas()
    if (!a) toast('Transmitindo sem som. Para ir com som, marque a opção de compartilhar áudio ao escolher a tela.', 8000)
  }
  function soltarTela() {
    if (tela) telaMs += Date.now() - telaDesde
    tela?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    tela = null
    riscando = false
    $('#bRisco', el)?.classList.remove('ligado')
    risco.fechar()
  }
  function pararTela() {
    soltarTela()
    if (fechada) return
    call.trocarFaixa(TELA, null)
    call.trocarFaixa(SOM_TELA, null)
    call.setEstado({ tela: false })
    pintarTela()
    verRapidas()
  }
  $('#bTela', el).onclick = (e) => (tela ? pararTela() : menuDeTransmissao(e.currentTarget, transmitir))
  $('#bTroca', el).onclick = (e) => menuDeTransmissao(e.currentTarget, transmitir)

  // Botões prontos para o que está aberto e é conhecido. Olha de novo a cada 8 s, só com a janela à vista.
  async function verRapidas() {
    if (document.hidden) return
    const achadas = tela ? [] : reconhecer(await janelasAbertas()).filter((j) => j.conhecido).slice(0, 4)
    if (fechada || achadas.map((j) => j.id + j.titulo).join() === rapidas.map((j) => j.id + j.titulo).join()) return
    rapidas = achadas
    $('#rapida', el).innerHTML = `<span class="raio-at" title="Aberto no seu PC: um clique e transmite">${svg('raio')}Atalho</span>${rapidas.map((j, i) => `<button data-i="${i}" title="Transmitir ${esc(j.nome)}" aria-label="Transmitir ${esc(j.nome)}">${marca(j.nome)}</button>`).join('')}`
    pintarRapidas()
  }
  // com música tocando, o playerzinho fica no lugar do atalho
  function pintarRapidas() {
    $('#rapida', el).hidden = !rapidas.length || !!musica?.tocando
  }
  $('#rapida', el).onclick = (e) => {
    const b = e.target.closest('button')
    if (b) transmitir(rapidas[b.dataset.i])
  }
  const olhar = setInterval(verRapidas, 8000)
  verRapidas()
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

  const cheia = () => {
    if (document.fullscreenElement) return document.exitFullscreen()
    const p = $('#palco', el)
    p.requestFullscreen ? p.requestFullscreen() : video.webkitEnterFullscreen?.() // iPhone só abre o vídeo
  }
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

  // No celular a tela apagaria no meio da ligação, e o navegador corta o som junto
  let acesa = null
  const acender = async () => {
    if (!naWeb || fechada || document.hidden) return
    acesa = await navigator.wakeLock?.request('screen').catch(() => null)
    if (fechada) acesa?.release()
  }
  document.addEventListener('visibilitychange', acender)
  if (naWeb) el.addEventListener('pointerdown', tocarTudo, { once: true }) // se o navegador segurou o som, um toque solta
  acender()

  pintarMic()
  pintarTela()
  abrirMic(ler('mic', ''))

  return {
    alternarMic,
    alternarSom,
    trocarMic: abrirMic,
    usarSaida,
    transmitindo: () => !!tela,
    abrirPapo: () => mostrarPapo(true),
    papoNovo(n) {
      const b = $('#bPapo .novas-n', el)
      b.hidden = !n
      b.textContent = n
    },
    numeros: () => conectou && { segundos: Math.round((Date.now() - conectou) / 1000), tela: Math.round((telaMs + (tela ? Date.now() - telaDesde : 0)) / 1000), musicas: musica.tocadas },
    fechar() {
      fechada = true
      clearInterval(timer)
      clearInterval(olhar)
      document.removeEventListener('visibilitychange', acender)
      acesa?.release()
      medir.disconnect()
      removeEventListener('keydown', escSai)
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
