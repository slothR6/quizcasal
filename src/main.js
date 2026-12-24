import './style.css'
import { backend, modoLocal } from './backend.js'
import { conhece, euVoce, memorias, POR_PARTIDA } from './perguntas.js'
import { JOGOS, gerarConteudo, normalizar, CIUME, REACOES } from './jogos.js'
import { criarNovos, fasesNovas, pontosNovos, completoNovo, acabouNovo, TEMPO_NOVOS, TIPOS_NOVOS, REGRAS_NOVOS } from './novos.js'
import { criarChat } from './chat.js'

// Tempo de cada parte, em segundos
const TEMPO = { ...TEMPO_NOVOS, ciume: 25, contagem: 4, intro: 8, introjogo: 9, conhece: 30, euvoce: 30, memoria: 60, nota: 25, revela: 9, stop: 90, parou: 3, stopnota: 40, anagrama: 30, reflexo: 4, curta: 5 }
if (new URLSearchParams(location.search).has('teste-rapido')) for (const k in TEMPO) TEMPO[k] = Math.max(2, TEMPO[k] / 5)

// Linhas especiais em quiz_respostas (passo negativo)
const P_PRONTO = -1 // cada um avisa que está pronto
const P_RECOMECAR = -2 // cada um pede/topa recomeçar
const P_NOVA_SALA = -3 // código da sala nova da revanche
const P_EVENTO = (k) => -(10 + k) // avanço k do jogo; só um dos dois consegue gravar cada um
const P_PING = -1000000 // acerta o relógio do celular com o do servidor
const P_ESCOLHA = -5 // jogos que cada um marcou no menu

const app = document.getElementById('app')
const store = modoLocal ? sessionStorage : localStorage
const banco = {
  conhece: Object.fromEntries(conhece.map((q) => [q.id, q])),
  euVoce: Object.fromEntries(euVoce.map((q) => [q.id, q])),
  memorias: Object.fromEntries(memorias.map((q) => [q.id, q])),
}

const RODADAS = {
  1: { nome: 'Quem me conhece mais', texto: (o) => `Cada pergunta tem duas partes: primeiro você responde sobre você, depois tenta adivinhar o que ${o} marcou sobre si. Acertou, ponto.` },
  2: { nome: 'Eu ou você?', texto: (o) => `Uma frase, duas opções: você ou ${o}. Se os dois apontarem a mesma pessoa, ponto de sintonia pro casal.` },
  3: { nome: 'Memórias', texto: (o) => `Perguntas sobre a história de vocês. Cada um escreve o que lembra e depois dá nota pra resposta do outro. Sem consultar o celular, hein, ${o}.` },
}

// ------------------------------------------------------------ estado
let sessao = JSON.parse(store.getItem('quiz-casal:sessao') || 'null')
let dados = null
let fases = []
let offset = 0 // servidor - este celular, em ms
let chaveTela = ''
let chaveBarra = ''
let desassinar = null
let tentou = new Set() // eventos que este celular já tentou gravar
let rascunho = {} // escolha parcial da tela atual
let trocando = false
let minhasEscolhas = null // o que eu marquei, antes de o servidor confirmar
let enviados = new Set() // envios automáticos já feitos
let rascunhoStop = {} // o que está escrito no stop, por fase
let marcasStop = {} // vale / não vale que eu marquei, por fase

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const embaralhar = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1])
const agora = () => Date.now() + offset
// o Supabase manda microssegundos; alguns navegadores (Safari antigo) não leem isso
const lerData = (t) => Date.parse(String(t).replace(/(\.\d{3})\d+/, '$1').replace(' ', 'T'))

function salvarSessao(s) {
  sessao = s
  if (s) store.setItem('quiz-casal:sessao', JSON.stringify(s))
  else store.removeItem('quiz-casal:sessao')
}

function sortearPerguntas() {
  return {
    conhece: embaralhar(conhece).slice(0, POR_PARTIDA.conhece).map((q) => q.id),
    euVoce: embaralhar(euVoce).slice(0, POR_PARTIDA.euVoce).map((q) => q.id),
    memorias: embaralhar(memorias).slice(0, POR_PARTIDA.memorias).map((q) => q.id),
  }
}

// A partida inteira é uma fila de fases. Os dois celulares andam juntos por ela.
function montarFases(jogo) {
  const l = []
  const add = (f) => (l.push({ dur: TEMPO[f.tipo], ...f }), l.length - 1)
  const c = jogo.conteudo
  add({ tipo: 'contagem' })
  if (jogo.tipo === 'quiz') {
    const p = c.perguntas
    add({ tipo: 'intro', rodada: 1 })
    p.conhece.map((id) => banco.conhece[id]).filter(Boolean).forEach((q, n, a) => {
      const i = add({ tipo: 'conhece', q, rodada: 1, n: n + 1, de: a.length })
      add({ tipo: 'revela', ref: i, rodada: 1, n: n + 1, de: a.length, dur: TEMPO.revela + 2 })
    })
    add({ tipo: 'intro', rodada: 2 })
    p.euVoce.map((id) => banco.euVoce[id]).filter(Boolean).forEach((q, n, a) => {
      const i = add({ tipo: 'euvoce', q, rodada: 2, n: n + 1, de: a.length })
      add({ tipo: 'revela', ref: i, rodada: 2, n: n + 1, de: a.length, dur: TEMPO.revela - 2 })
    })
    add({ tipo: 'intro', rodada: 3 })
    p.memorias.map((id) => banco.memorias[id]).filter(Boolean).forEach((q, n, a) => {
      const m = add({ tipo: 'memoria', q, rodada: 3, n: n + 1, de: a.length })
      const i = add({ tipo: 'nota', ref: m, q, rodada: 3, n: n + 1, de: a.length })
      add({ tipo: 'revela', ref: i, rodada: 3, n: n + 1, de: a.length })
    })
  }
  if (REGRAS_NOVOS[jogo.tipo]) {
    add({ tipo: 'introjogo', dur: TEMPO.introjogo + 3 })
    fasesNovas(jogo, add, TEMPO.revela)
  }
  if (jogo.tipo === 'stop') {
    add({ tipo: 'introjogo', dur: TEMPO.intro + 2 })
    c.letras.forEach((letra, n, a) => {
      const base = { titulo: 'Stop', n: n + 1, de: a.length, letra, cats: c.cats }
      const i = add({ tipo: 'stop', ...base })
      add({ tipo: 'parou', ref: i, ...base })
      const v = add({ tipo: 'stopnota', ref: i, ...base })
      add({ tipo: 'revela', ref: v, ...base, dur: TEMPO.revela + 4 })
    })
  }
  if (jogo.tipo === 'reflexo') {
    add({ tipo: 'introjogo' })
    c.esperas.forEach((espera, n, a) => {
      const i = add({ tipo: 'reflexo', titulo: 'Mão rápida', n: n + 1, de: a.length, espera, dur: espera / 1000 + TEMPO.reflexo })
      add({ tipo: 'revela', ref: i, titulo: 'Mão rápida', n: n + 1, de: a.length, dur: TEMPO.curta })
    })
  }
  if (jogo.tipo === 'ciume') {
    add({ tipo: 'introjogo', dur: TEMPO.introjogo + 3 })
    c.cartas.forEach((s, n, a) => {
      const i = add({ tipo: 'ciume', titulo: 'Ciúme', n: n + 1, de: a.length, s })
      add({ tipo: 'revela', ref: i, titulo: 'Ciúme', n: n + 1, de: a.length, dur: TEMPO.revela - 2 })
    })
  }
  if (jogo.tipo === 'anagrama') {
    add({ tipo: 'introjogo' })
    c.palavras.forEach((w, n, a) => {
      const i = add({ tipo: 'anagrama', titulo: 'Desembaralha', n: n + 1, de: a.length, w })
      add({ tipo: 'revela', ref: i, titulo: 'Desembaralha', n: n + 1, de: a.length, dur: TEMPO.curta })
    })
  }
  add({ tipo: 'final', dur: 0 })
  l.jogo = jogo
  return l
}
const ehNovo = (f) => TIPOS_NOVOS.includes(f.tipo)
const ehPergunta = (f) => ehNovo(f) || ['conhece', 'euvoce', 'memoria', 'nota', 'stop', 'stopnota', 'anagrama', 'ciume'].includes(f.tipo)

// ------------------------------------------------------------ leitura do estado
const eu = () => sessao.jogador
const outro = () => (sessao.jogador === 1 ? 2 : 1)
const nome = (j) => (j === 1 ? dados.sala.jogador1 : dados.sala.jogador2) || '...'

