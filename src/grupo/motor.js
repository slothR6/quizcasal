// Sala em grupo: de 2 a 8 pessoas, cada uma no próprio aparelho, sem login.
// É um motor separado do jogo a dois (main.js), mas guarda tudo nas mesmas duas tabelas, sem mudar o banco:
//   quiz_salas.perguntas = { grupo: true }           diz que a sala é de grupo
//   quiz_respostas.jogador é sempre 1, e `passo` diz de quem e do que é a linha:
//     0..7          quem está na sala: { id, tok, nome, visual, saiu }. Entrar = conseguir inserir a linha de um lugar livre
//     100 + lugar   o jogo que a pessoa quer jogar
//     1000 + p      a partida p começou: { jogo: { tipo, conteudo }, slots }      trava (só um aparelho consegue gravar)
//     2000 + p      a partida p foi encerrada no meio                             trava
//     3000 + p      o resultado da partida p: { pos }                             trava
//     B = 100000 * (p + 1), a faixa da partida p:
//       B + k                       avanço k: { i } é a fase nova                 trava
//       B + 1000 + 16 * i + lugar   o que a pessoa fez na fase i
//       B + 40000 + i               desenho inteiro da fase i, pra quem chega no meio
//       B + 50000 + n               lance n dos jogos de vez: { i, j, m }         trava
// Qualquer aparelho pode avançar o jogo: se quem criou a sala cair, a partida continua.
import { backend, modoLocal, P_PING } from '../backend.js'
import { som, musica, controlesDeSom } from '../som.js'
import { arte } from '../votacao.js'
import { celular } from '../tela.js'
import { meuVisual, limpo } from '../visual.js'
import { abrirLoja, provaDoJogo, pintarProvas } from '../loja.js'
import { anotarUsados } from '../jogos.js'
import { botoesDoTopo, podeEncher, cheia, encher, esvaziar } from '../hud.js'
import { LUGARES, cor, esc, rosto, classificar, caraDe, plural, juntos } from './base.js'
import { JOGOS_GRUPO, SECOES, TIPOS, VELOZ, gerarGrupo } from './catalogo.js'
import { festejarGrupo } from './festejo.js'
import './grupo.css'

const P_VOTO = 100, P_INICIO = 1000, P_FIM = 2000, P_PLACAR = 3000, FAIXA = 100000, RESP = 1000, DESENHO = 40000, LANCE = 50000
const RITMO = 5000, SILENCIO = 17000, CARENCIA = 12000
const TEMPO = { regras: 25, contagem: 4, revela: 8 }
const store = modoLocal ? sessionStorage : localStorage
const SESSAO = 'quiz-casal:grupo', APARELHO = 'quiz-casal:aparelho'
const novoId = () => Math.random().toString(36).slice(2, 10)
const lerData = (t) => Date.parse(String(t).replace(/(\.\d{3})\d+/, '$1').replace(' ', 'T'))
const igual = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()
function aparelho() { let t = store.getItem(APARELHO); if (!t) store.setItem(APARELHO, (t = novoId())); return t }

