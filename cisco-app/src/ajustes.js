// Janela de ajustes: perfil, tema, áudio e aplicativo.
import cisco from './gato/rosto.svg?raw'
import * as nuvem from './nuvem.js'
import { $, $$, esc, ler, gravar, svg, toast } from './util.js'
import { FONTES, PADROES, soMeus, aplicarTema, normalizarTema, normalizarVisual, avatar, cartaoPerfil, amostraEfeito, amostraTema, placa, prepararImagem } from './visual.js'
import { janela, confirmar } from './dialogos.js'
import { tirarAparelhos } from './cofre.js'
import { noApp, naWeb, abreComWindows, setAbreComWindows, versaoAtual } from './nativo.js'
import { lerAtalhos, nomeDoAtalho, escutarAtalho } from './teclas.js'
import { MODOS, CANTOS, modoSobre, cantoSobre } from './sobreposicao.js'
import { limparMic } from './som.js'

const opcoes = (mapa, atual) => Object.entries(mapa).map(([k, v]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${v.nome ?? v}</option>`).join('')
const RUIDO = { nao: 'Desligado', normal: 'Normal', forte: 'Forte' }
const campoCor = (nome, rotulo, valor) => `<label class="cor"><input type="color" name="${nome}" value="${valor}">${rotulo}</label>`
// Quadradinhos com amostra, no lugar de uma lista de nomes
const escolhas = (nome, mapa, atual, amostra) => `<div class="escolhas">${Object.entries(mapa).map(([k, v]) => `<label><input type="radio" name="${nome}" value="${k}" ${k === atual ? 'checked' : ''}><span class="amostra">${amostra(k)}</span>${v.nome ?? v}</label>`).join('')}</div>`

export function abrirAjustes(abaInicial, ctx) {
  let aoSairDaAba = () => {}
  let sujo = false // alteração de perfil ou tema ainda não salva
  const podeSair = async () => !sujo || confirmar('Sair sem salvar?', 'As mudanças que você fez nesta tela vão se perder.', 'Sair sem salvar')
  const { el: d, fechar } = janela('ajustes', `
    <nav><h2>Configurações</h2>${[['perfil', 'Perfil', 'pessoa'], ['tema', 'Tema', 'paleta'], ['audio', 'Áudio', 'som'], ['app', 'Aplicativo', 'pc']].map(([k, n, i]) => `<button data-aba="${k}">${svg(i)}${n}</button>`).join('')}
      <button class="fim" id="sair">${svg('sair')}Sair da conta</button></nav>
    <section id="aba"></section>
    <button class="ctl" id="fecha" aria-label="Fechar" title="Fechar (Esc)">${svg('fechar')}</button>`, { podeFechar: podeSair, aoFechar: () => aoSairDaAba() })
  const barraSalvar = (k) => `<div class="salvar"><span>Mudanças não salvas</span><button type="button" class="bt texto" data-desfaz="${k}">Desfazer</button><button class="bt cheio">Salvar</button></div>`
  const marcarSujo = (v) => {
    sujo = v
    d.classList.toggle('sujo', v)
  }
  $('#fecha', d).onclick = fechar
  $('#sair', d).onclick = async () => (await confirmar('Sair da sua conta?', 'Você deixa de receber ligações neste aparelho, e as conversas de até agora não abrem mais nele. A chave delas é apagada.', 'Sair da conta')) && ctx.sairDaConta()
  const abas = { perfil, tema, audio, app: aplicativo }
  const abrir = (k) => {
    aoSairDaAba()
    aoSairDaAba = () => {}
    marcarSujo(false)
    $$('[data-aba]', d).forEach((b) => b.classList.toggle('aqui', b.dataset.aba === k))
    const aba = $('#aba', d)
    aba.scrollTop = 0
    aba.classList.remove('sobe')
    void aba.offsetWidth // recomeça a animação de entrada
    aba.classList.add('sobe')
    abas[k](aba)
  }
  $$('[data-aba]', d).forEach((b) => (b.onclick = async () => !b.classList.contains('aqui') && (await podeSair()) && abrir(b.dataset.aba)))
  abrir(abaInicial)
  d.addEventListener('click', (e) => e.target.dataset?.desfaz && abrir(e.target.dataset.desfaz))

  async function salvando(bt, f) {
    bt.disabled = true
    try {
      await f()
    } catch (e) {
      toast(e.message)
    }
    bt.disabled = false
  }

  // Escolher imagem: devolve o arquivo já pronto e um endereço de prévia
  function escolherImagem(max, usar) {
    const i = document.createElement('input')
    i.type = 'file'
    i.accept = 'image/png,image/jpeg,image/webp,image/gif'
    i.onchange = async () => {
      if (!i.files[0]) return
      try {
        const blob = await prepararImagem(i.files[0], max)
        usar({ blob, url: URL.createObjectURL(blob) })
      } catch (e) {
        toast(e.message)
      }
    }
    i.click()
  }

  // ------------------------------------------------------------------ perfil
  function perfil(el) {
    const p = structuredClone(ctx.perfil)
    p.visual = normalizarVisual(p.visual)
    const novas = {} // avatar/capa: { blob, url } | null = remover
    el.innerHTML = `<div class="duas">
      <form id="f">
        <h1>Seu perfil</h1>
        <fieldset><legend>Sobre você</legend>
          <div class="linha"><label>Nome<input name="nome" maxlength="32" value="${esc(p.nome)}"></label>
          <label>Pronomes<input name="pronomes" maxlength="24" value="${esc(p.pronomes)}"></label></div>
          <label>Frase do momento<input name="frase" maxlength="80" value="${esc(p.frase)}" placeholder="O que você está fazendo?"></label>
          <label>Bio<textarea name="bio" maxlength="300" rows="4" placeholder="Conte um pouco sobre você">${esc(p.bio)}</textarea></label>
        </fieldset>
        <fieldset><legend>Letra do nome</legend>${escolhas('fonteNome', soMeus(p.visual, 'fonteNome'), p.visual.fonteNome, (k) => `<b style="font-family:${esc(FONTES[k].css)}">Aa</b>`)}</fieldset>
        <fieldset><legend>Cores</legend><div class="linha">${campoCor('cor1', 'Principal', p.visual.cor1)}${campoCor('cor2', 'Segunda', p.visual.cor2)}</div></fieldset>
        <fieldset><legend>Moldura da foto</legend><div id="molduras">${escolhas('moldura', soMeus(p.visual, 'moldura'), p.visual.moldura, () => '')}</div></fieldset>
        <fieldset><legend>Efeito no perfil</legend><div id="efeitos">${escolhas('efeito', soMeus(p.visual, 'efeito'), p.visual.efeito, amostraEfeito)}</div></fieldset>
        <fieldset><legend>Placa na lista de amigos</legend><div id="placas">${escolhas('placa', soMeus(p.visual, 'placa'), p.visual.placa, () => '')}</div></fieldset>
        <button type="button" class="pronta" data-loja>${svg('loja')} Ver mais na loja, tudo grátis</button>
        ${barraSalvar('perfil')}
      </form>
      <div class="previa"><div class="quadro"><div id="previa"></div>
          <button type="button" class="troca-capa" data-img="capa">${svg('camera')} Trocar capa</button>
          <button type="button" class="troca-foto" data-img="avatar" aria-label="Trocar foto" title="Trocar foto">${svg('camera')}</button></div>
        <button type="button" class="pronta" id="usarCisco">${cisco} Usar o Cisco de foto</button>
        <label class="altura">Posição da capa<input type="range" name="capaY" min="0" max="100" value="${p.visual.capaY}" form="f"></label>
        <div class="linha"><button type="button" class="bt texto" data-tira="avatar">Tirar foto</button><button type="button" class="bt texto" data-tira="capa">Tirar capa</button></div>
        <p class="dica">Clique na foto ou na capa para trocar. PNG, JPG, WEBP ou GIF animado de até 10 MB.</p>
      </div>
    </div>`
    const f = $('#f', el)
    const src = (k) => (k in novas ? novas[k]?.url ?? '' : undefined)
    const pintar = () => {
      $('#previa', el).innerHTML = cartaoPerfil(p, { avatarSrc: src('avatar'), capaSrc: src('capa') })
      $$('#molduras input', el).forEach((i) => (i.nextElementSibling.innerHTML = avatar({ ...p, visual: { ...p.visual, moldura: i.value } }, { src: src('avatar') })))
      $$('#placas input', el).forEach((i) => (i.nextElementSibling.innerHTML = placa({ visual: { ...p.visual, placa: i.value } })))
      $('#efeitos', el).style.setProperty('--c1', p.visual.cor1)
      const tem = (k) => (k in novas ? !!novas[k] : !!p[k])
      $('.altura', el).hidden = !tem('capa')
      $$('[data-tira]', el).forEach((b) => (b.hidden = !tem(b.dataset.tira)))
    }
    $('.duas', el).oninput = (e) => {
      const { name, value } = e.target
      if (name in p.visual) p.visual[name] = name === 'capaY' ? +value : value
      else p[name] = value
      marcarSujo(true)
      pintar()
    }
    $('[data-loja]', el).onclick = async () => {
      if (!(await podeSair())) return
      marcarSujo(false)
      fechar()
      ctx.verLoja()
    }
    const soltar = (k) => novas[k]?.url && URL.revokeObjectURL(novas[k].url)
    $$('[data-img]', el).forEach((b) => (b.onclick = () => {
      const k = b.dataset.img
      escolherImagem(k === 'avatar' ? 512 : 1280, (img) => {
        soltar(k)
        novas[k] = img
        marcarSujo(true)
        pintar()
      })
    }))
    $('#usarCisco', el).onclick = async () => {
      const i = new Image(512, 512)
      i.src = 'data:image/svg+xml,' + encodeURIComponent(cisco.replace('<svg', '<svg width="512" height="512"'))
      await i.decode()
      const c = new OffscreenCanvas(512, 512)
      c.getContext('2d').drawImage(i, 0, 0, 512, 512)
      const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.92 })
      soltar('avatar')
      novas.avatar = { blob, url: URL.createObjectURL(blob) }
      marcarSujo(true)
      pintar()
    }
    $$('[data-tira]', el).forEach((b) => (b.onclick = () => {
      soltar(b.dataset.tira)
      novas[b.dataset.tira] = null
      marcarSujo(true)
      pintar()
    }))
    f.onsubmit = (e) => {
      e.preventDefault()
      if (!p.nome.trim()) return toast('O nome não pode ficar vazio.')
      salvando($('.cheio', f), async () => {
        const dados = { nome: p.nome.trim(), pronomes: p.pronomes.trim(), frase: p.frase.trim(), bio: p.bio.trim(), visual: p.visual }
        const velhas = []
        for (const k of Object.keys(novas)) {
          dados[k] = novas[k] ? await nuvem.enviarArquivo(p.id, k, novas[k].blob) : null
          velhas.push(ctx.perfil[k])
        }
        const salvo = await nuvem.salvarPerfil(p.id, dados)
        velhas.forEach(nuvem.apagarArquivo)
        for (const k of Object.keys(novas)) {
          soltar(k)
          delete novas[k]
        }
        ctx.perfil = salvo
        Object.assign(p, salvo, { visual: normalizarVisual(salvo.visual) })
        marcarSujo(false)
        pintar()
        ctx.aoSalvarPerfil(salvo)
        toast('Perfil salvo.')
      })
    }
    aoSairDaAba = () => Object.keys(novas).forEach(soltar)
    pintar()
  }

  // ------------------------------------------------------------------ tema
  function tema(el) {
    const salvo = normalizarTema(ler('tema', { base: 'cisco' }))
    let t = { ...salvo }
    const desenhar = () => {
      const rolagem = el.scrollTop
      el.innerHTML = `<div class="coluna"><h1>Tema do programa</h1><p class="sub">Só você vê. Clique para experimentar na hora.</p>
        <fieldset><legend>Prontos</legend><div class="temas">${Object.entries(soMeus(ctx.perfil.visual, 'tema', t.base))
          .map(([k, x]) => `<button data-tema="${k}" class="${t.base === k ? 'aqui' : ''}">${amostraTema(x)}${x.nome}</button>`)
          .join('')}</div></fieldset>
        <form id="f"><fieldset><legend>Do seu jeito</legend>
          <div class="linha">${campoCor('fundo', 'Fundo', t.fundo)}${campoCor('painel', 'Painéis', t.painel)}${campoCor('destaque', 'Destaque', t.destaque)}</div>
          <div class="linha"><label>Estampa<select name="padrao">${opcoes(PADROES, t.padrao)}</select></label>
          <label>Letra<select name="fonte">${opcoes(FONTES, t.fonte)}</select></label></div>
          <label>Cantos arredondados<input type="range" name="raio" min="0" max="28" value="${t.raio}"></label>
          <div class="linha"><button type="button" class="bt" id="img">Imagem de fundo</button><button type="button" class="bt texto" id="tira" ${t.imagem ? '' : 'hidden'}>Tirar imagem</button></div>
          <p class="dica">Pode ser foto, personagem favorito ou GIF. Um GIF grande de fundo usa mais memória.</p>
          ${t.imagem ? `<label>Clarear ou escurecer a imagem<input type="range" name="veu" min="0" max="90" value="${t.veu}"></label>` : ''}
        </fieldset>
        ${barraSalvar('tema')}</form></div>`
      el.scrollTop = rolagem
      $$('[data-tema]', el).forEach((b) => (b.onclick = () => {
        t = { ...normalizarTema({ base: b.dataset.tema }), imagem: null }
        mudou()
        desenhar()
      }))
      const f = $('#f', el)
      f.oninput = (e) => {
        const { name, value, type } = e.target
        t[name] = type === 'range' ? +value : value
        mudou()
      }
      $('#img', el).onclick = () =>
        escolherImagem(1920, async ({ blob, url }) => {
          URL.revokeObjectURL(url)
          try {
            // Vai para a conta na hora, para a prévia ser a própria tela do programa
            const caminho = await nuvem.enviarArquivo(ctx.perfil.id, 'fundo', blob)
            if (t.imagem && t.imagem !== salvo.imagem) nuvem.apagarArquivo(t.imagem)
            t.imagem = caminho
            mudou()
            desenhar()
          } catch (e) {
            toast(e.message)
          }
        })
      $('#tira', el).onclick = () => {
        if (t.imagem !== salvo.imagem) nuvem.apagarArquivo(t.imagem)
        t.imagem = null
        mudou()
        desenhar()
      }
      f.onsubmit = (e) => {
        e.preventDefault()
        salvando($('.cheio', f), async () => {
          await nuvem.salvarTema(ctx.perfil.id, t)
          if (salvo.imagem && salvo.imagem !== t.imagem) nuvem.apagarArquivo(salvo.imagem)
          gravar('tema', t)
          Object.assign(salvo, t)
          marcarSujo(false)
          toast('Tema salvo.')
        })
      }
    }
    const mudou = () => {
      marcarSujo(true)
      aplicarTema(t)
    }
    aoSairDaAba = () => {
      if (t.imagem && t.imagem !== salvo.imagem) nuvem.apagarArquivo(t.imagem)
      aplicarTema(salvo)
    }
    desenhar()
  }

  // ------------------------------------------------------------------ áudio
  async function audio(el) {
    el.innerHTML = `<div class="coluna"><h1>Áudio</h1><fieldset><legend>Microfone</legend>
      <label>Aparelho<select id="mic"></select></label>
      <div class="medidor" aria-hidden="true"><i id="nivel"></i></div>
      <p class="dica">Fale alguma coisa: a barra tem que se mexer.</p>
      <label>Filtro de ruído<select id="ruido">${opcoes(RUIDO, ler('ruido', 'normal'))}</select></label>
      <p class="dica">O forte tira ventilador, teclado e chiado, e deixa a voz mais nivelada. Bom para microfone simples. Usa um pouco mais do processador e atrasa a voz em 3 centésimos de segundo.</p>
      <button type="button" class="bt" id="ouvir" style="justify-self:start" aria-pressed="false">${svg('fone')}<span>Me ouvir</span></button>
      </fieldset><fieldset><legend>Som</legend><label>Onde você escuta<select id="saida"></select></label></fieldset></div>`
    let fluxo = null
    let ctxAudio = null
    let timer = null
    let vivo = true
    let limpo = null
    let retorno = null // "me ouvir": a própria voz, com o filtro, do jeito que o outro escuta
    const parar = () => {
      limpo?.fechar()
      limpo = null
      clearInterval(timer)
      fluxo?.getTracks().forEach((t) => t.stop())
      ctxAudio?.close()
      fluxo = ctxAudio = null
    }
    aoSairDaAba = () => {
      vivo = false
      retorno?.pause()
      parar()
    }
    let vez = 0
    async function medir(id) {
      parar()
      const minha = ++vez
      try {
        const f = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: id ? { exact: id } : undefined, echoCancellation: !retorno, noiseSuppression: ler('ruido', 'normal') === 'normal', autoGainControl: true, channelCount: 1 },
        })
        const l = ler('ruido', 'normal') === 'forte' ? await limparMic(f.getAudioTracks()[0]) : null
        if (!vivo || minha !== vez) return f.getTracks().forEach((t) => t.stop()), l?.fechar() // saiu da aba ou trocou de novo
        fluxo = f
        limpo = l
      } catch {
        if (id) return medir()
        return toast(naWeb ? 'Não consegui usar o microfone. Libere o microfone para este site nas permissões do navegador.' : 'Não consegui usar o microfone. Confira em Configurações do Windows > Privacidade > Microfone.', 9000)
      }
      ctxAudio = new AudioContext()
      const an = ctxAudio.createAnalyser()
      an.fftSize = 512
      const ouvido = limpo ? new MediaStream([limpo.faixa]) : fluxo
      ctxAudio.createMediaStreamSource(ouvido).connect(an)
      if (retorno) {
        retorno.srcObject = ouvido
        retorno.setSinkId?.(ler('saida', '')).catch(() => {})
        retorno.play().catch(() => {})
      }
      const buf = new Float32Array(an.fftSize)
      timer = setInterval(() => {
        an.getFloatTimeDomainData(buf)
        const rms = Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length)
        $('#nivel', el).style.width = Math.min(100, rms * 400) + '%'
      }, 80)
    }
    $('#mic', el).onchange = (e) => {
      gravar('mic', e.target.value)
      medir(e.target.value)
      ctx.sala()?.trocarMic(e.target.value)
    }
    $('#ruido', el).onchange = (e) => {
      gravar('ruido', e.target.value)
      medir(ler('mic', ''))
      ctx.sala()?.trocarMic(ler('mic', ''))
    }
    $('#ouvir', el).onclick = (e) => {
      const b = e.currentTarget
      if (retorno) retorno.pause()
      retorno = retorno ? null : new Audio()
      b.setAttribute('aria-pressed', !!retorno)
      $('span', b).textContent = retorno ? 'Parar de me ouvir' : 'Me ouvir'
      if (retorno) toast('Use fone, senão o som volta para o microfone e apita.')
      medir(ler('mic', ''))
    }
    $('#saida', el).onchange = (e) => {
      gravar('saida', e.target.value)
      ctx.sala()?.usarSaida(e.target.value)
    }
    await medir(ler('mic', ''))
    if (!vivo) return
    const lista = await navigator.mediaDevices.enumerateDevices()
    const encher = (sel, tipo, atual) => {
      sel.innerHTML =
        `<option value="">Padrão do ${naWeb ? 'aparelho' : 'Windows'}</option>` +
        lista.filter((x) => x.kind === tipo && !['default', 'communications', ''].includes(x.deviceId)).map((x) => `<option value="${esc(x.deviceId)}">${esc(x.label)}</option>`).join('')
      sel.value = atual
      if (sel.selectedIndex < 0) sel.value = ''
    }
    encher($('#mic', el), 'audioinput', ler('mic', ''))
    encher($('#saida', el), 'audiooutput', ler('saida', ''))
  }

  // ------------------------------------------------------------------ aplicativo
  async function aplicativo(el) {
    const a = lerAtalhos()
    const linhas = { mic: 'Desligar ou ligar o microfone', som: 'Parar ou voltar a ouvir', atender: 'Atender ou desligar a ligação', musTocar: 'Pausar ou continuar a música', musPular: 'Pular para a próxima música', musVoltar: 'Voltar para a música anterior', musCalar: 'Tirar ou voltar o som da música, só para mim' }
    const auto = await abreComWindows()
    const versao = await versaoAtual()
    el.innerHTML = `<div class="coluna"><h1>Aplicativo</h1>
      ${naWeb ? '<p class="dica">No navegador, as ligações só tocam com esta página aberta na tela. Transmitir com um clique e desenhar por cima da própria tela ficam no programa do Windows.</p>' : `<fieldset><legend>Windows</legend>
        <label class="chave"><input type="checkbox" id="auto" ${auto ? 'checked' : ''} ${noApp ? '' : 'disabled'}><span>Abrir junto com o Windows, escondido perto do relógio</span></label>
        <p class="dica">Deixe ligado para o toque chegar sempre. Fechar no X não encerra o programa: para sair de verdade, use o ícone perto do relógio.</p>
      </fieldset>
      <fieldset><legend>Mensagens</legend>
        <label class="chave"><input type="checkbox" id="recados" ${ler('recados', true) ? 'checked' : ''}><span>Mostrar no canto da tela a mensagem que chega quando estou em outro programa</span></label>
      </fieldset>
      <fieldset><legend>Atalhos que funcionam dentro do jogo</legend>
        ${Object.entries(linhas).map(([k, n]) => `<label class="atalho">${n}<input readonly data-atalho="${k}" value="${esc(nomeDoAtalho(a[k]))}" placeholder="Nenhum"></label>`).join('')}
        <p class="dica">Clique no campo e aperte o que quiser: uma tecla só, uma combinação ou um botão do mouse. Backspace deixa sem atalho. Uma tecla só continua funcionando no jogo e nos outros programas, então escolha uma que você não use para digitar.</p>
      </fieldset>
      <fieldset><legend>Por cima do jogo</legend>
        <label>Quem está falando e se o microfone está desligado<select id="sobre">${opcoes(MODOS, modoSobre())}</select></label>
        <label>Lugar na tela<select id="sobreCanto">${opcoes(CANTOS, cantoSobre())}</select></label>
        <label class="chave"><input type="checkbox" id="avisoMudo" ${ler('avisoMudo', true) ? 'checked' : ''}><span>Avisar quando eu falar com o microfone desligado</span></label>
        <p class="dica">Se o jogo perder FPS, escolha "Só avisar quando eu falar mutado": sem nada por cima, o Windows entrega o jogo direto para o monitor.</p>
        <p class="dica">Aparece durante a ligação, quando outro programa está na frente. Não atrapalha o clique e não sai na transmissão. No jogo, use o modo janela sem bordas: em tela cheia exclusiva o Windows não deixa nada aparecer por cima.</p>
      </fieldset>`}
      <fieldset><legend>Segurança da conta</legend>
        <form id="fs" class="linha"><label>Senha atual<input type="password" id="atual" autocomplete="current-password"></label><label>Nova senha<input type="password" id="senha" autocomplete="new-password"></label><button class="bt">Trocar senha</button></form>
        <p class="dica">Trocar a senha também tira a sua conta dos outros aparelhos.</p>
        <button class="bt" id="outros" style="justify-self:start" type="button">Sair dos outros aparelhos</button>
      </fieldset>
      <p class="dica">${naWeb ? 'Cisco Voice no navegador. Ele se atualiza sozinho quando a página abre.' : `Cisco Voice ${esc(versao)}. Quando sair uma versão nova, aparece um aviso para atualizar.`}</p></div>`
    if (!naWeb) {
      $('#recados', el).onchange = (e) => gravar('recados', e.target.checked)
      for (const k of ['sobre', 'sobreCanto']) $('#' + k, el).onchange = (e) => {
        gravar(k, e.target.value)
        ctx.sala()?.verSobre()
      }
      $('#avisoMudo', el).onchange = (e) => {
        gravar('avisoMudo', e.target.checked)
        ctx.sala()?.pintarMic()
      }
    }
    if (!naWeb) $('#auto', el).onchange = async (e) => {
      try {
        await setAbreComWindows(e.target.checked)
      } catch {
        e.target.checked = !e.target.checked
        toast('O Windows não deixou mudar essa opção.')
      }
    }
    $$('[data-atalho]', el).forEach((i) => escutarAtalho(i, (novo) => {
      if (novo && Object.entries(a).some(([k, v]) => nomeDoAtalho(v) === nomeDoAtalho(novo) && k !== i.dataset.atalho)) return toast('Essa tecla já está em outro atalho.')
      a[i.dataset.atalho] = novo
      i.value = nomeDoAtalho(novo)
      gravar('atalhos', a)
      ctx.ligarAtalhos()
    }))
    $('#outros', el).onclick = (e) => salvando(e.currentTarget, async () => {
      await nuvem.sairDosOutros()
      await tirarAparelhos()
      toast('Pronto. Os outros aparelhos saíram da sua conta.')
    })
    $('#fs', el).onsubmit = (e) => {
      e.preventDefault()
      const s = $('#senha', el).value
      if (s.length < nuvem.SENHA_MIN) return toast(`A nova senha precisa de pelo menos ${nuvem.SENHA_MIN} caracteres.`)
      salvando($('button', e.target), async () => {
        await nuvem.trocarSenha($('#atual', el).value, s)
        await tirarAparelhos()
        $('#senha', el).value = $('#atual', el).value = ''
        toast('Senha trocada.')
      })
    }
  }
}
