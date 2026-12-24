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
import { aoResponderAviso, atalhosGlobais, mostrarJanela } from './nativo.js'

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
        <p class="sub">${criar ? 'Crie sua conta. É uma para cada um.' : 'Entre na sua conta.'}</p>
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
  let lista = await nuvem.perfis()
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
  const outros = () => lista.filter((p) => p.id !== meuId)
  const achar = (id) => lista.find((p) => p.id === id)
  const nomeDe = (id) => achar(id)?.nome ?? 'Alguém'

  app.innerHTML = `
    <div class="casa">
      <aside>
        <div class="marca">${logo}<b>Cisco Voice</b></div>
        <nav id="pessoas" aria-label="Pessoas"></nav>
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
    $('#pessoas').innerHTML =
      outros()
        .map((p) => `<button data-id="${esc(p.id)}" class="${p.id === escolhido ? 'aqui' : ''}">
          <span class="com-ponto">${avatar(p, { tamanho: 'p' })}<i class="ponto ${online.has(p.id) ? 'on' : ''}"></i></span>
          <span class="txt">${nomeEnfeitado(p)}<small>${esc(p.frase || (online.has(p.id) ? 'Online' : 'Offline'))}</small></span></button>`)
        .join('') || '<p class="dica">Ninguém por aqui ainda.</p>'
    $$('#pessoas button').forEach((b) => (b.onclick = () => {
      escolhido = b.dataset.id
      gravar('escolhido', escolhido)
      pintarLado()
      pintarCentro()
    }))
    $('#btEu').innerHTML = `${avatar(eu(), { tamanho: 'p' })}<span class="txt">${nomeEnfeitado(eu())}<small>${ligado ? 'Online' : 'Conectando'}</small></span>`
  }

  function pintarCentro() {
    if (sala) return
    const p = achar(escolhido) ?? outros()[0]
    if (!p || p.id === meuId) {
      $('#centro').innerHTML = `<div class="sozinho"><h2>Falta a outra pessoa</h2>
        <p>Quando ela instalar o Cisco Voice e criar a conta, aparece aqui para você ligar.</p>
        <button class="bt" id="meuPerfil">Montar meu perfil enquanto isso</button></div>`
      $('#meuPerfil').onclick = () => ajustes('perfil')
      return
    }
    escolhido = p.id
    $('#centro').innerHTML = `<div class="perfil-centro">${cartaoPerfil(p, {
      online: online.has(p.id),
      rodape: `<button class="bt cheio ligar" id="ligar">${svg('ligar')} Ligar</button>`,
    })}</div>`
    $('#ligar').onclick = () => {
      if (!ligado) return toast('Sem conexão com o servidor agora. Já estou tentando de novo.')
      ligacao.ligar(p.id)
    }
  }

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
          idCall: l.id,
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

  const canal = nuvem.canalGeral(meuId, {
    onOnline(s) {
      online = s
      // Conta nova que acabou de entrar: busca o perfil dela
      if ([...s].some((id) => !achar(id))) recarregar()
      pintarLado()
      pintarCentro()
    },
    onLigado(v) {
      if (v && !ligado) recarregar()
      ligado = v
      pintarLado()
    },
    onMsg(m) {
      if (m.tipo === 'perfil') return recarregar()
      ligacao.receber(m)
    },
  })

  async function recarregar() {
    lista = await nuvem.perfis().catch(() => lista)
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
        lista = lista.map((x) => (x.id === p.id ? p : x))
        pintarLado()
        canal.enviar({ tipo: 'perfil' })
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
  $('#btEu').onclick = () => ajustes('perfil')
  $('#btAjustes').onclick = () => ajustes('tema')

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