// Joga o que os dois marcaram. Sem nada em comum, vale tudo que foi marcado.
function montarLista(e) {
  const todos = Object.keys(JOGOS)
  const comuns = todos.filter((t) => e[1].includes(t) && e[2].includes(t))
  return comuns.length ? comuns : todos.filter((t) => e[1].includes(t) || e[2].includes(t))
}
const novoJogo = (tipo) => ({ id: Math.random().toString(36).slice(2, 10), tipo, conteudo: gerarConteudo(tipo, sortearPerguntas) })
const noite = () => dados?.sala?.perguntas?.noite || { 1: 0, 2: 0 }

// quem ganhou a partida que acabou (null = empate, ou jogo em que os dois jogam juntos)
function vencedorDaPartida(st) {
  const f = st.ev && fases[st.ev.i]
  if (f?.tipo !== 'final' || fases.jogo.tipo === 'sintonia') return null
  if (fases.jogo.tipo === 'ciume') { const q = quemEstourou(st.resp)?.quem; return q?.length === 1 ? (q[0] === 1 ? 2 : 1) : null }
  const { pts } = placar(st.resp)
  return pts[1] === pts[2] ? null : pts[1] > pts[2] ? 1 : 2
}
function noiteCom(st) {
  const n = { ...noite() }
  const v = vencedorDaPartida(st)
  if (v) n[v]++
  return n
}
const linhaNoite = (n) => (n[1] + n[2] ? `<p class="noite">Placar da noite <b>${esc(nome(1))} ${n[1]} × ${n[2]} ${esc(nome(2))}</b></p>` : '')

function estado() {
  const resp = {}
  const inicio = {} // quando cada fase começou (hora do servidor)
  const prontos = { 1: false, 2: false }
  const votos = { 1: false, 2: false }
  let ev = null
  let ev0 = null
  let nova = null
  const rows = dados?.respostas || []
  const escolhas = { 1: [], 2: [] }
  for (const r of rows) if (r.passo === P_ESCOLHA) escolhas[r.jogador] = (r.valor?.jogos || []).filter((t) => JOGOS[t])
  if (minhasEscolhas) escolhas[eu()] = minhasEscolhas
  const lista = montarLista(escolhas)
  for (const r of rows) {
    if (r.passo >= 0) (resp[r.passo] ||= {})[r.jogador] = { ...r.valor, _em: lerData(r.criada_em) }
    else if (r.passo === P_PRONTO) prontos[r.jogador] = lista.length > 0 && r.valor?.lista === lista.join()
    else if (r.passo === P_RECOMECAR) votos[r.jogador] = r.valor?.quer ? r.valor.modo || 'menu' : false
    else if (r.passo === P_NOVA_SALA) nova = r.valor?.codigo
    else if (r.passo <= -10 && r.passo > P_PING) {
      const k = -r.passo - 10
      inicio[r.valor.i] = lerData(r.criada_em)
      if (!ev || k > ev.k) ev = { k, i: r.valor.i, desde: lerData(r.criada_em) }
      if (k === 0) ev0 = r.valor
    }
  }
  if (ev0?.jogo && fases.jogo?.id !== ev0.jogo.id) fases = montarFases(ev0.jogo)
  return { resp, inicio, prontos, votos, ev, nova, escolhas, lista, fila: ev0?.fila || [] }
}

function completo(f, a) {
  if (ehNovo(f)) return completoNovo(f, a)
  if (!a) return false
  if (f.tipo === 'conhece') return a.palpite !== undefined
  if (f.tipo === 'anagrama') return !!a.ok
  return true
}
// a fase pode acabar antes do tempo?
function acabouCedo(f, a) {
  if (ehNovo(f)) return acabouNovo(f, a)
  if (f.tipo === 'stop') return !!(a[1]?.stop || a[2]?.stop)
  if (ehPergunta(f) || f.tipo === 'reflexo') return completo(f, a[1]) && completo(f, a[2])
  return false
}

// ------------------------------------------------------------ conexão
async function recarregar() {
  if (!sessao) return
  try {
    const d = await backend.carregar(sessao.codigo)
    if (!sessao || d.sala?.codigo !== sessao.codigo && d.sala) return
    dados = d
    if (d.sala?.jogador2) chat.ligar(d.sala.perguntas?.chat || d.sala.codigo, eu(), nome)
    desenhar()
    tique()
  } catch (e) {
    console.warn(e)
  }
}

async function acertarRelogio() {
  try {
    const t0 = Date.now()
    const r = await backend.inserir(sessao.codigo, P_PING - Math.floor(Math.random() * 1e8), eu(), {})
    const t1 = Date.now()
    if (r.ok) offset = lerData(r.criada_em) - (t0 + t1) / 2
  } catch (e) {
    console.warn('relógio', e)
  }
}

async function conectar(s) {
  salvarSessao(s)
  dados = null
  fases = []
  tentou = new Set()
  enviados = new Set()
  rascunhoStop = {}
  marcasStop = {}
  novos.limpar()
  minhasEscolhas = null
  rascunho = {}
  chaveTela = chaveBarra = ''
  desassinar?.()
  desassinar = backend.assinar(s.codigo, recarregar)
  if (!modoLocal) acertarRelogio()
  await recarregar()
}

function sair() {
  chat.desligar()
  desassinar?.()
  desassinar = null
  salvarSessao(null)
  dados = null
  fases = []
  history.replaceState(null, '', location.pathname)
  chaveTela = ''
  desenhar(true)
}

async function tentarEvento(k, i, jogo, fila) {
  if (tentou.has(k)) return
  tentou.add(k)
  try {
    await backend.inserir(sessao.codigo, P_EVENTO(k), 1, jogo ? { i, jogo, fila } : { i })
  } catch (e) {
    tentou.delete(k)
    console.warn(e)
  }
  recarregar()
}

// revanche: o jogador 1 cria a sala nova, o 2 entra nela sozinho
async function irParaNovaSala(codigoNovo) {
  if (trocando) return
  trocando = true
  try {
    if (codigoNovo) {
      const nomeEu = nome(eu())
      const s = await backend.entrarSala(codigoNovo, nomeEu)
      await conectar({ ...s, nome: nomeEu })
    } else if (eu() === 1) {
      const st = estado()
      const n1 = dados.sala.jogador1
      const s = await backend.criarSala(n1, {
        ...sortearPerguntas(),
        chat: dados.sala.perguntas?.chat || dados.sala.codigo,
        noite: noiteCom(st),
        proximos: st.votos[1] === 'proximo' && st.votos[2] === 'proximo' ? st.fila : [],
      })
      const r = await backend.inserir(sessao.codigo, P_NOVA_SALA, 1, { codigo: s.codigo })
      if (r.ok) await conectar({ ...s, nome: n1 })
    }
  } catch (e) {
    console.warn(e)
  } finally {
    trocando = false
  }
}

// ------------------------------------------------------------ relógio do jogo
function tique() {
  if (!sessao || !dados?.sala) return
  const st = estado()
  if (st.nova) return irParaNovaSala(st.nova)
  if (st.votos[1] && st.votos[2]) return irParaNovaSala(null)
  if (!st.ev) {
    const proximos = dados.sala.perguntas?.proximos || [] // veio de "próximo jogo": já está combinado, começa direto
    const lista = proximos.length ? proximos : st.prontos[1] && st.prontos[2] ? st.lista : []
    if (dados.sala.jogador2 && lista.length) tentarEvento(0, 0, novoJogo(lista[0]), lista.slice(1))
    return
  }
  const f = fases[st.ev.i]
  if (!f) return
  const passou = (agora() - st.ev.desde) / 1000
  const resta = Math.max(0, f.dur - passou)

  const rel = app.querySelector('.relogio')
  if (rel) {
    rel.style.setProperty('--p', f.dur ? resta / f.dur : 0)
    const n = rel.querySelector('b')
    if (n) n.textContent = f.dur ? Math.ceil(resta) : ''
    rel.classList.toggle('acabando', ehPergunta(f) && resta <= 5)
  }
  const c = app.querySelector('.contagem-num')
  if (c) c.textContent = resta > 1 ? Math.ceil(resta - 1) : 'Vai'

  // memória: se o tempo acabar com texto digitado, manda o que tiver
  if (f.tipo === 'memoria' && resta < 1.2) {
    const ta = app.querySelector('textarea')
    if (ta && ta.value.trim() && !ta.dataset.enviado) { ta.dataset.enviado = '1'; enviar({ texto: ta.value.trim() }) }
  }

  // stop: quando alguém gritou stop, quem ainda não mandou manda o que escreveu
  if (f.tipo === 'parou' && !st.resp[f.ref]?.[eu()] && !enviados.has(f.ref)) {
    enviados.add(f.ref)
    backend.responder(sessao.codigo, f.ref, eu(), { r: f.cats.map((_, c) => rascunhoStop[f.ref]?.[c] || ''), stop: false }).then(recarregar)
  }
  if (f.tipo === 'stopnota' && resta < 1.2 && !st.resp[st.ev.i]?.[eu()] && !enviados.has(st.ev.i)) {
    enviados.add(st.ev.i)
    enviar({ validas: validasAtuais(f, st) })
  }

  if (ehNovo(f)) novos.auto(f, st.ev.i, st, resta)

  if (f.tipo === 'final') return
  const a = st.resp[st.ev.i] || {}
  const acabou = resta <= 0 || acabouCedo(f, a)
  if (acabou) {
    // ciúme: se alguém estourou o termômetro, pula direto pro final
    const estourou = f.tipo === 'revela' && fases[f.ref]?.tipo === 'ciume' && Math.max(...Object.values(termometro(st.resp, f.ref))) >= CIUME.limite
    tentarEvento(st.ev.k + 1, estourou ? fases.length - 1 : st.ev.i + 1)
  }
}
setInterval(tique, 250)

