// A conversa com um amigo: mensagens, anexos, voz, busca e fixadas.
// A mesma tela serve no centro do programa e ao lado da ligação.
import * as nuvem from './nuvem.js'
import { $, $$, esc, svg, toast } from './util.js'
import { avatar, nomeEnfeitado, prepararImagem } from './visual.js'
import { janela, menu, confirmar, copiar } from './dialogos.js'
import { abrirSite } from './nativo.js'
import { dia } from './inicio.js'
import { criarGravador, criarVoz, relogio } from './voz.js'

const IMAGEM = /^image\/(png|jpeg|webp|gif)$/
const VIDEO = /^video\/(mp4|webm|quicktime)$/
const toque = matchMedia('(hover: none)')
const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1)
export const tamanho = (b) => (b < 1024 * 1024 ? Math.max(1, Math.round(b / 1024)) + ' KB' : (b / 1048576).toFixed(1).replace('.', ',') + ' MB')
export const resumir = ({ texto, tipo }) => texto || (!tipo ? '' : tipo.startsWith('image/') ? 'Foto' : tipo.startsWith('video/') ? 'Vídeo' : tipo.startsWith('audio/') ? 'Mensagem de voz' : 'Arquivo')
const doAnexo = (m) => resumir({ texto: m.texto, tipo: m.anexo?.tipo })

// Texto com links clicáveis. Cada pedaço é escapado separado: nada do que vem do outro vira HTML.
const formatar = (t) =>
  t.split(/(https?:\/\/[^\s<>"']+)/).map((x, i) => {
    if (i % 2 === 0) return esc(x)
    const fim = /[.,;:!?)\]]*$/.exec(x)[0]
    const url = x.slice(0, x.length - fim.length)
    return `<a href="${esc(url)}">${esc(url)}</a>${esc(fim)}`
  }).join('')
const soEmoji = (t) => t.length <= 24 && /^(\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|\u200d|\ufe0f|\s)+$/u.test(t)

// Uma letra vira uma letra, para as posições continuarem batendo
const semAcento = (t) => t.toLowerCase().replace(/[áàâãä]/g, 'a').replace(/[éèêë]/g, 'e').replace(/[íìîï]/g, 'i').replace(/[óòôõö]/g, 'o').replace(/[úùûü]/g, 'u').replace(/ç/g, 'c').replace(/ñ/g, 'n')
function destacar(t, busca) {
  const i = busca ? semAcento(t).indexOf(semAcento(busca)) : -1
  if (i < 0) return esc(t.slice(0, 160))
  const de = Math.max(0, i - 40)
  return `${de ? '…' : ''}${esc(t.slice(de, i))}<mark>${esc(t.slice(i, i + busca.length))}</mark>${esc(t.slice(i + busca.length, i + 110))}`
}

const rascunhos = new Map() // amigo -> texto que ficou sem enviar

