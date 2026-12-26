// Música juntos: cada PC toca a mesma música do YouTube, no mesmo ponto. Pela ligação só passam a fila e os comandos.
// Quem põe a primeira música é o dono: a fila de verdade mora no PC dele, e o outro manda pedidos.
// O tocador é uma página na web (public/cisco/tocador.html); o programa fala com ele por postMessage.
import { $, $$, esc, ler, gravar, svg, toast, logo, SITE } from './util.js'

const MAX_FILA = 100
const DESVIO = 1.2 // segundos de diferença que valem um pulo

const ERROS = {
  'sem-chave': 'A busca por nome ainda não está ligada. Cole o link de uma música ou playlist do YouTube.',
  cota: 'As buscas de hoje acabaram. Colar o link continua funcionando.',
  'nao-achei': 'Não achei esse vídeo ou playlist. Confira se o link é público.',
  fora: 'Não consegui falar com o YouTube agora. Tente de novo.',
}

// { video } , { lista, video } ou null
export function lerLink(texto) {
  let u
  try {
    u = new URL(/^https?:/i.test(texto) ? texto : 'https://' + texto)
  } catch {
    return null
  }
  const casa = u.hostname.replace(/^(www|m|music)\./, '')
  if (!['youtube.com', 'youtu.be'].includes(casa)) return null
  const v = casa === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]
  const l = u.searchParams.get('list')
  const video = /^[\w-]{11}$/.test(v || '') ? v : null
  // RD são os "mix" que o YouTube monta na hora: não dá para listar
  const lista = l && !/^(RD|WL|LL)/.test(l) && /^[\w-]{10,60}$/.test(l) ? l : null
  return video || lista ? { video, lista } : null
}