// ------------------------------------------------------------ placar
const padraoStop = (txt, letra) => { const n = normalizar(txt); return n.length > 1 && n[0] === letra }

// pontos de uma rodada do Stop: igual vale 5, diferente vale 10, inválido ou vazio 0
function avaliarStop(iv, resp) {
  const fv = fases[iv]
  const ans = resp[fv.ref] || {}
  const marcas = resp[iv] || {}
  const r = { 1: [], 2: [], tot: { 1: 0, 2: 0 }, valida: { 1: [], 2: [] } }
  fv.cats.forEach((_, c) => {
    for (const j of [1, 2]) {
      const o = j === 1 ? 2 : 1
      const txt = ans[j]?.r?.[c] || ''
      r.valida[j][c] = !!txt.trim() && (marcas[o]?.validas?.[c] ?? padraoStop(txt, fv.letra))
    }
    const igual = normalizar(ans[1]?.r?.[c]) === normalizar(ans[2]?.r?.[c])
    for (const j of [1, 2]) {
      const p = !r.valida[j][c] ? 0 : r.valida[j === 1 ? 2 : 1][c] && igual ? 5 : 10
      r[j][c] = p
      r.tot[j] += p
    }
  })
  return r
}

function vencedorReflexo(a) {
  const ok = [1, 2].filter((j) => a[j]?.ms != null && !a[j]?.queimou)
  if (!ok.length) return null
  if (ok.length === 1) return ok[0]
  return a[1].ms === a[2].ms ? null : a[1].ms < a[2].ms ? 1 : 2
}
function vencedorAnagrama(a) {
  const ok = [1, 2].filter((j) => a[j]?.ok)
  if (!ok.length) return null
  if (ok.length === 1) return ok[0]
  return a[1]._em <= a[2]._em ? 1 : 2
}

// soma das reações de cada um até a fase "ate" (inclusive)
function termometro(resp, ate) {
  const t = { 1: 0, 2: 0 }
  fases.forEach((f, i) => {
    if (f.tipo !== 'ciume' || i > ate) return
    for (const j of [1, 2]) t[j] = Math.min(CIUME.limite, t[j] + (resp[i]?.[j]?.v || 0))
  })
  return t
}
// quem estourou primeiro (e em qual carta)
function quemEstourou(resp) {
  for (let i = 0; i < fases.length; i++) {
    if (fases[i].tipo !== 'ciume') continue
    const t = termometro(resp, i)
    const q = [1, 2].filter((j) => t[j] >= CIUME.limite)
    if (q.length) return { quem: q, i }
  }
  return null
}

function placar(resp, ate = Infinity) {
  const tipo = fases.jogo?.tipo
  if (tipo === 'quiz') return placarQuiz(resp)
  const pts = { 1: 0, 2: 0 }
  fases.forEach((f, i) => {
    if (i >= ate) return
    const a = resp[i] || {}
    if (ehNovo(f)) { const p = pontosNovos(f, i, resp); pts[1] += p[1]; pts[2] += p[2] }
    if (f.tipo === 'stopnota') { const r = avaliarStop(i, resp); pts[1] += r.tot[1]; pts[2] += r.tot[2] }
    if (f.tipo === 'reflexo') { const v = vencedorReflexo(a); if (v) pts[v]++ }
    if (f.tipo === 'anagrama') { const v = vencedorAnagrama(a); if (v) pts[v]++ }
    if (f.tipo === 'ciume') for (const j of [1, 2]) pts[j] = Math.min(CIUME.limite, pts[j] + (a[j]?.v || 0))
  })
  return { pts }
}

function placarQuiz(resp) {
  const pts = { 1: 0, 2: 0 }
  const porRodada = { 1: { 1: 0, 2: 0, max: 0 }, 2: { ok: 0, max: 0 }, 3: { 1: 0, 2: 0, max: 0 } }
  fases.forEach((f, i) => {
    const a = resp[i] || {}
    if (f.tipo === 'conhece') {
      porRodada[1].max++
      for (const j of [1, 2]) {
        const o = j === 1 ? 2 : 1
        if (a[j]?.palpite != null && a[o]?.eu != null && a[j].palpite === a[o].eu) { pts[j]++; porRodada[1][j]++ }
      }
    }
    if (f.tipo === 'euvoce') {
      porRodada[2].max++
      if (a[1] && a[2] && a[1].voto === a[2].voto) porRodada[2].ok++
    }
    if (f.tipo === 'nota') {
      porRodada[3].max++
      for (const j of [1, 2]) {
        const n = a[j === 1 ? 2 : 1]?.nota || 0 // nota que o outro deu pra resposta de j
        pts[j] += n
        porRodada[3][j] += n
      }
    }
  })
  const total = pts[1] + pts[2] + porRodada[2].ok
  const max = 2 * porRodada[1].max + porRodada[2].max + 2 * porRodada[3].max
  return { pts, porRodada, pct: max ? Math.round((100 * total) / max) : 0 }
}

function frase(pct) {
  if (pct >= 90) return 'Vocês praticamente dividem o mesmo cérebro. Assustador, no melhor sentido.'
  if (pct >= 75) return 'Vocês se conhecem de verdade. Dá pra ver nos detalhes.'
  if (pct >= 55) return 'Conhecem bastante, mas ainda tem coisa pra descobrir. Ótima desculpa pra mais um encontro.'
  if (pct >= 35) return 'Metade é intuição, metade é chute. O resto vocês aprendem juntos.'
  return 'Tá na cara que vocês precisam conversar mais. De preferência num jantar.'
}

// ------------------------------------------------------------ telas
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))

function cabecalho(f, st) {
  const marca = f?.rodada
    ? `<span>Rodada ${f.rodada}${f.n ? ` · ${f.n}/${f.de}` : ''}</span>`
    : f?.titulo ? `<span>${f.titulo} · ${f.n}/${f.de}</span>` : '<span>Para dois</span>'
  const pts = st?.ev ? placar(st.resp, st.ev.i).pts : null
  const comRelogio = f && f.dur && !['contagem', 'reflexo', 'parou'].includes(f.tipo)
  return `
    <header class="topo">
      <a class="logo" href="#" data-acao="inicio">Quem conhece quem<span class="ponto">.</span></a>
      <div class="meta">${marca}${sessao ? `<span class="cod">${esc(sessao.codigo)}</span>` : ''}</div>
    </header>
    ${comRelogio ? `<div class="relogio ${ehPergunta(f) ? 'pergunta' : ''}" style="--p:1"><i></i><b></b></div>` : ''}
    ${pts ? `<div class="placar-mini"><span>${esc(nome(1))} <b>${fmt(pts[1])}</b></span><span>${esc(nome(2))} <b>${fmt(pts[2])}</b></span></div>` : ''}`
}

function telaInicio() {
  const cod = new URLSearchParams(location.search).get('sala') || ''
  return `
    <section class="tela inicio">
      <p class="sobretitulo">Edição para dois</p>
      <h1>Quem conhece <em>quem</em>?</h1>
      <p class="lead">${Object.keys(JOGOS).length} jogos pra disputar com quem você acha que conhece. Cada um no seu celular, ao vivo.</p>

      <div class="colunas">
        <form class="bloco" data-form="criar" ${cod ? 'hidden' : ''}>
          <h2><span class="num">I.</span> Criar uma sala</h2>
          <label>Seu apelido<input name="nome" maxlength="30" autocomplete="nickname" placeholder="Ex.: Pedro" required></label>
          <button class="btn">Criar sala</button>
        </form>
        <form class="bloco" data-form="entrar">
          <h2><span class="num">${cod ? 'I.' : 'II.'}</span> Entrar numa sala</h2>
          <label>Código<input name="codigo" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="LUA7" value="${esc(cod)}" required class="codigo-input"></label>
          <label>Seu apelido<input name="nome" maxlength="30" autocomplete="nickname" placeholder="Como você quer aparecer" required></label>
          <button class="btn">Entrar</button>
          ${cod ? '<a href="#" class="link" data-acao="ver-criar">Prefiro criar uma sala nova</a>' : ''}
        </form>
      </div>
      <p class="erro" role="alert"></p>
      ${modoLocal ? '<p class="aviso">Modo de teste: sem Supabase configurado, a partida só funciona entre abas deste navegador. Abra outra aba para o segundo jogador.</p>' : ''}
    </section>`
}

