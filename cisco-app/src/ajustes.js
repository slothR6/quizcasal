// Janela de ajustes: perfil, tema, áudio e aplicativo.
import * as nuvem from './nuvem.js'
import { $, $$, esc, ler, gravar, svg, toast } from './util.js'
import { TEMAS, FONTES, PADROES, MOLDURAS, EFEITOS, aplicarTema, normalizarTema, normalizarVisual, cartaoPerfil, prepararImagem } from './visual.js'
import { noApp, abreComWindows, setAbreComWindows, versaoAtual } from './nativo.js'

const opcoes = (mapa, atual) => Object.entries(mapa).map(([k, v]) => `<option value="${k}" ${k === atual ? 'selected' : ''}>${v.nome ?? v}</option>`).join('')
const campoCor = (nome, rotulo, valor) => `<label class="cor">${rotulo}<input type="color" name="${nome}" value="${valor}"></label>`

export function abrirAjustes(abaInicial, ctx) {
  const d = document.createElement('dialog')
  d.className = 'ajustes'
  d.innerHTML = `
    <header><h2>Ajustes</h2><button class="ctl" id="fecha" aria-label="Fechar">${svg('fechar')}</button></header>
    <nav>${[['perfil', 'Perfil'], ['tema', 'Tema'], ['audio', 'Áudio'], ['app', 'Aplicativo']].map(([k, n]) => `<button data-aba="${k}">${n}</button>`).join('')}</nav>
    <section id="aba"></section>`
  document.body.append(d)
  let aoSairDaAba = () => {}
  let sujo = false // alteração de perfil ou tema ainda não salva
  const podeSair = () => !sujo || confirm('Sair sem salvar as mudanças?')
  const fechar = () => {
    if (!podeSair()) return
    aoSairDaAba()
    d.close()
    d.remove()
  }
  $('#fecha', d).onclick = fechar
  d.oncancel = (e) => (e.preventDefault(), fechar())
  const abas = { perfil, tema, audio, app: aplicativo }
  const ir = (k) => {
    if (!podeSair()) return
    aoSairDaAba()
    aoSairDaAba = () => {}
    sujo = false
    $$('[data-aba]', d).forEach((b) => b.classList.toggle('aqui', b.dataset.aba === k))
    abas[k]($('#aba', d))
  }
  $$('[data-aba]', d).forEach((b) => (b.onclick = () => ir(b.dataset.aba)))
  d.showModal()
  ir(abaInicial)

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
        <fieldset><legend>Imagens</legend>
          <div class="linha"><button type="button" class="bt" data-img="avatar">Trocar foto</button><button type="button" class="bt texto" data-tira="avatar">Tirar foto</button></div>
          <div class="linha"><button type="button" class="bt" data-img="capa">Trocar capa</button><button type="button" class="bt texto" data-tira="capa">Tirar capa</button></div>
          <p class="dica">PNG, JPG, WEBP ou GIF animado de até 10 MB.</p>
          <label>Altura da capa<input type="range" name="capaY" min="0" max="100" value="${p.visual.capaY}"></label>
        </fieldset>
        <fieldset><legend>Sobre você</legend>
          <label>Nome<input name="nome" maxlength="32" value="${esc(p.nome)}"></label>
          <label>Letra do nome<select name="fonteNome">${opcoes(FONTES, p.visual.fonteNome)}</select></label>
          <label>Pronomes<input name="pronomes" maxlength="24" value="${esc(p.pronomes)}"></label>
          <label>Frase do momento<input name="frase" maxlength="80" value="${esc(p.frase)}"></label>
          <label>Bio<textarea name="bio" maxlength="300" rows="4">${esc(p.bio)}</textarea></label>
        </fieldset>
        <fieldset><legend>Enfeites</legend>
          <div class="linha">${campoCor('cor1', 'Cor 1', p.visual.cor1)}${campoCor('cor2', 'Cor 2', p.visual.cor2)}</div>
          <label>Moldura da foto<select name="moldura">${opcoes(MOLDURAS, p.visual.moldura)}</select></label>
          <label>Efeito no perfil<select name="efeito">${opcoes(EFEITOS, p.visual.efeito)}</select></label>
        </fieldset>
        <button class="bt cheio">Salvar perfil</button>
      </form>
      <div class="previa"><div id="previa"></div></div>
    </div>`
    const f = $('#f', el)
    const src = (k) => (k in novas ? novas[k]?.url ?? '' : undefined)
    const pintar = () => ($('#previa', el).innerHTML = cartaoPerfil(p, { avatarSrc: src('avatar'), capaSrc: src('capa') }))
    f.oninput = (e) => {
      const { name, value } = e.target
      if (name in p.visual) p.visual[name] = name === 'capaY' ? +value : value
      else p[name] = value
      sujo = true
      pintar()
    }
    const soltar = (k) => novas[k]?.url && URL.revokeObjectURL(novas[k].url)
    $$('[data-img]', el).forEach((b) => (b.onclick = () => {
      const k = b.dataset.img
      escolherImagem(k === 'avatar' ? 512 : 1280, (img) => {
        soltar(k)
        novas[k] = img
        sujo = true
        pintar()
      })
    }))
    $$('[data-tira]', el).forEach((b) => (b.onclick = () => {
      soltar(b.dataset.tira)
      novas[b.dataset.tira] = null
      sujo = true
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
        sujo = false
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
    const salvo = normalizarTema(ler('tema', { base: 'noite' }))
    let t = { ...salvo }
    const desenhar = () => {
      el.innerHTML = `
        <fieldset><legend>Prontos</legend><div class="temas">${Object.entries(TEMAS)
          .map(([k, x]) => `<button data-tema="${k}" class="${t.base === k ? 'aqui' : ''}"><i style="background:${x.fundo}"><b style="background:${x.painel}"></b><b style="background:${x.destaque}"></b></i>${x.nome}</button>`)
          .join('')}</div></fieldset>
        <form id="f"><fieldset><legend>Do seu jeito</legend>
          <div class="linha">${campoCor('fundo', 'Fundo', t.fundo)}${campoCor('painel', 'Painéis', t.painel)}${campoCor('destaque', 'Destaque', t.destaque)}</div>
          <div class="linha"><label>Estampa<select name="padrao">${opcoes(PADROES, t.padrao)}</select></label>
          <label>Letra<select name="fonte">${opcoes(FONTES, t.fonte)}</select></label></div>
          <label>Cantos arredondados<input type="range" name="raio" min="0" max="28" value="${t.raio}"></label>
          <div class="linha"><button type="button" class="bt" id="img">Imagem de fundo</button><button type="button" class="bt texto" id="tira" ${t.imagem ? '' : 'hidden'}>Tirar imagem</button></div>
          <p class="dica">Pode ser foto, personagem favorito ou GIF. Um GIF grande de fundo usa mais memória.</p>
          ${t.imagem ? `<label>Suavizar a imagem<input type="range" name="veu" min="0" max="90" value="${t.veu}"></label>` : ''}
        </fieldset>
        <button class="bt cheio">Salvar tema</button></form>`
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
          sujo = false
          toast('Tema salvo.')
        })
      }
    }
    const mudou = () => {
      sujo = true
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
    el.innerHTML = `<fieldset><legend>Aparelhos</legend>
      <label>Microfone<select id="mic"></select></label>
      <div class="medidor" aria-hidden="true"><i id="nivel"></i></div>
      <p class="dica">Fale alguma coisa: a barra tem que se mexer.</p>
      <label>Saída de som<select id="saida"></select></label></fieldset>`
    let fluxo = null
    let ctxAudio = null
    let timer = null
    let vivo = true
    const parar = () => {
      clearInterval(timer)
      fluxo?.getTracks().forEach((t) => t.stop())
      ctxAudio?.close()
      fluxo = ctxAudio = null
    }
    aoSairDaAba = () => {
      vivo = false
      parar()
    }
    async function medir(id) {
      parar()
      try {
        const f = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: id ? { exact: id } : undefined } })
        if (!vivo) return f.getTracks().forEach((t) => t.stop())
        fluxo = f
      } catch {
        if (id) return medir()
        return toast('Não consegui usar o microfone. Confira em Configurações do Windows > Privacidade > Microfone.', 9000)
      }
      ctxAudio = new AudioContext()
      const an = ctxAudio.createAnalyser()
      an.fftSize = 512
      ctxAudio.createMediaStreamSource(fluxo).connect(an)
      const buf = new Float32Array(an.fftSize)
      timer = setInterval(() => {
        an.getFloatTimeDomainData(buf)
        const rms = Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length)
        $('#nivel', el).style.width = Math.min(100, rms * 400) + '%'
      }, 80)
    }
    await medir(ler('mic', ''))
    if (!vivo) return
    const lista = await navigator.mediaDevices.enumerateDevices()
    const encher = (sel, tipo, atual) => {
      sel.innerHTML =
        '<option value="">Padrão do Windows</option>' +
        lista.filter((x) => x.kind === tipo && !['default', 'communications', ''].includes(x.deviceId)).map((x) => `<option value="${esc(x.deviceId)}">${esc(x.label)}</option>`).join('')
      sel.value = atual
      if (sel.selectedIndex < 0) sel.value = ''
    }
    encher($('#mic', el), 'audioinput', ler('mic', ''))
    encher($('#saida', el), 'audiooutput', ler('saida', ''))
    $('#mic', el).onchange = (e) => {
      gravar('mic', e.target.value)
      medir(e.target.value)
      ctx.sala()?.trocarMic(e.target.value)
    }
    $('#saida', el).onchange = (e) => {
      gravar('saida', e.target.value)
      ctx.sala()?.usarSaida(e.target.value)
    }
  }

  // ------------------------------------------------------------------ aplicativo
  async function aplicativo(el) {
    const a = { mic: 'Ctrl+Shift+M', som: 'Ctrl+Shift+D', atender: 'Ctrl+Shift+L', ...ler('atalhos', {}) }
    const linhas = { mic: 'Desligar ou ligar o microfone', som: 'Parar ou voltar a ouvir', atender: 'Atender ou desligar a ligação' }
    const auto = await abreComWindows()
    el.innerHTML = `
      <fieldset><legend>Windows</legend>
        <label class="chave"><input type="checkbox" id="auto" ${auto ? 'checked' : ''} ${noApp ? '' : 'disabled'}>Abrir junto com o Windows, escondido perto do relógio</label>
        <p class="dica">Deixe ligado para o toque chegar sempre. Fechar no X não encerra o programa: para sair de verdade, use o ícone perto do relógio.</p>
      </fieldset>
      <fieldset><legend>Atalhos que funcionam dentro do jogo</legend>
        ${Object.entries(linhas).map(([k, n]) => `<label>${n}<input readonly data-atalho="${k}" value="${esc(a[k])}"></label>`).join('')}
        <p class="dica">Clique no campo e aperte a combinação. Backspace deixa sem atalho.</p>
      </fieldset>
      <fieldset><legend>Conta</legend>
        <form id="fs" class="linha"><label>Nova senha<input type="password" id="senha" autocomplete="new-password"></label><button class="bt">Trocar senha</button></form>
        <button class="bt" id="sair">Sair da conta</button>
      </fieldset>
      <p class="dica">Versão ${esc(await versaoAtual())}. Quando sair uma nova, aparece um botão para atualizar.</p>`
    $('#auto', el).onchange = async (e) => {
      try {
        await setAbreComWindows(e.target.checked)
      } catch {
        e.target.checked = !e.target.checked
        toast('O Windows não deixou mudar essa opção.')
      }
    }
    $$('[data-atalho]', el).forEach((i) => (i.onkeydown = (e) => {
      if (e.key === 'Tab' || e.key === 'Escape') return
      e.preventDefault()
      let combo = ''
      if (e.key !== 'Backspace') {
        if (!/^(Key[A-Z]|Digit\d|F\d+|Numpad\d)$/.test(e.code)) return
        const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean)
        const solta = /^F\d+$/.test(e.code)
        if (!mods.length && !solta) return toast('Use junto com Ctrl, Alt ou Shift, para não atrapalhar o jogo.')
        combo = [...mods, e.code.replace(/^(Key|Digit)/, '')].join('+')
        if (Object.entries(a).some(([k, v]) => v === combo && k !== i.dataset.atalho)) return toast('Essa combinação já está em outro atalho.')
      }
      i.value = a[i.dataset.atalho] = combo
      gravar('atalhos', a)
      ctx.ligarAtalhos()
    }))
    $('#fs', el).onsubmit = (e) => {
      e.preventDefault()
      const s = $('#senha', el).value
      if (s.length < 6) return toast('A senha precisa de pelo menos 6 caracteres.')
      salvando($('button', e.target), async () => {
        await nuvem.trocarSenha(s)
        $('#senha', el).value = ''
        toast('Senha trocada.')
      })
    }
    $('#sair', el).onclick = ctx.sairDaConta
  }
}
