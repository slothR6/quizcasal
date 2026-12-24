import '@fontsource-variable/nunito'
import '@fontsource/pacifico'
import '@fontsource/press-start-2p'
import './style.css'
import * as nuvem from './nuvem.js'
import { $, $$, esc, ler, gravar, svg, toast } from './util.js'
import { aplicarTema, cartaoPerfil, avatar, normalizarVisual, nomeEnfeitado } from './visual.js'
import { criarLigacao } from './ligacao.js'
import { abrirSala } from './sala.js'
import { abrirAjustes } from './ajustes.js'
import { bip } from './toque.js'
import { aoResponderAviso, atalhosGlobais, mostrarJanela, procurarAtualizacao } from './nativo.js'

const app = $('#app')
aplicarTema(ler('tema', { base: 'noite' }))

const logo = `<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 9.5v5M8.100 6.5v11M12 3.5v17M15.900 6.5v11M19.800 9.5v5"/></svg>`

// ------------------------------------------------------------------ entrar e criar conta
function telaConta(modo = ler('jaEntrou', false) ? 'entrar' : 'criar') {
  const criar = modo === 'criar'
  app.innerHTML = `
    <main class="conta">
      <form id="f" novalidate>
        <div class="marca">${logo}<h1>Cisco Voice</h1></div>
        <p class="sub">${criar ? 'Crie sua conta. Seus amigos te acham pelo nome de usuário.' : 'Entre na sua conta.'}</p>
        ${criar ? `
        <label>Nome que aparece<input name="nome" maxlength="32" autocomplete="nickname"></label>
        <label>Nome de usuário<input name="usuario" maxlength="20" autocomplete="username" spellcheck="false" placeholder="letras, números, ponto ou _"></label>` : ''}
        <label>E-mail<input name="email" type="email" autocomplete="email"></label>
        <label>Senha<input name="senha" type="password" autocomplete="${criar ? 'new-password' : 'current-password'}"></label>
        <p class="erro" id="erro" role="alert"></p>
        <button class="bt cheio">${criar ? 'Criar conta' : 'Entrar'}</button>
        <button type="button" class="bt texto" id="troca">${criar ? 'Já tenho conta' : 'Criar uma conta'}</button>
      </form>
    </main>`
  $('#troca').onclick = () => telaConta(criar ? 'entrar' : 'criar')
  $('input').focus()
  $('#f').onsubmit = async (e) => {
    e.preventDefault()
    const f = e.target
    const v = (n) => f.elements[n]?.value.trim() ?? ''
    const erro = (t) => ($('#erro').textContent = t)
    if (criar && !v('nome')) return erro('Escreva o nome que vai aparecer.')
    const usuario = v('usuario').toLowerCase().replace(/^@/, '')
    if (criar && !/^[a-z0-9_.]{2,20}$/.test(usuario)) return erro('O nome de usuário precisa de 2 a 20 letras sem acento, números, ponto ou _.')
    if (!/^\S+@\S+\.\S+$/.test(v('email'))) return erro('Confira o e-mail.')
    if (f.elements.senha.value.length < 6) return erro('A senha precisa de pelo menos 6 caracteres.')
    const bt = $('.cheio', f)
    bt.disabled = true
    erro('')
    try {
      const dados = { email: v('email'), senha: f.elements.senha.value, nome: v('nome'), usuario }
      const u = criar ? await nuvem.criarConta(dados) : await nuvem.entrar(dados.email, dados.senha)
      gravar('jaEntrou', true)
      await telaPrincipal(u.id)
    } catch (err) {
      if ($('#erro')) erro(err.message)
      bt.disabled = false
    }
  }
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
  let escolhido = ler('escolhido', null)

  const eu = () => lista.find((p) => p.id === meuId)
  const com = (laco) => lista.filter((p) => p.laco === laco)
  const achar = (id) => lista.find((p) => p.id === id)
  const nomeDe = (id) => achar(id)?.nome ?? 'Alguém'

  app.innerHTML = `
    <div class="casa">
      <aside>
        <div class="marca">${logo}<b>Cisco Voice</b></div>
        <button class="bt" id="btAdicionar">${svg('mais')} Adicionar amigo</button>
        <nav id="pessoas" aria-label="Amigos"></nav>
        <div id="atualiza"></div>
        <div class="eu">
          <button id="btEu" title="Editar meu perfil"></button>
          <button class="ctl" id="btAjustes" aria-label="Ajustes" title="Ajustes">${svg('ajustes')}</button>
        </div>
      </aside>
      <main id="centro"></main>
    </div>
    <dialog id="chamada" aria-label="Ligação"></dialog>`

  // ---- desenho
  function pintarLado() {
    const recebidos = com('recebido')
    const enviados = com('enviado')
    const pedido = (p, botoes) => `<div class="pedido">${avatar(p, { tamanho: 'p' })}<span class="txt">${nomeEnfeitado(p)}<small>@${esc(p.usuario)}</small></span>${botoes}</div>`
    $('#pessoas').innerHTML =
      (recebidos.length ? `<h3>Querem ser seus amigos</h3>${recebidos.map((p) => pedido(p, `
          <button class="ctl mini sim" data-aceita="${esc(p.id)}" aria-label="Aceitar ${esc(p.nome)}" title="Aceitar">${svg('certo')}</button>
          <button class="ctl mini" data-remove="${esc(p.id)}" aria-label="Recusar ${esc(p.nome)}" title="Recusar">${svg('fechar')}</button>`)).join('')}` : '') +
      (com('amigo').length ? '<h3>Amigos</h3>' : '') +
      com('amigo')
        .map((p) => `<button data-id="${esc(p.id)}" class="${p.id === escolhido ? 'aqui' : ''}">
          <span class="com-ponto">${avatar(p, { tamanho: 'p' })}<i class="ponto ${online.has(p.id) ? 'on' : ''}"></i></span>
          <span class="txt">${nomeEnfeitado(p)}<small>${esc(p.frase || (online.has(p.id) ? 'Online' : 'Offline'))}</small></span></button>`)
        .join('') +
      (enviados.length ? `<h3>Pedidos enviados</h3>${enviados.map((p) => pedido(p, `
          <button class="ctl mini" data-remove="${esc(p.id)}" aria-label="Cancelar pedido para ${esc(p.nome)}" title="Cancelar pedido">${svg('fechar')}</button>`)).join('')}` : '')
    $$('[data-id]', $('#pessoas')).forEach((b) => (b.onclick = () => {
      escolhido = b.dataset.id
      gravar('escolhido', escolhido)
      pintarLado()
      pintarCentro()
    }))
    const mudar = (sel, chave, f) => $$(sel, $('#pessoas')).forEach((b) => (b.onclick = () => {
      b.disabled = true
      if (f === nuvem.aceitarAmizade) escolhido = b.dataset[chave]
      amizade(() => f(b.dataset[chave]))
    }))
    mudar('[data-aceita]', 'aceita', nuvem.aceitarAmizade)
    mudar('[data-remove]', 'remove', nuvem.removerAmizade)
    $('#btEu').innerHTML = `${avatar(eu(), { tamanho: 'p' })}<span class="txt">${nomeEnfeitado(eu())}<small>${ligado ? '@' + esc(eu().usuario) : 'Conectando'}</small></span>`
  }

  function pintarCentro() {
    if (sala) return
    const p = com('amigo').find((x) => x.id === escolhido) ?? com('amigo')[0]
    if (!p) {
      const espera = com('recebido').length ? 'Você tem um pedido de amizade esperando ali do lado.' : com('enviado').length ? 'Pedido enviado. Quando a pessoa aceitar, ela aparece aqui para você ligar.' : 'Adicione alguém pelo nome de usuário, ou passe o seu para te adicionarem.'
      $('#centro').innerHTML = `<div class="sozinho"><h2>Sua lista de amigos está vazia</h2>
        <p>${espera}</p>
        <p class="meu-arroba">Seu usuário é <b>@${esc(eu().usuario)}</b></p>
        <div class="linha"><button class="bt cheio" id="add2">Adicionar amigo</button><button class="bt" id="meuPerfil">Montar meu perfil</button></div></div>`
      $('#add2').onclick = adicionar
      $('#meuPerfil').onclick = () => ajustes('perfil')
      return
    }
    escolhido = p.id
    $('#centro').innerHTML = `<div class="perfil-centro">${cartaoPerfil(p, {
      online: online.has(p.id),
      rodape: `<button class="bt cheio ligar" id="ligar">${svg('ligar')} Ligar</button><button class="bt texto" id="desfazer">Desfazer amizade</button>`,
    })}</div>`
    $('#ligar').onclick = () => {
      if (!ligado) return toast('Sem conexão com o servidor agora. Já estou tentando de novo.')
      ligacao.ligar(p.id)
    }
    $('#desfazer').onclick = () => {
      if (confirm(`Desfazer a amizade com ${p.nome}? Vocês deixam de se ver e de se ligar.`)) amizade(() => nuvem.removerAmizade(p.id))
    }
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
    const d = document.createElement('dialog')
    d.className = 'adicionar'
    d.innerHTML = `<form novalidate>
      <h2>Adicionar amigo</h2>
      <label>Nome de usuário da pessoa<input name="quem" maxlength="21" spellcheck="false" autocomplete="off" placeholder="@usuario"></label>
      <p class="erro" role="alert"></p>
      <div class="linha"><button class="bt cheio">Enviar pedido</button><button type="button" class="bt texto" id="nada">Fechar</button></div>
      <p class="dica">O seu é <b>@${esc(eu().usuario)}</b>. <button type="button" class="copia" id="copia">Copiar</button></p>
    </form>`
    document.body.append(d)
    d.onclose = () => d.remove()
    $('#nada', d).onclick = () => d.close()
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
          d.close()
          toast(r === 'amigos' ? `Você e ${nome} agora são amigos.` : `Pedido enviado para ${nome}.`)
          recarregar()
        }
      } catch (err) {
        erro(err.message)
      }
      bt.disabled = false
    }
    d.showModal()
  }
  $('#btAdicionar').onclick = adicionar

  function pintarChamada(l) {
    const el = $('#chamada')
    if (!l || l.fase === 'call') {
      el.close()
      return (el.innerHTML = '')
    }
    const p = achar(l.com)
    const tocando = l.fase === 'tocando'
    el.innerHTML = `<div class="toque">
      ${avatar(p, { tamanho: 'x' })}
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
      if (l?.fase === 'call' && !sala) {
        sala = abrirSala($('#centro'), {
          canalDaCall: `cv-call-${nuvem.par(meuId, l.com)}-${l.id}`,
          eu: eu(),
          outro: achar(l.com),
          aoSumir: ligacao.encerrar,
          aoDesligar: () => ligacao.caiu('desligou'),
          aoCair: () => ligacao.caiu(),
        })
      } else if (!l && sala) {
        sala.fechar()
        sala = null
        pintarCentro()
      }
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
    $('#atualiza').innerHTML = `<button class="bt cheio" id="btAtualizar">Atualizar para a ${esc(atualizacao.version)}</button>`
    $('#btAtualizar').onclick = async (e) => {
      if (ligacao.atual) return toast('Termine a ligação antes de atualizar.')
      e.target.disabled = true
      e.target.textContent = 'Baixando'
      try {
        await atualizacao.downloadAndInstall()
      } catch {
        e.target.disabled = false
        e.target.textContent = 'Tentar atualizar de novo'
        toast('Não consegui baixar a atualização. Confira a internet.')
      }
    }
  }
  verAtualizacao()
  setInterval(verAtualizacao, 4 * 60 * 60 * 1000)

  $('#btEu').onclick = () => ajustes('perfil')
  $('#btAjustes').onclick = () => ajustes('tema')

  canal.sincronizar(com('amigo').map((p) => p.id))
  pintarLado()
  pintarCentro()
}

// ------------------------------------------------------------------ início
async function iniciar() {
  if (!nuvem.temServidor) {
    app.innerHTML = '<main class="conta"><p>Esta versão foi gerada sem o endereço do servidor (VITE_CISCO_URL e VITE_CISCO_KEY).</p></main>'
    return
  }
  const u = await nuvem.sessaoAtual().catch(() => null)
  if (!u) return telaConta()
  try {
    await telaPrincipal(u.id)
  } catch {
    // Abriu junto com o Windows antes de a internet subir
    app.innerHTML = `<main class="conta"><div class="marca">${logo}<h1>Cisco Voice</h1></div><p class="sub">Sem conexão. Tentando de novo.</p></main>`
    setTimeout(iniciar, 5000)
  }
}
iniciar()

const quieto = () => document.body.classList.toggle('quieto', !document.hasFocus())
addEventListener('blur', quieto)
addEventListener('focus', quieto)
quieto()