function telaEspera() {
  if (dados.sala.perguntas?.chat) return '<section class="tela"><p class="espera"><span class="pulso"></span> Preparando o próximo</p></section>'
  const link = `${location.origin}${location.pathname}?sala=${sessao.codigo}`
  return `
    <section class="tela">
      <p class="sobretitulo">Sala criada</p>
      <h1>Manda esse código pro seu amor.</h1>
      <div class="codigo-grande">${esc(sessao.codigo).split('').map((c) => `<span>${c}</span>`).join('')}</div>
      <p class="espera"><span class="pulso"></span> Esperando a outra pessoa entrar</p>
      <div class="acoes">
        <button class="btn" data-acao="compartilhar" data-link="${esc(link)}">Enviar convite</button>
        <button class="btn fantasma" data-acao="sair">Cancelar</button>
      </div>
    </section>`
}


function telaSalaSumiu() {
  return `<section class="tela"><h1>Essa sala não existe mais.</h1><p class="lead">Talvez o código esteja errado ou a sala foi apagada.</p><button class="btn" data-acao="sair">Voltar ao início</button></section>`
}

function telaPronto(st) {
  if (dados.sala.perguntas?.proximos?.length) return '<section class="tela"><p class="espera"><span class="pulso"></span> Preparando o próximo</p></section>'
  const linha = (j) => `<li><span>${esc(nome(j))}</span><span class="status ${st.prontos[j] ? 'ok' : ''}">${st.prontos[j] ? 'Pronto' : 'Escolhendo'}</span></li>`
  const meus = st.escolhas[eu()], dele = st.escolhas[outro()]
  const comum = meus.some((t) => dele.includes(t))
  const menu = Object.entries(JOGOS).map(([id, j]) => {
    const eu_ = meus.includes(id), ele = dele.includes(id)
    return `
    <li><button class="jogo ${eu_ ? 'on' : ''} ${eu_ && ele ? 'match' : ''}" data-acao="escolher" data-jogo="${id}" aria-pressed="${eu_}">
      <span class="marcador"></span>
      <span class="jogo-texto"><b>${j.nome}</b><small>${j.desc}</small></span>
      <span class="voto">${eu_ && ele ? 'os dois' : ele ? esc(nome(outro())) : ''}</span>
    </button></li>`
  }).join('')
  const nomes = st.lista.map((t) => JOGOS[t].nome)
  return `
    <section class="tela lobby">
      <h1>O que vai ser hoje<em>?</em></h1>
      <p class="contexto">Marque quantos quiser. ${esc(nome(outro()))} marca do outro lado, e vocês jogam os que os dois escolherem, em sequência.</p>
      ${linhaNoite(noite())}
      <ol class="menu-jogos">${menu}</ol>
      <div class="rodape-pronto">
        <ol class="indice prontos">${linha(1)}${linha(2)}</ol>
        <p class="vai-jogar">${!nomes.length ? 'Ninguém marcou nada ainda.' : `${comum ? 'Vão jogar' : 'Nada em comum ainda. Por enquanto'}: <b>${nomes.join(', ')}</b>`}</p>
        ${st.prontos[eu()]
          ? `<p class="espera"><span class="pulso"></span> Esperando ${esc(nome(outro()))}</p>`
          : `<button class="btn largo" data-acao="pronto" ${nomes.length ? '' : 'disabled'}>Tô pronto</button>`}
      </div>
    </section>`
}

function telaContagem() {
  return `<section class="tela contagem"><p class="sobretitulo">Valendo</p><p class="contagem-num">3</p></section>`
}

function telaIntro(f) {
  const r = RODADAS[f.rodada]
  return `
    <section class="tela intro">
      <p class="sobretitulo">Rodada ${f.rodada} de 3</p>
      <h1 class="grande">${r.nome}</h1>
      <p class="lead">${esc(r.texto(nome(outro())))}</p>
      <p class="espera"><span class="pulso"></span> Já vai começar</p>
    </section>`
}

const REGRAS = {
  stop: (f) => `Sai uma letra e ${f.cats.length} categorias. Quem preencher tudo primeiro aperta STOP e o outro para na hora. Depois um confere as respostas do outro: resposta única vale 10, igual vale 5.`,
  reflexo: () => 'A tela fica cinza. Em algum momento ela fica vermelha: toque o mais rápido que puder. Se tocar antes, queimou a largada.',
  ciume: () => `Aparece uma situação sobre a outra pessoa. Cada um marca, em segredo, como se sentiria. "Reparei" enche um pouco o termômetro, "Fiquei de cara" enche mais e "Senti ciúme" estoura na hora. Quem chegar a ${CIUME.limite} primeiro perde. Vale ser honesto.`,
  anagrama: () => 'Aparecem letras embaralhadas. Descubra a palavra e mande antes do outro. Pode errar à vontade.',
}
function telaIntroJogo(f) {
  const j = fases.jogo.tipo
  const prox = fases.find((x) => x.titulo)
  return `
    <section class="tela intro">
      <p class="sobretitulo">Como funciona</p>
      <h1 class="grande">${JOGOS[j].nome}</h1>
      <p class="lead">${esc((REGRAS_NOVOS[j] || REGRAS[j](prox)))}</p>
      <p class="espera"><span class="pulso"></span> Já vai começar</p>
    </section>`
}

// ---------- Stop
function formStop(f, i) {
  const r = rascunhoStop[i] || {}
  return `
    <section class="tela stop">
      <div class="letra-stop"><span>Letra</span><b>${f.letra}</b></div>
      <form data-form="stop" data-i="${i}" autocomplete="off">
        ${f.cats.map((c, n) => `<label>${esc(c)}<input name="c${n}" data-cat="${n}" value="${esc(r[n] || '')}" autocapitalize="sentences" spellcheck="false" placeholder="${f.letra}..."></label>`).join('')}
        <button class="btn stop-btn" data-acao="stop" disabled>Stop!</button>
        <p class="contexto">O botão libera quando todas estiverem preenchidas.</p>
      </form>
    </section>`
}
function telaParou(f, st) {
  const quem = [1, 2].find((j) => st.resp[f.ref]?.[j]?.stop)
  return `
    <section class="tela contagem">
      <p class="sobretitulo">${quem ? `${esc(nome(quem))} gritou` : 'Acabou o tempo'}</p>
      <p class="stop-grito">Stop!</p>
      <p class="contexto">Larga a caneta.</p>
    </section>`
}
function validasAtuais(f, st) {
  const ans = st.resp[f.ref]?.[outro()]?.r || []
  return f.cats.map((_, c) => marcasStop[st.ev.i]?.[c] ?? padraoStop(ans[c], f.letra))
}
function formStopNota(f, i, st) {
  const ans = st.resp[f.ref] || {}
  const marcas = validasAtuais(f, st)
  return `
    <section class="tela">
      <p class="sobretitulo">Letra ${f.letra} · confere as respostas de ${esc(nome(outro()))}</p>
      <h1 class="pergunta">Vale ou não vale?</h1>
      <p class="contexto">Toque na resposta pra marcar se vale. Já deixei marcado o que começa com ${f.letra}.</p>
      <table class="tabela stop-tabela">
        <thead><tr><th></th><th>Você</th><th>${esc(nome(outro()))}</th></tr></thead>
        <tbody>${f.cats.map((c, n) => {
          const dele = ans[outro()]?.r?.[n] || ''
          return `<tr><td>${esc(c)}</td><td>${esc(ans[eu()]?.r?.[n] || '—')}</td><td>${dele.trim()
            ? `<button class="marca ${marcas[n] ? 'vale' : 'naovale'}" data-acao="marcar" data-i="${i}" data-c="${n}">${esc(dele)}<small>${marcas[n] ? 'vale' : 'não vale'}</small></button>`
            : '<span class="vazio">em branco</span>'}</td></tr>`
        }).join('')}</tbody>
      </table>
      <button class="btn" data-acao="confirmar-stop">Confirmar</button>
    </section>`
}
function revelaStop(iv, st) {
  const f = fases[iv]
  const ans = st.resp[f.ref] || {}
  const r = avaliarStop(iv, st.resp)
  const cel = (j, c) => {
    const t = ans[j]?.r?.[c] || ''
    return `<td><span class="${r.valida[j][c] ? '' : 'riscado'}">${t.trim() ? esc(t) : '—'}</span> <sup>${r[j][c]}</sup></td>`
  }
  return `
    <h1 class="pergunta">Letra ${f.letra}</h1>
    <table class="tabela stop-tabela">
      <thead><tr><th></th><th>${esc(nome(1))}</th><th>${esc(nome(2))}</th></tr></thead>
      <tbody>${f.cats.map((c, n) => `<tr><td>${esc(c)}</td>${cel(1, n)}${cel(2, n)}</tr>`).join('')}
        <tr class="total"><td>Rodada</td><td>${r.tot[1]}</td><td>${r.tot[2]}</td></tr></tbody>
    </table>`
}

