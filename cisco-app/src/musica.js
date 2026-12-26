// Música juntos: cada PC toca a mesma música do YouTube, no mesmo ponto. Pela ligação só passam a fila e os comandos.
// Quem põe a primeira música é o dono: a fila de verdade mora no PC dele, e o outro manda pedidos.
// O tocador é uma página na web (public/cisco/tocador.html); o programa fala com ele por postMessage.
import { $, $$, esc, ler, gravar, svg, toast, logo, SITE } from './util.js'

const MAX_FILA = 200
const DESVIO = 1.2 // segundos de diferença que valem um pulo

const ERROS = {
  'sem-chave': 'A busca por nome ainda não está ligada. Cole o link de uma música ou playlist do YouTube.',
  cota: 'As buscas de hoje acabaram. Colar o link continua funcionando.',
  'nao-achei': 'Não achei esse vídeo ou playlist. Confira se ela está pública.',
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
const SEM_CAPA = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><path fill="#8884" d="M0 0h16v9H0z"/><path fill="#aaa" d="M7 6.2V2.6l3-.6v3.6a.9.9 0 1 1-.5-.8V3.1l-2 .4v3a.9.9 0 1 1-.5-.8Z"/></svg>')}`
const recentes = () => itens(ler('musicasRecentes', [])).filter((x) => x.id).map(enxuta)
// Link de música do Spotify: a música é procurada pelo nome no YouTube
export const linkSpotify = (t) => t.match(/open\.spotify\.com\/(?:intl-[\w-]+\/)?(track|album|playlist|artist|episode)\/([A-Za-z0-9]{22})/)
const capa = (id) => (id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : SEM_CAPA)
const porCapa = (img, id) => img.dataset.de !== id && ((img.dataset.de = id), (img.src = capa(id)))
// O que chega do outro PC passa por aqui antes de ir para a tela
// Sem id: veio de uma playlist do Spotify e só é procurada no YouTube quando está para tocar
const item = (x) =>
  /^[\w-]{11}$/.test(x?.id) || (x?.id === '' && x.titulo) ? { id: x.id, titulo: String(x.titulo || 'Sem título').slice(0, 200), canal: String(x.canal || '').slice(0, 100), dur: Number(x.dur) || 0, de: x.de === 'dono' ? 'dono' : 'outro', n: String(x.n ?? '').slice(0, 40) } : null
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
  let m = null // { atual, fila, tocando, livre, v, pos, andando, em }. livre e v são para conversar com versões antigas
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
  let arrasto = null // música da fila sendo arrastada
  let pintada = null // o que está na lista agora
  let volumeAntes = 0.6

  el.innerHTML = `
    <header><h2>${svg('nota')}Música</h2><span class="de-quem" id="mQuem"></span><button class="ctl" id="mFim"></button><button class="ctl" id="mRecolher" title="Recolher" aria-label="Recolher a lista">${svg('abaixo')}</button></header>
    <div class="m-tocador" id="mTocador"></div>
    <div class="m-vazio" id="mVazio">${logo}<b>Escolham a primeira música</b><p>Procure pelo nome, ou cole o link de uma música ou playlist do YouTube ou do Spotify. Ela toca para você e ${esc(nomeOutro)}, no mesmo ponto.</p></div>
    <div class="m-agora" id="mAgora">
      <img class="m-capa" id="mCapa" alt=""><b id="mTitulo"></b><span id="mCanal"></span>
      <div class="m-linha"><time id="mPos"></time><input type="range" id="mBarra" min="0" max="1" step="1" value="0" aria-label="Ponto da música"><time id="mDur"></time></div>
      <div class="m-botoes">
        <button class="ctl" id="mVoltar" title="Voltar" aria-label="Voltar">${svg('voltar')}</button>
        <button class="ctl ligado" id="mTocar"></button>
        <button class="ctl" id="mPular" title="Pular" aria-label="Pular">${svg('pular')}</button>
        <label class="vol" title="Volume da música só para você"><button class="ctl" type="button" id="mCalar" title="Calar a música só para você" aria-label="Calar a música só para você">${svg('som')}</button><input type="range" id="mVol" min="0" max="1" step="0.01" value="${volume}" aria-label="Volume da música só para você"></label>
      </div>
    </div>
    <form id="mForm"><input id="mBusca" autocomplete="off" placeholder="Nome, link ou playlist" aria-label="Procurar música pelo nome, ou colar link de música ou playlist do YouTube ou do Spotify" maxlength="300"><button class="ctl" aria-label="Procurar" title="Procurar">${svg('lupa')}</button></form>
    <div class="m-rola" id="mLista"></div>`

  const posso = () => papel === 'dono' || (papel === 'ouvinte' && m?.livre)
  const dono = () => papel === 'dono'
  const atual2 = () => dono() || m?.v >= 2 // o outro PC já entende mudar a ordem, tocar na hora e parar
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
    if (carregado !== m.atual.n) return // ainda é a anterior falando: a nova está sendo procurada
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
    if (!m.atual.id) return mandar({ cmd: 'pausar' }) // ainda procurando no YouTube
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
    enviar({ musica: tudo ? { atual, fila, tocando, livre, v: 2, andando, vez, pos: alvo() } : { tique: atual?.n, tocando, andando, pos: alvo() } })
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
    if (!m) return
    achar(m.atual)
    achar(m.fila[0])
    tocador()
    contar()
  }
  // Música de playlist do Spotify: procura no YouTube a que tem o mesmo nome e a duração mais parecida.
  // Só a que toca e a seguinte, para não gastar as buscas do dia com o que ninguém vai ouvir.
  async function achar(x) {
    if (!x || x.id || x.indo) return
    x.indo = true
    const r = await fetch(SITE + '/api/musica?' + new URLSearchParams({ q: `${x.titulo} ${x.canal}`.slice(0, 100) }))
      .then((y) => y.json())
      .catch(() => ({ erro: 'fora' }))
    x.indo = false
    if (fechada || !dono() || !(m.atual === x || m.fila.includes(x))) return
    const achadas = itens(r.itens)
    const boa = achadas.find((y) => x.dur && Math.abs(y.dur - x.dur) <= 12) ?? achadas[0]
    if (boa) Object.assign(x, { id: boa.id, dur: boa.dur })
    else if (m.atual !== x) return // tenta de novo quando chegar a vez dela
    else if (r.erro) {
      // sem buscas ou sem internet: para aqui em vez de sair pulando a fila inteira
      m.tocando = false
      toast(ERROS[r.erro] ?? ERROS.fora, 8000)
      return contar()
    } else {
      toast(`Não achei "${x.titulo}" no YouTube. ${m.fila.length ? 'Pulei para a próxima.' : ''}`, 6000)
      return proxima()
    }
    mudouDono()
  }
  const comandos = {
    adicionar({ lista }, de) {
      const novos = itens(lista).map((x) => ({ ...x, de, n: crypto.randomUUID().slice(0, 8) }))
      const cabem = novos.slice(0, MAX_FILA - m.fila.length)
      m.fila.push(...cabem)
      if (!m.atual) zerar(m.fila.shift() ?? null)
      return cabem
    },
    // toca na hora uma que já está na fila (n) ou uma nova (lista). O resto da fila continua na mesma ordem
    agora({ n, lista }, de) {
      const [nova] = lista ? itens(lista) : []
      if (nova) {
        if (m.atual) antes.push(m.atual)
        return void zerar({ ...nova, de, n: crypto.randomUUID().slice(0, 8) })
      }
      const i = m.fila.findIndex((x) => x.n === n)
      if (i < 0) return
      if (m.atual) antes.push(m.atual)
      zerar(m.fila.splice(i, 1)[0])
    },
    tirar({ n }) {
      m.fila = m.fila.filter((x) => x.n !== n)
    },
    // põe uma música da fila logo antes de outra; sem outra, vai para o fim
    mover({ n, antesDe }) {
      const x = m.fila.find((y) => y.n === n)
      if (!x || n === antesDe) return
      m.fila = m.fila.filter((y) => y !== x)
      const i = m.fila.findIndex((y) => y.n === antesDe)
      m.fila.splice(i < 0 ? m.fila.length : i, 0, x)
    },
    embaralhar() {
      for (let i = m.fila.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[m.fila[i], m.fila[j]] = [m.fila[j], m.fila[i]]
      }
    },
    parar(_, de) {
      parar()
      if (de === 'outro') toast(`${nomeOutro} parou a música. A fila ficou guardada.`)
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
    m = { atual: null, fila: [], tocando: false, livre: true, pos: 0, andando: false, em: Date.now() }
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
      return toast(`${nomeOutro} parou a música. A fila ficou guardada.`)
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
    m = { atual: item(r.atual), fila: itens(r.fila), tocando: !!r.tocando, livre: !!r.livre, v: Number(r.v) || 1, andando: !!r.andando, pos: Number(r.pos) || 0, em: Date.now() }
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
    if (!m.atual.id) achar(m.atual)
    achar(m.fila[0])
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
  // uma música que ainda não está na fila: clicar põe no fim dela, o botão toca na hora
  const nova = (x, dado, fim = '') =>
    `<div class="m-item" ${dado}><button class="m-toca" data-por title="Pôr no fim da fila"><img src="${capa(x.id)}" alt="" loading="lazy"><span><b>${esc(x.titulo)}</b><small>${esc(x.canal)}${fim}</small></span></button>${
      !papel || (posso() && atual2()) ? `<button class="ctl m-ja" data-ja title="Tocar agora" aria-label="Tocar agora">${svg('play')}</button>` : ''
    }<button class="ctl m-mais" data-por title="Pôr no fim da fila" aria-label="Pôr no fim da fila">${svg('mais2')}</button></div>`
  function pintarLista() {
    if (arrasto) return // termina de arrastar primeiro
    const caixa = $('#mLista', el)
    // só redesenha o que mudou de verdade: senão a rolagem e o foco se perdem a cada segundo
    const por = (html) => {
      if (html === pintada) return
      pintada = html
      const n = document.activeElement?.closest('#mLista [data-n]')?.dataset.n
      caixa.innerHTML = html
      if (n) $(`[data-n="${CSS.escape(n)}"] button`, caixa)?.focus({ preventScroll: true })
    }
    if (procurando) return por('<p class="m-aviso">Procurando...</p>')
    if (resultados) {
      return por(`<div class="m-cab"><b>Resultados</b><button class="bt" data-volta>Voltar à fila</button></div>${
        resultados.map((x, i) => nova(x, `data-novo="${i}"`, x.dur ? ', ' + tempo(x.dur) : '')).join('') || '<p class="m-aviso">Nada com esse nome.</p>'
      }`)
    }
    const f = m?.fila ?? []
    // a fila que ficou para trás, para voltar com um clique
    const g = anterior ?? (m && !m.atual && foram.length > 1 ? { resto: [], todas: foram } : null)
    const quantas = (g?.resto.length || g?.todas.length) ?? 0
    const volta = quantas
      ? `<div class="m-guardada"><span class="m-pilha">${(g.resto.length ? g.resto : g.todas).slice(0, 3).map((x) => `<img src="${capa(x.id)}" alt="">`).join('')}</span><span><b>${g.resto.length ? 'A fila de antes ficou guardada' : 'A fila acabou'}</b><small>${quantas} ${quantas > 1 ? 'músicas' : 'música'}</small></span><button class="bt cheio" data-continua>${g.resto.length ? 'Continuar' : 'Tocar de novo'}</button></div>`
      : ''
    const rec = recentes().filter((x) => x.id !== m?.atual?.id).slice(0, 8)
    const deNovo = rec.length && !f.length ? `<div class="m-cab"><b>Tocaram por aqui</b></div>${rec.map((x) => nova(x, `data-rec="${esc(x.id)}"`)).join('')}` : ''
    if (!m) return por(volta + deNovo)
    const mexe = posso() && atual2()
    por(`${m.atual ? '' : volta}${f.length || !deNovo ? `<div class="m-cab"><b>Na fila</b><span>${f.length || ''}</span>${mexe && f.length > 2 ? '<button class="bt" data-embaralha>Embaralhar</button>' : ''}</div>` : ''}${
      f
        .map((x, i) => {
          const meu = dono() ? x.de === 'dono' : x.de === 'outro'
          return `<div class="m-item" data-n="${esc(x.n)}">${mexe ? `<button class="m-alca" title="Arraste para mudar a ordem" aria-label="Mudar a ordem de ${esc(x.titulo)}: setas para cima e para baixo">${i + 1}</button>` : `<i class="m-alca">${i + 1}</i>`}<button class="m-toca" ${posso() ? `title="Tocar agora"` : 'disabled'}><img src="${capa(x.id)}" alt="" loading="lazy"><span><b>${esc(x.titulo)}</b><small>${x.canal ? esc(x.canal) + ', ' : ''}${meu ? 'você colocou' : esc(nomeOutro) + ' colocou'}</small></span></button>${
            posso() || meu ? `<button class="ctl m-tira" title="Tirar da fila" aria-label="Tirar da fila">${svg('fechar')}</button>` : ''
          }</div>`
        })
        .join('') || (deNovo ? '' : '<p class="m-aviso">Vazia. Procure pelo nome ou cole uma música ou playlist do YouTube ou do Spotify.</p>')
    }${m.atual ? volta : ''}${deNovo}`)
  }
  function pintar() {
    if (fechada) return
    const toca = !!m?.atual
    el.hidden = !aberta
    el.classList.toggle('tocando', toca && !saiu)
    $('#mVazio', el).hidden = toca || !!resultados || procurando || !!m?.fila.length || !!recentes().length || !!anterior
    $('#mTocador', el).hidden = !toca || saiu
    $('#mAgora', el).hidden = !toca
    $('#mQuem', el).textContent = !papel ? '' : posso() ? 'Os dois controlam' : `${nomeOutro} controla`
    const fim = $('#mFim', el)
    const dica = atual2() ? 'Parar a música para os dois' : saiu ? 'Voltar a ouvir' : 'Parar de ouvir só aqui'
    fim.hidden = !papel
    fim.innerHTML = saiu ? svg('fone') + 'Ouvir' : svg('parar') + 'Parar'
    fim.title = dica
    fim.setAttribute('aria-label', dica)
    if (toca) {
      $('#mTitulo', el).textContent = m.atual.titulo
      $('#mTitulo', el).title = m.atual.titulo
      $('#mCanal', el).textContent = m.atual.canal
      porCapa($('#mCapa', el), m.atual.id)
      const b = $('#mTocar', el)
      b.innerHTML = svg(m.tocando ? 'pausa' : 'play')
      b.title = m.tocando ? 'Pausar para os dois' : 'Tocar para os dois'
      b.setAttribute('aria-label', b.title)
      $$('#mTocar, #mPular, #mVoltar, #mBarra', el).forEach((x) => (x.disabled = !posso()))
      pintarTempo()
    }
    pintarMini()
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
    porCapa($('.mm-capa', mini), m.atual.id)
    $('.mm-txt b', mini).textContent = m.atual.titulo
    $('.mm-txt b', mini).title = m.atual.titulo
    $('.mm-txt small', mini).textContent = m.atual.id ? m.atual.canal : 'Procurando no YouTube...'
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
    if (sp && !['track', 'playlist', 'album'].includes(sp[1])) return toast('Do Spotify, cole o link de uma música, playlist ou álbum.', 7000)
    if (!link && /[?&]list=(RD|WL|LL)/.test(texto)) return toast('Essa lista é só da sua conta no YouTube. Crie uma playlist pública ou não listada e cole o link dela.', 8000)
    if (!link && !sp && /^(https?:\/\/|www\.)/i.test(texto)) return toast('Cole um link do YouTube ou de uma música do Spotify, ou procure pelo nome.', 7000)
    if (!outroTem()) return toast(`${nomeOutro} precisa atualizar o Cisco Voice para ouvir junto.`, 7000)
    procurando = true
    pintar()
    const r = await fetch(SITE + '/api/musica?' + new URLSearchParams(sp ? { [sp[1] === 'track' ? 'spotify' : sp[1]]: sp[2] } : link ? (link.lista ? { lista: link.lista } : { v: link.video }) : { q: texto }))
      .then((x) => x.json())
      .catch(() => ({ erro: 'fora' }))
    if (fechada) return
    procurando = false
    if (r.erro) {
      pintar()
      return toast(ERROS[r.erro] ?? ERROS.fora, 8000)
    }
    $('#mBusca', el).value = ''
    if (sp?.[1] === 'track') {
      // a primeira é a mais parecida; as outras ficam à mão se não for essa
      const achadas = itens(r.itens)
      if (!achadas.length) return pintar(), toast('Não achei essa música do Spotify no YouTube. Tente pelo nome.', 7000)
      resultados = achadas.slice(1)
      pintar()
      return adicionar([achadas[0]])
    }
    if (!link && !sp) {
      resultados = itens(r.itens)
      return pintar()
    }
    const lista = itens(r.itens) // playlist entra sempre na ordem dela
    pintar()
    if (!lista.length) return toast(ERROS['nao-achei'], 7000)
    adicionar(lista)
  }
  function adicionar(lista) {
    if (!papel) {
      comecar(lista)
      return void (lista.length > 1 && toast(`${lista.length} músicas, na ordem da playlist.`, 3500))
    }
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
    if (e.target.closest('[data-embaralha]')) return pedir('embaralhar')
    const novo = e.target.closest('[data-novo], [data-rec]')
    if (novo) {
      const ja = e.target.closest('[data-ja]')
      if (!ja && (!e.target.closest('[data-por]') || novo.classList.contains('foi'))) return
      if (!outroTem()) return toast(`${nomeOutro} precisa atualizar o Cisco Voice para ouvir junto.`, 7000)
      const x = novo.dataset.novo ? resultados?.[novo.dataset.novo] : recentes().find((r) => r.id === novo.dataset.rec)
      if (!x) return
      if (!papel) resultados = null
      if (ja && papel) return pedir('agora', { lista: [x] })
      novo.classList.add('foi')
      return adicionar([x])
    }
    const n = e.target.closest('[data-n]')?.dataset.n
    if (!n) return
    if (e.target.closest('.m-tira')) pedir('tirar', { n })
    else if (e.target.closest('.m-toca:enabled')) pedir('agora', { n })
  }
  // mudar a ordem: arrastar pelo número, ou as setas do teclado nele
  $('#mLista', el).onpointerdown = (e) => {
    const alca = e.target.closest('button.m-alca')
    if (!alca || e.button) return
    e.preventDefault()
    const linha = alca.closest('.m-item')
    const caixa = $('#mLista', el)
    const ordem = () => $$('.m-item[data-n]', caixa)
    const inicio = ordem().indexOf(linha)
    arrasto = linha
    linha.classList.add('arrasta')
    let y = e.clientY
    const andar = () => {
      const c = caixa.getBoundingClientRect()
      if (y < c.top + 30) caixa.scrollTop -= 9
      else if (y > c.bottom - 30) caixa.scrollTop += 9
      const outras = ordem().filter((x) => x !== linha)
      const depois = outras.find((x) => y < x.getBoundingClientRect().top + x.offsetHeight / 2)
      if (depois ? linha.nextElementSibling !== depois : outras.length && linha.previousElementSibling !== outras.at(-1)) depois ? depois.before(linha) : outras.at(-1).after(linha)
    }
    const mexeu = (ev) => (y = ev.clientY)
    const timer = setInterval(andar, 16)
    const soltar = (ev) => {
      clearInterval(timer)
      removeEventListener('pointermove', mexeu)
      removeEventListener('pointerup', soltar)
      removeEventListener('pointercancel', soltar)
      if (ev.type === 'pointerup') andar()
      const l = ordem()
      const i = l.indexOf(linha)
      arrasto = pintada = null
      if (ev.type === 'pointerup' && i !== inicio && papel) pedir('mover', { n: linha.dataset.n, antesDe: l[i + 1]?.dataset.n ?? null })
      pintarLista()
    }
    addEventListener('pointermove', mexeu)
    addEventListener('pointerup', soltar)
    addEventListener('pointercancel', soltar)
  }
  $('#mLista', el).onkeydown = (e) => {
    const n = e.target.closest('button.m-alca')?.closest('[data-n]').dataset.n
    const passo = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (!n || !passo) return
    e.preventDefault()
    const i = m.fila.findIndex((x) => x.n === n)
    if (i + passo < 0 || i + passo >= m.fila.length) return
    pedir('mover', { n, antesDe: m.fila[passo < 0 ? i - 1 : i + 2]?.n ?? null })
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
  function calar() {
    if (volume) volumeAntes = volume
    volume = volume ? 0 : volumeAntes
    $('#mVol', el).value = volume
    gravar('volMusica', volume)
    volumeReal()
  }
  $('#mCalar', el).onclick = calar
  $('#mFim', el).onclick = () => {
    if (atual2()) {
      const guardou = m.fila.length || m.atual
      pedir('parar')
      if (guardou) toast('Música parada. A fila ficou guardada: abra a música e clique em Continuar.', 7000)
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
    // atalhos do teclado: tocar, pular e voltar valem para os dois; calar é só aqui
    comando(qual) {
      if (qual === 'calar') return papel && calar()
      if (!m?.atual || !posso()) return
      if (qual === 'tocar') pedir('tocar', { sim: !m.tocando })
      else pedir(qual)
    },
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