export function abrirConversa(el, ctx) {
  const eu = ctx.eu().id
  const com = ctx.amigo().id
  const quem = (id) => (id === eu ? ctx.eu() : ctx.amigo())
  let msgs = []
  const citadas = new Map() // mensagens respondidas que não estão na lista carregada
  let haAntes = false
  let haDepois = false
  let buscando = false // carregando um pedaço da lista
  let primeiraNova = 0
  let responde = null
  let editando = null
  let fila = [] // anexos escolhidos, ainda não enviados: { arquivo, url }
  let gravador = null
  let painel = null // 'busca' | 'fixadas'
  let fechada = false
  let digitou = 0
  let sumir = null

  el.innerHTML = `<section class="conversa ${ctx.naCall ? 'na-call' : ''}" aria-label="Conversa">
    <header class="msg-topo"></header>
    <div class="msg-meio">
      <div class="msg-rola" tabindex="-1"><div class="msg-lista"></div></div>
      <button class="msg-fim" hidden>${svg('abaixo')}<span></span></button>
      <div class="msg-solte" hidden><b>Solte para anexar</b></div>
    </div>
    <div class="msg-escreve">
      <p class="msg-digita" aria-live="polite"></p>
      <div class="msg-sobre" hidden></div>
      <div class="msg-fila" hidden></div>
      <form>
        <button type="button" class="ctl" data-anexar aria-label="Anexar foto, vídeo ou arquivo" title="Anexar foto, vídeo ou arquivo">${svg('mais2')}</button>
        <textarea rows="1" maxlength="4000" aria-label="Mensagem" placeholder="Conversar com ${esc(ctx.amigo().nome)}"></textarea>
        <button type="button" class="ctl" data-gravar aria-label="Gravar mensagem de voz" title="Gravar mensagem de voz">${svg('mic')}</button>
        <button class="ctl ligado" data-mandar aria-label="Enviar" title="Enviar" hidden>${svg('mandar')}</button>
      </form>
      <div class="msg-grava" hidden></div>
    </div>
    <aside class="msg-painel" hidden></aside>
  </section>`
  const raiz = el.firstElementChild
  const rola = $('.msg-rola', el)
  const lista = $('.msg-lista', el)
  const campo = $('textarea', el)

  // ---------------------------------------------------------------- topo
  function pintarTopo() {
    const p = ctx.amigo()
    if (!p || fechada) return
    const html = `${ctx.voltar ? `<button class="ctl so-cel" data-voltar aria-label="Voltar para os amigos">${svg('esquerda')}</button>` : ''}
      <button class="msg-quem" data-perfil title="Ver perfil">
      <span class="com-ponto">${avatar(p, { tamanho: 'p' })}<i class="ponto ${ctx.online() ? 'on' : ''}"></i></span>
      <span class="txt">${nomeEnfeitado(p)}<small>${ctx.online() ? 'Online' : 'Offline'}</small></span></button>
      ${ctx.ligar ? `<button class="bt cheio" id="ligar" aria-label="Ligar">${svg('ligar')}<span>Ligar</span></button>` : ''}
      <button class="ctl ${painel === 'busca' ? 'ligado' : ''}" data-painel="busca" aria-label="Buscar na conversa" title="Buscar na conversa">${svg('lupa')}</button>
      <button class="ctl ${painel === 'fixadas' ? 'ligado' : ''}" data-painel="fixadas" aria-label="Mensagens fixadas" title="Mensagens fixadas">${svg('fixar')}</button>
      ${ctx.fecharPapo ? `<button class="ctl" data-fechar aria-label="Fechar conversa" title="Fechar conversa">${svg('fechar')}</button>` : ''}`
    const topo = $('.msg-topo', el)
    if (topo.feito === html) return
    topo.innerHTML = topo.feito = html
  }
  $('.msg-topo', el).onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.id === 'ligar') ctx.ligar()
    else if ('perfil' in b.dataset) ctx.verPerfil()
    else if ('voltar' in b.dataset) ctx.voltar()
    else if ('fechar' in b.dataset) ctx.fecharPapo()
    else abrirPainel(painel === b.dataset.painel ? null : b.dataset.painel)
  }

  // ---------------------------------------------------------------- lista
  function corpoAnexo(m) {
    const a = m.anexo
    if (!a) return ''
    if (a.onda) return '<div class="msg-voz"></div>'
    const medida = a.l && a.a ? `style="aspect-ratio:${+a.l}/${+a.a};width:min(100%, ${Math.round(Math.min(420, +a.l, (340 * a.l) / a.a))}px)"` : ''
    if (IMAGEM.test(a.tipo)) return `<button class="msg-foto" ${medida} data-foto aria-label="Abrir foto ${esc(a.nome)}"><img alt="${esc(a.nome)}"></button>`
    if (VIDEO.test(a.tipo)) return `<video class="msg-video" ${medida} controls playsinline preload="metadata"></video>`
    if (/^audio\//.test(a.tipo)) return `<div class="msg-arq">${svg('nota')}<span class="txt"><b>${esc(a.nome)}</b><audio controls preload="none"></audio></span></div>`
    return `<div class="msg-arq">${svg('arquivo')}<span class="txt"><b>${esc(a.nome)}</b><small>${tamanho(a.tam)}</small></span><button class="ctl" data-baixar aria-label="Baixar ${esc(a.nome)}" title="Baixar">${svg('baixar')}</button></div>`
  }
  function corpo(m, antes) {
    const d = new Date(m.criada)
    const outroDia = !antes || new Date(antes.criada).toDateString() !== d.toDateString()
    const cab = outroDia || antes.de !== m.de || d - new Date(antes.criada) > 6e5 || m.responde || m.n === primeiraNova
    const original = m.responde && (msgs.find((x) => x.id === m.responde) ?? citadas.get(m.responde))
    return `${outroDia ? `<div class="msg-dia"><span>${maiuscula(dia(d))}</span></div>` : ''}${m.n === primeiraNova ? '<div class="msg-dia novas"><span>Novas</span></div>' : ''}
    <article class="msg ${cab ? 'cab' : ''} ${m.fixada ? 'fixa' : ''} ${m.estado ?? ''}">
      ${cab ? `<span class="msg-av">${avatar(quem(m.de), { tamanho: 'p' })}</span>` : `<time class="msg-av">${hora(d)}</time>`}
      <div class="msg-corpo">
        ${m.responde ? `<button class="msg-cita" data-ir="${esc(m.responde)}">${svg('responder')}${original ? `<b>${esc(quem(original.de).nome)}</b><span>${esc(doAnexo(original).slice(0, 120))}</span>` : '<span>Mensagem mais antiga</span>'}</button>` : ''}
        ${cab ? `<div class="msg-nome">${nomeEnfeitado(quem(m.de))}<time>${hora(d)}</time></div>` : ''}
        ${m.texto ? `<p class="msg-texto ${soEmoji(m.texto) ? 'grande' : ''}">${formatar(m.texto)}${m.editada ? ' <small>(editada)</small>' : ''}</p>` : ''}
        ${corpoAnexo(m)}
        ${m.estado === 'indo' && m.anexo ? '<progress max="1" value="0"></progress>' : ''}
        ${m.estado === 'falhou' ? `<p class="msg-erro">${esc(m.erro)} <button data-denovo>Tentar de novo</button> <button data-desiste>Descartar</button></p>` : ''}
      </div>
      ${m.fixada ? `<span class="msg-pino" title="Fixada">${svg('fixar')}</span>` : ''}
      ${m.estado ? '' : `<div class="msg-acoes"><button data-a="responder" aria-label="Responder" title="Responder">${svg('responder')}</button><button data-a="fixar" aria-label="${m.fixada ? 'Desafixar' : 'Fixar'}" title="${m.fixada ? 'Desafixar' : 'Fixar'}">${svg('fixar')}</button>${m.de === eu ? `${m.texto ? `<button data-a="editar" aria-label="Editar" title="Editar">${svg('lapis')}</button>` : ''}<button data-a="apagar" aria-label="Apagar" title="Apagar">${svg('lixo')}</button>` : ''}</div>`}
    </article>`
  }

  // Liga o arquivo ao que já está na tela, sem travar o desenho da lista
  async function preencher(no, m) {
    if (!m.anexo) return
    const url = m.local ?? (await nuvem.urlAnexo(m.anexo.caminho).catch(() => null))
    if (fechada || !url) return
    if (m.anexo.onda) return criarVoz($('.msg-voz', no), url, m.anexo)
    const alvo = $('.msg-foto img, .msg-video, audio', no)
    if (alvo) alvo.src = url
  }

  // Só troca o que mudou: um áudio tocando ou um vídeo no meio não recomeça quando chega mensagem
  function pintar() {
    if (fechada) return
    const estava = noFim()
    const nos = new Map([...lista.children].map((n) => [n.dataset.id, n]))
    const ficam = new Set(msgs.map((m) => m.id))
    // tirar antes: mudar de lugar um vídeo que está tocando faz ele parar
    nos.forEach((n, id) => ficam.has(id) || n.remove())
    let depois = lista.firstElementChild
    msgs.forEach((m, i) => {
      const html = corpo(m, msgs[i - 1])
      let no = nos.get(m.id)
      if (!no) {
        no = document.createElement('div')
        no.dataset.id = m.id
      }
      if (no.feito !== html) {
        no.innerHTML = no.feito = html
        preencher(no, m)
      }
      if (no === depois) depois = depois.nextElementSibling
      else lista.insertBefore(no, depois)
    })
    raiz.classList.toggle('vazia', !msgs.length && !buscando)
    if (!msgs.length && !buscando) lista.innerHTML = `<div class="msg-vazio">${avatar(ctx.amigo(), { tamanho: 'g' })}<h2>${nomeEnfeitado(ctx.amigo())}</h2><p>Aqui começa a conversa de vocês. Só vocês dois leem o que ficar aqui.</p></div>`
    if (estava && !haDepois) irAoFim()
    pintarFim()
  }
  const noFim = () => rola.scrollHeight - rola.scrollTop - rola.clientHeight < 90
  const irAoFim = () => (rola.scrollTop = rola.scrollHeight)
  let perdidas = 0
  function pintarFim() {
    const b = $('.msg-fim', el)
    b.hidden = !haDepois && (noFim() || rola.scrollHeight - rola.scrollTop - rola.clientHeight < rola.clientHeight)
    if (noFim() && !haDepois) perdidas = 0
    $('span', b).textContent = perdidas ? (perdidas === 1 ? '1 mensagem nova' : `${perdidas} mensagens novas`) : ''
  }
  $('.msg-fim', el).onclick = async () => {
    if (haDepois) await carregar()
    irAoFim()
    ler()
  }

  async function buscarCitadas() {
    const faltam = [...new Set(msgs.map((m) => m.responde).filter((id) => id && !citadas.has(id) && !msgs.some((m) => m.id === id)))]
    if (!faltam.length) return
    for (const m of await nuvem.mensagens(eu, com, { ids: faltam, quantas: faltam.length }).catch(() => [])) citadas.set(m.id, m)
    pintar()
  }
  const juntar = (novas) => {
    const porId = new Map(msgs.map((m) => [m.id, m]))
    for (const m of novas) porId.set(m.id, { ...m, local: porId.get(m.id)?.local })
    // as que ainda estão indo não têm n: ficam no fim, na ordem em que foram escritas
    msgs = [...porId.values()].sort((a, b) => (a.n ?? Infinity) - (b.n ?? Infinity) || a.em - b.em)
  }

  // As últimas mensagens, ou as que ficam em volta de uma (busca, fixada, resposta)
  async function carregar(em) {
    buscando = true
    const indo = msgs.filter((m) => m.estado)
    try {
      if (em) {
        const [a, d] = await Promise.all([nuvem.mensagens(eu, com, { antes: em + 1, quantas: 25 }), nuvem.mensagens(eu, com, { depois: em, quantas: 25 })])
        msgs = [...a, ...d]
        haAntes = a.length === 25
        haDepois = d.length === 25
      } else {
        const l = await nuvem.mensagens(eu, com)
        msgs = l
        haAntes = l.length === 40
        haDepois = false
      }
      if (!haDepois) msgs.push(...indo.filter((m) => !msgs.some((x) => x.id === m.id)))
    } catch (e) {
      toast(e.message)
    }
    buscando = false
    pintar()
    buscarCitadas()
  }
  async function mais(paraTras) {
    if (buscando || !(paraTras ? haAntes : haDepois)) return
    buscando = true
    const comN = msgs.filter((m) => m.n)
    try {
      const l = await nuvem.mensagens(eu, com, paraTras ? { antes: comN[0].n } : { depois: comN.at(-1).n })
      const [altura, topo] = [rola.scrollHeight, rola.scrollTop]
      juntar(l)
      if (paraTras) haAntes = l.length === 40
      else haDepois = l.length === 40
      pintar()
      if (paraTras) rola.scrollTop = topo + rola.scrollHeight - altura // continua olhando para a mesma mensagem
      buscarCitadas()
    } catch {}
    buscando = false
  }
  rola.onscroll = () => {
    if (rola.scrollTop < 300) mais(true)
    if (noFim()) {
      mais(false)
      ler()
    }
    pintarFim()
  }

  async function irPara(id) {
    if (!lista.querySelector(`[data-id="${CSS.escape(id)}"]`)) {
      const [m] = await nuvem.mensagens(eu, com, { ids: [id] }).catch(() => [])
      if (!m) return toast('Essa mensagem foi apagada.')
      await carregar(m.n)
    }
    const no = lista.querySelector(`[data-id="${CSS.escape(id)}"]`)
    if (!no) return
    no.scrollIntoView({ block: 'center' })
    no.classList.remove('achada')
    void no.offsetWidth
    no.classList.add('achada')
    if (raiz.clientWidth < 620) abrirPainel(null)
  }

  // Só conta como lida se a pessoa está mesmo olhando
  let lidaAte = 0
  function ler() {
    const u = msgs.findLast((m) => m.n)
    if (fechada || !u || haDepois || !document.hasFocus() || document.hidden || !noFim() || u.n <= lidaAte) return
    lidaAte = u.n
    ctx.aoLer(u.n)
  }

  // ---------------------------------------------------------------- ações numa mensagem
  const acoes = {
    responder(m) {
      editando = null
      responde = m
      pintarSobre()
      campo.focus()
    },
    copiar: (m) => copiar(m.texto, 'Texto copiado.'),
    async fixar(m) {
      await nuvem.fixarMensagem({ p_id: m.id, p_sim: !m.fixada })
      toast(m.fixada ? 'Mensagem solta.' : 'Mensagem fixada para vocês dois.')
    },
    editar(m) {
      responde = null
      editando = m
      campo.value = m.texto
      pintarSobre()
      crescer()
      campo.focus()
    },
    async baixar(m) {
      const url = await nuvem.urlAnexo(m.anexo.caminho)
      if (url) abrirSite(`${url}&download=${encodeURIComponent(m.anexo.nome)}`)
    },
    async apagar(m) {
      if (!(await confirmar('Apagar esta mensagem?', 'Ela some para vocês dois, e não dá para desfazer.', 'Apagar'))) return
      await nuvem.apagarMensagem({ p_id: m.id })
      if (m.anexo) nuvem.apagarAnexo(m.anexo.caminho)
      tirar(m.id)
    },
  }
  const fazer = (a, m) => Promise.resolve(acoes[a](m)).catch((e) => toast(e.message))
  const daqui = (alvo) => msgs.find((m) => m.id === alvo.closest('[data-id]')?.dataset.id)
  function tirar(id) {
    msgs = msgs.filter((m) => m.id !== id)
    citadas.delete(id)
    for (const m of msgs) if (m.responde === id) m.responde = null // o banco faz o mesmo
    if (responde?.id === id || editando?.id === id) soltarSobre()
    pintar()
  }
  function menuDe(e, m) {
    if (!m || m.estado) return
    menu(e, [
      ['responder', 'Responder', () => fazer('responder', m)],
      ...(m.texto ? [['copiar', 'Copiar texto', () => fazer('copiar', m)]] : []),
      ['fixar', m.fixada ? 'Desafixar' : 'Fixar', () => fazer('fixar', m)],
      ...(m.anexo ? [['baixar', 'Baixar', () => fazer('baixar', m)]] : []),
      ...(m.de === eu ? [...(m.texto ? [['lapis', 'Editar', () => fazer('editar', m)]] : []), null, ['lixo', 'Apagar', () => fazer('apagar', m), 'perigo']] : []),
    ])
  }
  lista.oncontextmenu = (e) => (toque.matches ? (e.preventDefault(), e.stopPropagation()) : String(getSelection()) || menuDe(e, daqui(e.target)))
  // No celular: segurar o dedo. O iPhone não avisa com contextmenu, então conta o tempo aqui.
  // O menu abre ao soltar: aberto antes, o próprio dedo saindo da tela o fecharia.
  let segura = null
  let segurado = null
  const soltarDedo = () => {
    clearTimeout(segura)
    segurado?.no.classList.remove('segurada')
    segurado = null
  }
  lista.addEventListener('touchstart', (e) => {
    soltarDedo()
    const m = daqui(e.target)
    if (!m || m.estado || e.touches.length > 1 || e.target.closest('video, audio, .msg-voz')) return
    const no = e.target.closest('[data-id]')
    const { clientX, clientY } = e.touches[0]
    segura = setTimeout(() => {
      segurado = { m, no, clientX, clientY }
      no.classList.add('segurada')
      navigator.vibrate?.(12)
    }, 420)
  }, { passive: true })
  lista.addEventListener('touchend', (e) => {
    const s = segurado
    soltarDedo()
    if (!s) return
    e.preventDefault() // sem o clique que viria depois
    menuDe({ preventDefault() {}, stopPropagation() {}, clientX: s.clientX, clientY: s.clientY }, s.m)
  })
  for (const t of ['touchmove', 'touchcancel']) lista.addEventListener(t, soltarDedo, { passive: true })

  lista.onclick = (e) => {
    const link = e.target.closest('a')
    if (link) {
      e.preventDefault()
      return abrirSite(link.href)
    }
    const b = e.target.closest('button')
    const m = b && daqui(b)
    if (!m) return
    if (b.dataset.a) fazer(b.dataset.a, m)
    else if (b.dataset.ir) irPara(b.dataset.ir)
    else if ('foto' in b.dataset) verFoto(m)
    else if ('baixar' in b.dataset) fazer('baixar', m)
    else if ('denovo' in b.dataset) mandar(m)
    else if ('desiste' in b.dataset) tirar(m.id)
  }
  function verFoto(m) {
    const src = $(`[data-id="${m.id}"] .msg-foto img`, lista).src
    const j = janela('msg-ver', `<img src="${esc(src)}" alt="${esc(m.anexo.nome)}"><div class="botoes">${m.estado ? '' : `<button class="ctl" data-b aria-label="Baixar" title="Baixar">${svg('baixar')}</button>`}<button class="ctl" data-f aria-label="Fechar" title="Fechar">${svg('fechar')}</button></div>`)
    j.el.onclick = (e) => (e.target.closest('[data-b]') ? fazer('baixar', m) : j.fechar())
  }

  // ---------------------------------------------------------------- escrever
  function pintarSobre() {
    const s = $('.msg-sobre', el)
    s.hidden = !responde && !editando
    if (s.hidden) return
    s.innerHTML = `${svg(editando ? 'lapis' : 'responder')}<span>${editando ? 'Editando a mensagem' : `Respondendo a <b>${responde.de === eu ? 'você' : esc(quem(responde.de).nome)}</b>: ${esc(doAnexo(responde).slice(0, 90))}`}</span><button class="ctl" aria-label="Cancelar" title="Cancelar">${svg('fechar')}</button>`
    $('button', s).onclick = soltarSobre
    pintarBotoes()
  }
  function soltarSobre() {
    if (editando) campo.value = ''
    responde = editando = null
    pintarSobre()
    crescer()
  }
  function pintarBotoes() {
    const tem = !!campo.value.trim() || fila.length > 0 || !!editando
    $('[data-mandar]', el).hidden = !tem
    $('[data-gravar]', el).hidden = tem
  }
  function crescer() {
    const estava = noFim()
    campo.style.height = 'auto'
    campo.style.height = Math.min(campo.scrollHeight + 3, 180) + 'px'
    if (estava) irAoFim()
    pintarBotoes()
  }
  campo.value = rascunhos.get(com) ?? ''
  campo.oninput = () => {
    crescer()
    if (!editando) rascunhos.set(com, campo.value)
    if (campo.value && Date.now() - digitou > 2500) {
      digitou = Date.now()
      ctx.digitando()
    }
  }
  campo.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !toque.matches) {
      e.preventDefault()
      enviar()
    }
    if (e.key === 'Escape' && (responde || editando)) {
      e.stopPropagation()
      e.preventDefault()
      soltarSobre()
    }
    if (e.key === 'ArrowUp' && !campo.value) {
      const m = msgs.findLast((x) => x.de === eu && x.texto && !x.estado)
      if (m) {
        e.preventDefault()
        acoes.editar(m)
      }
    }
  }
  $('form', el).onsubmit = (e) => {
    e.preventDefault()
    enviar()
  }

  async function enviar() {
    const texto = campo.value.trim()
    if (editando) {
      const m = editando
      if (!texto && !m.anexo) return
      if (texto !== m.texto) await nuvem.editarMensagem({ p_id: m.id, p_texto: texto }).catch((e) => toast(e.message))
      return soltarSobre()
    }
    if (!texto && !fila.length) return
    const anexos = fila
    fila = []
    pintarFila()
    campo.value = ''
    rascunhos.delete(com)
    digitou = 0
    const nova = (dados, i) => ({ id: crypto.randomUUID(), de: eu, para: com, texto: i ? '' : texto, responde: i ? null : responde?.id ?? null, criada: new Date().toISOString(), em: Date.now() + i, estado: 'indo', ...dados })
    const novas = anexos.length ? anexos.map((a, i) => nova({ arquivo: a.arquivo, local: a.url, anexo: { nome: a.arquivo.name, tipo: a.arquivo.type, tam: a.arquivo.size, l: a.l, a: a.a } }, i)) : [nova({}, 0)]
    responde = null
    pintarSobre()
    crescer()
    campo.focus()
    await soltar(novas)
  }
  async function soltar(novas) {
    if (haDepois) await carregar()
    msgs.push(...novas)
    pintar()
    irAoFim()
    for (const m of novas) await mandar(m) // uma por vez, para chegarem na ordem
  }

  async function mandar(m) {
    m.estado = 'indo'
    pintar()
    const barra = () => $(`[data-id="${m.id}"] progress`, lista)
    try {
      if (m.arquivo) {
        const pronto = await preparar(m)
        m.anexo = { ...m.anexo, caminho: await nuvem.enviarAnexo(eu, com, pronto, m.anexo.nome, (v) => barra() && (barra().value = v)) }
        m.arquivo = null // já subiu: se faltar só a mensagem, não sobe de novo
      }
      const r = await nuvem.enviarMensagem({ p_id: m.id, p_para: com, p_texto: m.texto, p_anexo: m.anexo ?? null, p_responde: m.responde })
      const estava = noFim()
      juntar([r])
      pintar()
      if (estava) irAoFim()
      ler()
    } catch (e) {
      m.estado = 'falhou'
      m.erro = e.message
      pintar()
    }
  }
  // Foto grande encolhe antes de subir: chega mais rápido e cabe muito mais no espaço grátis
  async function preparar(m) {
    if (m.anexo.onda || !IMAGEM.test(m.arquivo.type) || m.arquivo.type === 'image/gif') return m.arquivo
    const menor = await prepararImagem(m.arquivo, 1920).catch(() => null)
    if (!menor || menor.size >= m.arquivo.size) return m.arquivo
    m.anexo = { ...m.anexo, tipo: menor.type, tam: menor.size, nome: m.anexo.nome.replace(/\.\w+$/, '') + (menor.type === 'image/webp' ? '.webp' : '.png') }
    return menor
  }

  // ---------------------------------------------------------------- anexos
  const medir = (arquivo, url) =>
    new Promise((r) => {
      const v = document.createElement(VIDEO.test(arquivo.type) ? 'video' : 'img')
      v.onload = v.onloadedmetadata = () => r({ l: v.naturalWidth || v.videoWidth, a: v.naturalHeight || v.videoHeight })
      v.onerror = () => r({})
      setTimeout(r, 4000, {})
      v.src = url
    })
  async function anexar(arquivos) {
    for (const arquivo of arquivos) {
      if (fila.length >= 10) return toast('São até 10 arquivos por vez.')
      const foto = IMAGEM.test(arquivo.type)
      if (!arquivo.size) toast(`${arquivo.name} está vazio ou é uma pasta.`)
      else if (arquivo.size > nuvem.MAX_ANEXO && !(foto && arquivo.type !== 'image/gif')) toast(`${arquivo.name} tem ${tamanho(arquivo.size)}. O limite é 25 MB por arquivo.`, 7000)
      else {
        const url = URL.createObjectURL(arquivo)
        fila.push({ arquivo, url, ...(foto || VIDEO.test(arquivo.type) ? await medir(arquivo, url) : {}) })
      }
    }
    pintarFila()
    campo.focus()
  }
  function pintarFila() {
    const f = $('.msg-fila', el)
    f.hidden = !fila.length
    f.innerHTML = fila.map((a, i) => `<div>${IMAGEM.test(a.arquivo.type) ? `<img src="${a.url}" alt="">` : svg(VIDEO.test(a.arquivo.type) ? 'play' : 'arquivo')}<span class="txt"><b>${esc(a.arquivo.name)}</b><small>${tamanho(a.arquivo.size)}</small></span><button class="ctl" data-i="${i}" aria-label="Tirar ${esc(a.arquivo.name)}" title="Tirar">${svg('fechar')}</button></div>`).join('')
    pintarBotoes()
  }
  $('.msg-fila', el).onclick = (e) => {
    const b = e.target.closest('[data-i]')
    if (!b) return
    fila.splice(b.dataset.i, 1)
    pintarFila()
  }
  $('[data-anexar]', el).onclick = () => {
    const i = document.createElement('input')
    i.type = 'file'
    i.multiple = true
    i.onchange = () => anexar([...i.files])
    i.click()
  }
  campo.onpaste = (e) => {
    if (!e.clipboardData.files.length) return
    e.preventDefault()
    anexar([...e.clipboardData.files].map((f) => (f.name === 'image.png' ? new File([f], `print-${Date.now()}.png`, { type: f.type }) : f)))
  }
  const solte = $('.msg-solte', el)
  raiz.addEventListener('dragover', (e) => (solte.hidden = !e.dataTransfer?.types.includes('Files')))
  raiz.addEventListener('dragleave', (e) => !raiz.contains(e.relatedTarget) && (solte.hidden = true))
  raiz.addEventListener('drop', (e) => {
    solte.hidden = true
    if (e.dataTransfer?.files.length) anexar([...e.dataTransfer.files])
  })

  // ---------------------------------------------------------------- voz
  $('[data-gravar]', el).onclick = async () => {
    const g = $('.msg-grava', el)
    const pronto = () => {
      g.hidden = true
      $('form', el).hidden = false
      gravador = null
    }
    if (gravador) return
    gravador = criarGravador(g, {
      aoSair: pronto,
      aoEnviar({ blob, dur, onda, ext }) {
        pronto()
        soltar([{ id: crypto.randomUUID(), de: eu, para: com, texto: '', responde: responde?.id ?? null, criada: new Date().toISOString(), em: Date.now(), estado: 'indo', arquivo: blob, local: URL.createObjectURL(blob), anexo: { nome: `voz-${relogio(dur).replace(':', 'm')}s.${ext}`, tipo: blob.type.split(';')[0], tam: blob.size, dur, onda } }])
        responde = null
        pintarSobre()
      },
    })
    if (await gravador.comecar(ctx.mic?.())) {
      g.hidden = false
      $('form', el).hidden = true
    } else {
      pronto()
      toast('Não consegui usar o microfone. Confira a permissão dele.', 7000)
    }
  }

  // ---------------------------------------------------------------- busca e fixadas
  let vez = 0
  function abrirPainel(qual) {
    painel = qual
    vez++
    const a = $('.msg-painel', el)
    a.hidden = !qual
    raiz.classList.toggle('com-painel', !!qual)
    pintarTopo()
    if (!qual) return
    a.innerHTML = `<header><h2>${qual === 'busca' ? 'Buscar' : 'Fixadas'}</h2><button class="ctl" aria-label="Fechar" title="Fechar">${svg('fechar')}</button></header>
      ${qual === 'busca' ? '<input type="search" placeholder="Palavra ou nome de arquivo" aria-label="Buscar na conversa" maxlength="100">' : ''}<div class="msg-achados"></div>`
    $('header button', a).onclick = () => abrirPainel(null)
    const achados = $('.msg-achados', a)
    const mostrar = (l, busca, vazio) => {
      achados.innerHTML = l.length
        ? l.map((m) => `<button data-vai="${esc(m.id)}"><span><b>${esc(quem(m.de).nome)}</b><small>${dia(m.criada)}, ${hora(m.criada)}</small></span><p>${m.anexo ? svg(m.anexo.onda ? 'mic' : IMAGEM.test(m.anexo.tipo) ? 'camera' : 'arquivo') : ''}${destacar(m.texto || (m.anexo?.onda || (!busca && IMAGEM.test(m.anexo?.tipo)) ? doAnexo(m) : m.anexo?.nome ?? ''), busca)}</p></button>`).join('')
        : `<p class="sub">${vazio}</p>`
    }
    achados.onclick = (e) => {
      const b = e.target.closest('[data-vai]')
      if (b) irPara(b.dataset.vai)
    }
    if (qual === 'fixadas') return mostrarFixadas()
    const i = $('input', a)
    let espera = null
    i.oninput = () => {
      clearTimeout(espera)
      const t = i.value.trim()
      const minha = ++vez
      if (t.length < 2) return mostrar([], '', t ? 'Escreva pelo menos duas letras.' : 'Procure por uma palavra ou pelo nome de um arquivo.')
      espera = setTimeout(async () => {
        try {
          const l = await nuvem.buscarMensagens(com, t)
          if (minha === vez) mostrar(l, t, 'Nada encontrado nesta conversa.')
        } catch (e) {
          if (minha === vez) mostrar([], '', esc(e.message))
        }
      }, 250)
    }
    i.oninput()
    i.focus()
    function mostrarFixadas() {
      nuvem.mensagens(eu, com, { fixadas: true, quantas: 100 }).then(
        (l) => painel === 'fixadas' && mostrar(l.reverse(), '', 'Nada fixado ainda. Passe o mouse numa mensagem e clique no alfinete, ou segure o dedo nela no celular.'),
        (e) => mostrar([], '', esc(e.message)),
      )
    }
    abrirPainel.fixadas = mostrarFixadas
  }

  // ---------------------------------------------------------------- começo
  const aoFocar = () => ler()
  // o teclado do celular e a caixa de texto crescendo encolhem a lista: continua no fim
  let altura = 0
  const vigia = new ResizeObserver(() => {
    const antes = altura
    altura = rola.clientHeight
    if (altura < antes && !haDepois && rola.scrollHeight - rola.scrollTop - antes < 90) irAoFim()
  })
  vigia.observe(rola)
  const teclas = (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'f' && !$('dialog[open]', document)) abrirPainel('busca')
  }
  addEventListener('keydown', teclas)
  addEventListener('focus', aoFocar)
  document.addEventListener('visibilitychange', aoFocar)
  pintarTopo()
  buscando = true
  crescer()
  const novas = ctx.novas()
  carregar().then(() => {
    if (fechada) return
    if (novas) primeiraNova = msgs.filter((m) => m.de === com).at(-novas)?.n ?? 0
    if (primeiraNova) pintar()
    irAoFim()
    const no = primeiraNova && $('.novas', lista)
    if (no && no.offsetTop < rola.scrollTop) no.scrollIntoView({ block: 'start' })
    pintarFim()
    ler()
  })
  if (!toque.matches) campo.focus()

  return {
    com,
    // alguém ficou online, trocou a foto ou o nome
    repintar() {
      pintarTopo()
      if (msgs.length) pintar()
    },
    // a pessoa está vendo as últimas mensagens agora?
    olhando: () => !fechada && !haDepois && document.hasFocus() && !document.hidden && noFim(),
    // aviso do banco: { como: insert | update | delete, m }
    receber({ como, m }) {
      if (como === 'delete') tirar(m.id)
      else if (como === 'update') {
        if (msgs.some((x) => x.id === m.id)) juntar([m])
        pintar()
      } else {
        if (m.de === com) this.digitando(false)
        if (haDepois) perdidas += m.de === com ? 1 : 0
        else {
          const estava = noFim()
          juntar([m])
          if (!estava && m.de === com) perdidas++
          pintar()
          buscarCitadas()
          if (estava) irAoFim()
          ler()
        }
        pintarFim()
      }
      if (painel === 'fixadas' && como !== 'insert') abrirPainel.fixadas?.()
    },
    digitando(sim = true) {
      clearTimeout(sumir)
      $('.msg-digita', el).textContent = sim ? `${ctx.amigo().nome} está digitando` : ''
      if (sim) sumir = setTimeout(() => this.digitando(false), 4000)
    },
    // depois de uma queda de internet: pega o que chegou nesse meio tempo
    async atualizar() {
      const u = msgs.findLast((m) => m.n)
      if (haDepois || fechada) return
      if (!u) return carregar()
      const estava = noFim()
      juntar(await nuvem.mensagens(eu, com, { depois: u.n, quantas: 200 }).catch(() => []))
      pintar()
      if (estava) irAoFim()
      ler()
    },
    fechar() {
      fechada = true
      gravador?.cancelar()
      vigia.disconnect()
      removeEventListener('focus', aoFocar)
      removeEventListener('keydown', teclas)
      document.removeEventListener('visibilitychange', aoFocar)
      clearTimeout(sumir)
      $$('audio, video', el).forEach((x) => x.pause())
      criarVoz.parar?.()
    },
  }
}