// ---------- Mão rápida
let reflexoTimer = null
let reflexoInicio = 0
function telaReflexo(f, i, st) {
  const minha = st.resp[i]?.[eu()]
  if (minha) {
    return `
      <section class="tela">
        <p class="sobretitulo">Rodada ${f.n} de ${f.de}</p>
        <h1 class="pergunta">${minha.queimou ? 'Queimou a largada.' : `${minha.ms} ms.`}</h1>
        <p class="espera"><span class="pulso"></span> Esperando ${esc(nome(outro()))}</p>
      </section>`
  }
  return `
    <section class="tela reflexo-tela">
      <button class="alvo" data-i="${i}" aria-label="Toque quando ficar vermelho"><span>Espera...</span></button>
    </section>`
}
function armarReflexo(f, i, st) {
  clearTimeout(reflexoTimer)
  const alvo = app.querySelector('.alvo')
  if (!alvo) return
  const falta = st.ev.desde + f.espera - agora()
  reflexoTimer = setTimeout(() => {
    reflexoInicio = performance.now()
    alvo.classList.add('ja')
    alvo.querySelector('span').textContent = 'Agora!'
  }, Math.max(0, falta))
}
function revelaReflexo(f, a) {
  const v = vencedorReflexo(a)
  const t = (j) => (a[j]?.queimou ? 'queimou' : a[j]?.ms != null ? `${a[j].ms} ms` : 'não tocou')
  return `
    <h1 class="pergunta">${v ? `<em>${esc(nome(v))}</em> foi mais rápido.` : 'Ninguém levou essa.'}</h1>
    <div class="lado-a-lado">
      <div class="card"><p class="quem">${esc(nome(1))}</p><p class="citacao">${t(1)}</p></div>
      <div class="card"><p class="quem">${esc(nome(2))}</p><p class="citacao">${t(2)}</p></div>
    </div>`
}

// ---------- Termômetro do ciúme
function barraTermo(v) {
  const n = Math.min(CIUME.limite, v)
  return `<span class="termo">${Array.from({ length: CIUME.limite }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`
}
function termometros(t) {
  return `<div class="termos">${[1, 2].map((j) => `<div><p class="quem">${esc(nome(j))}${j === eu() ? ' (você)' : ''}</p>${barraTermo(t[j])}<small>${t[j]}/${CIUME.limite}</small></div>`).join('')}</div>`
}
function formCiume(f, i, st) {
  const t = termometro(st.resp, i - 1)
  return `
    <section class="tela">
      <p class="sobretitulo">Carta ${f.n} · só você vê o que marcar</p>
      <h1 class="pergunta">E se ${esc(nome(outro()))} ${esc(f.s)}</h1>
      <ol class="opcoes reacoes">${REACOES.map((r) => `<li><button type="button" class="opcao ${r.v === 10 ? 'explode' : ''}" data-escolha="ciume" data-valor="${r.v}"><span class="letra">${r.v === 10 ? '!' : '+' + r.v}</span>${r.t}</button></li>`).join('')}</ol>
      ${termometros(t)}
    </section>`
}
function revelaCiume(f, i, st) {
  const a = st.resp[i] || {}
  const t = termometro(st.resp, i)
  const rot = (j) => (a[j] ? REACOES.find((r) => r.v === a[j].v)?.t : 'não respondeu')
  const estourou = [1, 2].filter((j) => t[j] >= CIUME.limite)
  return `
    <p class="contexto">E se... ${esc(f.s)}</p>
    <div class="lado-a-lado">
      <div class="card"><p class="quem">${esc(nome(1))}</p><p class="citacao">${rot(1)}</p></div>
      <div class="card"><p class="quem">${esc(nome(2))}</p><p class="citacao">${rot(2)}</p></div>
    </div>
    ${termometros(t)}
    ${estourou.length ? `<p class="veredito-grande ok">${estourou.length === 2 ? 'Os dois estouraram.' : `${esc(nome(estourou[0]))} estourou.`}</p>` : ''}`
}

// ---------- Desembaralha
function formAnagrama(f, i, st) {
  const minha = st.resp[i]?.[eu()]
  const letras = f.w.e.split('').map((l) => `<span>${l}</span>`).join('')
  if (minha?.ok) {
    return `
      <section class="tela">
        <p class="sobretitulo">Achou</p>
        <div class="anagrama">${letras}</div>
        <h1 class="pergunta">${esc(f.w.p)}.</h1>
        <p class="espera"><span class="pulso"></span> ${st.resp[i]?.[outro()]?.ok ? '' : `Esperando ${esc(nome(outro()))}`}</p>
      </section>`
  }
  return `
    <section class="tela">
      <p class="sobretitulo">Que palavra é essa?</p>
      <div class="anagrama">${letras}</div>
      ${st.resp[i]?.[outro()]?.ok ? `<p class="contexto alerta">${esc(nome(outro()))} já achou. Ainda dá pra empatar a honra.</p>` : ''}
      <form data-form="anagrama" data-i="${i}" autocomplete="off">
        <input name="palpite" autocapitalize="characters" spellcheck="false" placeholder="Digita aqui" class="codigo-input">
        <p class="erro dica"></p>
        <button class="btn">Mandar</button>
      </form>
    </section>`
}
function revelaAnagrama(f, a, desde) {
  const v = vencedorAnagrama(a)
  const seg = (j) => (a[j]?.ok ? `${((a[j]._em - desde) / 1000).toFixed(1).replace('.', ',')}s` : 'não achou')
  return `
    <p class="anagrama pequeno-ana">${f.w.e.split('').map((l) => `<span>${l}</span>`).join('')}</p>
    <h1 class="pergunta">Era <em>${esc(f.w.p)}</em>.</h1>
    <p class="resultado">${v ? `${esc(nome(v))} achou primeiro.` : 'Ninguém achou.'}</p>
    <div class="lado-a-lado">
      <div class="card"><p class="quem">${esc(nome(1))}</p><p class="citacao">${seg(1)}</p></div>
      <div class="card"><p class="quem">${esc(nome(2))}</p><p class="citacao">${seg(2)}</p></div>
    </div>`
}

function opcoes(lista, campo, sel) {
  return `<ol class="opcoes">${lista
    .map((t, i) => `<li><button type="button" class="opcao ${sel === i ? 'on' : ''}" data-escolha="${campo}" data-valor="${i}"><span class="letra">${'abcd'[i]}</span>${esc(t)}</button></li>`)
    .join('')}</ol>`
}

function formConhece(f, minha) {
  const q = f.q
  if (minha?.eu === undefined) {
    return `
      <section class="tela">
        <p class="sobretitulo">Parte 1 de 2 · Sobre você</p>
        <h1 class="pergunta">${esc(q.texto)}</h1>
        <p class="contexto">Responde por você. Depois você tenta adivinhar o que ${esc(nome(outro()))} marcou.</p>
        ${opcoes(q.opcoes, 'eu')}
      </section>`
  }
  return `
    <section class="tela">
      <p class="sobretitulo">Parte 2 de 2 · Adivinha</p>
      <h1 class="pergunta">E ${esc(nome(outro()))}, o que marcou sobre si?</h1>
      <p class="contexto">“${esc(q.texto)}” Você marcou: <b>${esc(q.opcoes[minha.eu])}</b></p>
      ${opcoes(q.opcoes, 'palpite')}
    </section>`
}

function formEuVoce(f) {
  return `
    <section class="tela">
      <p class="sobretitulo">Eu ou você?</p>
      <h1 class="pergunta">${esc(f.q.texto)}</h1>
      <div class="duelo">
        <button class="opcao grande" data-escolha="voto" data-valor="${eu()}">Eu<small>${esc(nome(eu()))}</small></button>
        <span class="ou">ou</span>
        <button class="opcao grande" data-escolha="voto" data-valor="${outro()}">Você<small>${esc(nome(outro()))}</small></button>
      </div>
    </section>`
}

function formMemoria(f) {
  return `
    <section class="tela">
      <p class="sobretitulo">Memórias</p>
      <h1 class="pergunta">${esc(f.q.texto)}</h1>
      <form data-form="memoria">
        <textarea name="texto" rows="3" maxlength="200" placeholder="Escreve o que você lembra" required></textarea>
        <button class="btn">Guardar resposta</button>
      </form>
    </section>`
}

