import '@fontsource-variable/nunito'
import '@fontsource/pacifico'
import '@fontsource/press-start-2p'
import '@fontsource/bangers/latin-400.css'
import '@fontsource/caveat/latin-700.css'
import '@fontsource/orbitron/latin-700.css'
import '@fontsource/jetbrains-mono/latin-600.css'
import '@fontsource-variable/plus-jakarta-sans/wght.css'
import './style.css'
import './ferramentas.css'
import './conversa.css'
import './casa.css'
import './ligacao.css'
import './familiar.css'
import deitado from './gato/deitado.svg?raw'
import * as nuvem from './nuvem.js'
import { $, $$, esc, ler, gravar, svg, toast, logo } from './util.js'
import { aplicarTema, cartaoPerfil, avatar, efeito, placa, normalizarTema, estiloCapa, normalizarVisual, nomeEnfeitado } from './visual.js'
import { janela, menu, confirmar, copiar, semCaraDeNavegador } from './dialogos.js'
import { telaConta } from './conta.js'
import { criarLigacao } from './ligacao.js'
import { prepararRotas } from './rota.js'
import { abrirSala } from './sala.js'
import { abrirAjustes } from './ajustes.js'
import { telaInicio, telaConversas, vocesDois, meuTotal, dia, tempo } from './inicio.js'
import { abrirLoja } from './loja.js'
import * as cofre from './cofre.js'
import { perguntarAparelhos } from './seguranca.js'
import { abrirConversa, resumir } from './conversa.js'
import { abrirJogos, mostrarConvite, codigoOk } from './jogos.js'
import { lerAtalhos, nomeDoAtalho } from './teclas.js'
import { bip, plim } from './toque.js'
import { noApp, minimizar, maximizar, fecharJanela, aoResponderAviso, atalhosGlobais, mostrarJanela, procurarAtualizacao, mostrarRecado, fecharRecado, aliviarMemoria } from './nativo.js'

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
  if (!(await cofre.abrirCofre(meuId))) return foraDaConta()
  prepararRotas()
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
  let tela = 'inicio' // o que está no centro: 'inicio' | 'amigo' (a conversa) | 'perfil' | 'loja' | 'jogos'. No celular também 'amigos', a lista
  let escolhido = null // o amigo aberto, quando a tela é 'amigo' ou 'perfil'
  let jogos = null
  let numeros = null // estatísticas com cada amigo, do banco
  let anotando = 0
  let papos = {} // a última mensagem com cada amigo e quantas faltam ler, do banco
  let conversa = null // a que está aberta, no centro ou ao lado da ligação

  const eu = () => lista.find((p) => p.id === meuId)
  const com = (laco) => lista.filter((p) => p.laco === laco)
  const achar = (id) => lista.find((p) => p.id === id)
  const nomeDe = (id) => achar(id)?.nome ?? 'Alguém'

  app.innerHTML = `
    <div class="casa">
      <aside>
        <div class="marca-casa">${logo}<b>Cisco Voice</b></div>
        <div class="rumo">${[['inicio', 'casa', 'Início'], ['conversas', 'papo', 'Conversas'], ['amigos', 'pessoa', 'Amigos'], ['loja', 'loja', 'Loja'], ['jogos', 'jogo', 'Minigames', 'Jogos']].map(([k, i, n, curto]) => `<button data-tela="${k}">${svg(i)}<span>${n}</span>${curto ? `<span class="curto">${curto}</span>` : ''}</button>`).join('')}</div>
        <div class="lado">
        <header><h2>Amigos</h2><button class="ctl" id="btAdicionar" aria-label="Adicionar amigo" title="Adicionar amigo">${svg('mais')}</button></header>
        <nav id="pessoas" aria-label="Amigos"></nav>
        <div id="atualiza"></div>
        <span class="deitado" aria-hidden="true">${deitado}</span>
        <div class="eu"><span id="minhaPlaca"></span>
          <button id="btEu" title="Ver meu perfil"></button>
          <button class="ctl" id="btAjustes" aria-label="Configurações" title="Configurações">${svg('ajustes')}</button>
        </div>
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
    const novas = (p) => papos[p.id]?.novas ?? 0
    const amigo = (p) => `<button data-id="${esc(p.id)}" title="${esc(p.nome)}" class="amigo ${novas(p) ? 'com-novas' : ''} ${(tela === 'amigo' || tela === 'perfil') && p.id === escolhido ? 'aqui' : ''} ${online.has(p.id) ? '' : 'fora'} ${classe(p)}">${placa(p)}
      <span class="com-ponto">${avatar(p, { tamanho: 'm' })}<i class="ponto ${online.has(p.id) ? 'on' : ''}"></i></span>
      <span class="txt">${nomeEnfeitado(p)}<small>${esc(ligacao.atual?.com === p.id && ligacao.atual.fase === 'call' ? 'Em ligação com você' : novas(p) ? (sala?.transmitindo() ? 'Mensagem nova' : resumir(papos[p.id])) : p.frase || (online.has(p.id) ? 'Online' : 'Offline'))}</small></span>${novas(p) ? `<b class="novas-n" aria-label="${novas(p)} não lidas">${novas(p) > 99 ? '99+' : novas(p)}</b>` : ''}</button>`
    const grupo = (titulo, gente, linha) => (gente.length ? `<h3>${titulo}</h3>${gente.map(linha).join('')}` : '')
    const amigos = com('amigo')
    desenhar(nav,
      grupo('Querem ser seus amigos', com('recebido'), (p) => pedido(p, `
        <button class="ctl mini sim" data-aceita="${esc(p.id)}" aria-label="Aceitar ${esc(p.nome)}" title="Aceitar">${svg('certo')}</button>
        <button class="ctl mini" data-remove="${esc(p.id)}" aria-label="Recusar ${esc(p.nome)}" title="Recusar">${svg('fechar')}</button>`)) +
      grupo('Online', amigos.filter((p) => online.has(p.id)), amigo) +
      grupo('Offline', amigos.filter((p) => !online.has(p.id)), amigo) +
      grupo('Pedidos enviados', com('enviado'), (p) => pedido(p, `
        <button class="ctl mini" data-remove="${esc(p.id)}" aria-label="Cancelar pedido para ${esc(p.nome)}" title="Cancelar pedido">${svg('fechar')}</button>`)) +
      `<button class="dock-mais" data-adicionar aria-label="Adicionar amigo" title="Adicionar amigo">${svg('mais')}</button>`)
    conhecidos = new Set(lista.map((p) => p.id + p.laco))
    desenhar($('#btEu'), `<span class="com-ponto">${avatar(eu(), { tamanho: 'p' })}<i class="ponto ${ligado ? 'on' : ''}"></i></span><span class="txt">${nomeEnfeitado(eu())}<small>${ligado ? '@' + esc(eu().usuario) : 'Conectando'}</small></span>`)
    const minha = placa(eu())
    $('.eu').style.cssText = minha ? '--c1:var(--painel);--c2:var(--painel)' : estiloCapa(eu())
    $('.eu').classList.toggle('com-placa', !!minha)
    desenhar($('#minhaPlaca'), minha)
    $$('[data-tela]').forEach((b) => {
      b.classList.toggle('aqui', (b.dataset.tela === tela || (b.dataset.tela === 'conversas' && (tela === 'amigo' || tela === 'conversas'))) && !sala)
      b.disabled = !!sala && b.dataset.tela === 'inicio'
    })
    $('.casa').classList.toggle('lista', tela === 'amigos')
    $('[data-tela=amigos]').classList.toggle('tem', !!com('recebido').length || amigos.some(novas))
    sala?.papoNovo(novas(achar(ligacao.atual?.com) ?? {}))
    jogos?.amigos()
    if (!sala && ((tela === 'inicio' && $('#centro .inicio')) || tela === 'conversas')) pintarCentro() // o início mostra presença e mensagens novas
  }
  $('#pessoas').onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const { id, aceita, remove } = b.dataset
    if ('adicionar' in b.dataset) return adicionar()
    if (id && sala) return id === ligacao.atual?.com ? sala.abrirPapo() : verPerfil(id)
    if (id) return conversar(id)
    b.disabled = true
    amizade(() => (aceita ? nuvem.aceitarAmizade(aceita) : nuvem.removerAmizade(remove)))
  }
  $('#pessoas').oncontextmenu = (e) => {
    const b = e.target.closest('[data-id]')
    if (b) menuDoAmigo(e, achar(b.dataset.id))
  }

  function conversar(id) {
    escolhido = id
    ir('amigo')
  }
  function pagina(id) {
    if (sala) return verPerfil(id)
    escolhido = id
    ir('perfil')
  }

  function menuDoAmigo(e, p) {
    menu(e, [
      ...(sala || (tela === 'amigo' && escolhido === p.id) ? [] : [['papo', 'Conversar', () => conversar(p.id)]]),
      ...(ligacao.atual ? [] : [['ligar', 'Ligar', () => ligar(p.id)]]),
      ['pessoa', 'Ver perfil', () => pagina(p.id)],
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
      rodape: meu ? `${meuTotal(numeros)}<button class="bt cheio largo" data-editar>${svg('lapis')} Editar perfil</button>` : podeLigar ? `<button class="bt cheio largo" data-ligar>${svg('ligar')} Ligar</button>` : '',
    }) + `<button class="ctl fecha" aria-label="Fechar">${svg('fechar')}</button>`)
    $('.fecha', j.el).onclick = j.fechar
    if (meu) $('[data-editar]', j.el).onclick = () => (j.fechar(), ajustes('perfil'))
    if (podeLigar) $('[data-ligar]', j.el).onclick = () => (j.fechar(), ligar(id))
  }

  // Tiraram este aparelho da conta, pelo outro: apaga tudo daqui
  async function sairDaqui() {
    ligacao.encerrar()
    canal.sair()
    atalhosGlobais([])
    foraDaConta()
  }
  async function aparelhosMudaram() {
    await cofre.atualizarCofre().catch(() => {})
    if (cofre.tiraramDaConta()) return sairDaqui()
    perguntarAparelhos(meuId, aparelhosMudaram)
    conversa?.aparelhosMudaram()
    lerPapos()
  }
  // Dá para falar com essa pessoa em segurança? Se não, explica
  function semChave(id) {
    if (cofre.faltaAval().length) return 'Falta confirmar este aparelho. Abra uma conversa para ver o número.'
    if (cofre.aparelhosDe(id).length) return ''
    return `${nomeDe(id)} precisa abrir a versão nova do Cisco Voice uma vez.`
  }

  function ligar(id) {
    const falta = semChave(id)
    if (falta) return toast(falta, 7000)
    if (!ligado) return toast('Sem conexão com o servidor agora. Já estou tentando de novo.')
    ligacao.ligar(id)
  }
  async function desfazer(p) {
    if (await confirmar(`Desfazer a amizade com ${p.nome}?`, 'Vocês deixam de se ver e de se ligar. Dá para adicionar de novo depois.', 'Desfazer amizade')) amizade(() => nuvem.removerAmizade(p.id))
  }

  function pintarCentro() {
    if (sala) return
    const el = $('#centro')
    const p = (tela === 'amigo' || tela === 'perfil') && com('amigo').find((x) => x.id === escolhido)
    if ((tela === 'amigo' || tela === 'perfil') && !p) tela = 'inicio' // a amizade acabou com a conversa aberta
    if (tela === 'amigo') {
      if (conversa?.com === p.id) return conversa.repintar()
      fecharConversa()
      el.feito = 'conversa'
      conversa = abrirConversa(el, contexto(p.id, { ligar: () => ligar(p.id), voltar: () => ir('amigos') }))
      return
    }
    fecharConversa()
    if (tela !== 'jogos') jogos = null
    if (tela === 'loja' || tela === 'jogos') {
      if (el.feito === tela) return // já montada: quem cuida dela é o próprio arquivo
      el.feito = tela
      return tela === 'loja' ? loja(el) : minigames(el)
    }
    if (tela === 'conversas' && com('amigo').length) return pintarConversas(el)
    if ((tela === 'inicio' || tela === 'amigos') && com('amigo').length) return pintarInicio(el)
    if (!p) {
      const espera = com('recebido').length ? 'Você tem um pedido de amizade esperando na lista de amigos.' : com('enviado').length ? 'Pedido enviado. Quando a pessoa aceitar, ela aparece aqui para você ligar.' : 'Adicione alguém pelo nome de usuário, ou passe o seu para te adicionarem.'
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
        <button class="bt cheio grande" id="conversar">${svg('papo')} Conversar</button>
        <button class="bt grande" id="ligar">${svg('ligar')} Ligar</button>
        <button class="ctl" id="opcoes" aria-label="Mais opções" title="Mais opções"><svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></button>
      </div>
      <div class="sobre">
        ${p.frase ? `<p class="frase">${esc(p.frase)}</p>` : ''}
        ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
        ${vocesDois(p, numeros?.[p.id])}
        <dl><div><dt>Amigos desde</dt><dd>${dia(p.desde)}</dd></div>
        <div><dt>Última ligação</dt><dd>${ultima ? `${dia(ultima.fim)}, ${tempo(ultima.s)}` : 'Vocês ainda não se ligaram'}</dd></div></dl>
      </div></article>`)
    if (!mudou) return
    if (!mesmo) $('.pagina').classList.add('sobe')
    $('#ligar').onclick = () => ligar(p.id)
    $('#conversar').onclick = () => conversar(p.id)
    $('#verFoto').onclick = () => verPerfil(p.id)
    $('#opcoes').onclick = (e) => menuDoAmigo(e, p)
    $('.pagina').oncontextmenu = (e) => String(getSelection()) || menuDoAmigo(e, p)
  }

  // ---- conversas
  const contexto = (id, mais) => ({
    eu,
    amigo: () => achar(id),
    online: () => online.has(id),
    novas: () => papos[id]?.novas ?? 0,
    verPerfil: () => pagina(id),
    digitando: () => canal.enviar({ tipo: 'digitando', para: id }),
    mic: () => ler('mic', ''),
    aoLer(n) {
      if (!papos[id]?.novas) return
      papos[id].novas = 0
      nuvem.marcarLida(id, n)
      pintarLado()
    },
    ...mais,
  })
  function fecharConversa() {
    conversa?.fechar()
    conversa = null
  }
  async function lerPapos() {
    const l = await nuvem.conversas().catch(() => null)
    if (l) papos = Object.fromEntries(await Promise.all(Object.entries(l).map(async ([id, { m, novas }]) => [id, resumoDe(await cofre.abrirMensagem(m), novas)])))
    pintarLado()
  }
  const resumoDe = (m, novas) => ({ n: m.n, de: m.de, texto: m.fechada ? 'Mensagem criptografada' : m.texto, tipo: m.anexo?.tipo, criada: m.criada, novas })
  // Abrir leva um instante: em fila, para as mensagens não trocarem de ordem
  let abrindo = Promise.resolve()
  const chegouMensagem = (a) => (abrindo = abrindo.then(async () => mensagem(a.como === 'delete' ? a : { ...a, m: await cofre.abrirMensagem(a.m) })).catch(() => {}))
  function mensagem(aviso) {
    const { como, m } = aviso
    const com = m.de === meuId ? m.para : m.de
    if (!achar(com)) return
    if (como === 'insert') {
      const minha = m.de === meuId
      if (papos[com]?.n >= m.n) return
      const vendo = conversa?.com === com && conversa.olhando()
      papos[com] = resumoDe(m, minha ? 0 : (papos[com]?.novas ?? 0) + 1)
      if (conversa?.com === com) conversa.receber(aviso) // se a pessoa está olhando, já conta como lida
      if (!minha && !vendo) {
        plim()
        // transmitindo, quem assiste veria a mensagem na tela: aparece só de quem é
        const texto = sala?.transmitindo() ? 'Mensagem nova' : resumir(papos[com])
        if (!document.hasFocus()) mostrarRecado(nomeDe(com), normalizarVisual(achar(com).visual).cor1, texto)
        else if (sala || tela !== 'amigo' || conversa?.com !== com) toast(`${nomeDe(com)}: ${texto.slice(0, 90)}`)
        ultimoRecado = com
      }
      return pintarLado()
    }
    if (conversa?.com === com) conversa.receber(aviso)
    if (como === 'delete' || papos[com]?.n === m.n) lerPapos()
  }
  let ultimoRecado = null

  function pintarInicio(el) {
    const entrando = !el.feito
    if (!desenhar(el, telaInicio(eu(), com('amigo'), online, papos, resumir))) return
    if (entrando) el.firstElementChild.classList.add('sobe')
    el.firstElementChild.onclick = (e) => {
      const d = e.target.closest('button')?.dataset
      if (!d) return
      if (d.liga) ligar(d.liga)
      else if (d.ver) conversar(d.ver)
      else if (d.k) ir('loja', [d.tipo, d.k])
      else if (d.ir === 'adicionar') adicionar()
      else if (d.ir === 'perfil') ajustes('perfil')
      else if (d.ir) ir(d.ir)
    }
  }

  function pintarConversas(el) {
    const entrando = !el.feito
    if (!desenhar(el, telaConversas(eu(), com('amigo'), online, papos, resumir))) return
    if (entrando) el.firstElementChild.classList.add('sobe')
    el.firstElementChild.onclick = (e) => {
      const d = e.target.closest('button')?.dataset
      if (d?.ver) conversar(d.ver)
      else if (d?.ir === 'adicionar') adicionar()
    }
  }

  // Trocar o que está no centro. Na ligação o centro é dela: a loja e os jogos abrem por cima.
  function ir(para, item) {
    if (sala) {
      const j = janela('por-cima', `<div class="miolo-cima"></div><button class="ctl fecha" aria-label="Fechar">${svg('fechar')}</button>`, { aoFechar: () => (jogos = null) })
      $('.fecha', j.el).onclick = j.fechar
      return para === 'loja' ? loja($('.miolo-cima', j.el), item) : minigames($('.miolo-cima', j.el))
    }
    const c = $('#centro')
    if (tela !== para) c.quem = c.feito = null
    if (para !== 'amigo') fecharConversa()
    tela = para
    if (item) {
      loja(c, item)
      c.feito = 'loja'
    }
    pintarLado()
    pintarCentro()
  }
  $('.rumo').onclick = (e) => {
    const b = e.target.closest('[data-tela]')
    if (!b) return
    if (b.dataset.tela !== 'conversas') return ir(b.dataset.tela)
    // na ligação, Conversas abre o papo ao lado da call
    if (sala) return sala.abrirPapo()
    ir('conversas')
  }

  function loja(el, item) {
    const meuTema = () => normalizarTema(ler('tema', { base: 'cisco' }))
    abrirLoja(el, {
      perfil: eu,
      temaAtual: () => meuTema().base,
      // a pessoa montou alguma coisa em cima do tema pronto? Trocar apaga isso
      temaMexido() {
        const t = meuTema()
        const puro = normalizarTema({ base: t.base })
        return !!t.imagem || ['fundo', 'painel', 'destaque', 'padrao', 'fonte', 'raio'].some((k) => t[k] !== puro[k])
      },
      async salvarVisual(visual) {
        perfilSalvo(await nuvem.salvarPerfil(meuId, { visual }))
      },
      async usarTema(base) {
        const velha = meuTema().imagem
        const t = normalizarTema({ base })
        await nuvem.salvarTema(meuId, t)
        gravar('tema', t)
        aplicarTema(t)
        nuvem.apagarArquivo(velha)
      },
      editar: () => ajustes('perfil'),
    }, item)
  }

  // ---- minigames
  let semResposta = null
  function minigames(el) {
    jogos = abrirJogos(el, {
      amigos: () => com('amigo').filter((p) => online.has(p.id)),
      naCall: () => (ligacao.atual?.fase === 'call' ? ligacao.atual.com : null),
      convidar(id, codigo) {
        canal.enviar({ tipo: 'jogo', para: id, codigo })
        clearTimeout(semResposta)
        semResposta = setTimeout(() => toast(`O convite não chegou para ${nomeDe(id)}. Pode ser que falte atualizar o Cisco Voice lá.`, 7000), 4000)
      },
    })
  }
  function conviteDeJogo(m) {
    if (m.de === meuId || m.para !== meuId || !achar(m.de)) return
    if (m.tipo === 'jogo-ok') {
      clearTimeout(semResposta)
      return toast(`Convite entregue para ${nomeDe(m.de)}.`)
    }
    if (!codigoOk(m.codigo)) return
    canal.enviar({ tipo: 'jogo-ok', para: m.de })
    $('.convite', document)?.remove() // vale o último
    bip(true)
    mostrarConvite(achar(m.de), m.codigo)
  }

  // ---- números da dupla
  async function lerNumeros() {
    numeros = (await nuvem.estatisticas().catch(() => null)) ?? numeros
    pintarCentro()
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
  let retomar = null // o programa fechou no meio da ligação para se atualizar: volta para ela como estava
  // Alguém continua na ligação de onde eu saí (ou caí)
  function pintarVolta(l) {
    $('#volta')?.remove()
    if (!l || !achar(l.com)) return
    const p = achar(l.com)
    $('.casa').insertAdjacentHTML('beforeend', `<div id="volta" role="status">${avatar(p, { tamanho: 'p' })}<span><b>${esc(p.nome)}</b> continua na ligação</span><button class="bt cheio">Voltar</button></div>`)
    $('#volta .bt').onclick = () => {
      const falta = semChave(l.com)
      falta ? toast(falta, 7000) : ligacao.voltar()
    }
  }
  const ligacao = criarLigacao({
    eu: meuId,
    enviar: (m) => canal.enviar({ ...m, aparelho: cofre.meuAparelho() }),
    avisar: toast,
    nomeDe,
    aoOutroSair: () => sala?.outroSaiu(),
    aoPoderVoltar: pintarVolta,
    corDe: (id) => normalizarVisual(achar(id)?.visual).cor1,
    mudou(l) {
      if (l) prepararRotas()
      pintarChamada(l)
      const c = $('#centro')
      if (l?.fase === 'call' && !sala) {
        c.feito = null
        fecharConversa()
        inicio = Date.now()
        const quem = l.com
        const anotar = async () => {
          const n = sala?.numeros()
          if (n) await nuvem.anotarLigacao(l.id, quem, n)
        }
        anotando = setInterval(anotar, 120000) // se o PC desligar no meio, perde no máximo dois minutos
        aoAcabar = () => {
          clearInterval(anotando)
          gravar('ligacoes-' + quem, { fim: Date.now(), s: Math.round((Date.now() - inicio) / 1000) })
          anotar().then(() => setTimeout(lerNumeros, 1500)) // o outro lado anota ao mesmo tempo: espera para ler os dois
        }
        sala = abrirSala(c, {
          canalDaCall: `cv-call-${nuvem.par(meuId, l.com)}-${l.id}`,
          eu: eu(),
          outro: achar(l.com),
          aoSumir: ligacao.encerrar,
          mudoDeInicio: retomar?.mudo,
          surdoDeInicio: retomar?.surdo,
          aoOutroSair: () => ligacao.esperar(true),
          aoOutroVoltar: () => (ligacao.esperar(false), bip(true)),
          aoNaoVir: () => ligacao.caiu(),
          abrirPapo: (el, fecharPapo) => (conversa = abrirConversa(el, contexto(quem, { naCall: true, fecharPapo }))),
          fecharPapo: fecharConversa,
        })
      } else if (!l && sala) {
        // a tela da ligação sai de cena por cima da página que volta
        aoAcabar()
        fecharConversa()
        const fantasma = sala.fechar()
        sala = null
        c.quem = null
        $('.por-cima .fecha', document)?.click()
        pintarCentro()
        $('.casa').append(fantasma)
        setTimeout(() => fantasma.remove(), 380)
      }
      pintarLado()
      pintarAtualizar()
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
      if (voltou) {
        recarregar()
        conversa?.atualizar()
      }
      else pintarLado()
    },
    async onAmizades(m) {
      if (m.tipo === 'msg') return chegouMensagem(m)
      if (m.tipo === 'aparelhos') return aparelhosMudaram()
      if (m.tipo === 'lida') {
        if (papos[m.com]?.novas && papos[m.com].n <= m.ate) {
          papos[m.com].novas = 0
          pintarLado()
        }
        return
      }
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
      if (m.tipo === 'jogo' || m.tipo === 'jogo-ok') return conviteDeJogo(m)
      if (m.tipo === 'digitando') return m.de !== meuId && conversa?.com === m.de && conversa.digitando()
      if (m.tipo === 'esperando' && (m.para !== meuId || !cofre.confiavel(m.de, m.aparelho))) return
      if ((m.tipo === 'ligar' || m.tipo === 'aceitar') && m.de !== meuId && m.para === meuId && !cofre.confiavel(m.de, m.aparelho)) return ligacaoSemChave(m)
      ligacao.receber(m)
    },
  })
  // A ligação só começa entre aparelhos confirmados: senão a chave da conexão não teria como ser conferida
  let avisada = null
  async function ligacaoSemChave(m) {
    await cofre.atualizarCofre().catch(() => {})
    if (cofre.confiavel(m.de, m.aparelho)) return ligacao.receber(m)
    if (m.tipo === 'aceitar') ligacao.encerrar()
    if (avisada === m.id) return
    avisada = m.id
    toast(m.aparelho ? `${nomeDe(m.de)} está em um aparelho novo. Abra a conversa para confirmar.` : `${nomeDe(m.de)} está ligando, mas precisa atualizar o Cisco Voice.`, 9000)
  }

  async function recarregar() {
    lista = await nuvem.pessoas(meuId).catch(() => lista)
    await aparelhosMudaram() // pode ter entrado ou saído um aparelho enquanto estava sem internet
    const amigos = com('amigo').map((p) => p.id)
    if (ligacao.atual && !amigos.includes(ligacao.atual.com)) ligacao.encerrar()
    canal.sincronizar(amigos)
    pintarLado()
    pintarCentro()
    if (sala) conversa?.repintar()
  }

  // ---- atalhos do Windows e resposta da janelinha
  const acoes = { mic: () => sala?.alternarMic(nomeDoAtalho(lerAtalhos().mic)), som: () => sala?.alternarSom(nomeDoAtalho(lerAtalhos().som)), atender: () => (ligacao.atual?.fase === 'call' ? ligacao.encerrar() : ligacao.atender()) }
  for (const [id, qual] of Object.entries({ musTocar: 'tocar', musPular: 'pular', musVoltar: 'voltar', musCalar: 'calar' })) acoes[id] = () => sala?.comandoMusica(qual)
  async function ligarAtalhos() {
    const recusados = await atalhosGlobais(Object.entries(lerAtalhos()).map(([id, atalho]) => ({ id, atalho, acao: acoes[id] })))
    if (recusados.length) toast(`Outro programa já usa ${recusados.join(' e ')}. Troque o atalho nos ajustes.`, 8000)
  }
  ligarAtalhos()
  addEventListener('focus', fecharRecado)
  aoResponderAviso((r) => {
    if (r === 'abrir') {
      fecharRecado()
      mostrarJanela()
      if (!sala && ultimoRecado) return conversar(ultimoRecado)
      if (ultimoRecado === ligacao.atual?.com) sala?.abrirPapo()
      return
    }
    if (r === 'recusar') return ligacao.atual?.fase === 'tocando' && ligacao.encerrar()
    ligacao.atender()
    mostrarJanela()
  })

  // ---- ajustes
  function perfilSalvo(p) {
    lista = lista.map((x) => (x.id === p.id ? { ...p, laco: 'eu' } : x))
    pintarLado()
    canal.enviarATodos({ tipo: 'perfil' })
  }
  function ajustes(aba) {
    abrirAjustes(aba, {
      perfil: eu(),
      sala: () => sala,
      ligarAtalhos,
      verLoja: () => ir('loja'),
      aoSalvarPerfil(p) {
        perfilSalvo(p)
        if (tela === 'loja' && !sala) $('#centro').feito = null
        pintarCentro()
      },
      async sairDaConta() {
        sairDaqui() // recomeça limpo, sem nada da conta anterior na memória
      },
    })
  }
  // ---- versão nova: baixa em silêncio e oferece. Um clique troca de versão e volta para a ligação
  let atualizacao = null
  let baixada = null
  async function verAtualizacao() {
    atualizacao ??= await procurarAtualizacao().catch(() => null)
    if (!atualizacao || $('#btAtualizar')) return
    baixada ??= atualizacao.download().then(() => true, () => (baixada = null))
    await baixada
    if ($('#btAtualizar')) return
    $('#atualiza').innerHTML = `<button id="btAtualizar">${svg('baixar')}<span><b>Versão ${esc(atualizacao.version)} pronta</b><small></small></span></button>`
    $('#btAtualizar').onclick = atualizar
    pintarAtualizar()
  }
  function pintarAtualizar() {
    const texto = $('#btAtualizar small')
    if (texto && !$('#btAtualizar').disabled) texto.textContent = sala ? 'Um clique: fecha, atualiza e volta para a ligação' : 'Um clique e já abre atualizado'
  }
  async function atualizar() {
    const bt = $('#btAtualizar')
    const texto = $('small', bt)
    const l = ligacao.atual
    bt.disabled = true
    try {
      if (!(await baixada)) {
        texto.textContent = 'Baixando'
        await atualizacao.download()
        baixada = Promise.resolve(true)
      }
      texto.textContent = 'Trocando de versão'
      if (l?.fase === 'call') {
        gravar('retomar', { id: l.id, com: l.com, ate: Date.now() + 180000, ...sala.estado() })
        await sala.despedir()
      }
      await atualizacao.install() // no Windows o programa fecha aqui, e abre de novo na versão nova
    } catch {
      bt.disabled = false
      toast('Não consegui atualizar agora. Confira a internet e tente de novo.')
      pintarAtualizar()
      if (l?.fase === 'call' && ligacao.atual?.id === l.id) {
        ligacao.encerrar()
        voltarDaAtualizacao()
      }
    }
  }
  function voltarDaAtualizacao() {
    const r = ler('retomar', null)
    localStorage.removeItem('cv-retomar')
    if (!(r?.ate > Date.now()) || !achar(r.com) || semChave(r.com)) return
    retomar = r
    ligacao.voltar({ id: r.id, com: r.com })
    retomar = null
  }
  verAtualizacao()
  setInterval(verAtualizacao, 30 * 60 * 1000)

  $('#btEu').onclick = () => verPerfil(meuId)
  $('.eu').oncontextmenu = (e) => menu(e, [['pessoa', 'Ver meu perfil', () => verPerfil(meuId)], ['lapis', 'Editar perfil', () => ajustes('perfil')], ['copiar', 'Copiar meu usuário', () => copiar('@' + eu().usuario, 'Usuário copiado.')]])
  $('#btAjustes').onclick = () => ajustes('perfil')

  canal.sincronizar(com('amigo').map((p) => p.id))
  pintarLado()
  pintarCentro()
  voltarDaAtualizacao()
  lerNumeros()
  perguntarAparelhos(meuId, aparelhosMudaram)
  for (const x of lista) if (x.id !== meuId) nuvem.limparAnexosAbertos(meuId, x.id).catch(() => {})
}

async function foraDaConta() {
  await cofre.esquecerCofre()
  await nuvem.sairDaConta().catch(() => {})
  location.reload()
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

let folga
const quieto = () => {
  const longe = !document.hasFocus()
  document.body.classList.toggle('quieto', longe)
  // com o jogo na frente, devolve ao Windows a memória que não está em uso
  clearTimeout(folga)
  folga = setTimeout(aliviarMemoria, longe ? 5000 : 0, longe)
}
addEventListener('blur', quieto)
addEventListener('focus', quieto)
quieto()
