import './style.css'
import { criarCall, PRESETS, MIC, TELA, SOM_TELA } from './call.js'
import { modoLocal } from './sinal.js'

const $ = (sel, el = document) => el.querySelector(sel)
const app = $('#app')
const guardado = (k, padrao) => localStorage.getItem('cisco-' + k) ?? padrao
const guardar = (k, v) => localStorage.setItem('cisco-' + k, v)

const ic = {
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  micOff: '<path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M5 11a7 7 0 0 0 11.6 5.3M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"/>',
  fone: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5Z"/>',
  foneOff: '<path d="M4 14v-2a8 8 0 0 1 12.5-6.6M20 12v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5ZM3 3l18 18"/>',
  tela: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  telaOff: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4M9 8l6 4M15 8l-6 4"/>',
  sair: '<path d="M3 15.5c5-5 13-5 18 0l-2.5 2.5-3-1.5v-2.5a10 10 0 0 0-7 0v2.5l-3 1.5Z"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>',
  cheia: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
}
const svg = (nome) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[nome]}</svg>`
const esc = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

function salaAleatoria() {
  const a = crypto.getRandomValues(new Uint8Array(9))
  const L = 'abcdefghjkmnpqrstuvwxyz23456789'
  return [...a].map((b) => L[b % L.length]).join('').replace(/(.{3})(?!$)/g, '$1-')
}

// ------------------------------------------------------------------ entrada
function telaEntrada() {
  const url = new URL(location.href)
  const sala = url.searchParams.get('sala') || guardado('sala', '') || salaAleatoria()
  app.innerHTML = `
    <main class="entrada">
      <div class="marca">${logo()}<h1>Cisco Voice</h1></div>
      <p class="sub">Call e tela compartilhada, só para nós dois. Direto de um PC para o outro.</p>
      <form id="f">
        <label>Seu nome<input name="nome" maxlength="24" required value="${esc(guardado('nome', ''))}" autocomplete="nickname" /></label>
        <label>Sala<input name="sala" maxlength="40" required value="${esc(sala)}" spellcheck="false" /></label>
        <p class="dica">Os dois entram na mesma sala. Depois de entrar, copie o link e mande pra ela uma vez só: o link fica salvo.</p>
        <button class="primario">Entrar na call</button>
      </form>
      ${modoLocal ? '<p class="aviso">Modo de teste: funciona só entre abas deste navegador.</p>' : ''}
    </main>`
  $('#f').onsubmit = (e) => {
    e.preventDefault()
    const nome = e.target.nome.value.trim()
    const s = e.target.sala.value.trim().toLowerCase().replace(/[^a-z0-9-]/g, '')
    if (!nome || !s) return
    guardar('nome', nome)
    guardar('sala', s)
    url.searchParams.set('sala', s)
    history.replaceState(null, '', url)
    telaCall(nome, s)
  }
}

const logo = () =>
  `<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8.5" width="2.4" height="7" rx="1.2"/><rect x="7.4" y="6" width="2.4" height="12" rx="1.2"/><rect x="11.8" y="3" width="2.4" height="18" rx="1.2"/><rect x="16.2" y="6" width="2.4" height="12" rx="1.2"/><rect x="20.6" y="8.5" width="2.4" height="7" rx="1.2"/></svg>`