const textoDe = (a, j) => (a?.[j]?.texto ? esc(a[j].texto) : '<span class="vazio">não respondeu a tempo</span>')

function formNota(f, resp) {
  const a = resp[f.ref]
  return `
    <section class="tela">
      <p class="sobretitulo">Memórias · dá a nota</p>
      <h1 class="pergunta">${esc(f.q.texto)}</h1>
      <div class="lado-a-lado">
        <div><p class="quem">Você escreveu</p><p class="citacao">${textoDe(a, eu())}</p></div>
        <div><p class="quem">${esc(nome(outro()))} escreveu</p><p class="citacao destaque">${textoDe(a, outro())}</p></div>
      </div>
      <p class="contexto">E aí, ${esc(nome(outro()))} acertou?</p>
      <div class="notas">
        <button class="opcao" data-escolha="nota" data-valor="1">Acertou</button>
        <button class="opcao" data-escolha="nota" data-valor="0.5">Quase</button>
        <button class="opcao" data-escolha="nota" data-valor="0">Errou feio</button>
      </div>
    </section>`
}

function telaAguardando(f) {
  return `
    <section class="tela">
      <p class="sobretitulo">${f.tipo === 'nota' ? 'Nota dada' : 'Resposta guardada'}</p>
      <h1 class="pergunta">Agora é com ${esc(nome(outro()))}.</h1>
      <p class="espera"><span class="pulso"></span> Quando responder, ou o tempo acabar, os dois veem o resultado juntos.</p>
    </section>`
}

const veredito = (ok) => `<span class="veredito ${ok ? 'ok' : 'nao'}">${ok ? 'acertou' : 'errou'}</span>`
const sem = '<span class="vazio">sem resposta</span>'

function revelaConhece(f, a) {
  const q = f.q
  const op = (v) => (v == null ? sem : esc(q.opcoes[v]))
  const linha = (j) => {
    const o = j === 1 ? 2 : 1
    const chute = a[j]?.palpite
    return `
      <div class="card">
        <p class="quem">${esc(nome(j))}${j === eu() ? ' (você)' : ''}</p>
        <p class="pequeno">Sobre si</p><p class="citacao">${op(a[j]?.eu)}</p>
        <p class="pequeno">Chute sobre ${esc(nome(o))}</p><p class="citacao">${op(chute)} ${chute != null ? veredito(chute === a[o]?.eu) : ''}</p>
      </div>`
  }
  return `<h1 class="pergunta">${esc(q.texto)}</h1><div class="lado-a-lado">${linha(eu())}${linha(outro())}</div>`
}

function revelaEuVoce(f, a) {
  const v1 = a[1]?.voto, v2 = a[2]?.voto
  if (v1 == null || v2 == null) {
    const faltou = v1 == null && v2 == null ? 'Nenhum dos dois respondeu' : `${esc(nome(v1 == null ? 1 : 2))} não respondeu`
    return `<h1 class="pergunta">${esc(f.q.texto)}</h1><p class="veredito-grande nao">${faltou} a tempo.</p>`
  }
  const bateu = v1 === v2
  return `
    <h1 class="pergunta">${esc(f.q.texto)}</h1>
    <p class="resultado">${bateu
      ? `Os dois apontaram <em>${esc(nome(v1))}</em>.`
      : `Você disse <em>${esc(nome(a[eu()].voto))}</em>, ${esc(nome(outro()))} disse <em>${esc(nome(a[outro()].voto))}</em>.`}</p>
    <p class="veredito-grande ${bateu ? 'ok' : 'nao'}">${bateu ? 'Bateu.' : 'Não bateu. Conversem.'}</p>`
}

function revelaNota(f, a) {
  const rotulo = (n) => (n == null ? 'não deu nota a tempo' : n === 1 ? 'acertou' : n === 0.5 ? 'quase acertou' : 'errou feio')
  const dele = a[outro()]?.nota, minha = a[eu()]?.nota
  return `
    <h1 class="pergunta">${esc(f.q.texto)}</h1>
    <div class="lado-a-lado">
      <div class="card"><p class="quem">Pra você</p><p class="citacao">${dele == null ? `${esc(nome(outro()))} não deu nota a tempo.` : `${esc(nome(outro()))} disse que você <em>${rotulo(dele)}</em>.`}</p></div>
      <div class="card"><p class="quem">Pra ${esc(nome(outro()))}</p><p class="citacao">${minha == null ? 'Você não deu nota a tempo.' : `Você disse que ${esc(nome(outro()))} <em>${rotulo(minha)}</em>.`}</p></div>
    </div>`
}

function telaRevela(f, st) {
  const base = fases[f.ref]
  const a = st.resp[f.ref] || {}
  const corpo =
    base.tipo === 'conhece' ? revelaConhece(base, a)
    : base.tipo === 'euvoce' ? revelaEuVoce(base, a)
    : base.tipo === 'nota' ? revelaNota(base, a)
    : base.tipo === 'stopnota' ? revelaStop(f.ref, st)
    : base.tipo === 'reflexo' ? revelaReflexo(base, a)
    : ehNovo(base) ? novos.revela(base, f.ref, st)
    : base.tipo === 'ciume' ? revelaCiume(base, f.ref, st)
    : revelaAnagrama(base, a, st.inicio[f.ref])
  return `
    <section class="tela revela">
      <p class="sobretitulo">Resultado</p>
      ${corpo}
      <p class="espera"><span class="pulso"></span> ${f.n === f.de ? 'Fechando' : 'A próxima já vem'}</p>
    </section>`
}

function telaFinal(st) {
  if (fases.jogo.tipo === 'quiz') return telaFinalQuiz(st)
  if (fases.jogo.tipo === 'ciume') return telaFinalCiume(st)
  const { pts } = placar(st.resp)
  const v = pts[1] === pts[2] ? null : pts[1] > pts[2] ? 1 : 2
  const nomeJogo = JOGOS[fases.jogo.tipo].nome
  if (fases.jogo.tipo === 'sintonia') {
    const de = fases.filter((f) => f.tipo === 'palavra').length
    const n = pts[1]
    return `
      <section class="tela final">
        <p class="sobretitulo">${nomeJogo} · resultado</p>
        <h1 class="frase">Pensaram igual em</h1>
        <p class="pct">${n}<span> de ${de}</span></p>
        <p class="lead">${n >= de * 0.7 ? 'Isso já é telepatia.' : n >= de * 0.35 ? 'Tem sintonia aí. Mais uns anos e terminam a frase um do outro.' : 'Dizem que os opostos se atraem.'}</p>
      </section>`
  }
  const unid = ['stop', 'cinco', 'desenho', 'mentira'].includes(fases.jogo.tipo) ? 'pontos' : 'de ' + fases.filter((f) => f.titulo && f.tipo !== 'revela' && f.tipo !== 'parou' && f.tipo !== 'stopnota').length
  return `
    <section class="tela final">
      <p class="sobretitulo">${nomeJogo} · resultado</p>
      <h1 class="frase">${v ? `Vitória de` : 'Deu empate'}</h1>
      ${v ? `<p class="pct nome-vencedor">${esc(nome(v))}</p>` : ''}
      <table class="tabela">
        <tbody>
          <tr class="total"><td>${esc(nome(1))}</td><td>${fmt(pts[1])} ${unid}</td></tr>
          <tr class="total"><td>${esc(nome(2))}</td><td>${fmt(pts[2])} ${unid}</td></tr>
        </tbody>
      </table>
      <p class="resultado">${v ? `${esc(nome(v === 1 ? 2 : 1))}, ainda dá tempo de virar essa noite.` : 'Ninguém pode se gabar. Ainda.'}</p>
    </section>`
}