export function criarGrupo({ app, chat, aoEntrar, aoSair, folha }) {
  let s = null // { codigo, slot, id, nome, tok }
  let sala = null, canal = null, linhas = new Map(), versao = 0, memo = {}
  let offset = 0, sincronizado = false, chaveTela = '', verLobby = false, partidaVista = -1
  let fases = [], fasesDe = '', rasc = {}, timers = []
  const raiz = document.documentElement
  const agora = () => Date.now() + offset
  const ativo = () => !!s

  // ------------------------------------------------------------ linhas
  const ehTrava = (p) => (p >= P_INICIO && p < 4000) || (p >= FAIXA && (p % FAIXA < RESP || p % FAIXA >= LANCE))
  function aplicar({ passo, valor, criada_em }, daqui) {
    if (!Number.isInteger(passo) || passo < 0 || !valor) return false
    const ja = linhas.get(passo)
    if (ja) {
      if (ehTrava(passo)) { if (!ja.provisoria) return false } // a primeira que entrou no banco é a que vale
      else { const v = valor._v || 0, vja = ja.valor._v || 0; if (v < vja || (v === vja && !ja.daqui)) return false }
    }
    linhas.set(passo, { passo, valor, em: lerData(criada_em), daqui: daqui === true, provisoria: daqui === 'provisoria' })
    versao++
    return true
  }

  // ------------------------------------------------------------ a partida, montada a partir das linhas
  function estado() {
    if (memo.v === versao) return memo.st
    const membros = {}, votos = {}, pos = []
    let p = -1
    for (const [n, l] of linhas) {
      if (n < LUGARES) membros[n] = l.valor
      else if (n >= P_VOTO && n < P_VOTO + LUGARES) votos[n - P_VOTO] = l.valor
      else if (n >= P_INICIO && n < P_FIM) p = Math.max(p, n - P_INICIO)
      else if (n >= P_PLACAR && n < 4000) pos.push(l.valor)
    }
    const st = { membros, votos, pos, p, inicio: null, resp: {}, lances: {}, nLances: 0, ev: null, acabou: false }
    if (p >= 0) {
      const ini = linhas.get(P_INICIO + p), B = FAIXA * (p + 1)
      st.inicio = ini.valor; st.encerrada = linhas.get(P_FIM + p)?.valor || null
      st.ev = { k: 0, i: 0, desde: ini.em }; st.quando = { 0: ini.em }
      const lances = []
      for (const [n, l] of linhas) {
        const r = n - B
        if (r <= 0 || r >= FAIXA) continue
        if (r < RESP) { st.quando[l.valor.i] = l.em; if (r > st.ev.k) st.ev = { k: r, i: l.valor.i, desde: l.em } }
        else if (r < DESENHO) { const i = Math.floor((r - RESP) / 16); (st.resp[i] ||= {})[(r - RESP) % 16] = l.valor }
        else if (r >= LANCE) lances[r - LANCE] = l
      }
      while (lances[st.nLances]) { const l = lances[st.nLances++]; (st.lances[l.valor.i] ||= []).push({ j: l.valor.j, m: l.valor.m, em: l.em }) }
      if (fasesDe !== st.inicio.id) montarFases(st)
      st.f = fases[st.ev.i]
      // quem chega no meio entra direto nos jogos em que todo mundo joga junto; nos de vez, assiste
      const jogo = JOGOS_GRUPO[st.inicio.jogo.tipo], depois = Object.keys(membros).map(Number).filter((j) => !st.inicio.slots.includes(j) && !membros[j].saiu)
      st.jog = jogo.livre ? [...st.inicio.slots, ...depois] : st.inicio.slots
      st.pts = somar(st, st.ev.i)
    }
    memo = { v: versao, st }
    return st
  }
  function montarFases(st) {
    const { jogo, slots, id } = st.inicio
    fasesDe = id; fases = []; rasc = {}
    const add = (f) => (fases.push({ dur: TIPOS[f.tipo]?.dur || TEMPO[f.tipo] || 30, ...f }), fases.length - 1)
    add({ tipo: 'regras' }); add({ tipo: 'contagem' })
    JOGOS_GRUPO[jogo.tipo].fases(jogo.conteudo, add, slots)
    add({ tipo: 'final', dur: 0 })
    if (VELOZ) for (const f of fases) if (f.dur && !f.fixa) f.dur = Math.max(f.tipo === 'contagem' ? 2 : 3, f.dur / 5)
    anotarUsados(jogo.conteudo)
  }
  function somar(st, ate) {
    const pts = Object.fromEntries(st.jog.map((j) => [j, 0]))
    for (let i = 0; i < ate; i++) { const r = TIPOS[fases[i].tipo]?.pontos?.(fases[i], i, st); if (r) for (const j in r) if (j in pts) pts[j] += r[j] }
    return pts
  }
  // o que cada jogo recebe pra montar a tela e reagir
  function contexto(st = estado(), i = st.ev?.i) {
    const f = fases[i]
    return {
      f, i, st, app, fases, eu: s.slot, jog: st.jog || [], quem: presentes(st), espectador: !!st.jog && !st.jog.includes(s.slot),
      resp: st.resp[i] || {}, minha: st.resp[i]?.[s.slot], lances: st.lances[i] || [], rasc: (rasc[i] ||= {}),
      desde: st.quando?.[i] ?? st.ev?.desde, passou: st.ev ? (agora() - st.ev.desde) / 1000 : 0, resta: f?.dur ? Math.max(0, f.dur - (agora() - st.ev.desde) / 1000) : 0,
      nome: (j) => esc(st.membros[j]?.nome || '...'), rosto: (j) => rosto(st.membros[j]?.visual, j), cor, visual: (j) => limpo(st.membros[j]?.visual), ausente: (j) => ausente(j, st),
      gravar: (v) => gravar(FAIXA * (st.p + 1) + RESP + 16 * i + s.slot, v), mover: (m, j = s.slot) => mover(i, m, j),
      guardarDesenho: (v) => gravar(FAIXA * (st.p + 1) + DESENHO + i, v), lerDesenho: (n = i) => linhas.get(FAIXA * (st.p + 1) + DESENHO + n)?.valor,
      buscarDesenho: () => buscar([[FAIXA * (st.p + 1) + DESENHO + i, FAIXA * (st.p + 1) + DESENHO + i + 1]]),
      transmitir: (ev, d) => canal?.transmitir(ev, d), agora, redesenhar: () => desenhar(true), mostra,
      de: (n) => contexto(st, n),
      // quanto esperar entre um aviso ao vivo e outro: o plano grátis aguenta umas 100 mensagens por segundo, somando quem manda e quem recebe
      ritmo: Math.max(120, (presentes(st).length ** 2 / 45) * 1000),
    }
  }

  // ------------------------------------------------------------ gravar
  const aGuardar = new Map()
  let guardando = false
  const semRede = document.querySelector('.sem-rede')
  function gravar(passo, valor) { // aparece aqui na hora, vai direto pros outros e o banco recebe por trás
    const ja = linhas.get(passo), l = { passo, criada_em: new Date(agora()).toISOString(), valor: { ...structuredClone(valor), _v: Math.max(Math.round(agora()), (ja?.valor._v || 0) + 1) } }
    aplicar(l, true)
    if (passo % FAIXA < DESENHO || passo < FAIXA) canal?.transmitir('linha', l)
    aGuardar.set(s.codigo + ':' + passo, { codigo: s.codigo, ...l })
    guardar(); logo()
  }
  async function guardar() {
    if (guardando) return
    guardando = true
    let falhas = 0
    while (aGuardar.size) {
      const [k, l] = aGuardar.entries().next().value
      aGuardar.delete(k)
      try { await backend.responder(l.codigo, l.passo, 1, l.valor); falhas = 0 } catch (e) {
        console.warn(e)
        if (!aGuardar.has(k)) aGuardar.set(k, l)
        await new Promise((ok) => setTimeout(ok, Math.min(5000, 600 * ++falhas)))
      }
      if (semRede) semRede.hidden = falhas < 2
    }
    guardando = false
  }
  const tentou = new Map()
  async function trava(passo, valor) {
    if (linhas.has(passo) || Date.now() - (tentou.get(passo) || 0) < 1800) return false
    tentou.set(passo, Date.now())
    const { codigo } = s
    try {
      const r = await backend.inserir(codigo, passo, 1, valor)
      if (s?.codigo !== codigo) return false
      if (!r.ok) { await carregar(); return false }
      const l = { passo, valor, criada_em: r.criada_em }
      canal?.transmitir('linha', l)
      if (aplicar(l)) desenhar()
      return true
    } catch (e) { console.warn(e); tentou.set(passo, Date.now() - 1100); return false }
  }
  // lances dos jogos de vez: uma fila única, em ordem. O lugar na fila é disputado no banco, então nunca há dois lances no mesmo lugar
  let fila = Promise.resolve()
  function mover(i, m, j) {
    const st = estado(), B = FAIXA * (st.p + 1) + LANCE, { codigo } = s, passo = B + st.nLances, valor = { i, j, m, id: novoId() }
    aplicar({ passo, valor, criada_em: new Date(agora()).toISOString() }, 'provisoria'); logo()
    fila = fila.then(async () => {
      for (let t = 0; s?.codigo === codigo; t++) {
        const l = linhas.get(passo)
        if (l?.valor.id !== valor.id) return // outro lance ficou com este lugar
        try {
          const r = await backend.inserir(codigo, passo, 1, valor)
          if (s?.codigo !== codigo) return
          if (r.ok) { const pronta = { passo, valor, criada_em: r.criada_em }; linhas.set(passo, { passo, valor, em: lerData(r.criada_em) }); versao++; canal?.transmitir('linha', pronta); return }
          // perdeu o lugar, ou a resposta se perdeu no caminho: tira o que era palpite e olha o que vale
          for (const [n, x] of linhas) if (n >= passo && x.provisoria) linhas.delete(n)
          versao++
          await carregar()
          // outra pessoa jogou no mesmo instante: se o lance continua valendo, tenta no lugar seguinte
          const c = s?.codigo === codigo && contexto()
          if (c?.f && c.i === i && ![...linhas.values()].some((x) => x.valor.id === valor.id) && TIPOS[c.f.tipo].vale?.(c, j, m)) mover(i, m, j)
          return
        } catch (e) { console.warn(e); await new Promise((ok) => setTimeout(ok, Math.min(4000, 500 * (t + 1)))) }
      }
    })
  }

  // ------------------------------------------------------------ carregar
  let buscando = null
  async function buscar(faixas) {
    const { codigo } = s
    const d = await backend.faixas(codigo, faixas)
    if (s?.codigo !== codigo) return
    let mudou = false
    for (const l of d) if (aplicar(l)) mudou = true
    if (mudou) logo()
  }
  // `tudo`: a partida inteira (entrou agora ou voltou pro jogo). Senão, só o que pode ter mudado
  async function carregar(tudo) {
    if (!s) return
    if (buscando) return buscando
    buscando = (async () => {
      try {
        if (tudo || !sincronizado) {
          const { codigo } = s
          sala ||= await backend.olharSala(codigo)
          if (s?.codigo !== codigo) return
          if (!sala) return desenhar(true)
          await buscar([[0, 4000]])
          const p = estado().p
          if (p >= 0 && s) await buscar([[FAIXA * (p + 1), FAIXA * (p + 2)]])
          sincronizado = true
        } else {
          const antes = estado(), B = FAIXA * (antes.p + 1)
          const lista = [[0, P_INICIO], [P_INICIO + antes.p + 1, P_INICIO + antes.p + 4]]
          if (antes.p >= 0) lista.push([P_FIM + antes.p, P_FIM + antes.p + 1], [P_PLACAR + antes.p, P_PLACAR + antes.p + 1], [B + antes.ev.k, B + RESP], [B + RESP + 16 * Math.max(0, antes.ev.i - 3), B + DESENHO], [B + LANCE + antes.nLances, B + FAIXA])
          await buscar(lista)
          const p = estado().p
          if (p !== antes.p && s) await buscar([[FAIXA * (p + 1), FAIXA * (p + 2)]])
        }
      } catch (e) { console.warn(e) }
    })()
    try { await buscando } finally { buscando = null }
  }
  async function acertarRelogio() { // fica com a medida mais rápida de três: é a que erra menos
    let melhor = Infinity
    for (let n = 0; n < 3 && s; n++) try {
      const t0 = Date.now(), r = await backend.inserir(s.codigo, P_PING - Math.floor(Math.random() * 1e8), 1, {}), t1 = Date.now()
      if (r.ok && t1 - t0 < melhor) { melhor = t1 - t0; offset = lerData(r.criada_em) - (t0 + t1) / 2 }
    } catch (e) { console.warn('relógio', e) }
  }

  // ------------------------------------------------------------ quem está aqui
  let vivos = new Map(), ligadoEm = 0
  const avisarVivo = () => s && canal?.transmitir('vivo', { j: s.slot, id: s.id, fora: document.visibilityState === 'hidden' })
  let respondeu = 0
  function chegouVivo(m) {
    if (!Number.isInteger(m?.j) || m.j === s?.slot) return
    const antes = vivos.get(m.j), novo = !antes || Date.now() - antes.visto > SILENCIO
    vivos.set(m.j, { visto: Date.now(), foraDesde: m.fora ? antes?.foraDesde || Date.now() : 0 })
    if (novo && Date.now() - respondeu > 1000) { respondeu = Date.now(); setTimeout(avisarVivo, Math.random() * 400) } // quem chegou precisa saber de mim
    if (!estado().membros[m.j]) carregar()
    if (novo) logo()
  }
  function ausente(j, st = estado()) {
    const m = st.membros[j]
    if (!m || m.saiu) return true
    if (j === s.slot) return false
    const desde = canal?.desde() || 0
    if (!desde) return false // sem ligação ao vivo não dá pra saber: o relógio de cada fase resolve
    const v = vivos.get(j)
    if (v?.foraDesde && Date.now() - v.foraDesde > CARENCIA) return true
    return Date.now() - Math.max(v?.visto || 0, desde, ligadoEm) > SILENCIO
  }
  const presentes = (st = estado()) => Object.keys(st.membros).map(Number).filter((j) => !ausente(j, st))
  const anfitriao = (st = estado()) => presentes(st).sort((a, b) => a - b)[0] ?? s.slot
  // um aparelho tenta primeiro e os outros esperam um pouco, pra não irem todos juntos ao banco
  const minhaFila = (st) => Math.max(0, presentes(st).sort((a, b) => a - b).indexOf(s.slot))

  // ------------------------------------------------------------ entrar e sair
  async function conectar(sessao) {
    desligar()
    s = sessao; store.setItem(SESSAO, JSON.stringify(s)); aoEntrar()
    sala = null; linhas = new Map(); versao++; sincronizado = false; chaveTela = ''; verLobby = false; partidaVista = -1; fasesDe = ''; fases = []; rasc = {}; vivos = new Map(); tentou.clear(); fila = Promise.resolve()
    ligadoEm = Date.now()
    canal = backend.assinarGrupo(s.codigo, {
      linha: (l) => { if (aplicar(l || {})) { const j = l.passo < LUGARES ? l.passo : null; if (j != null && !l.valor.saiu) chegouVivo({ j }); logo() } },
      vivo: chegouVivo,
      traco: (m) => { const c = s && contexto(); if (c?.f) TIPOS[c.f.tipo]?.chegou?.(c, 'traco', m) },
      corrida: (m) => { const c = s && contexto(); if (c?.f) TIPOS[c.f.tipo]?.chegou?.(c, 'corrida', m) },
      ligou: () => { ligadoEm = Date.now(); avisarVivo(); carregar() },
    })
    desenhar(true)
    let voltas = 0
    timers = [
      setInterval(tique, 200),
      setInterval(() => { voltas++; if (document.visibilityState === 'visible' || voltas % 4 === 0) carregar(voltas % 12 === 0) }, 2500),
      setInterval(avisarVivo, RITMO),
    ]
    if (!modoLocal && !offset) acertarRelogio()
    await carregar(true)
    if (s !== sessao) return
    const eu = estado().membros[s.slot]
    if (eu && eu.tok === s.tok && (eu.saiu || JSON.stringify(eu.visual) !== JSON.stringify(rostoMeu()))) gravarEu({ saiu: false })
    chat.ligar(s.codigo, s.slot, (j) => estado().membros[j]?.nome || '', 'amigos', cor)
    desenhar(true)
  }
  const rostoMeu = () => meuVisual()
  function gravarEu(muda) { const { _v, ...antes } = estado().membros[s.slot]; gravar(s.slot, { ...antes, visual: rostoMeu(), ...muda }) }

  async function criar(nome) {
    const { codigo } = await backend.criarSala(nome, { grupo: true, modo: 'amigos' })
    await sentar(codigo, nome, [])
  }
  async function sentar(codigo, nome, ocupados) {
    const id = novoId(), tok = aparelho()
    for (let slot = 0; slot < LUGARES; slot++) {
      if (ocupados.includes(slot)) continue
      const valor = { id, tok, nome, visual: rostoMeu(), saiu: false, _v: Date.now() }
      const r = await backend.inserir(codigo, slot, 1, valor)
      if (r.ok) return conectar({ codigo, slot, id, nome, tok })
    }
    return null
  }
  // devolve { repetido: true } quando já tem alguém com esse apelido e é preciso confirmar quem é
  async function entrar(codigo, nome, souEu) {
    const d = (await backend.faixas(codigo, [[0, LUGARES]])).map((l) => ({ slot: l.passo, ...l.valor })), tok = aparelho()
    const meu = d.find((m) => m.tok === tok) || null, xara = d.find((m) => igual(m.nome, nome))
    const volta = async (m) => {
      await backend.responder(codigo, m.slot, 1, { id: m.id, tok, nome, visual: rostoMeu(), saiu: false, _v: Date.now() })
      await conectar({ codigo, slot: m.slot, id: m.id, nome, tok })
      canal?.transmitir('linha', { passo: m.slot, valor: linhas.get(m.slot)?.valor, criada_em: new Date().toISOString() })
      return {}
    }
    if (xara && xara.tok !== tok && !souEu) return { repetido: true }
    if (xara && (souEu || xara.tok === tok)) return volta(xara)
    if (meu) return volta(meu) // mesmo aparelho com outro apelido: troca o nome e continua no lugar
    if (await sentar(codigo, nome, d.map((m) => m.slot))) return {}
    if (s) return {}
    // sala cheia: o lugar de quem saiu pode ser usado
    const agoraD = (await backend.faixas(codigo, [[0, LUGARES]])).map((l) => ({ slot: l.passo, ...l.valor })), vago = agoraD.find((m) => m.saiu)
    if (!vago) throw new Error(`Essa sala já está cheia (${LUGARES} pessoas).`)
    return volta({ slot: vago.slot, id: novoId() })
  }
  function desligar() {
    timers.forEach(clearInterval); timers = []
    canal?.parar(); canal = null
    chat.desligar()
  }
  function sair(avisa = true) {
    if (!s) return
    const { codigo, nome } = s, eu = estado().membros[s.slot]
    if (avisa && eu?.tok === s.tok) { gravarEu({ saiu: true }); localStorage.setItem('quiz-casal:ultima', JSON.stringify({ codigo, nome, com: 'a turma', modo: 'grupo', em: Date.now() })) }
    desligar()
    store.removeItem(SESSAO)
    s = null; sala = null; raiz.classList.remove('imerso', 'em-cena', 'em-grupo'); esvaziar()
    aoSair()
  }

  // ------------------------------------------------------------ relógio do jogo
  let acabouEm = {}, jaFinalizei = ''
  function tique() {
    if (!s || !sincronizado || !sala) return
    const st = estado()
    if (telaEspecial(st)) return
    if (!st.ev || st.encerrada) { pintarLobby(st); return }
    const c = contexto(st), { f } = c, T = TIPOS[f?.tipo]
    if (!f) return
    if (f.tipo === 'final') {
      if (!linhas.has(P_PLACAR + st.p) && Date.now() - (acabouEm.final ||= Date.now()) > minhaFila(st) * 1500) trava(P_PLACAR + st.p, { ids: Object.fromEntries(colocar(st).map((x) => [st.membros[x.j]?.id, x.pos])), tipo: st.inicio.jogo.tipo })
      if (verLobby) pintarLobby(st)
      return
    }
    pintar(c)
    if (!c.espectador && c.resta < 1.3 && !T?.completo?.(c, s.slot)) T?.ultima?.(c)
    const cedo = T?.acabou ? T.acabou(c) : T?.completo && !T.semPressa && c.quem.some((j) => c.jog.includes(j)) && c.quem.filter((j) => c.jog.includes(j)).every((j) => T.completo(c, j))
    if (cedo) acabouEm['c' + st.ev.k] ||= Date.now()
    else delete acabouEm['c' + st.ev.k]
    const calma = acabouEm['c' + st.ev.k] && Date.now() - acabouEm['c' + st.ev.k] >= (T?.pausa ?? 500)
    if (!calma && c.resta > 0) return
    const q = (acabouEm['f' + st.ev.k] ||= Date.now())
    if (document.visibilityState === 'hidden' && Date.now() - q < 2500) return
    if (Date.now() - q >= minhaFila(st) * 450) trava(FAIXA * (st.p + 1) + st.ev.k + 1, { i: proxima(st, c) })
  }
  function proxima(st, c) {
    let n = st.ev.i + 1
    while (TIPOS[fases[n].tipo]?.pula?.(fases[n], st, { ...c, f: fases[n], i: n })) n++
    return n
  }

  // ------------------------------------------------------------ telas
  let naFila = false
  function logo() { if (!naFila) { naFila = true; queueMicrotask(() => { naFila = false; if (s) desenhar() }) } }

  function telaEspecial(st) {
    const eu = st.membros[s.slot]
    if (eu && eu.tok !== s.tok) return ['outro', () => `<section class="tela"><h1>Você abriu a sala em outro aparelho</h1><p class="lead">O jogo continua lá. Aqui esta tela parou.</p><div class="pe"><button class="btn largo" data-gg="reassumir">Jogar por aqui</button><button class="link" data-gg="fora">Voltar ao início</button></div></section>`]
    return null
  }
  const botoes = () => botoesDoTopo(chat.novas(), false)
  function decidir() {
    if (!sala) return sincronizado || buscando ? ['abrindo', () => '<section class="tela"><p class="espera"><span class="pulso"></span> Abrindo a sala</p></section>'] : ['sumiu', () => '<section class="tela"><h1>Essa sala não existe mais.</h1><p class="lead">Talvez o código esteja errado ou a sala foi apagada.</p><button class="btn" data-gg="fora">Voltar ao início</button></section>']
    if (!sincronizado) return ['abrindo', () => '<section class="tela"><p class="espera"><span class="pulso"></span> Abrindo a sala</p></section>']
    const st = estado(), esp = telaEspecial(st)
    if (esp) return esp
    if (!st.ev || st.encerrada || (st.f?.tipo === 'final' && verLobby)) return ['lobby', () => telaLobby(st)]
    const c = contexto(st), { f } = c, T = TIPOS[f.tipo], base = `${st.p}.${st.ev.k}`
    if (f.tipo === 'regras') return [`${base}r`, () => telaRegras(c), c]
    if (f.tipo === 'contagem') return [`${base}c`, () => '<section class="tela contagem"><p class="sobretitulo">Valendo</p><p class="contagem-num">3</p></section>', c]
    if (f.tipo === 'final') return [`${base}f|${JSON.stringify(st.pts)}`, () => telaFinal(c), c]
    if (c.espectador && !T.assiste) return [`${base}e`, () => `<section class="tela g-guardado"><h1 class="pergunta">A turma está jogando ${JOGOS_GRUPO[st.inicio.jogo.tipo].nome}</h1><p class="espera"><span class="pulso"></span> Você entra na próxima partida</p></section>`, c]
    return [`${base}${f.tipo === 'revela' ? 'R' : 'q'}${T.chave?.(c) ?? ''}`, () => T.html(c), c]
  }

  function desenhar(forcar) {
    if (!s) return
    const st = sala && sincronizado ? estado() : null
    if (st && st.p !== partidaVista) { if (partidaVista >= 0 || st.p >= 0) verLobby = false; partidaVista = st.p; acabouEm = {} }
    const [chave, fn, c] = decidir()
    if (!forcar && chave === chaveTela) { if (c?.f) pintar(c); else if (st && chave === 'lobby') pintarLobby(st); return }
    const mudou = chave.split('|')[0] !== chaveTela.split('|')[0], antes = chaveTela, T = c?.f && TIPOS[c.f.tipo], cheio = c && !c.espectador || T?.assiste ? T?.cheio : ''
    chaveTela = chave
    raiz.dataset.modo = 'amigos'
    raiz.classList.add('em-grupo'); raiz.classList.toggle('imerso', !!cheio); raiz.classList.toggle('em-cena', cheio === 'cena')
    document.querySelector('meta[name=theme-color]').content = getComputedStyle(raiz).getPropertyValue('--papel').trim()
    if (!c || c.f?.tipo === 'final') esvaziar()
    if (T?.semConversa && !c.espectador && chat.aberto()) chat.abrir(false) // a conversa de fora entregaria o jogo
    const rolagem = app.querySelector('main')?.scrollTop || 0
    app.innerHTML = cabecalho(c, cheio, chave) + `<main class="${mudou ? '' : 'parado'}">${fn()}</main>`
    const main = app.querySelector('main')
    if (!mudou) main.scrollTop = rolagem; else scrollTo(0, 0)
    if (mudou) soar(c, antes, chave, st)
    if (c?.f) { T?.depois?.(c, main); pintar(c) } else if (st && chave === 'lobby') pintarLobby(st)
    pintarProvas(app)
    if (c?.f && !(chat.aberto() && celular()) && !document.activeElement?.closest?.('#chat')) main.querySelector('form:not([data-quieto]) input:not([type=range]), textarea')?.focus({ preventScroll: true })
    musica('amigos')
  }
  function cabecalho(c, cheio, chave) {
    if (chave === 'lobby') return `<header class="topo"><span class="logo">Valendo<span class="ponto">.</span></span>${botoes()}</header>`
    if (!c?.f) return '<header class="topo"><span class="logo">Valendo<span class="ponto">.</span></span></header>'
    const { f } = c, T = TIPOS[f.tipo], cantos = botoesDoTopo(chat.novas(), !!T?.semConversa && !c.espectador), rel = f.dur && !T?.semRelogio && !['regras', 'contagem', 'final', 'revela'].includes(f.tipo) ? '<div class="relogio pergunta" style="--p:1"><i></i><b></b></div>' : ''
    const fita = T?.semFita || ['regras', 'contagem', 'final'].includes(f.tipo) ? '' : '<div class="g-fita" data-fita></div>'
    if (cheio) return `<header class="hud">${rel}${fita || '<span></span>'}${cantos}</header>`
    return `<header class="topo"><p class="onde"><b>${JOGOS_GRUPO[c.st.inicio.jogo.tipo].nome}</b>${f.n ? `<span>${f.n}/${f.de}</span>` : ''}</p>${cantos}</header>${rel}${fita}`
  }
  let tocado = ''
  function soar(c, antes, chave, st) {
    if (!antes || antes === 'abrindo') return
    if (!c?.f) return
    const k = `${st.p}.${st.ev.k}`
    if (tocado === k) return
    tocado = k
    if (c.f.tipo === 'final') {
      const l = colocar(st), venceram = l.filter((x) => x.pos === 1).map((x) => x.j), ganhei = venceram.includes(s.slot)
      const todos = venceram.length === st.jog.length
      if (jaFinalizei !== st.inicio.id) { jaFinalizei = st.inicio.id; festejarGrupo(venceram.map((j) => cor(j)), st.membros[venceram[0]]?.visual) }
      return som(todos ? 'empate' : ganhei ? 'vitoria' : 'derrota')
    }
    if (c.f.tipo === 'revela') { const d = TIPOS[fases[c.f.ref].tipo].pontos?.(fases[c.f.ref], c.f.ref, st) || {}; return som((d[s.slot] || 0) > 0 ? 'certo' : 'virada') }
    if (c.f.tipo === 'regras') return som('passa')
    if (c.f.tipo !== 'contagem') { som('pergunta'); navigator.vibrate?.(25) }
  }

  // ---------- o que muda sem refazer a tela
  function pintar(c) {
    const { f, resta } = c, T = TIPOS[f.tipo], rel = app.querySelector('.relogio')
    if (rel) {
      const q = T.relogio?.(c) || { resta, dur: f.dur }, b = rel.querySelector('b'), t = String(Math.ceil(q.resta))
      rel.style.setProperty('--p', q.resta / q.dur)
      if (b.textContent !== t) { b.textContent = t; if (q.resta > 0 && q.resta <= 5 && !T.completo?.(c, c.eu) && !T.semTique) som('tique') }
      rel.classList.toggle('acabando', q.resta <= 10)
    }
    if (f.tipo === 'contagem') {
      const n = app.querySelector('.contagem-num'), t = resta > 1 ? String(Math.ceil(resta - 1)) : 'Vai'
      if (n && (n.textContent !== t || !n.dataset.tocou)) { n.dataset.tocou = 1; n.textContent = t; n.classList.remove('bate'); void n.offsetWidth; n.classList.add('bate'); som(t === 'Vai' ? 'vai' : 'conta') }
    }
    if (f.tipo === 'regras') pintarRegras(c)
    pintarFita(c)
    if (!c.espectador || T?.assiste) T?.pinta?.(c, app.querySelector('main'))
  }
  function pintarFita(c) {
    const el = app.querySelector('[data-fita]')
    if (!el) return
    const T = TIPOS[c.f.tipo], pts = T.aoVivo?.(c) || c.st.pts, vez = T.vez?.(c)
    const h = classificar(c.jog, pts).map(({ j, pts: n }) => `<span class="g-p ${j === c.eu ? 'sou' : ''} ${T.completo?.(c, j) ? 'feito' : ''} ${vez === j ? 'vez' : ''} ${c.ausente(j) ? 'fora' : ''}" style="--j:${cor(j)}" title="${c.nome(j)}">${caraDe(c, j)}<b>${n}</b></span>`).join('')
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h }
  }

  // ---------- sala
  // quem ganhou: por pontos, ou o lado que venceu quando o jogo é de lados
  const colocar = (st) => { const l = classificar(st.jog, st.pts), v = JOGOS_GRUPO[st.inicio.jogo.tipo].fim?.venceram(st); return v ? l.map((x) => ({ ...x, pos: v.includes(x.j) ? 1 : 2 })).sort((a, b) => a.pos - b.pos || b.pts - a.pts) : l }
  const vitorias = (st) => { const v = {}; for (const r of st.pos) for (const [id, p] of Object.entries(r.ids || {})) if (p === 1) v[id] = (v[id] || 0) + 1; return v }
  const votoDe = (st, j) => { const v = st.votos[j]; return v && v.p === st.p + 1 && JOGOS_GRUPO[v.jogo] ? v.jogo : null }
  function escolhido(st) { // o que quem comanda marcou; senão, o mais pedido
    const dono = anfitriao(st), dele = votoDe(st, dono)
    if (dele) return dele
    const n = {}
    for (const j of presentes(st)) { const v = votoDe(st, j); if (v) n[v] = (n[v] || 0) + 1 }
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || null
  }
  function telaLobby() {
    return `<section class="tela g-lobby">
      <div class="g-sala">
        <div class="g-codigo"><p>Código da sala</p><b>${esc(s.codigo)}</b><button class="btn" data-gg="convidar">Convidar</button></div>
        <ul class="g-gente" data-gente></ul>
        <button class="link" data-gg="loja">Mudar meu personagem</button>
      </div>
      <div class="g-jogos">${SECOES.map(([nome, ids]) => `<h2>${nome}</h2><ul class="galeria">${ids.map((id) => { const j = JOGOS_GRUPO[id]; return `<li><button class="card" data-jogo="${id}" data-gg="querer">${arte(j.arte || id)}<b>${j.nome}</b><small>${j.curta}</small><span class="g-querem" data-querem="${id}"></span></button></li>` }).join('')}</ul>`).join('')}</div>
      <div class="pe" data-pe></div>
    </section>`
  }
  function trocaHtml(el, h) { if (el && el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h } }
  function pintarLobby(st) {
    const gente = app.querySelector('[data-gente]')
    if (!gente) return
    const c = contexto(st), v = vitorias(st), dono = anfitriao(st), aqui = presentes(st), todos = Object.keys(st.membros).map(Number).filter((j) => !st.membros[j].saiu)
    trocaHtml(gente, todos.map((j) => `<li class="${j === s.slot ? 'sou' : ''} ${aqui.includes(j) ? '' : 'fora'}" style="--j:${cor(j)}">${caraDe(c, j)}<b>${c.nome(j)}</b><small>${[j === dono ? 'comanda' : '', v[st.membros[j].id] ? plural(v[st.membros[j].id], 'vitória', 'vitórias') : '', aqui.includes(j) ? '' : 'fora do jogo'].filter(Boolean).join(' · ')}</small></li>`).join(''))
    const quer = escolhido(st), meu = votoDe(st, s.slot)
    for (const b of app.querySelectorAll('[data-jogo]')) {
      const id = b.dataset.jogo, jogo = JOGOS_GRUPO[id], falta = aqui.length < (jogo.min || 2) && aqui.length > 1
      b.classList.toggle('on', meu === id); b.classList.toggle('match', quer === id); b.classList.toggle('falta', falta)
      b.setAttribute('aria-pressed', meu === id)
      trocaHtml(b.querySelector('[data-querem]'), falta ? `<em>A partir de ${jogo.min} pessoas</em>` : aqui.filter((j) => votoDe(st, j) === id).map((j) => caraDe(c, j)).join(''))
    }
    const jogo = JOGOS_GRUPO[quer], pode = jogo && aqui.length >= (jogo.min || 2)
    trocaHtml(app.querySelector('[data-pe]'), aqui.length < 2
      ? '<p class="situacao">Só você por enquanto. Mande o convite e espere a turma entrar.</p><button class="btn largo" data-gg="convidar">Enviar convite</button>'
      : dono === s.slot
        ? `<p class="situacao">${jogo ? (pode ? `${plural(aqui.length, 'pessoa', 'pessoas')} na sala.` : `${jogo.nome} precisa de ${jogo.min} pessoas.`) : 'Você comanda. Escolha um jogo ou veja o que a turma pediu.'}</p><button class="btn largo" data-gg="comecar" ${pode ? '' : 'disabled'}>${jogo ? `Começar ${jogo.nome}` : 'Começar'}</button>`
        : `<p class="situacao">${meu ? `Você pediu <b>${JOGOS_GRUPO[meu].nome}</b>. ` : 'Toque no jogo que você quer. '}${c.nome(dono)} começa a partida.</p>`)
  }

  // ---------- regras
  function telaRegras(c) {
    const id = c.st.inicio.jogo.tipo, j = JOGOS_GRUPO[id]
    return `<section class="tela intro"><div class="abertura">${arte(j.arte || id)}<h1>${j.nome}</h1></div>
      <ol class="regras">${j.regras.map((t) => `<li>${t}</li>`).join('')}</ol>
      ${j.loja && !c.espectador ? provaDoJogo(j.loja) : ''}
      <div class="pe"><div class="g-prontos" data-prontos></div><button class="btn largo" data-gg="pronto">Começar</button></div></section>`
  }
  function pintarRegras(c) {
    const meu = c.minha?.ok
    trocaHtml(app.querySelector('[data-prontos]'), c.quem.filter((j) => c.jog.includes(j)).map((j) => `<span class="${c.resp[j]?.ok ? 'foi' : ''}" style="--j:${cor(j)}">${caraDe(c, j)}</span>`).join(''))
    const b = app.querySelector('[data-gg=pronto]'), t = c.espectador ? 'Você entra na próxima partida' : meu ? `Começa em ${Math.ceil(c.resta)}` : 'Estou pronto'
    if (b) { b.disabled = meu || c.espectador; if (b.textContent !== t) b.textContent = t }
  }

  // ---------- fim
  const ladosHtml = (c, l) => `<ol class="g-linhas">${l.map((x) => `<li class="${x.j === s.slot ? 'sou' : ''}" style="--j:${cor(x.j)}">${caraDe(c, x.j)}<b>${c.nome(x.j)}</b><span>${x.pos === 1 ? 'venceu' : ''}</span><i class="${x.pts ? 'ganhou' : ''}">${x.pts}</i></li>`).join('')}</ol>`
  function telaFinal(c) {
    const { st } = c, l = colocar(st), id = st.inicio.jogo.tipo, j = JOGOS_GRUPO[id], um = l.filter((x) => x.pos === 1)
    const podio = l.slice(0, 3), dono = anfitriao(st) === s.slot, un = j.unidade || ['ponto', 'pontos']
    const titulo = j.fim ? j.fim.titulo(c) : um.length === l.length ? 'Empate geral' : um.length > 1 ? `${juntos(um.map((x) => c.nome(x.j)))} empataram` : `${c.nome(um[0].j)} venceu`
    return `<section class="tela g-final"><p class="sobretitulo">${j.nome}</p><h1>${titulo}</h1>${j.fim ? `<p class="contexto">${j.fim.sub(c)}</p>${ladosHtml(c, l)}` : ''}
      <div class="g-podio" ${j.fim ? 'hidden' : ''}>${[podio[1], podio[0], podio[2]].filter(Boolean).map((x) => `<div class="p${x.pos}" style="--j:${cor(x.j)}">${caraDe(c, x.j)}<b>${c.nome(x.j)}</b><span><i>${x.pos}º</i>${plural(x.pts, ...un)}</span></div>`).join('')}</div>
      ${l.length > 3 && !j.fim ? `<ol class="g-linhas" start="4">${l.slice(3).map((x) => `<li class="${x.j === s.slot ? 'sou' : ''}" style="--j:${cor(x.j)}"><em>${x.pos}º</em>${caraDe(c, x.j)}<b>${c.nome(x.j)}</b><span></span><i>${x.pts}</i></li>`).join('')}</ol>` : ''}
      <div class="pe"><div class="${dono ? 'par' : ''}"><button class="btn ${dono ? '' : 'largo'}" data-gg="lobby">${dono ? 'Escolher outro jogo' : 'Ver os jogos'}</button>${dono ? '<button class="btn fantasma" data-gg="denovo">Jogar de novo</button>' : ''}</div></div></section>`
  }

  // ------------------------------------------------------------ ações
  let avisoT = 0
  function mostra(texto) { // recado curto por cima de tudo
    let el = document.querySelector('.g-recado')
    if (!el) { el = document.createElement('p'); el.className = 'g-recado'; el.setAttribute('role', 'status'); document.body.append(el) }
    el.innerHTML = texto; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''
    clearTimeout(avisoT); avisoT = setTimeout(() => (el.hidden = true), 2600)
  }
  async function convidar(el) {
    const texto = `Bora jogar? Entra na sala ${s.codigo}: ${location.origin}${location.pathname}?sala=${s.codigo}&modo=grupo`
    if (navigator.share) { try { await navigator.share({ text: texto }) } catch {} return }
    try { await navigator.clipboard.writeText(texto); el.textContent = 'Convite copiado'; setTimeout(() => { if (el.isConnected) el.textContent = el.classList.contains('largo') ? 'Enviar convite' : 'Convidar' }, 2500) } catch { prompt('Copia e manda:', texto) }
  }
  function comecar(tipo) {
    const st = estado(), slots = presentes(st).sort((a, b) => a - b)
    if (slots.length < (JOGOS_GRUPO[tipo].min || 2)) return
    if (celular() && JOGOS_GRUPO[tipo].cheio) encher()
    return trava(P_INICIO + st.p + 1, { id: novoId(), jogo: { tipo, conteudo: gerarGrupo(tipo, slots) }, slots })
  }
  const loja = (jogo) => abrirLoja(jogo, () => { if (s && estado().membros[s.slot]) gravarEu({}); desenhar(true) })
  function abrirMenu() {
    const st = sala && sincronizado ? estado() : null, jogando = st?.ev && !st.encerrada && st.f?.tipo !== 'final', dono = st && anfitriao(st)
    folha.innerHTML = `<p class="sobretitulo">Sala ${esc(s.codigo)}</p>
      <button class="btn largo" data-g="voltar">${jogando ? 'Continuar jogando' : 'Voltar'}</button>
      ${jogando ? (dono === s.slot ? '<button class="btn largo fantasma" data-g="encerrar">Encerrar este jogo</button>' : `<p class="contexto">Só ${esc(st.membros[dono]?.nome)} pode encerrar o jogo.</p>`) : ''}
      <button class="btn largo fantasma" data-g="convidar">Convidar mais gente</button>
      <button class="btn largo fantasma" data-g="loja">Loja</button>
      ${podeEncher() ? `<button class="btn largo fantasma" data-g="cheia">${cheia() ? 'Sair da tela cheia' : 'Tela cheia'}</button>` : ''}
      ${controlesDeSom()}
      <button class="link" data-g="sair">Sair da sala</button>`
    folha.showModal()
  }
  folha.addEventListener('click', (ev) => {
    if (!s) return
    const g = ev.target.dataset.g
    if (!g) return
    if (g === 'encerrar' || g === 'sair') {
      if (!ev.target.dataset.certeza) { ev.target.dataset.certeza = 1; ev.target.textContent = g === 'sair' ? 'Toque de novo pra sair da sala' : 'Toque de novo pra encerrar pra todos'; return }
      folha.close()
      return g === 'sair' ? sair() : trava(P_FIM + estado().p, { por: s.slot })
    }
    if (g === 'convidar') return convidar(ev.target)
    folha.close()
    if (g === 'loja') loja()
    if (g === 'cheia') cheia() ? esvaziar(true) : encher(true)
  })

  app.addEventListener('click', (ev) => {
    if (!s) return
    const el = ev.target.closest('[data-gg], [data-g], [data-acao], [data-escolhe]')
    if (!el || el.disabled) return
    ev.preventDefault()
    const { gg, acao } = el.dataset
    if (acao === 'menu') return abrirMenu()
    if (acao === 'conversa') { esvaziar(); return chat.abrir(!chat.aberto()) }
    if (acao === 'loja') return loja(el.dataset.jogo)
    if (gg === 'fora') return sair(false)
    if (gg === 'reassumir') { const { codigo, nome } = s; return entrar(codigo, nome, true) }
    if (gg === 'convidar') return convidar(el)
    if (gg === 'loja') return loja('subida')
    const st = estado()
    if (gg === 'querer') { const id = el.dataset.jogo, v = votoDe(st, s.slot); som(v === id ? 'desmarca' : 'marca'); return gravar(P_VOTO + s.slot, { p: st.p + 1, jogo: v === id ? null : id }) }
    if (gg === 'comecar') { const q = escolhido(st); if (q) { el.disabled = true; comecar(q).finally?.(() => { el.disabled = false }) } return }
    if (gg === 'denovo') { el.disabled = true; return comecar(st.inicio.jogo.tipo) }
    if (gg === 'lobby') { verLobby = true; return desenhar() }
    const c = contexto(st)
    if (!c.f || c.espectador) return
    if (gg === 'pronto') { if (celular() && JOGOS_GRUPO[st.inicio.jogo.tipo].cheio) encher(); som('marca'); return c.gravar({ ok: true }) }
    TIPOS[c.f.tipo]?.toque?.(c, el, ev)
  })
  app.addEventListener('pointerdown', (ev) => {
    if (!s) return
    const el = ev.target.closest('[data-rapido]')
    if (!el || el.disabled || ev.button) return
    const c = contexto()
    if (!c.f || c.espectador) return
    ev.preventDefault()
    TIPOS[c.f.tipo]?.rapido?.(c, el, ev)
  })
  app.addEventListener('submit', (ev) => {
    if (!s) return
    ev.preventDefault()
    const c = contexto(), f = ev.target
    if (f.dataset.envio && c.f && !c.espectador) TIPOS[c.f.tipo]?.envio?.(c, f.querySelector('input, textarea')?.value.trim() || '', f)
  })
  app.addEventListener('input', (ev) => { if (!s) return; const c = contexto(); if (c.f) TIPOS[c.f.tipo]?.digitou?.(c, ev.target) })
  // Enter pula pro próximo campo vazio (no celular, o botão "próximo" do teclado)
  app.addEventListener('keydown', (ev) => {
    if (!s || ev.key !== 'Enter' || ev.isComposing || ev.target.dataset?.k == null) return
    const campos = [...ev.target.form.querySelectorAll('input')], n = campos.indexOf(ev.target), prox = [...campos.slice(n + 1), ...campos.slice(0, n)].find((x) => !x.value.trim())
    if (prox) { ev.preventDefault(); prox.focus() }
  })
  addEventListener('keydown', (ev) => { if (!s || ev.target.closest?.('input, textarea, dialog')) return; const c = sincronizado && sala && contexto(); if (c?.f && !c.espectador && TIPOS[c.f.tipo]?.tecla?.(c, ev)) ev.preventDefault() })
  document.addEventListener('visibilitychange', () => {
    if (!s) return
    avisarVivo()
    if (document.visibilityState === 'visible') { ligadoEm = Date.now(); carregar(true) }
  })
  addEventListener('pagehide', () => s && canal?.transmitir('vivo', { j: s.slot, fora: true }))

  if (import.meta.env.MODE === 'teste' || modoLocal) window.__grupo = { estado: () => s && estado(), contexto: () => s && contexto(), fases: () => fases, sessao: () => s, trava, presentes: () => presentes() }
  return {
    ativo, criar, entrar, abrirMenu, sair,
    // volta pra sala em que este aparelho estava, a não ser que tenha aberto o convite de outra
    retomar(chamado) {
      let x = null
      try { x = JSON.parse(store.getItem(SESSAO)) } catch {}
      if (!x?.codigo) return false
      if (chamado && chamado !== x.codigo) { store.removeItem(SESSAO); return false }
      conectar(x); return true
    },
  }
}
