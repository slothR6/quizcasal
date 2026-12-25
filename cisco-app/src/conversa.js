// A conversa com um amigo: mensagens, anexos, voz, busca e fixadas.
// A mesma tela serve no centro do programa e ao lado da ligação.
import * as nuvem from './nuvem.js'
import * as cofre from './cofre.js'
import { $, $$, esc, svg, toast } from './util.js'
import { avatar, nomeEnfeitado, prepararImagem } from './visual.js'
import { janela, menu, confirmar, copiar } from './dialogos.js'
import { abrirSite } from './nativo.js'
import { verSeguranca } from './seguranca.js'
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

const lerDoServidor = async (...x) => cofre.abrirTodas(await nuvem.mensagens(...x))
const FECHADAS = {
  antes: 'As mensagens daqui para trás só abrem no aparelho em que chegaram.',
  aparelho: 'Mensagem de um aparelho que ainda não foi confirmado.',
  mexida: 'Esta mensagem chegou alterada e não foi aberta.',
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
  const abertos = new Map() // caminho do anexo -> endereço do arquivo já decifrado, só na memória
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
      <div class="msg-cofre" hidden></div>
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
      <button class="ctl msg-cadeado ${conferido ? 'conferido' : ''}" data-cadeado aria-label="Criptografia" title="${conferido ? 'Criptografia conferida por vocês' : 'Protegida de ponta a ponta. Clique para conferir'}">${svg(conferido ? 'escudo' : 'cadeado')}</button>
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
    else if ('cadeado' in b.dataset) verSeguranca(ctx.amigo(), { eu: ctx.eu(), aoMudar: verCofre })
    else abrirPainel(painel === b.dataset.painel ? null : b.dataset.painel)
  }

  // ---------------------------------------------------------------- criptografia: o que falta para a conversa andar
  let conferido = false
  async function verCofre() {
    conferido = await cofre.conferido(com)
    if (fechada) return
    pintarTopo()
    const c = $('.msg-cofre', el)
    const nome = esc(ctx.amigo().nome)
    const novos = cofre.pendentes(com)
    const falta = cofre.faltaAval()
    let html = ''
    if (falta.length) {
      const cada = await Promise.all(falta.map(async (x) => `<p class="numero"><b>${await cofre.numeroCom(x)}</b> <small>no seu ${esc(x.nome)}</small></p>${x.falta === 'aqui' ? `<button class="bt cheio" data-igual="${x.id}">É igual</button>` : '<small>Agora confirme no outro.</small>'}`))
      html = `<p><b>Falta confirmar este aparelho.</b> Abra o Cisco Voice no seu outro aparelho e veja se aparece o mesmo número. Confirme nos dois.</p>${cada.join('')}<button class="bt" data-sozinho>Não tenho mais o outro</button>`
    } else if (novos.length) html = `<p><b>${nome} entrou por um aparelho novo</b> (${novos.map((x) => esc(x.nome)).join(', ')}). Se foi mesmo a pessoa, pergunte a ela por voz antes de confiar.</p><button class="bt cheio" data-confia>Confiar</button>`
    else if (!cofre.aparelhosDe(com).length) html = `<p>${nome} precisa abrir a versão nova do Cisco Voice uma vez para vocês conversarem.</p>`
    if (fechada) return
    c.hidden = !html
    if (c.feito !== html) c.innerHTML = c.feito = html
  }
  $('.msg-cofre', el).onclick = async (e) => {
    const b = e.target.closest('button')
    if (!b) return
    b.disabled = true
    try {
      if ('igual' in b.dataset) await cofre.confiarEm(eu, [b.dataset.igual])
      else if ('confia' in b.dataset) await cofre.confiarEm(com, cofre.pendentes(com).map((x) => x.id))
      else if (await confirmar('Não tem mais o outro aparelho?', 'Ele sai da sua conta. Cada amigo vai ver um aviso e precisa confirmar que este aparelho é seu.', 'Tirar o outro')) await cofre.tirarAparelhos()
    } catch (x) {
      toast(x.message)
    }
    b.disabled = false
    aparelhosMudaram()
  }
  // mensagens que não abriam podem abrir agora
  async function aparelhosMudaram() {
    verCofre()
    if (msgs.some((m) => m.fechada === 'aparelho') && !haDepois) await carregar()
  }

  // ---------------------------------------------------------------- lista
  function corpoAnexo(m) {
    const a = m.anexo
    if (!a) return ''
    if (a.onda) return '<div class="msg-voz"></div>'
    const medida = a.l && a.a ? `style="aspect-ratio:${+a.l}/${+a.a};width:min(100%, ${Math.round(Math.min(420, +a.l, (340 * a.l) / a.a))}px)"` : ''
    if (IMAGEM.test(a.tipo)) return `<button class="msg-foto" ${medida} data-foto aria-label="Abrir foto ${esc(a.nome)}"><img alt="${esc(a.nome)}"></button>`
    if (VIDEO.test(a.tipo)) return `<button class="msg-video" ${medida} data-toca aria-label="Tocar vídeo ${esc(a.nome)}">${svg('play')}<small>${tamanho(a.tam)}</small></button>`
    if (/^audio\//.test(a.tipo)) return `<div class="msg-arq">${svg('nota')}<span class="txt"><b>${esc(a.nome)}</b><small>${tamanho(a.tam)}</small></span><button class="ctl" data-toca aria-label="Tocar ${esc(a.nome)}" title="Tocar">${svg('play')}</button></div>`
    return `<div class="msg-arq">${svg('arquivo')}<span class="txt"><b>${esc(a.nome)}</b><small>${tamanho(a.tam)}</small></span><button class="ctl" data-baixar aria-label="Baixar ${esc(a.nome)}" title="Baixar">${svg('baixar')}</button></div>`
  }
  function corpo(m, antes) {
    const d = new Date(m.criada)
    if (m.fechada) return `<p class="msg-fechada">${svg('cadeado')}${FECHADAS[m.fechada]}</p>`
    const outroDia = !antes || new Date(antes.criada).toDateString() !== d.toDateString()
    const cab = outroDia || antes.fechada || antes.de !== m.de || d - new Date(antes.criada) > 6e5 || m.responde || m.n === primeiraNova
    const original = m.responde && (msgs.find((x) => x.id === m.responde) ?? citadas.get(m.responde))
    return `${outroDia ? `<div class="msg-dia"><span>${maiuscula(dia(d))}</span></div>` : ''}${m.n === primeiraNova ? '<div class="msg-dia novas"><span>Novas</span></div>' : ''}
    <article class="msg ${m.de === eu ? 'minha' : 'do-outro'} ${cab ? 'cab' : ''} ${m.fixada ? 'fixa' : ''} ${m.estado ?? ''}">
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

  // Baixa e decifra na primeira vez; depois sai da memória
  function arquivoDe(m) {
    if (m.local) return Promise.resolve(m.local)
    const a = m.anexo
    if (!abertos.has(a.caminho)) {
      const p = nuvem.urlAnexo(a.caminho).then((url) => {
        if (!url) throw new Error('Não consegui baixar o arquivo.')
        return cofre.abrirArquivo(url, a)
      }).then((b) => URL.createObjectURL(b))
      p.catch(() => abertos.delete(a.caminho))
      abertos.set(a.caminho, p)
    }
    return abertos.get(a.caminho)
  }
  // Fotos só baixam quando chegam perto da tela
  const perto = new IntersectionObserver((l) => {
    for (const { target, isIntersecting } of l) {
      if (!isIntersecting) continue
      perto.unobserve(target)
      const m = daqui(target)
      if (m?.anexo) arquivoDe(m).then((url) => (target.src = url), () => target.closest('.msg-foto')?.classList.add('quebrada'))
    }
  }, { root: rola, rootMargin: '600px' })
  function preencher(no, m) {
    if (!m.anexo) return
    if (m.anexo.onda) return criarVoz($('.msg-voz', no), () => arquivoDe(m), m.anexo)
    const foto = $('.msg-foto img', no)
    if (foto) perto.observe(foto)
  }
  async function tocar(b, m) {
    b.disabled = true
    b.classList.add('baixando')
    try {
      const url = await arquivoDe(m)
      const video = VIDEO.test(m.anexo.tipo)
      const x = document.createElement(video ? 'video' : 'audio')
      Object.assign(x, { src: url, controls: true, autoplay: true, playsInline: true })
      if (video) {
        x.className = 'msg-video'
        x.style.cssText = b.style.cssText
        b.replaceWith(x)
      } else {
        $('.txt', b.parentElement).append(x)
        b.remove()
      }
    } catch (e) {
      toast(e.message)
      b.disabled = false
      b.classList.remove('baixando')
    }
  }

  // Só troca o que mudou: um áudio tocando ou um vídeo no meio não recomeça quando chega mensagem
  function pintar() {
    if (fechada) return
    const estava = noFim()
    const nos = new Map([...lista.children].map((n) => [n.dataset.id, n]))
    // várias seguidas que não abrem viram um aviso só
    const vistas = msgs.filter((m, i) => !m.fechada || msgs[i - 1]?.fechada !== m.fechada)
    const ficam = new Set(vistas.map((m) => m.id))
    // tirar antes: mudar de lugar um vídeo que está tocando faz ele parar
    nos.forEach((n, id) => ficam.has(id) || n.remove())
    let depois = lista.firstElementChild
    vistas.forEach((m, i) => {
      const html = corpo(m, vistas[i - 1])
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
    if (!msgs.length && !buscando) lista.innerHTML = `<div class="msg-vazio">${avatar(ctx.amigo(), { tamanho: 'g' })}<h2>${nomeEnfeitado(ctx.amigo())}</h2><p>Aqui começa a conversa de vocês. Tudo sai do seu aparelho criptografado: só vocês dois conseguem ler.</p></div>`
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
    for (const m of await lerDoServidor(eu, com, { ids: faltam, quantas: faltam.length }).catch(() => [])) citadas.set(m.id, m)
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
        const [a, d] = await Promise.all([lerDoServidor(eu, com, { antes: em + 1, quantas: 25 }), lerDoServidor(eu, com, { depois: em, quantas: 25 })])
        msgs = [...a, ...d]
        haAntes = a.length === 25
        haDepois = d.length === 25
      } else {
        const l = await lerDoServidor(eu, com)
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
      const l = await lerDoServidor(eu, com, paraTras ? { antes: comN[0].n } : { depois: comN.at(-1).n })
      const [altura, topo] = [rola.scrollHeight, rola.scrollTop]
      juntar(l)
      if (paraTras) haAntes = l.length === 40 && l.some((m) => !m.fechada) // antes deste aparelho não há mais nada que abra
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
      const [m] = await lerDoServidor(eu, com, { ids: [id] }).catch(() => [])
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
      const a = document.createElement('a')
      a.href = await arquivoDe(m)
      a.download = m.anexo.nome
      a.click()
      toast('Arquivo salvo em Downloads.')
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
    if (!m || m.estado || m.fechada) return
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
    if (!m || m.estado || m.fechada || e.touches.length > 1 || e.target.closest('video, audio, .msg-voz')) return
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
    else if ('toca' in b.dataset) tocar(b, m)
    else if ('baixar' in b.dataset) fazer('baixar', m)
    else if ('denovo' in b.dataset) mandar(m)
    else if ('desiste' in b.dataset) tirar(m.id)
  }
  async function verFoto(m) {
    const src = await arquivoDe(m).catch((e) => toast(e.message))
    if (!src) return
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
      if (texto !== m.texto) {
        try {
          const p = await cofre.lacrarMensagem({ ...m, texto }, ctx.amigo().nome)
          await nuvem.editarMensagem({ p_id: m.id, p_cifra: p.cifra, p_chaves: p.chaves, p_aparelho: p.aparelho })
        } catch (e) {
          return toast(e.message)
        }
      }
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
        const { blob, k } = await cofre.lacrarArquivo(pronto)
        m.anexo = { ...m.anexo, k, caminho: await nuvem.enviarAnexo(eu, com, blob, (v) => barra() && (barra().value = v)) }
        m.arquivo = null // já subiu: se faltar só a mensagem, não sobe de novo
      }
      const p = await cofre.lacrarMensagem(m, ctx.amigo().nome)
      const r = await cofre.abrirMensagem(await nuvem.enviarMensagem({ p_id: m.id, p_para: com, p_cifra: p.cifra, p_chaves: p.chaves, p_aparelho: p.aparelho, p_responde: m.responde }))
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
      l = l.filter((m) => !m.fechada)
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
    let tudo = null // a conversa inteira, aberta aqui: o servidor não sabe procurar no que não lê
    const abrirTudo = async () => {
      const l = []
      for (let antes; ; ) {
        const parte = await lerDoServidor(eu, com, { antes, quantas: 500 })
        l.unshift(...parte)
        if (parte.length < 500 || parte.every((m) => m.fechada) || painel !== 'busca' || fechada) return l.reverse()
        antes = parte[0].n
      }
    }
    i.oninput = () => {
      clearTimeout(espera)
      const t = i.value.trim()
      const minha = ++vez
      if (t.length < 2) return mostrar([], '', t ? 'Escreva pelo menos duas letras.' : 'Procure por uma palavra ou pelo nome de um arquivo.')
      espera = setTimeout(async () => {
        try {
          tudo ??= abrirTudo()
          const q = semAcento(t)
          const l = (await tudo).filter((m) => !m.fechada && semAcento(m.texto + ' ' + (m.anexo && !m.anexo.onda ? m.anexo.nome : '')).includes(q))
          if (minha === vez) mostrar(l.slice(0, 60), t, 'Nada encontrado nesta conversa.')
        } catch (e) {
          tudo = null
          if (minha === vez) mostrar([], '', esc(e.message))
        }
      }, 200)
    }
    i.oninput()
    i.focus()
    function mostrarFixadas() {
      lerDoServidor(eu, com, { fixadas: true, quantas: 100 }).then(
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
  verCofre()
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
    aparelhosMudaram,
    // aviso do banco, já aberto: { como: insert | update | delete, m }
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
      juntar(await lerDoServidor(eu, com, { depois: u.n, quantas: 200 }).catch(() => []))
      pintar()
      if (estava) irAoFim()
      ler()
    },
    fechar() {
      fechada = true
      gravador?.cancelar()
      vigia.disconnect()
      perto.disconnect()
      abertos.forEach((p) => p.then(URL.revokeObjectURL, () => {}))
      removeEventListener('focus', aoFocar)
      removeEventListener('keydown', teclas)
      document.removeEventListener('visibilitychange', aoFocar)
      clearTimeout(sumir)
      $$('audio, video', el).forEach((x) => x.pause())
      criarVoz.parar?.()
    },
  }
}