// ------------------------------------------------------------------ call
async function telaCall(nome, sala) {
  const textos = {
    esperando: 'Esperando o outro entrar',
    conectando: 'Conectando…',
    conectado: 'Conectado',
    instavel: 'Conexão instável, reconectando…',
    falhou: 'A conexão caiu, tentando de novo…',
    cheia: 'Essa sala já tem duas pessoas',
    'erro-sinal': 'Sem internet ou servidor fora, tentando…',
  }
  let presetAtual = guardado('preset', 'filme')
  if (!PRESETS[presetAtual]) presetAtual = 'filme'

  app.innerHTML = `
    <main class="call">
      <header>
        <div class="marca pequena">${logo()}<b>Cisco Voice</b></div>
        <button class="chip" id="copiar" title="Copiar link da sala">${svg('link')}<span>${esc(sala)}</span></button>
        <span class="status" id="status" data-s="esperando"><i></i><span>${textos.esperando}</span></span>
        <span class="ping" id="ping"></span>
      </header>

      <section class="palco" id="palco">
        <video id="video" autoplay playsinline muted></video>
        <div class="vazio" id="vazio">
          <p id="vazioTxt">Ninguém está transmitindo a tela</p>
        </div>
        <div class="infoTela" id="infoTela"></div>
        <button class="tela-cheia" id="cheia" title="Tela cheia (ou clique duas vezes no vídeo)">${svg('cheia')}</button>
      </section>

      <footer>
        <div class="pessoas">
          <div class="pessoa" id="pEu"><span class="av">${esc(nome[0]?.toUpperCase())}</span><span class="nm">${esc(nome)}</span><span class="mut">${svg('micOff')}</span></div>
          <div class="pessoa off" id="pOutro"><span class="av">?</span><span class="nm">esperando</span><span class="mut">${svg('micOff')}</span></div>
        </div>
        <div class="controles">
          <button class="ctl" id="bMic" title="Mutar microfone">${svg('mic')}</button>
          <button class="ctl" id="bFone" title="Desligar som (ensurdecer)">${svg('fone')}</button>
          <div class="grupo-tela">
            <button class="ctl largo" id="bTela" title="Transmitir tela">${svg('tela')}<span>Transmitir tela</span></button>
            <select id="preset" title="Qualidade">${Object.entries(PRESETS)
              .map(([k, p]) => `<option value="${k}" ${k === presetAtual ? 'selected' : ''}>${p.nome}</option>`)
              .join('')}</select>
          </div>
          <button class="ctl" id="bAjustes" title="Áudio e volumes">${svg('ajustes')}</button>
          <button class="ctl sair" id="bSair" title="Sair da call">${svg('sair')}</button>
        </div>
      </footer>

      <div class="painel" id="painel" hidden>
        <label>Volume da voz <input type="range" id="volVoz" min="0" max="1" step="0.01" value="${guardado('volVoz', '1')}" /></label>
        <label>Volume da tela <input type="range" id="volTela" min="0" max="1" step="0.01" value="${guardado('volTela', '1')}" /></label>
        <label>Microfone <select id="selMic"></select></label>
        <label id="lSaida">Saída de som <select id="selSaida"></select></label>
        <p class="dica">Netflix aparecendo preto do outro lado? É a proteção do Netflix. Abra o Netflix em outro navegador (Edge ou Firefox) com a aceleração de hardware desligada e transmita a janela dele.</p>
      </div>
      <div class="toast" id="toast" hidden></div>
      <audio id="aVoz" autoplay></audio>
      <audio id="aTela" autoplay></audio>
    </main>`

  const video = $('#video')
  const aVoz = $('#aVoz')
  const aTela = $('#aTela')
  const remotas = [new MediaStream(), new MediaStream(), new MediaStream()]
  aVoz.srcObject = remotas[MIC]
  video.srcObject = remotas[TELA]
  aTela.srcObject = remotas[SOM_TELA]

  let mic = null
  let tela = null
  let mudo = guardado('mudo', '0') === '1'
  let surdo = false
  let remoto = { mudo: false, tela: false }
  let outroNome = null

  function toast(t, ms = 4000) {
    const el = $('#toast')
    el.textContent = t
    el.hidden = false
    clearTimeout(toast.t)
    toast.t = setTimeout(() => (el.hidden = true), ms)
  }

  const call = criarCall({
    sala,
    nome,
    eventos: {
      status(s) {
        if (!s) return
        const el = $('#status')
        el.dataset.s = s
        el.lastElementChild.textContent = textos[s] || s
        if (s !== 'conectado') $('#ping').textContent = ''
      },
      outro(o) {
        outroNome = o?.nome || null
        const p = $('#pOutro')
        p.classList.toggle('off', !o)
        $('.av', p).textContent = o ? (o.nome || '?')[0].toUpperCase() : '?'
        $('.nm', p).textContent = o ? o.nome || 'conectando' : 'esperando'
        if (o) tocar()
      },
      remoto(r) {
        remoto = { ...remoto, ...r }
        if (r.nome) {
          outroNome = r.nome
          $('#pOutro .nm').textContent = r.nome
          $('#pOutro .av').textContent = r.nome[0].toUpperCase()
        }
        $('#pOutro').classList.toggle('mudo', !!remoto.mudo)
        atualizarPalco()
      },
      faixaRemota(i, faixa) {
        const s = remotas[i]
        s.getTracks().forEach((t) => s.removeTrack(t))
        if (faixa) s.addTrack(faixa)
        tocar()
      },
    },
  })

  function tocar() {
    for (const el of [aVoz, aTela, video]) el.play?.().catch(() => {})
  }

  function atualizarPalco() {
    const vendo = remoto.tela
    $('#palco').classList.toggle('ativo', vendo)
    $('#vazioTxt').textContent = tela
      ? `Você está transmitindo (${PRESETS[presetAtual].nome}).${vendo ? '' : ' O vídeo aparece só na tela do outro.'}`
      : outroNome
        ? `${outroNome} não está transmitindo a tela`
        : 'Ninguém está transmitindo a tela'
    if (!vendo) $('#infoTela').textContent = ''
  }

  // ---- microfone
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
      mic?.stop()
      mic = s.getAudioTracks()[0]
      mic.enabled = !mudo && !surdo
      call.trocarFaixa(MIC, mic)
      listarAparelhos()
    } catch (e) {
      if (deviceId) return abrirMic()
      toast('Não consegui usar o microfone. Libere o acesso no cadeado ao lado do endereço.', 7000)
    }
  }

  function aplicarMic() {
    if (mic) mic.enabled = !mudo && !surdo
    $('#bMic').innerHTML = svg(mudo || surdo ? 'micOff' : 'mic')
    $('#bMic').classList.toggle('vermelho', mudo || surdo)
    $('#pEu').classList.toggle('mudo', mudo || surdo)
    call.setEstado({ mudo: mudo || surdo })
  }

  $('#bMic').onclick = () => {
    if (surdo) {
      surdo = false
      aplicarSom()
    }
    mudo = !mudo
    guardar('mudo', mudo ? '1' : '0')
    aplicarMic()
  }

  function aplicarSom() {
    aVoz.muted = aTela.muted = surdo
    $('#bFone').innerHTML = svg(surdo ? 'foneOff' : 'fone')
    $('#bFone').classList.toggle('vermelho', surdo)
    aplicarMic()
  }
  $('#bFone').onclick = () => {
    surdo = !surdo
    aplicarSom()
  }

  // ---- volumes e aparelhos
  const volVoz = $('#volVoz')
  const volTela = $('#volTela')
  const aplicarVol = () => {
    aVoz.volume = +volVoz.value
    aTela.volume = +volTela.value
    guardar('volVoz', volVoz.value)
    guardar('volTela', volTela.value)
  }
  volVoz.oninput = volTela.oninput = aplicarVol
  aplicarVol()

  $('#bAjustes').onclick = () => {
    $('#painel').hidden = !$('#painel').hidden
    $('#bAjustes').classList.toggle('ligado', !$('#painel').hidden)
  }

  async function listarAparelhos() {
    const lista = await navigator.mediaDevices.enumerateDevices()
    const preencher = (sel, tipo, atual) => {
      sel.innerHTML = lista
        .filter((d) => d.kind === tipo)
        .map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || (tipo === 'audioinput' ? 'Microfone ' : 'Saída ') + (i + 1))}</option>`)
        .join('')
      if (atual) sel.value = atual
    }
    preencher($('#selMic'), 'audioinput', mic?.getSettings().deviceId)
    if ('setSinkId' in HTMLMediaElement.prototype) preencher($('#selSaida'), 'audiooutput', guardado('saida', 'default'))
    else $('#lSaida').hidden = true
  }
  $('#selMic').onchange = (e) => {
    guardar('mic', e.target.value)
    abrirMic(e.target.value)
  }
  async function usarSaida(id) {
    for (const el of [aVoz, aTela]) await el.setSinkId?.(id).catch(() => {})
  }
  $('#selSaida').onchange = (e) => {
    guardar('saida', e.target.value)
    usarSaida(e.target.value)
  }
  usarSaida(guardado('saida', 'default'))

  // ---- transmitir tela
  $('#preset').onchange = (e) => {
    presetAtual = e.target.value
    guardar('preset', presetAtual)
    call.setPreset(PRESETS[presetAtual])
    if (tela) {
      const p = PRESETS[presetAtual]
      const v = tela.getVideoTracks()[0]
      v.contentHint = p.hint
      v.applyConstraints({ width: { ideal: p.w }, height: { ideal: p.h }, frameRate: { ideal: p.fps, max: p.fps } }).catch(() => {})
      atualizarPalco()
    }
  }
  call.setPreset(PRESETS[presetAtual])

  async function transmitir() {
    if (!navigator.mediaDevices.getDisplayMedia) return toast('Este aparelho não consegue transmitir a tela. Use o navegador do PC.')
    const p = PRESETS[presetAtual]
    try {
      tela = await navigator.mediaDevices.getDisplayMedia({
        video: { width: { ideal: p.w }, height: { ideal: p.h }, frameRate: { ideal: p.fps, max: p.fps } },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 2,
          suppressLocalAudioPlayback: false,
          restrictOwnAudio: true, // não manda a voz da call de volta (Chrome novo)
        },
        systemAudio: 'include',
        windowAudio: 'window', // ao transmitir uma janela, leva só o som dela (Chrome novo)
        selfBrowserSurface: 'exclude',
        surfaceSwitching: 'include',
        monitorTypeSurfaces: 'include',
      })
    } catch {
      return
    }
    const v = tela.getVideoTracks()[0]
    const a = tela.getAudioTracks()[0] || null
    v.contentHint = p.hint
    if (a) a.contentHint = 'music'
    v.onended = pararTela
    call.trocarFaixa(TELA, v)
    call.trocarFaixa(SOM_TELA, a)
    call.setEstado({ tela: true })
    $('#bTela').classList.add('ligado')
    $('#bTela').innerHTML = `${svg('telaOff')}<span>Parar transmissão</span>`
    if (!a) toast('Transmitindo sem som. Para ir com som, escolha uma aba ou a tela inteira e marque "Compartilhar áudio".', 8000)
    atualizarPalco()
  }

  function pararTela() {
    tela?.getTracks().forEach((t) => t.stop())
    tela = null
    call.trocarFaixa(TELA, null)
    call.trocarFaixa(SOM_TELA, null)
    call.setEstado({ tela: false })
    $('#bTela').classList.remove('ligado')
    $('#bTela').innerHTML = `${svg('tela')}<span>Transmitir tela</span>`
    atualizarPalco()
  }
  $('#bTela').onclick = () => (tela ? pararTela() : transmitir())

  // ---- tela cheia
  const cheia = () => (document.fullscreenElement ? document.exitFullscreen() : $('#palco').requestFullscreen?.())
  $('#cheia').onclick = cheia
  video.ondblclick = cheia

  // ---- link
  $('#copiar').onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href)
      toast('Link copiado. Manda pra ela!')
    } catch {
      toast(location.href, 8000)
    }
  }

  // ---- sair
  const sair = () => {
    clearInterval(timer)
    call.sair()
    mic?.stop()
    tela?.getTracks().forEach((t) => t.stop())
  }
  $('#bSair').onclick = () => {
    sair()
    telaEntrada()
  }
  addEventListener('pagehide', sair)

  // ---- ping, quem está falando e qualidade que está chegando (pausa quando a janela está escondida: zero custo no jogo)
  let ultimo = null
  const timer = setInterval(async () => {
    if (document.hidden) return
    const s = await call.stats().catch(() => null)
    if (!s) return
    $('#ping').textContent = s.rtt != null ? `${s.rtt} ms · ${s.rota === 'relay' ? 'via servidor' : 'direto'}` : ''
    $('#pOutro').classList.toggle('falando', s.nivelOutro > 0.03 && !remoto.mudo)
    $('#pEu').classList.toggle('falando', s.nivelMeu > 0.03 && !mudo && !surdo)
    if (s.tela && remoto.tela) {
      const t = s.tela
      let mbps = ''
      if (ultimo && t.bytesReceived >= ultimo.bytesReceived) {
        mbps = (((t.bytesReceived - ultimo.bytesReceived) * 8) / ((t.timestamp - ultimo.timestamp) * 1000)).toFixed(1).replace('.', ',') + ' Mbps'
      }
      ultimo = t
      $('#infoTela').textContent = [t.frameWidth && `${t.frameWidth}×${t.frameHeight}`, t.framesPerSecond && `${Math.round(t.framesPerSecond)} fps`, mbps]
        .filter(Boolean)
        .join(' · ')
    }
  }, 500)

  aplicarSom()
  await abrirMic(guardado('mic', '') || undefined)
}

telaEntrada()