const tempo = (s) => {
  s = Math.max(0, Math.round(s))
  const h = Math.floor(s / 3600)
  return `${h ? h + ':' : ''}${String(Math.floor(s / 60) % 60).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`
}
// As últimas músicas que tocaram aqui, para pôr de novo sem procurar
const RECENTES = 12
const lembrar = (x) => gravar('musicasRecentes', [{ id: x.id, titulo: x.titulo, canal: x.canal, dur: x.dur }, ...recentes().filter((r) => r.id !== x.id)].slice(0, RECENTES))
const enxuta = ({ id, titulo, canal, dur }) => ({ id, titulo, canal, dur })
const recentes = () => itens(ler('musicasRecentes', [])).map(enxuta)
// Link de música do Spotify: a música é procurada pelo nome no YouTube
export const linkSpotify = (t) => t.match(/open\.spotify\.com\/(?:intl-[\w-]+\/)?(track|album|playlist|artist|episode)\/([A-Za-z0-9]{22})/)
const capa = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`
// O que chega do outro PC passa por aqui antes de ir para a tela
const item = (x) =>
  /^[\w-]{11}$/.test(x?.id) ? { id: x.id, titulo: String(x.titulo || 'Sem título').slice(0, 200), canal: String(x.canal || '').slice(0, 100), dur: Number(x.dur) || 0, de: x.de === 'dono' ? 'dono' : 'outro', n: String(x.n ?? '').slice(0, 40) } : null
const itens = (l) => (Array.isArray(l) ? l.slice(0, MAX_FILA).map(item).filter(Boolean) : [])

// A fila fica guardada neste PC a cada mudança. resto: o que faltava tocar. todas: a fila inteira
function filaGuardada() {
  const g = ler('fila', null)
  const f = { resto: itens(g?.resto).map(enxuta), todas: itens(g?.todas).map(enxuta) }
  return f.todas.length > 1 ? f : null
}

export function criarMusica(el, { nomeOutro, enviar, outroTem, prioridade, aoMudar, mini }) {
  // nada tocando: papel null. dono: manda. ouvinte: segue.
  let papel = null
  let m = null // { atual, fila, tocando, livre, pos, andando, em }
  let antes = [] // para o botão de voltar, só no dono
  let foram = [] // tudo que tocou nesta fila, na ordem
  let anterior = filaGuardada() // a fila que ficou para trás: fechou sem querer, caiu, acabou a ligação
  let aberta = false
  let vez = 0 // quantas vezes a fila trocou de mãos porque o dono saiu da ligação. Se os dois se acharem donos, vale a menor
  let pequeno = ler('musicaPequena', false) // playerzinho recolhido: só a capa
  let saiu = false // ouvinte que preferiu não ouvir
  let surdo = false
  let volume = ler('volMusica', 0.6)
  let resultados = null
  let procurando = false
  let quadro = null // o iframe
  let pronto = false
  let tocadas = 0 // só o número, para as estatísticas da dupla
  let tocou = null // n do último item que tocou de verdade
  let errou = null
  let carregado = null // n do item que está no tocador
  let local = { s: -1, pos: 0, dur: 0 }
  let ajustado = 0
  let falhas = 0
  let fechada = false

  el.innerHTML = `
    <header><h2>${svg('nota')}Música</h2><span class="de-quem" id="mQuem"></span><button class="ctl" id="mFim"></button><button class="ctl" id="mRecolher" title="Recolher" aria-label="Recolher a lista">${svg('abaixo')}</button></header>
    <div class="m-tocador" id="mTocador"></div>
    <div class="m-vazio" id="mVazio">${logo}<b>Escolham a primeira música</b><p>Procure pelo nome. Também dá para colar link do YouTube ou do Spotify. Ela toca para você e ${esc(nomeOutro)}, no mesmo ponto.</p></div>
    <div class="m-agora" id="mAgora">
      <img class="m-capa" id="mCapa" alt=""><b id="mTitulo"></b><span id="mCanal"></span>
      <div class="m-linha"><time id="mPos"></time><input type="range" id="mBarra" min="0" max="1" step="1" value="0" aria-label="Ponto da música"><time id="mDur"></time></div>
      <div class="m-botoes">
        <button class="ctl" id="mVoltar" title="Voltar" aria-label="Voltar">${svg('voltar')}</button>
        <button class="ctl ligado" id="mTocar"></button>
        <button class="ctl" id="mPular" title="Pular" aria-label="Pular">${svg('pular')}</button>
        <label class="vol" title="Volume da música só para você">${svg('som')}<input type="range" id="mVol" min="0" max="1" step="0.01" value="${volume}" aria-label="Volume da música só para você"></label>
      </div>
    </div>
    <form id="mForm"><input id="mBusca" autocomplete="off" placeholder="Nome da música ou artista, ou um link" aria-label="Procurar música pelo nome, ou colar link do YouTube ou do Spotify" maxlength="300"><button class="ctl" aria-label="Procurar" title="Procurar">${svg('lupa')}</button></form>
    <div class="m-rola"><div id="mLista"></div>
    <label class="chave m-livre" id="mLivre"><input type="checkbox"><span>Deixar ${esc(nomeOutro)} pausar e trocar a música</span></label></div>`

  const posso = () => papel === 'dono' || (papel === 'ouvinte' && m?.livre)
  const dono = () => papel === 'dono'
  // onde a música deveria estar agora
  const alvo = () => (m ? m.pos + (m.andando ? (Date.now() - m.em) / 1000 : 0) : 0)

  // ---- tocador
  const mandar = (o) => quadro?.contentWindow?.postMessage(o, SITE)
  const volumeReal = () => mandar({ cmd: 'volume', v: surdo ? 0 : Math.round(volume * 100) })
  function ouvirTocador(e) {
    if (e.source !== quadro?.contentWindow || e.origin !== SITE || !e.data?.tocador) return
    const d = e.data
    if (d.ev === 'pronto') {
      if (pronto) return
      pronto = true
      clearInterval(ouvirTocador.oi)
      volumeReal()
      return tocador()
    }
    if (!m?.atual || saiu) return
    if (d.ev === 'erro') return deuErro(d.codigo)
    local = d
    if (dono()) {
      const andando = d.s === 1
      // Só acaba o que chegou a tocar: ao trocar de música o YouTube ainda repete o "acabou" da anterior
      if (andando) tocou = carregado
      if (d.s === 0) return tocou === carregado && carregado === m.atual.n ? proxima() : undefined
      if (m.tocando && [-1, 5].includes(d.s) && Date.now() - ajustado > 5000) {
        ajustado = Date.now()
        mandar({ cmd: 'tocar' }) // carregou e não começou sozinha
      }
      if (d.dur && !m.atual.dur) m.atual.dur = Math.round(d.dur)
      if (andando) falhas = 0
      // clicou no próprio vídeo para pausar ou tocar
      if (d.ev === 'estado' && d.s === 2 && m.tocando && Date.now() - ajustado > 1500) m.tocando = false
      else if (d.ev === 'estado' && d.s === 1 && !m.tocando) Date.now() - ajustado > 1500 ? (m.tocando = true) : mandar({ cmd: 'pausar' })
      const mudou = andando !== m.andando || Math.abs(alvo() - d.pos) > 0.7
      if (d.s === 1 || d.s === 2 || d.s === 3) Object.assign(m, { pos: d.pos, andando, em: Date.now() })
      if (mudou || d.ev === 'estado') contar(d.ev === 'estado')
      else if (Date.now() - contar.em > 4000) contar(false)
    } else seguir()
    pintarTempo()
  }
  addEventListener('message', ouvirTocador)

  function tocador() {
    const precisa = !!m?.atual && !saiu
    if (!precisa) {
      if (quadro) {
        quadro.remove()
        quadro = null
        pronto = false
        carregado = null
        clearInterval(ouvirTocador.oi)
      }
      return
    }
    if (!quadro) {
      quadro = document.createElement('iframe')
      quadro.allow = 'autoplay; encrypted-media'
      quadro.referrerPolicy = 'strict-origin-when-cross-origin'
      quadro.title = 'Tocador da música'
      quadro.src = SITE + '/cisco/tocador.html'
      $('#mTocador', el).append(quadro)
      ouvirTocador.oi = setInterval(() => mandar({ cmd: 'oi' }), 400)
      return
    }
    if (!pronto) return
    if (carregado !== m.atual.n) {
      carregado = m.atual.n
      tocadas++
      lembrar(m.atual)
      foram.push(m.atual)
      foram = foram.slice(-MAX_FILA)
      guardar()
      ajustado = Date.now()
      local = { s: -1, pos: 0, dur: 0 }
      mandar({ cmd: 'carregar', id: m.atual.id, pos: dono() ? m.pos : alvo(), tocar: m.tocando })
    }
  }
  // o ouvinte acompanha: toca, pausa e pula para o ponto do dono. Propaganda ou carregamento não contam como atraso.
  function seguir() {
    if (!pronto || carregado !== m.atual?.n) return
    const deve = m.tocando && m.andando
    const passou = Date.now() - ajustado
    const longe = Math.abs(local.pos - alvo())
    if (deve && [-1, 2, 5].includes(local.s) && passou > 1500) mandar({ cmd: 'tocar' })
    else if (!deve && local.s === 1) {
      mandar({ cmd: 'pausar' })
      local.s = 2
    } else if (passou > 2500 && local.pos > 0 && ((local.s === 1 && deve && longe > DESVIO) || (local.s === 2 && !deve && longe > 0.5))) mandar({ cmd: 'ir', pos: alvo() + (deve ? 0.2 : 0) })
    else return
    ajustado = Date.now()
  }
  function deuErro(codigo) {
    if (errou === carregado && codigo !== 'rede') return // o mesmo erro repetido não pula duas
    errou = carregado
    if (codigo === 'rede' || codigo === 153) return toast(ERROS.fora, 7000)
    if (!dono()) {
      // se o dono também não consegue, ele mesmo pula
      const n = m.atual.n
      return void setTimeout(() => m?.atual?.n === n && toast('Essa música não abre no seu PC. Dá para pular para a próxima.', 7000), 3000)
    }
    if (++falhas > 4) {
      falhas = 0
      m.tocando = m.andando = false
      return contar()
    }
    toast(`"${m.atual.titulo}" não toca fora do YouTube. ${m.fila.length ? 'Pulei para a próxima.' : 'Tente outra versão dela.'}`, 7000)
    proxima()
  }

  function guardar() {
    if (!m?.atual && !m?.fila.length) return gravar('fila', { resto: [], todas: foram.map(enxuta) })
    const resto = [m.atual, ...m.fila].filter(Boolean)
    gravar('fila', { resto: resto.map(enxuta), todas: [...foram.filter((x) => x.n !== m.atual?.n), ...resto].slice(-MAX_FILA).map(enxuta) })
  }

  // ---- fila (só no dono)
  function contar(tudo = true) {
    contar.em = Date.now()
    if (!dono()) return
    const { atual, fila, tocando, livre, andando } = m
    enviar({ musica: tudo ? { atual, fila, tocando, livre, andando, vez, pos: alvo() } : { tique: atual?.n, tocando, andando, pos: alvo() } })
    if (tudo) {
      guardar()
      pintar()
    }
  }
  const zerar = (atual) => Object.assign(m, { atual, pos: 0, andando: false, em: Date.now(), tocando: !!atual })
  function proxima() {
    comandos.pular()
    mudouDono()
  }
  function mudouDono() {
    tocador()
    contar()
  }
  const comandos = {
    adicionar({ lista }, de) {
      const novos = itens(lista).map((x) => ({ ...x, de, n: crypto.randomUUID().slice(0, 8) }))
      const cabem = novos.slice(0, MAX_FILA - m.fila.length)
      m.fila.push(...cabem)
      if (!m.atual) zerar(m.fila.shift() ?? null)
      return cabem
    },
    agora({ n }) {
      const i = m.fila.findIndex((x) => x.n === n)
      if (i < 0) return
      if (m.atual) antes.push(m.atual)
      zerar(m.fila.splice(i, 1)[0])
    },
    tirar({ n }) {
      m.fila = m.fila.filter((x) => x.n !== n)
    },
    tocar({ sim }) {
      if (!m.atual) return
      m.tocando = !!sim
      ajustado = Date.now()
      mandar({ cmd: sim ? 'tocar' : 'pausar' })
    },
    ir({ pos }) {
      if (!m.atual || !Number.isFinite(pos)) return
      Object.assign(m, { pos: Math.max(0, pos), em: Date.now() })
      mandar({ cmd: 'ir', pos: m.pos })
    },
    pular() {
      if (m.atual) antes.push(m.atual)
      antes = antes.slice(-30)
      zerar(m.fila.shift() ?? null)
    },
    voltar() {
      if (!m.atual && !antes.length) return
      if (m.atual && (alvo() > 5 || !antes.length)) return comandos.ir({ pos: 0 })
      if (m.atual) m.fila.unshift(m.atual)
      zerar(antes.pop())
    },
  }
  // Os mesmos botões servem aos dois: o dono executa, o ouvinte pede
  function pedir(o, dados = {}) {
    if (dono()) {
      const r = comandos[o](dados, 'dono')
      mudouDono()
      return r
    }
    enviar({ musica: { pedir: o, ...dados } })
  }
  function atender(p) {
    const minha = m.fila.find((x) => x.n === p.n)?.de === 'outro'
    if (!Object.hasOwn(comandos, p.pedir) || !(m.livre || p.pedir === 'adicionar' || (p.pedir === 'tirar' && minha))) return
    const r = comandos[p.pedir](p, 'outro')
    if (r?.length) toast(`${nomeOutro} colocou ${r.length > 1 ? r.length + ' músicas' : `"${r[0].titulo}"`} na fila.`)
    mudouDono()
  }

  function comecar(lista) {
    papel = 'dono'
    saiu = false
    vez = 0
    antes = []
    foram = []
    m = { atual: null, fila: [], tocando: false, livre: ler('musicaLivre', false), pos: 0, andando: false, em: Date.now() }
    pedir('adicionar', { lista })
    aberta = false // a música vai para o playerzinho; a lupa abre a busca de novo
    pintar()
    aoMudar()
  }
  function parar(avisar = true) {
    if (dono() && avisar) enviar({ musica: null })
    if (m?.fila.length || m?.atual) anterior = filaGuardada()
    foram = []
    papel = m = null
    saiu = aberta = false
    vez = 0
    tocador()
    pintar()
    aoMudar()
  }

  // ---- o que chega do outro PC
  function receber(r) {
    if (r === null) {
      if (papel !== 'ouvinte') return
      parar(false)
      return toast(`${nomeOutro} parou a música.`)
    }
    if (typeof r !== 'object') return
    if (r.pedir) return dono() && atender(r)
    if (r.tique) {
      if (papel !== 'ouvinte' || m.atual?.n !== r.tique) return
      Object.assign(m, { pos: Number(r.pos) || 0, tocando: !!r.tocando, andando: !!r.andando, em: Date.now() })
      return seguir()
    }
    if (dono()) {
      // os dois começaram ao mesmo tempo: um fica com o controle e o outro junta a fila dele
      // Depois de uma queda, os dois têm a mesma fila: vale a de quem era o dono
      const dele = Number(r.vez) || 0
      if (dele > vez) return contar()
      if (dele === vez) {
        if (prioridade()) return
        const minhas = [m.atual, ...m.fila].filter(Boolean)
        carregado = null
        setTimeout(() => papel === 'ouvinte' && pedir('adicionar', { lista: minhas }), 300)
      }
      papel = 'ouvinte'
    }
    const nova = !papel
    vez = Number(r.vez) || 0
    papel = 'ouvinte'
    const tinha = m?.atual?.n
    m = { atual: item(r.atual), fila: itens(r.fila), tocando: !!r.tocando, livre: !!r.livre, andando: !!r.andando, pos: Number(r.pos) || 0, em: Date.now() }
    if (nova && m.atual) toast(`${nomeOutro} colocou música para vocês dois.`)
    if (tinha !== m.atual?.n) ajustado = 0
    guardar()
    tocador()
    if (m.atual) seguir()
    pintar()
    aoMudar()
  }

  // O dono saiu da ligação: a música continua aqui, e a fila espera por ele
  function outroSaiu() {
    if (papel !== 'ouvinte') return
    if (saiu || !m.atual) return parar(false)
    const virar = (x) => x && { ...x, de: x.de === 'dono' ? 'outro' : 'dono' }
    papel = 'dono'
    vez++
    antes = []
    m = { ...m, atual: virar(m.atual), fila: m.fila.map(virar), livre: true, pos: local.pos || alvo(), em: Date.now() }
    ajustado = Date.now()
    if (m.tocando) mandar({ cmd: 'tocar' }) // podia estar parada, esperando o dono carregar
    pintar()
    aoMudar()
  }

  // ---- tela
  function pintarTempo() {
    if (!m?.atual) return
    const dur = local.dur || m.atual.dur
    const p = Math.min(alvo(), dur || Infinity)
    if (mini) mini.style.setProperty('--feito', dur ? (p / dur) * 100 + '%' : '0%')
    $('#mPos', el).textContent = tempo(p)
    $('#mDur', el).textContent = dur ? tempo(dur) : ''
    const b = $('#mBarra', el)
    if (b.matches(':active')) return
    b.max = dur || 1
    b.value = dur ? p : 0
  }
  function pintarLista() {
    const caixa = $('#mLista', el)
    if (procurando) return void (caixa.innerHTML = '<p class="m-aviso">Procurando...</p>')
    if (resultados) {
      caixa.innerHTML = `<div class="m-cab"><b>Resultados</b><button class="bt" data-volta>Voltar à fila</button></div>${
        resultados.map((x, i) => `<button class="m-item" data-novo="${i}"><img src="${capa(x.id)}" alt="" loading="lazy"><span><b>${esc(x.titulo)}</b><small>${esc(x.canal)}${x.dur ? ', ' + tempo(x.dur) : ''}</small></span>${svg('mais2')}</button>`).join('') || '<p class="m-aviso">Nada com esse nome.</p>'
      }`
      return
    }
    const f = m?.fila ?? []
    // a fila que ficou para trás, para voltar com um clique
    const g = anterior ?? (m && !m.atual && foram.length > 1 ? { resto: [], todas: foram } : null)
    const quantas = (g?.resto.length || g?.todas.length) ?? 0
    const volta = quantas
      ? `<div class="m-guardada"><span class="m-pilha">${(g.resto.length ? g.resto : g.todas).slice(0, 3).map((x) => `<img src="${capa(x.id)}" alt="">`).join('')}</span><span><b>${g.resto.length ? 'A fila de antes ficou guardada' : 'A fila acabou'}</b><small>${quantas} ${quantas > 1 ? 'músicas' : 'música'}</small></span><button class="bt cheio" data-continua>${g.resto.length ? 'Continuar' : 'Tocar de novo'}</button></div>`
      : ''
    const rec = recentes().filter((x) => x.id !== m?.atual?.id).slice(0, 8)
    const deNovo = rec.length && !f.length ? `<div class="m-cab"><b>Tocaram por aqui</b></div>${rec.map((x) => `<button class="m-item" data-rec="${esc(x.id)}"><img src="${capa(x.id)}" alt="" loading="lazy"><span><b>${esc(x.titulo)}</b><small>${esc(x.canal)}</small></span>${svg('mais2')}</button>`).join('')}` : ''
    if (!m) return void (caixa.innerHTML = volta + deNovo)
    caixa.innerHTML = `${m.atual ? '' : volta}${f.length || !deNovo ? `<div class="m-cab"><b>Na fila</b><span>${f.length || ''}</span></div>` : ''}${
      f
        .map((x) => {
          const meu = dono() ? x.de === 'dono' : x.de === 'outro'
          return `<div class="m-item" data-n="${esc(x.n)}"><button class="m-toca" ${posso() ? `title="Tocar agora"` : 'disabled'}><img src="${capa(x.id)}" alt="" loading="lazy"><span><b>${esc(x.titulo)}</b><small>${meu ? 'Você colocou' : esc(nomeOutro) + ' colocou'}</small></span></button>${
            posso() || meu ? `<button class="ctl m-tira" title="Tirar da fila" aria-label="Tirar da fila">${svg('fechar')}</button>` : ''
          }</div>`
        })
        .join('') || (deNovo ? '' : '<p class="m-aviso">Vazia. Procure pelo nome ou cole um link do YouTube ou do Spotify.</p>')
    }${m.atual ? volta : ''}${deNovo}`
  }
  function pintar() {
    if (fechada) return
    const toca = !!m?.atual
    el.hidden = !aberta
    el.classList.toggle('tocando', toca && !saiu)
    $('#mVazio', el).hidden = toca || !!resultados || procurando || !!m?.fila.length || !!recentes().length || !!anterior
    $('#mTocador', el).hidden = !toca || saiu
    $('#mAgora', el).hidden = !toca
    $('#mQuem', el).textContent = papel === 'dono' ? 'Você controla' : papel === 'ouvinte' ? (m.livre ? 'Os dois controlam' : `${nomeOutro} controla`) : ''
    const fim = $('#mFim', el)
    const dica = papel === 'dono' ? 'Parar a música para os dois' : saiu ? 'Voltar a ouvir' : 'Parar de ouvir só aqui'
    fim.hidden = !papel
    fim.innerHTML = saiu ? svg('fone') + 'Ouvir' : svg('parar') + 'Parar'
    fim.title = dica
    fim.setAttribute('aria-label', dica)
    if (toca) {
      $('#mTitulo', el).textContent = m.atual.titulo
      $('#mTitulo', el).title = m.atual.titulo
      $('#mCanal', el).textContent = m.atual.canal
      if (!$('#mCapa', el).src.includes(m.atual.id)) $('#mCapa', el).src = capa(m.atual.id)
      const b = $('#mTocar', el)
      b.innerHTML = svg(m.tocando ? 'pausa' : 'play')
      b.title = m.tocando ? 'Pausar para os dois' : 'Tocar para os dois'
      b.setAttribute('aria-label', b.title)
      $$('#mTocar, #mPular, #mVoltar, #mBarra', el).forEach((x) => (x.disabled = !posso()))
      pintarTempo()
    }
    pintarMini()
    $('#mLivre', el).hidden = !dono()
    $('#mLivre input', el).checked = !!m?.livre
    pintarLista()
  }

  // O playerzinho da faixa de baixo: capa, nome, tocar/pular e a lupa que abre a busca e a fila
  function pintarMini() {
    if (!mini) return
    const toca = !!m?.atual && !saiu
    mini.hidden = !toca
    mini.classList.toggle('pequeno', pequeno && !aberta)
    mini.classList.toggle('pausada', !m?.tocando)
    // a busca e a fila abrem numa caixinha logo acima do player, do mesmo tamanho dele
    const flutua = toca && aberta
    el.classList.toggle('flutua', flutua)
    // sem música tocando ela é uma coluna ao lado. A sala muda junto, sempre: a fila pode acabar com a lista aberta
    el.closest('.sala')?.classList.toggle('com-musica', aberta && !toca)
    if (flutua) requestAnimationFrame(() => {
      const pai = el.offsetParent
      if (!pai || mini.hidden) return
      el.style.cssText = `left:${mini.offsetLeft}px;width:${mini.offsetWidth}px;bottom:${pai.clientHeight - mini.offsetTop + 8}px;max-height:${Math.min(420, mini.offsetTop - 80)}px`
    })
    else el.style.cssText = ''
    if (!toca) return
    if (!mini.firstChild) {
      mini.innerHTML = `<img class="mm-capa" alt=""><span class="mm-txt"><b></b><small></small></span>
        <button class="ctl" data-mm="voltar" title="Voltar" aria-label="Voltar">${svg('voltar')}</button>
        <button class="ctl mm-tocar" data-mm="tocar"></button>
        <button class="ctl" data-mm="pular" title="Pular" aria-label="Pular">${svg('pular')}</button>
        <button class="ctl mm-lupa" data-mm="lupa" title="Procurar música e ver a fila" aria-label="Procurar música e ver a fila">${svg('lupa')}</button>
        <button class="ctl" data-mm="recolher" title="Recolher" aria-label="Recolher o player">${svg('abaixo')}</button><button class="mm-abrir" data-mm="recolher" title="Abrir o player" aria-label="Abrir o player"></button><i class="mm-barra"></i>`
      mini.onclick = (e) => {
        const a = e.target.closest('[data-mm]')?.dataset.mm
        if (a === 'lupa') return alternar()
        if (a === 'recolher') {
          pequeno = !mini.classList.contains('pequeno')
          gravar('musicaPequena', pequeno)
          if (aberta) return alternar()
          return pintarMini()
        }
        if (!a || !posso()) return
        if (a === 'tocar') pedir('tocar', { sim: !m.tocando })
        else pedir(a)
      }
    }
    if (!$('.mm-capa', mini).src.includes(m.atual.id)) $('.mm-capa', mini).src = capa(m.atual.id)
    $('.mm-txt b', mini).textContent = m.atual.titulo
    $('.mm-txt b', mini).title = m.atual.titulo
    $('.mm-txt small', mini).textContent = m.atual.canal
    const b = $('.mm-tocar', mini)
    b.innerHTML = svg(m.tocando ? 'pausa' : 'play')
    b.title = m.tocando ? 'Pausar para os dois' : 'Tocar para os dois'
    b.setAttribute('aria-label', b.title)
    $$('[data-mm=voltar], [data-mm=tocar], [data-mm=pular]', mini).forEach((x) => (x.disabled = !posso()))
    $('.mm-lupa', mini).classList.toggle('ligado', aberta)
  }

  async function procurar(texto) {
    const link = lerLink(texto)
    const sp = !link && linkSpotify(texto)
    if (sp && sp[1] !== 'track') return toast('Do Spotify, cole o link de uma música (Compartilhar, Copiar link da música). Álbum e playlist ainda não.', 8000)
    if (!link && !sp && /^(https?:\/\/|www\.)/i.test(texto)) return toast('Cole um link do YouTube ou de uma música do Spotify, ou procure pelo nome.', 7000)
    if (!outroTem()) return toast(`${nomeOutro} precisa atualizar o Cisco Voice para ouvir junto.`, 7000)
    procurando = true
    pintar()
    const r = await fetch(SITE + '/api/musica?' + new URLSearchParams(sp ? { spotify: sp[2] } : link ? (link.lista ? { lista: link.lista } : { v: link.video }) : { q: texto }))
      .then((x) => x.json())
      .catch(() => ({ erro: 'fora' }))
    if (fechada) return
    procurando = false
    if (r.erro) {
      pintar()
      return toast(ERROS[r.erro] ?? ERROS.fora, 8000)
    }
    $('#mBusca', el).value = ''
    if (sp) {
      // a primeira é a mais parecida; as outras ficam à mão se não for essa
      const achadas = itens(r.itens)
      if (!achadas.length) return pintar(), toast('Não achei essa música do Spotify no YouTube. Tente pelo nome.', 7000)
      resultados = achadas.slice(1)
      pintar()
      return adicionar([achadas[0]])
    }
    if (!link) {
      resultados = itens(r.itens)
      return pintar()
    }
    let lista = itens(r.itens)
    // link de uma música dentro da playlist: começa por ela
    const i = lista.findIndex((x) => x.id === link.video)
    if (i > 0) lista = [...lista.slice(i), ...lista.slice(0, i)]
    pintar()
    if (!lista.length) return toast(ERROS['nao-achei'], 7000)
    adicionar(lista)
  }
  function adicionar(lista) {
    if (!papel) return comecar(lista)
    pedir('adicionar', { lista })
    toast(lista.length > 1 ? `${lista.length} músicas na fila.` : 'Na fila.', 2500)
  }

  $('#mForm', el).onsubmit = (e) => {
    e.preventDefault()
    const t = $('#mBusca', el).value.trim()
    if (t && !procurando) procurar(t)
  }
  $('#mLista', el).onclick = (e) => {
    if (e.target.closest('[data-volta]')) {
      resultados = null
      return pintar()
    }
    if (e.target.closest('[data-continua]')) {
      if (!outroTem()) return toast(`${nomeOutro} precisa atualizar o Cisco Voice para ouvir junto.`, 7000)
      const g = anterior ?? { resto: [], todas: foram }
      const lista = (g.resto.length ? g.resto : g.todas).map(enxuta)
      anterior = null
      if (m && !m.atual) foram = []
      return adicionar(lista)
    }
    const novo = e.target.closest('[data-novo]')
    if (novo) {
      if (novo.classList.contains('foi')) return
      if (!outroTem()) return toast(`${nomeOutro} precisa atualizar o Cisco Voice para ouvir junto.`, 7000)
      novo.classList.add('foi')
      const x = resultados[novo.dataset.novo]
      if (!papel) resultados = null
      return adicionar([x])
    }
    const rec = e.target.closest('[data-rec]')
    if (rec) {
      if (rec.classList.contains('foi')) return
      if (!outroTem()) return toast(`${nomeOutro} precisa atualizar o Cisco Voice para ouvir junto.`, 7000)
      const x = recentes().find((r) => r.id === rec.dataset.rec)
      if (!x) return
      rec.classList.add('foi')
      return adicionar([x])
    }
    const n = e.target.closest('[data-n]')?.dataset.n
    if (!n) return
    if (e.target.closest('.m-tira')) pedir('tirar', { n })
    else if (e.target.closest('.m-toca:enabled')) pedir('agora', { n })
  }
  $('#mTocar', el).onclick = () => pedir('tocar', { sim: !m.tocando })
  $('#mPular', el).onclick = () => pedir('pular')
  $('#mVoltar', el).onclick = () => pedir('voltar')
  $('#mBarra', el).onchange = (e) => pedir('ir', { pos: +e.target.value })
  $('#mVol', el).oninput = (e) => {
    volume = +e.target.value
    gravar('volMusica', volume)
    volumeReal()
  }
  $('#mLivre input', el).onchange = (e) => {
    m.livre = e.target.checked
    gravar('musicaLivre', m.livre)
    contar()
  }
  $('#mFim', el).onclick = () => {
    if (dono()) {
      parar()
      if (anterior) toast('Música parada. A fila ficou guardada: abra a música e clique em Continuar.', 7000)
      return
    }
    saiu = !saiu
    carregado = null
    tocador()
    pintar()
  }
  $('#mRecolher', el).onclick = () => alternar()
  // clicar fora da caixinha também recolhe
  const fora = (e) => el.classList.contains('flutua') && aberta && !e.target.closest('#musica, #miniMusica, .controles, .menu') && alternar()
  document.addEventListener('pointerdown', fora)
  addEventListener('resize', pintarMini)
  function alternar() {
    aberta = !aberta
    resultados = null
    pintar()
    aoMudar()
    if (aberta) $('#mBusca', el).focus()
  }
  const relogio = setInterval(() => !document.hidden && m?.atual && pintarTempo(), 1000)
  pintar()

  return {
    alternar,
    receber,
    // a conexão acabou de (re)abrir: o outro pode ter perdido o estado
    reenviar: () => dono() && contar(),
    outroSaiu,
    get aberta() {
      return aberta
    },
    get tocadas() {
      return tocadas
    },
    get tocando() {
      return !!papel
    },
    setSurdo(s) {
      surdo = s
      volumeReal()
    },
    fechar() {
      fechada = true
      clearInterval(relogio)
      document.removeEventListener('pointerdown', fora)
      removeEventListener('resize', pintarMini)
      clearInterval(ouvirTocador.oi)
      removeEventListener('message', ouvirTocador)
      quadro?.remove()
      quadro = null
    },
  }
}
