import '@fontsource-variable/nunito'
import '@fontsource/pacifico'
import '@fontsource/press-start-2p'
import './style.css'
import deitado from './gato/deitado.svg?raw'
import * as nuvem from './nuvem.js'
import { $, $$, esc, ler, gravar, svg, toast, logo } from './util.js'
import { aplicarTema, cartaoPerfil, avatar, efeito, estiloCapa, normalizarVisual, nomeEnfeitado } from './visual.js'
import { janela, menu, confirmar, copiar, semCaraDeNavegador } from './dialogos.js'
import { telaConta } from './conta.js'
import { criarLigacao } from './ligacao.js'
import { abrirSala } from './sala.js'
import { abrirAjustes } from './ajustes.js'
import { bip } from './toque.js'
import { noApp, minimizar, maximizar, fecharJanela, aoResponderAviso, atalhosGlobais, mostrarJanela, procurarAtualizacao } from './nativo.js'

const app = $('#app')
aplicarTema(ler('tema', { base: 'cisco' }))

semCaraDeNavegador()

// ------------------------------------------------------------------ barra da janela
if (noApp) {
  $('#barra').innerHTML = `${logo}<b>Cisco Voice</b>
    <button aria-label="Minimizar"><svg viewBox="0 0 10 10"><path d="M0 5.5h10"/></svg></button>
    <button aria-label="Maximizar"><svg viewBox="0 0 10 10"><path d="M.5.5h9v9h-9Z"/></svg></button>
    <button aria-label="Fechar" class="x"><svg viewBox="0 0 10 10"><path d="m0 0 10 10M10 0 0 10"/></svg></button>`
  $$('#barra button').forEach((b, i) => (b.onclick = [minimizar, maximizar, fecharJanela][i]))
  document.body.classList.add('com-barra')
}