function telaFinalCiume(st) {
  const e = quemEstourou(st.resp)
  const t = termometro(st.resp, fases.length)
  const perdeu = e?.quem.length === 1 ? e.quem[0] : null
  const titulo = !e ? 'Ninguém estourou' : perdeu ? `${esc(nome(perdeu))} sentiu ciúme primeiro` : 'Os dois estouraram juntos'
  const texto = !e
    ? 'Vinte situações e ninguém se abalou. Ou vocês são muito seguros, ou muito bons de mentira.'
    : perdeu
      ? `${esc(nome(perdeu === 1 ? 2 : 1))} venceu na frieza. ${esc(nome(perdeu))}, pelo menos agora a gente sabe que você se importa.`
      : 'Empate no ciúme. Combina mais com vocês do que admitem.'
  const sobre = perdeu ? (perdeu === 1 ? 2 : 1) : null
  return `
    <section class="tela final">
      <p class="sobretitulo">Termômetro do ciúme · resultado</p>
      <h1 class="frase">${titulo}</h1>
      ${e ? `<p class="contexto">A gota d'água: “E se ${sobre ? esc(nome(sobre)) : 'o outro'} ${esc(fases[e.i].s)}”</p>` : ''}
      ${termometros(t)}
      <p class="resultado">${texto}</p>
    </section>`
}

function telaFinalQuiz(st) {
  const p = placar(st.resp)
  const [a, b] = [p.pts[1], p.pts[2]]
  const vencedor = a === b ? null : a > b ? 1 : 2
  return `
    <section class="tela final">
      <p class="sobretitulo">Resultado final</p>
      <h1 class="frase">Vocês se conhecem</h1>
      <p class="pct">${p.pct}<span>%</span></p>
      <p class="lead">${frase(p.pct)}</p>
      <table class="tabela">
        <thead><tr><th></th><th>${esc(nome(1))}</th><th>${esc(nome(2))}</th></tr></thead>
        <tbody>
          <tr><td>Quem me conhece mais</td><td>${fmt(p.porRodada[1][1])}/${p.porRodada[1].max}</td><td>${fmt(p.porRodada[1][2])}/${p.porRodada[1].max}</td></tr>
          <tr><td>Memórias</td><td>${fmt(p.porRodada[3][1])}/${p.porRodada[3].max}</td><td>${fmt(p.porRodada[3][2])}/${p.porRodada[3].max}</td></tr>
          <tr class="total"><td>Total</td><td>${fmt(a)}</td><td>${fmt(b)}</td></tr>
          <tr><td>Eu ou você? (do casal)</td><td colspan="2">${p.porRodada[2].ok} de ${p.porRodada[2].max} bateram</td></tr>
        </tbody>
      </table>
      <p class="resultado">${vencedor ? `<em>${esc(nome(vencedor))}</em> conhece mais. ${esc(nome(vencedor === 1 ? 2 : 1))} vai ter que estudar.` : 'Empate. Nenhum dos dois pode se gabar.'}</p>
    </section>`
}

// barra de baixo: recomeçar com o ok dos dois
function barra(st, final) {
  if (!dados?.sala?.jogador2 || (!st.ev && !final)) return ['', '']
  const v = st.votos
  const o = esc(nome(outro()))
  const prox = final && st.fila.length ? JOGOS[st.fila[0]].nome : ''
  const rotulo = v[eu()] === 'proximo' ? 'próximo jogo' : 'voltar pro menu'
  const pedido = v[outro()] === 'proximo' ? `jogar ${prox}` : final ? 'escolher outro jogo' : 'encerrar e voltar pro menu'
  if (v[eu()] && !v[outro()])
    return [`e${final}`, `<div class="barra"><p><span class="pulso"></span> Pedido de ${rotulo} enviado. Esperando ${o} topar.</p><button class="link" data-acao="recomecar-nao">Cancelar</button></div>`]
  if (v[outro()] && !v[eu()])
    return [`o${final}`, `<div class="barra alerta"><p>${o} quer ${pedido}. Topa?</p><div><button class="btn" data-acao="recomecar-sim" data-modo="${v[outro()]}">Topo</button><button class="btn fantasma" data-acao="recomecar-nao">${final ? 'Agora não' : 'Continuar jogando'}</button></div></div>`]
  if (v[1] && v[2]) return ['ambos', `<div class="barra"><p><span class="pulso"></span> Preparando outra partida</p></div>`]
  return [`n${final}`, final
    ? prox
      ? `<div class="barra"><p class="a-seguir">A seguir: <b>${prox}</b></p><button class="btn" data-acao="recomecar-sim" data-modo="proximo">Próximo jogo</button><button class="link" data-acao="recomecar-sim">Menu</button></div>`
      : `<div class="barra"><button class="btn" data-acao="recomecar-sim">Escolher outro jogo</button><button class="link" data-acao="sair">Sair</button></div>`
    : `<div class="barra discreta"><button class="link" data-acao="recomecar-sim">Encerrar e voltar pro menu</button></div>`]
}

// ------------------------------------------------------------ desenho
function decidirTela() {
  if (!sessao) return ['inicio', null, telaInicio]
  if (!dados) return ['carregando', null, () => '<section class="tela"><p class="espera"><span class="pulso"></span> Abrindo a sala</p></section>']
  if (!dados.sala) return ['sumiu', null, telaSalaSumiu]
  if (!dados.sala.jogador2) return ['espera', null, telaEspera]
  const st = estado()
  if (!st.ev) return [`pronto${st.escolhas[1]}|${st.escolhas[2]}|${st.prontos[1]}${st.prontos[2]}`, null, () => telaPronto(st)]
  const i = st.ev.i
  const f = fases[i]
  if (!f) return ['sumiu', null, telaSalaSumiu]
  if (f.tipo === 'contagem') return [`c${i}`, f, telaContagem]
  if (f.tipo === 'intro') return [`i${i}`, f, () => telaIntro(f)]
  if (f.tipo === 'final') return ['final', f, () => telaFinal(st).replace(/<\/section>\s*$/, linhaNoite(noiteCom(st)) + '</section>')]
  if (f.tipo === 'introjogo') return [`i${i}`, f, () => telaIntroJogo(f)]
  if (f.tipo === 'revela') return [`r${i}`, f, () => telaRevela(f, st)]
  if (f.tipo === 'parou') return [`p${i}`, f, () => telaParou(f, st)]
  if (f.tipo === 'reflexo') return [`x${i}:${!!st.resp[i]?.[eu()]}`, f, () => telaReflexo(f, i, st)]
  if (f.tipo === 'ciume' && !st.resp[i]?.[eu()]) return [`f${i}`, f, () => formCiume(f, i, st)]
  if (f.tipo === 'anagrama') return [`g${i}:${!!st.resp[i]?.[eu()]?.ok}:${!!st.resp[i]?.[outro()]?.ok}`, f, () => formAnagrama(f, i, st)]
  if (f.tipo === 'stop') return [`s${i}`, f, () => formStop(f, i)]
  if (ehNovo(f)) {
    const [chave, espera] = novos.chave(f, i, st)
    const pronto = completo(f, st.resp[i]?.[eu()])
    return [chave, f, () => (pronto ? espera || telaAguardando(f) : novos.tela(f, i, st))]
  }
  const minha = st.resp[i]?.[eu()]
  if (!completo(f, minha)) {
    if (f.tipo === 'conhece') return [`f${i}:${minha?.eu}`, f, () => formConhece(f, minha)]
    if (f.tipo === 'euvoce') return [`f${i}`, f, () => formEuVoce(f)]
    if (f.tipo === 'memoria') return [`f${i}`, f, () => formMemoria(f)]
    if (f.tipo === 'nota') return [`f${i}`, f, () => formNota(f, st.resp)]
    if (f.tipo === 'stopnota') return [`f${i}`, f, () => formStopNota(f, i, st)]
  }
  return [`a${i}`, f, () => telaAguardando(f)]
}

function desenhar(forcar = false) {
  const [chave, f, fn] = decidirTela()
  const st = dados?.sala ? estado() : null
  const [cb, htmlBarra] = st ? barra(st, f?.tipo === 'final') : ['', '']
  if (forcar || chave !== chaveTela) {
    // marcar um jogo redesenha o menu, mas não pode pular pro topo nem animar de novo
    const mudouTela = chave !== chaveTela && !(chave.startsWith('pronto') && chaveTela.startsWith('pronto'))
    chaveTela = chave
    rascunho = mudouTela ? {} : rascunho
    app.innerHTML = cabecalho(f, st) + `<main class="${mudouTela ? '' : 'parado'}">${fn()}</main><div id="barra"></div>`
    chaveBarra = ''
    if (mudouTela) window.scrollTo({ top: 0 })
    // não rouba o cursor de quem está escrevendo no chat
    if (st?.ev && !document.activeElement?.closest('#chat')) app.querySelector('main textarea, main form input')?.focus({ preventScroll: true })
    if (f && st) novos.depois(f, st.ev.i, st)
    if (mudouTela && f && ehPergunta(f) && chave[0] === 'f') navigator.vibrate?.(30)
    if (f?.tipo === 'reflexo') armarReflexo(f, st.ev.i, st)
    else clearTimeout(reflexoTimer)
  }
  if (cb !== chaveBarra) {
    chaveBarra = cb
    const el = app.querySelector('#barra')
    if (el) el.innerHTML = htmlBarra
  }
  // o botão do chat sobe quando tem barra fixa embaixo
  document.documentElement.style.setProperty('--barra', (app.querySelector('.barra:not(.discreta)')?.offsetHeight || 0) + 'px')
  tique()
}

// ------------------------------------------------------------ eventos
function mostrarErro(msg) {
  const el = app.querySelector('.erro')
  if (el) el.textContent = msg
  else alert(msg)
}

async function enviar(valor) {
  const st = estado()
  if (!st.ev) return
  const i = st.ev.i
  try {
    await backend.responder(sessao.codigo, i, eu(), valor)
    await recarregar()
  } catch (e) {
    app.querySelectorAll('main button').forEach((b) => (b.disabled = false))
    alert('Não consegui enviar. Confere a internet e tenta de novo.\n' + e.message)
  }
}

// chutes seguidos: grava um de cada vez, na ordem
let fila = Promise.resolve()
function salvar(i, valor) {
  const copia = structuredClone(valor)
  const codigo = sessao.codigo, j = eu()
  const envio = fila.then(() => backend.responder(codigo, i, j, copia))
  fila = envio.catch((e) => console.warn(e))
  return envio.then(recarregar)
}

async function votar(quer, ambos = false, modo = 'menu') {
  try {
    await backend.responder(sessao.codigo, P_RECOMECAR, eu(), { quer, modo })
    if (ambos) await backend.responder(sessao.codigo, P_RECOMECAR, outro(), { quer: false })
    await recarregar()
  } catch (e) {
    alert('Não consegui enviar. ' + e.message)
  }
}

app.addEventListener('submit', async (ev) => {
  ev.preventDefault()
  const f = ev.target
  const d = Object.fromEntries(new FormData(f))
  const btn = f.querySelector('button')
  try {
    btn.disabled = true
    if (f.dataset.form === 'criar') {
      const nomeLimpo = d.nome.trim()
      if (!nomeLimpo) return
      await conectar({ ...(await backend.criarSala(nomeLimpo, sortearPerguntas())), nome: nomeLimpo })
    } else if (f.dataset.form === 'entrar') {
      const codigo = d.codigo.trim().toUpperCase()
      const nomeLimpo = d.nome.trim()
      if (!codigo || !nomeLimpo) return
      await conectar({ ...(await backend.entrarSala(codigo, nomeLimpo)), nome: nomeLimpo })
    } else if (['cinco', 'chute', 'chutedesenho', 'fatos', 'palavra'].includes(f.dataset.form)) {
      novos.submeter(f, d)
    } else if (f.dataset.form === 'anagrama') {
      const i = Number(f.dataset.i)
      const inp = f.querySelector('input')
      if (normalizar(d.palpite).replace(/ /g, '') === normalizar(fases[i].w.p).replace(/ /g, '')) {
        await enviar({ ok: true })
      } else if (d.palpite.trim()) {
        f.querySelector('.dica').textContent = 'Não é essa. Tenta de novo.'
        inp.value = ''
        inp.classList.remove('treme'); void inp.offsetWidth; inp.classList.add('treme')
        inp.focus()
      }
    } else if (f.dataset.form === 'memoria') {
      const t = d.texto.trim()
      const ta = f.querySelector('textarea')
      if (t && !ta.dataset.enviado) { ta.dataset.enviado = '1'; await enviar({ texto: t }) }
    }
  } catch (e) {
    mostrarErro(e.message)
  } finally {
    if (btn.isConnected) btn.disabled = false
  }
})

app.addEventListener('click', async (ev) => {
  const el = ev.target.closest('[data-acao], [data-escolha]')
  if (!el) return
  ev.preventDefault()
  const acao = el.dataset.acao
  if (el.dataset.escolha) {
    const campo = el.dataset.escolha
    const v = Number(el.dataset.valor)
    app.querySelectorAll(`[data-escolha="${campo}"]`).forEach((b) => (b.disabled = true))
    el.classList.add('on')
    if (campo === 'eu') return enviar({ eu: v }) // já guarda a metade: se o tempo acabar, vale pra pontuação do outro
    if (campo === 'palpite') return enviar({ eu: estado().resp[estado().ev.i]?.[eu()]?.eu, palpite: v })
    if (campo === 'voto') return enviar({ voto: v })
    if (campo === 'nota') return enviar({ nota: v })
    if (campo === 'ciume') return enviar({ v })
  }
  if (acao === 'pronto') {
    el.disabled = true
    try { await backend.responder(sessao.codigo, P_PRONTO, eu(), { lista: estado().lista.join() }); await recarregar() } catch (e) { el.disabled = false; alert(e.message) }
    return
  }
  if (acao === 'escolher') {
    const tipo = el.dataset.jogo
    const atuais = estado().escolhas[eu()]
    minhasEscolhas = atuais.includes(tipo) ? atuais.filter((t) => t !== tipo) : [...atuais, tipo]
    desenhar()
    salvar(P_ESCOLHA, { jogos: minhasEscolhas }).catch((e) => alert('Não consegui salvar a escolha. ' + e.message))
    return
  }
  if (acao === 'stop') {
    const st = estado()
    const f = fases[st.ev.i]
    if (f?.tipo !== 'stop') return
    el.disabled = true
    enviados.add(st.ev.i)
    return enviar({ r: f.cats.map((_, c) => rascunhoStop[st.ev.i]?.[c] || ''), stop: true })
  }
  if (acao === 'marcar') {
    const i = Number(el.dataset.i), c = Number(el.dataset.c)
    const st = estado()
    const atual = validasAtuais(fases[i], st)
    ;(marcasStop[i] ||= {})[c] = !atual[c]
    return desenhar(true)
  }
  if (acao === 'confirmar-stop') {
    const st = estado()
    el.disabled = true
    enviados.add(st.ev.i)
    return enviar({ validas: validasAtuais(fases[st.ev.i], st) })
  }
  if (['desistir', 'valer', 'fim-confere', 'falso', 'cor', 'desfazer', 'limpar'].includes(acao)) return novos.clique(acao, el)
  if (acao === 'recomecar-sim') return votar(true, false, el.dataset.modo)
  if (acao === 'recomecar-nao') return votar(false, true)
  if (acao === 'sair') return sair()
  if (acao === 'inicio') { if (!sessao || confirm('Sair desta partida?')) sair(); return }
  if (acao === 'ver-criar') { app.querySelector('[data-form="criar"]').hidden = false; el.remove(); return }
  if (acao === 'compartilhar') {
    const link = el.dataset.link
    const texto = `Bora ver quem conhece mais quem? Entra com o código ${sessao.codigo}: ${link}`
    if (navigator.share) { try { await navigator.share({ text: texto }) } catch {} return }
    try { await navigator.clipboard.writeText(texto); el.textContent = 'Convite copiado' } catch { prompt('Copia e manda:', texto) }
  }
})

app.addEventListener('input', (ev) => {
  const inp = ev.target
  novos.digitou(inp)
  const form = inp.closest('[data-form=stop]')
  if (!form) return
  const i = Number(form.dataset.i)
  ;(rascunhoStop[i] ||= {})[Number(inp.dataset.cat)] = inp.value
  const todas = [...form.querySelectorAll('input')].every((x) => x.value.trim())
  form.querySelector('.stop-btn').disabled = !todas
})

// mão rápida: pointerdown responde mais rápido que click
app.addEventListener('pointerdown', (ev) => {
  const alvo = ev.target.closest('.alvo')
  if (!alvo || alvo.dataset.feito) return
  ev.preventDefault()
  alvo.dataset.feito = '1'
  const ja = alvo.classList.contains('ja')
  clearTimeout(reflexoTimer)
  const ms = Math.round(performance.now() - reflexoInicio)
  if (ja) alvo.querySelector('span').textContent = ms + ' ms'
  else { alvo.classList.add('queimou'); alvo.querySelector('span').textContent = 'Queimou!' }
  const valor = ja ? { ms } : { queimou: true }
  setTimeout(() => enviar(valor), ja ? 0 : 600)
})

// Enter pula pro próximo campo vazio (no celular, o botão "próximo" do teclado)
app.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter' || ev.isComposing) return
  const form = ev.target.closest('[data-form=stop], [data-form=cinco], [data-form=fatos]')
  if (!form || ev.target.tagName !== 'INPUT') return
  const campos = [...form.querySelectorAll('input')]
  const n = campos.indexOf(ev.target)
  const prox = [...campos.slice(n + 1), ...campos.slice(0, n)].find((c) => !c.value.trim())
  if (prox) { ev.preventDefault(); prox.focus() }
})

// não deixa a tela do celular apagar no meio do jogo
let trava = null
async function telaAcesa() {
  if (!sessao || document.visibilityState !== 'visible' || (trava && !trava.released)) return
  try { trava = await navigator.wakeLock?.request('screen') } catch {}
}
document.addEventListener('visibilitychange', () => { telaAcesa(); if (document.visibilityState === 'visible') recarregar() })
app.addEventListener('pointerdown', telaAcesa)

const chat = criarChat({ esc })
const novos = criarNovos({ app, esc, nome, eu, outro, enviar, salvar, fases: () => fases, redesenhar: () => desenhar(true) })
novos.ligarCanvas()

// ------------------------------------------------------------ início
if (sessao) conectar(sessao)
else desenhar(true)