// ------------------------------------------------------------------ tela principal
async function telaPrincipal(meuId) {
  let lista = await nuvem.pessoas(meuId)
  const temaSalvo = await nuvem.lerTema(meuId)
  if (temaSalvo) {
    gravar('tema', temaSalvo)
    aplicarTema(temaSalvo)
  }
  let online = new Set()
  let ligado = false
  let sala = null
  let inicio = 0
  let aoAcabar = () => {}
  let escolhido = ler('escolhido', null)

  const eu = () => lista.find((p) => p.id === meuId)
  const com = (laco) => lista.filter((p) => p.laco === laco)
  const achar = (id) => lista.find((p) => p.id === id)
  const nomeDe = (id) => achar(id)?.nome ?? 'Alguém'

  app.innerHTML = `
    <div class="casa">
      <aside>
        <header><h2>Amigos</h2><button class="ctl" id="btAdicionar" aria-label="Adicionar amigo" title="Adicionar amigo">${svg('mais')}</button></header>
        <nav id="pessoas" aria-label="Amigos"></nav>
        <div id="atualiza"></div>
        <span class="deitado" aria-hidden="true">${deitado}</span>
        <div class="eu">
          <button id="btEu" title="Ver meu perfil"></button>
          <button class="ctl" id="btAjustes" aria-label="Configurações" title="Configurações">${svg('ajustes')}</button>
        </div>
      </aside>
      <main id="centro"></main>
    </div>
    <dialog id="chamada" aria-label="Ligação"></dialog>`

  // ---- desenho
  // Só mexe na tela quando algo mudou de verdade, para a animação de entrada não repetir
  const desenhar = (el, html) => {
    if (el.feito === html) return false
    el.innerHTML = el.feito = html
    return true
  }
  let conhecidos = null // quem já estava na lista: só os novos entram com animação

  function pintarLado() {
    const nav = $('#pessoas')
    const classe = (p) => (conhecidos && !conhecidos.has(p.id + p.laco) ? 'novo' : '')
    const pedido = (p, botoes) => `<div class="pedido ${classe(p)}">${avatar(p, { tamanho: 'p' })}<span class="txt">${nomeEnfeitado(p)}<small>@${esc(p.usuario)}</small></span>${botoes}</div>`
    const amigo = (p) => `<button data-id="${esc(p.id)}" class="amigo ${p.id === escolhido ? 'aqui' : ''} ${online.has(p.id) ? '' : 'fora'} ${classe(p)}">
      <span class="com-ponto">${avatar(p, { tamanho: 'm' })}<i class="ponto ${online.has(p.id) ? 'on' : ''}"></i></span>
      <span class="txt">${nomeEnfeitado(p)}<small>${esc(ligacao.atual?.com === p.id && ligacao.atual.fase === 'call' ? 'Em ligação com você' : p.frase || (online.has(p.id) ? 'Online' : 'Offline'))}</small></span></button>`
    const grupo = (titulo, gente, linha) => (gente.length ? `<h3>${titulo}</h3>${gente.map(linha).join('')}` : '')
    const amigos = com('amigo')
    desenhar(nav,
      grupo('Querem ser seus amigos', com('recebido'), (p) => pedido(p, `
        <button class="ctl mini sim" data-aceita="${esc(p.id)}" aria-label="Aceitar ${esc(p.nome)}" title="Aceitar">${svg('certo')}</button>
        <button class="ctl mini" data-remove="${esc(p.id)}" aria-label="Recusar ${esc(p.nome)}" title="Recusar">${svg('fechar')}</button>`)) +
      grupo('Online', amigos.filter((p) => online.has(p.id)), amigo) +
      grupo('Offline', amigos.filter((p) => !online.has(p.id)), amigo) +
      grupo('Pedidos enviados', com('enviado'), (p) => pedido(p, `
        <button class="ctl mini" data-remove="${esc(p.id)}" aria-label="Cancelar pedido para ${esc(p.nome)}" title="Cancelar pedido">${svg('fechar')}</button>`)))
    conhecidos = new Set(lista.map((p) => p.id + p.laco))
    desenhar($('#btEu'), `<span class="com-ponto">${avatar(eu(), { tamanho: 'p' })}<i class="ponto ${ligado ? 'on' : ''}"></i></span><span class="txt">${nomeEnfeitado(eu())}<small>${ligado ? '@' + esc(eu().usuario) : 'Conectando'}</small></span>`)
    $('.eu').style.cssText = estiloCapa(eu())
  }
  $('#pessoas').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { id, aceita, remove } = b.dataset
    if (id && sala) return verPerfil(id)
    if (id) {
      escolhido = id
      gravar('escolhido', id)
      pintarLado()
      return pintarCentro()
    }
    b.disabled = true
    if (aceita) escolhido = aceita
    amizade(() => (aceita ? nuvem.aceitarAmizade(aceita) : nuvem.removerAmizade(remove)))
  }
  $('#pessoas').oncontextmenu = (e) => {
    const b = e.target.closest('[data-id]')
    if (b) menuDoAmigo(e, achar(b.dataset.id))
  }

  function menuDoAmigo(e, p) {
    menu(e, [
      ...(ligacao.atual ? [] : [['ligar', 'Ligar', () => ligar(p.id)]]),
      ['pessoa', 'Ver perfil', () => verPerfil(p.id)],
      ['copiar', 'Copiar usuário', () => copiar('@' + p.usuario, `Copiado: @${p.usuario}`)],
      null,
      ['lixo', 'Desfazer amizade', () => desfazer(p), 'perigo'],
    ])
  }

  // O cartão de perfil, do jeito que os outros veem
  function verPerfil(id) {
    const p = achar(id)
    if (!p) return
    const meu = id === meuId
    const podeLigar = !meu && !ligacao.atual
    const j = janela('ver-perfil', cartaoPerfil(p, {
      online: meu ? ligado : online.has(id),
      rodape: meu ? `<button class="bt cheio largo" data-editar>${svg('lapis')} Editar perfil</button>` : podeLigar ? `<button class="bt cheio largo" data-ligar>${svg('ligar')} Ligar</button>` : '',
    }) + `<button class="ctl fecha" aria-label="Fechar">${svg('fechar')}</button>`)
    $('.fecha', j.el).onclick = j.fechar
    if (meu) $('[data-editar]', j.el).onclick = () => (j.fechar(), ajustes('perfil'))
    if (podeLigar) $('[data-ligar]', j.el).onclick = () => (j.fechar(), ligar(id))
  }

  function ligar(id) {
    if (!ligado) return toast('Sem conexão com o servidor agora. Já estou tentando de novo.')
    ligacao.ligar(id)
  }
  async function desfazer(p) {
    if (await confirmar(`Desfazer a amizade com ${p.nome}?`, 'Vocês deixam de se ver e de se ligar. Dá para adicionar de novo depois.', 'Desfazer amizade')) amizade(() => nuvem.removerAmizade(p.id))
  }

  const dia = (d) => {
    const hoje = new Date()
    const ontem = new Date(hoje - 864e5)
    d = new Date(d)
    if (d.toDateString() === hoje.toDateString()) return 'hoje'
    if (d.toDateString() === ontem.toDateString()) return 'ontem'
    return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(d.getFullYear() === hoje.getFullYear() ? {} : { year: 'numeric' }) })
  }
  const tempo = (s) => (s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`)

  function pintarCentro() {
    if (sala) return
    const el = $('#centro')
    const p = com('amigo').find((x) => x.id === escolhido) ?? com('amigo')[0]
    if (!p) {
      const espera = com('recebido').length ? 'Você tem um pedido de amizade esperando aqui do lado.' : com('enviado').length ? 'Pedido enviado. Quando a pessoa aceitar, ela aparece aqui para você ligar.' : 'Adicione alguém pelo nome de usuário, ou passe o seu para te adicionarem.'
      if (!desenhar(el, `<div class="sozinho sobe"><span class="deitado" aria-hidden="true">${deitado}</span><h1>Chame alguém para conversar</h1>
        <p>${espera}</p>
        <button class="meu-arroba" title="Copiar meu usuário"><b>@${esc(eu().usuario)}</b>${svg('copiar')}</button>
        <div class="botoes"><button class="bt cheio" id="add2">${svg('mais')} Adicionar amigo</button><button class="bt" id="meuPerfil">Montar meu perfil</button></div></div>`)) return
      $('.meu-arroba').onclick = () => copiar('@' + eu().usuario, 'Usuário copiado. Agora é só mandar para alguém.')
      $('#add2').onclick = adicionar
      $('#meuPerfil').onclick = () => ajustes('perfil')
      return
    }
    const mesmo = el.quem === p.id
    escolhido = el.quem = p.id
    const on = online.has(p.id)
    const ultima = ler('ligacoes-' + p.id, null)
    const mudou = desenhar(el, `<article class="pagina">
      <div class="capa" style="${estiloCapa(p)}"></div>${efeito(p)}
      <div class="topo-pagina">
        <button class="foto" id="verFoto" aria-label="Ver perfil de ${esc(p.nome)}">${avatar(p, { tamanho: 'x' })}</button>
        <div class="quem"><h1>${nomeEnfeitado(p)}</h1><p class="usuario">@${esc(p.usuario)}${p.pronomes ? `, ${esc(p.pronomes)}` : ''}</p></div>
        <span class="presenca ${on ? 'on' : ''}">${on ? 'Online' : 'Offline'}</span>
        <button class="bt cheio grande" id="ligar">${svg('ligar')} Ligar</button>
        <button class="ctl" id="opcoes" aria-label="Mais opções" title="Mais opções"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>
      </div>
      <div class="sobre">
        ${p.frase ? `<p class="frase">${esc(p.frase)}</p>` : ''}
        ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
        <dl><div><dt>Amigos desde</dt><dd>${dia(p.desde)}</dd></div>
        <div><dt>Última ligação</dt><dd>${ultima ? `${dia(ultima.fim)}, ${tempo(ultima.s)}` : 'Vocês ainda não se ligaram'}</dd></div></dl>
      </div></article>`)
    if (!mudou) return
    if (!mesmo) $('.pagina').classList.add('sobe')
    $('#ligar').onclick = () => ligar(p.id)
    $('#verFoto').onclick = () => verPerfil(p.id)
    $('#opcoes').onclick = (e) => menuDoAmigo(e, p)
    $('.pagina').oncontextmenu = (e) => String(getSelection()) || menuDoAmigo(e, p)
  }

  // ---- amizades
  async function amizade(f) {
    try {
      await f()
    } catch (e) {
      toast(e.message)
    }
    recarregar()
  }

  function adicionar() {
    const { el: d, fechar } = janela('adicionar pequena', `<form novalidate>
      <h2>Adicionar amigo</h2>
      <p class="sub">Peça o nome de usuário para a pessoa. Ela recebe o seu pedido na hora.</p>
      <label>Nome de usuário<span class="com-arroba"><input name="quem" maxlength="21" spellcheck="false" autocomplete="off" placeholder="usuario"></span></label>
      <p class="erro" role="alert"></p>
      <button class="bt cheio grande">Enviar pedido</button>
      <p class="troca">O seu é <b>@${esc(eu().usuario)}</b> <button type="button" id="copia">Copiar</button></p>
    </form><button class="ctl fecha" aria-label="Fechar">${svg('fechar')}</button>`)
    $('.fecha', d).onclick = fechar
    $('input', d).focus()
    $('#copia', d).onclick = async () => {
      await navigator.clipboard.writeText('@' + eu().usuario).catch(() => {})
      $('#copia', d).textContent = 'Copiado'
    }
    $('form', d).onsubmit = async (e) => {
      e.preventDefault()
      const quem = e.target.quem.value.trim().toLowerCase()
      const erro = (t) => ($('.erro', d).textContent = t)
      if (!/^@?[a-z0-9_.]{2,20}$/.test(quem)) return erro('Escreva o nome de usuário, como @pedro.')
      const bt = $('.cheio', d)
      bt.disabled = true
      try {
        const r = await nuvem.pedirAmizade(quem)
        const nome = '@' + quem.replace('@', '')
        const recusa = {
          nao_existe: `Não achei ${nome}. Confira se está escrito igual.`,
          voce: 'Esse é o seu próprio usuário.',
          ja_pedido: `Você já pediu para ${nome}. Falta a pessoa aceitar.`,
          ja_amigos: `Você e ${nome} já são amigos.`,
          muitos: 'Você tem muitos pedidos sem resposta. Cancele algum antes de enviar outro.',
        }[r]
        if (recusa) erro(recusa)
        else {
          fechar()
          toast(r === 'amigos' ? `Você e ${nome} agora são amigos.` : `Pedido enviado para ${nome}.`)
          recarregar()
        }
      } catch (err) {
        erro(err.message)
      }
      bt.disabled = false
    }
  }
  $('#btAdicionar').onclick = adicionar

  function pintarChamada(l) {
    const el = $('#chamada')
    if (!l || l.fase === 'call') return el.close() // o conteúdo fica até a próxima, para sair com animação
    const p = achar(l.com)
    const tocando = l.fase === 'tocando'
    el.innerHTML = `<div class="toque" style="${estiloCapa(p)}">
      <span class="aneis"><i></i><i></i><i></i>${avatar(p, { tamanho: 'x' })}</span>
      <h2>${nomeEnfeitado(p)}</h2>
      <p>${tocando ? 'está ligando para você' : online.has(l.com) ? 'Chamando' : 'Chamando. Parece que está offline.'}</p>
      <div class="acoes">
        <button class="bt redondo nao" id="nao" aria-label="${tocando ? 'Recusar' : 'Cancelar'}">${svg('desligar')}</button>
        ${tocando ? `<button class="bt redondo sim" id="sim" aria-label="Atender">${svg('ligar')}</button>` : ''}
      </div></div>`
    if (!el.open) el.showModal()
    el.oncancel = (e) => e.preventDefault() // Esc sem querer não recusa a ligação
    $('#nao').onclick = ligacao.encerrar
    if (tocando) $('#sim').onclick = ligacao.atender
    ;(tocando ? $('#sim') : $('#nao')).focus()
  }

  // ---- ligação
  const ligacao = criarLigacao({
    eu: meuId,
    enviar: (m) => canal.enviar(m),
    avisar: toast,
    nomeDe,
    corDe: (id) => normalizarVisual(achar(id)?.visual).cor1,
    mudou(l) {
      pintarChamada(l)
      const c = $('#centro')
      if (l?.fase === 'call' && !sala) {
        c.feito = null
        inicio = Date.now()
        const quem = l.com
        aoAcabar = () => gravar('ligacoes-' + quem, { fim: Date.now(), s: Math.round((Date.now() - inicio) / 1000) })
        sala = abrirSala(c, {
          canalDaCall: `cv-call-${nuvem.par(meuId, l.com)}-${l.id}`,
          eu: eu(),
          outro: achar(l.com),
          aoSumir: ligacao.encerrar,
          aoDesligar: () => ligacao.caiu('desligou'),
          aoCair: () => ligacao.caiu(),
        })
      } else if (!l && sala) {
        // a tela da ligação sai de cena por cima da página que volta
        const fantasma = sala.fechar()
        sala = null
        aoAcabar()
        pintarCentro()
        $('.casa').append(fantasma)
        setTimeout(() => fantasma.remove(), 380)
      }
      pintarLado()
    },
  })

  const canal = nuvem.conectar(meuId, {
    onOnline(s) {
      online = s
      pintarLado()
      pintarCentro()
    },
    onLigado(v) {
      const voltou = v && !ligado
      ligado = v
      if (voltou) recarregar()
      else pintarLado()
    },
    async onAmizades(m) {
      const antes = new Map(lista.map((p) => [p.id, p.laco]))
      await recarregar()
      if (m.por === meuId) return
      for (const p of lista) {
        if (p.laco === 'recebido' && !antes.has(p.id)) {
          bip(true)
          toast(`${p.nome} quer ser seu amigo.`, 8000)
        }
        if (p.laco === 'amigo' && antes.get(p.id) === 'enviado') {
          bip(true)
          toast(`${p.nome} aceitou o seu pedido.`, 8000)
        }
      }
    },
    onMsg(m) {
      if (m.tipo === 'perfil') return recarregar()
      ligacao.receber(m)
    },
  })

  async function recarregar() {
    lista = await nuvem.pessoas(meuId).catch(() => lista)
    const amigos = com('amigo').map((p) => p.id)
    if (ligacao.atual && !amigos.includes(ligacao.atual.com)) ligacao.encerrar()
    canal.sincronizar(amigos)
    pintarLado()
    pintarCentro()
  }

  // ---- atalhos do Windows e resposta da janelinha
  const acoes = { mic: () => sala?.alternarMic(), som: () => sala?.alternarSom(), atender: () => (ligacao.atual?.fase === 'call' ? ligacao.encerrar() : ligacao.atender()) }
  async function ligarAtalhos() {
    const a = { mic: 'Ctrl+Shift+M', som: 'Ctrl+Shift+D', atender: 'Ctrl+Shift+L', ...ler('atalhos', {}) }
    const recusados = await atalhosGlobais(Object.fromEntries(Object.entries(a).map(([k, t]) => [t, acoes[k]])))
    if (recusados.length) toast(`Outro programa já usa ${recusados.join(' e ')}. Troque o atalho nos ajustes.`, 8000)
  }
  ligarAtalhos()
  aoResponderAviso((r) => {
    if (r === 'recusar') return ligacao.atual?.fase === 'tocando' && ligacao.encerrar()
    ligacao.atender()
    mostrarJanela()
  })

  // ---- ajustes
  function ajustes(aba) {
    abrirAjustes(aba, {
      perfil: eu(),
      sala: () => sala,
      ligarAtalhos,
      aoSalvarPerfil(p) {
        lista = lista.map((x) => (x.id === p.id ? { ...p, laco: 'eu' } : x))
        pintarLado()
        canal.enviarATodos({ tipo: 'perfil' })
      },
      async sairDaConta() {
        ligacao.encerrar()
        canal.sair()
        atalhosGlobais({})
        await nuvem.sairDaConta()
        location.reload() // começa limpo, sem nada da conta anterior na memória
      },
    })
  }
  // ---- versão nova: oferece, sem interromper ligação
  let atualizacao = null
  async function verAtualizacao() {
    atualizacao ??= await procurarAtualizacao().catch(() => null)
    if (!atualizacao || $('#btAtualizar')) return
    $('#atualiza').innerHTML = `<button id="btAtualizar">${svg('baixar')}<span><b>Versão ${esc(atualizacao.version)} disponível</b><small>Clique para atualizar</small></span></button>`
    $('#btAtualizar').onclick = async () => {
      if (ligacao.atual) return toast('Termine a ligação antes de atualizar.')
      const bt = $('#btAtualizar')
      const texto = $('small', bt)
      bt.disabled = true
      texto.textContent = 'Baixando'
      let total = 0
      let veio = 0
      try {
        await atualizacao.downloadAndInstall(({ event, data }) => {
          if (event === 'Started') total = data.contentLength ?? 0
          if (event === 'Progress' && total) {
            veio += data.chunkLength
            const p = Math.min(100, Math.round((veio / total) * 100))
            texto.textContent = p < 100 ? `Baixando, ${p}%` : 'Instalando. Já abre de novo.'
            bt.style.setProperty('--p', p + '%')
          }
        })
      } catch {
        bt.disabled = false
        texto.textContent = 'Tentar de novo'
        toast('Não consegui baixar a atualização. Confira a internet.')
      }
    }
  }
  verAtualizacao()
  setInterval(verAtualizacao, 4 * 60 * 60 * 1000)

  $('#btEu').onclick = () => verPerfil(meuId)
  $('.eu').oncontextmenu = (e) => menu(e, [['pessoa', 'Ver meu perfil', () => verPerfil(meuId)], ['lapis', 'Editar perfil', () => ajustes('perfil')], ['copiar', 'Copiar meu usuário', () => copiar('@' + eu().usuario, 'Usuário copiado.')]])
  $('#btAjustes').onclick = () => ajustes('perfil')

  canal.sincronizar(com('amigo').map((p) => p.id))
  pintarLado()
  pintarCentro()
}

// ------------------------------------------------------------------ início
const espera = (texto) => (app.innerHTML = `<main class="abrindo">${logo}<p>${texto}</p></main>`)
async function iniciar() {
  if (!nuvem.temServidor) return espera('Esta versão foi gerada sem o endereço do servidor (VITE_CISCO_URL e VITE_CISCO_KEY).')
  espera('')
  const u = await nuvem.sessaoAtual().catch(() => null)
  if (!u) return telaConta(app, telaPrincipal)
  try {
    await telaPrincipal(u.id)
  } catch {
    // Abriu junto com o Windows antes de a internet subir
    espera('Sem conexão. Tentando de novo.')
    setTimeout(iniciar, 5000)
  }
}
iniciar()

const quieto = () => document.body.classList.toggle('quieto', !document.hasFocus())
addEventListener('blur', quieto)
addEventListener('focus', quieto)
quieto()
