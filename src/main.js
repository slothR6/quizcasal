import './style.css'
import { backend, modoLocal, ehRobo, P_PING } from './backend.js'
import { criarChat } from './chat.js'
import { medir, vigiarTela, celular } from './tela.js'
import { TERMO } from './conteudo.js'
import { JOGOS, jogosDoModo, gerarConteudo, anotarUsados, normalizar } from './jogos.js'
import { TEMPO_NOVOS, TIPOS_NOVOS, REGRAS_NOVOS, fasesNovas, pontosNovos, completoNovo, acabouNovo, criarNovos } from './novos.js'
import { PAUSA_NO_FIM, REGRAS_A_FUNDO } from './disputa.js'
import { ehImerso, jogoCheio, vestirImerso, botoesDoTopo, placarHud, podeEncher, cheia, encher, esvaziar } from './hud.js'
import { chegouCorrida, preparaKart } from './corrida.js'
import { festejar } from './festa.js'
import { arte, apurar, telaVotacao, limparVotacao, filtrar } from './votacao.js'
import { meuVisual, chegouVisual, vestirPagina, limpo, visuais } from './visual.js'
import { abrirLoja, provaDoJogo, pintarProvas, pintarVitrine, lojaAberta, fecharLoja } from './loja.js'
import { MODOS, arteModo, telaEntrada } from './entrada.js'
import { criarRobo, JOGOS_ROBO, mudarNivel } from './robo.js'
import { criarPresenca } from './presenca.js'
import { criarGrupo } from './grupo/motor.js'
import { som, musica, controlesDeSom, ligarControles, estadoDoSom } from './som.js'

// Tempo de cada parte, em segundos
const TEMPO = { ...TEMPO_NOVOS, termo: 25, contagem: 4, intro: 90, introjogo: 90, conhece: 30, euvoce: 30, memoria: 60, nota: 25, revela: 9, stop: 90, parou: 3, stopnota: 40, anagrama: 30, reflexo: 4, curta: 5 }
if (new URLSearchParams(location.search).has('teste-rapido')) for (const k in TEMPO) TEMPO[k] = Math.max(2, TEMPO[k] / 5)

// Linhas especiais em quiz_respostas (passo negativo)
const P_PRONTO = -1 // cada um avisa que está pronto
const P_RECOMECAR = -2 // cada um pede/topa recomeçar
const P_NOVA_SALA = -3 // código da sala nova da revanche
const P_EVENTO = (k) => -(10 + k) // avanço k do jogo; só um dos dois consegue gravar cada um
const P_SAIU = -4 // { saiu: true } quando a pessoa sai da sala pelo menu, false quando volta
const P_ESCOLHA = -5 // voto de cada um: { jogos, fechado }
const P_VISUAL = -7 // o que cada um escolheu na loja
const P_TOPA = -6 // desempate: { jogo: true | false } de quem não tinha votado

const app = document.getElementById('app')
const store = modoLocal ? sessionStorage : localStorage
const RODADAS = {
  1: { nome: 'Quem me conhece mais', regras: (o) => ['Primeiro, responda sobre você.', `Depois, adivinhe a resposta de ${o}.`] },
  2: { nome: 'Quem dos dois?', regras: () => ['Sai uma pergunta sobre vocês dois.', 'Cada um aponta uma pessoa, em segredo.'] },
  3: { nome: 'Memórias', regras: (o) => ['Escreva o que você lembra.', `Depois dê a nota pra resposta de ${o}.`] },
}

// ------------------------------------------------------------ estado
let sessao = JSON.parse(store.getItem('quiz-casal:sessao') || 'null')
let dados = null
let fases = []
let offset = 0 // servidor - este celular, em ms
let chaveTela = ''
let chaveBarra = ''
let canal = null // ligação ao vivo com o outro celular
let tentou = new Set() // eventos que este celular já tentou gravar
let rascunho = {} // escolha parcial da tela atual
let trocando = false
let enviados = new Set() // envios automáticos já feitos
let rascunhoStop = {} // o que está escrito no stop, por fase
let marcasStop = {} // vale / não vale que eu marquei, por fase

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const agora = () => Date.now() + offset
const comNome = (t, j) => String(t).replaceAll('{o}', nome(j))
const modo = () => dados?.sala?.perguntas?.modo || 'casal'
const contraRobo = () => ehRobo(sessao?.codigo)
const jogosDaSala = () => (contraRobo() ? JOGOS_ROBO : jogosDoModo(modo()))
const ehTermo = (tipo) => tipo in TERMO // termômetro do ciúme ou da treta
// o Supabase manda microssegundos; alguns navegadores (Safari antigo) não leem isso
const lerData = (t) => Date.parse(String(t).replace(/(\.\d{3})\d+/, '$1').replace(' ', 'T'))

// já entrou: o convite sai do endereço, senão recarregar a página voltaria pra sala do link e não pra de agora
function limparConvite() {
  const u = new URL(location.href)
  if (!u.searchParams.has('sala')) return
  u.searchParams.delete('sala'); u.searchParams.delete('modo')
  history.replaceState(history.state, '', u)
}
function salvarSessao(s) {
  sessao = s
  if (s) limparConvite()
  if (s) store.setItem('quiz-casal:sessao', JSON.stringify(s))
  else store.removeItem('quiz-casal:sessao')
}

// A partida inteira é uma fila de fases. Os dois celulares andam juntos por ela.
function montarFases(jogo) {
  const l = []
  const add = (f) => (l.push({ dur: TEMPO[f.tipo], ...f }), l.length - 1)
  const c = jogo.conteudo
  add({ tipo: 'contagem' })
  if (jogo.tipo === 'quiz') {
    const p = c
    add({ tipo: 'intro', rodada: 1 })
    p.conhece.forEach((q, n, a) => {
      const i = add({ tipo: 'conhece', q, rodada: 1, n: n + 1, de: a.length })
      add({ tipo: 'revela', ref: i, rodada: 1, n: n + 1, de: a.length, dur: TEMPO.revela + 2 })
    })
    add({ tipo: 'intro', rodada: 2 })
    p.euVoce.map((texto) => ({ texto })).forEach((q, n, a) => {
      const i = add({ tipo: 'euvoce', q, rodada: 2, n: n + 1, de: a.length })
      add({ tipo: 'revela', ref: i, rodada: 2, n: n + 1, de: a.length, dur: TEMPO.revela - 2 })
    })
    add({ tipo: 'intro', rodada: 3 })
    p.memorias.map((texto) => ({ texto })).forEach((q, n, a) => {
      const m = add({ tipo: 'memoria', q, rodada: 3, n: n + 1, de: a.length })
      const i = add({ tipo: 'nota', ref: m, q, rodada: 3, n: n + 1, de: a.length })
      add({ tipo: 'revela', ref: i, rodada: 3, n: n + 1, de: a.length })
    })
  }
  if (REGRAS_NOVOS[jogo.tipo]) {
    add({ tipo: 'introjogo' })
    fasesNovas(jogo, add, TEMPO.revela)
  }
  if (jogo.tipo === 'dilema') {
    add({ tipo: 'introjogo' })
    c.perguntas.forEach((q, n, a) => {
      const base = { titulo: 'Isso ou aquilo', n: n + 1, de: a.length }
      const i = add({ tipo: 'conhece', q, ...base })
      add({ tipo: 'revela', ref: i, ...base, dur: TEMPO.revela - 2 })
    })
  }
  if (jogo.tipo === 'stop') {
    add({ tipo: 'introjogo' })
    c.rodadas.forEach(({ letra, cats }, n, a) => {
      const base = { titulo: 'Stop', n: n + 1, de: a.length, letra, cats }
      const i = add({ tipo: 'stop', ...base })
      add({ tipo: 'parou', ref: i, ...base })
      const v = add({ tipo: 'stopnota', ref: i, ...base })
      add({ tipo: 'revela', ref: v, ...base, dur: TEMPO.revela + 4 })
    })
  }
  if (jogo.tipo === 'reflexo') {
    add({ tipo: 'introjogo' })
    c.rodadas.forEach((r, n, a) => {
      const i = add({ tipo: 'reflexo', titulo: 'Mão rápida', n: n + 1, de: a.length, ...r, dur: r.espera / 1000 + TEMPO.reflexo })
      add({ tipo: 'revela', ref: i, titulo: 'Mão rápida', n: n + 1, de: a.length, dur: TEMPO.curta })
    })
  }
  if (ehTermo(jogo.tipo)) {
    const { titulo } = TERMO[jogo.tipo]
    add({ tipo: 'introjogo' })
    c.cartas.forEach((s, n, a) => {
      const i = add({ tipo: 'termo', titulo, n: n + 1, de: a.length, s })
      add({ tipo: 'revela', ref: i, titulo, n: n + 1, de: a.length, dur: TEMPO.revela - 2 })
    })
  }
  if (jogo.tipo === 'anagrama') {
    add({ tipo: 'introjogo' })
    c.palavras.forEach((w, n, a) => {
      const i = add({ tipo: 'anagrama', titulo: 'Letras', n: n + 1, de: a.length, w })
      add({ tipo: 'revela', ref: i, titulo: 'Letras', n: n + 1, de: a.length, dur: TEMPO.curta })
    })
  }
  add({ tipo: 'final', dur: 0 })
  l.jogo = jogo
  return l
}
const ehNovo = (f) => TIPOS_NOVOS.includes(f.tipo)
const ehExplicacao = (f) => f?.tipo === 'intro' || f?.tipo === 'introjogo'
const ehPergunta = (f) => ehNovo(f) || ['conhece', 'euvoce', 'memoria', 'nota', 'stop', 'stopnota', 'anagrama', 'termo'].includes(f.tipo)

// ------------------------------------------------------------ leitura do estado
const eu = () => sessao.jogador
const outro = () => (sessao.jogador === 1 ? 2 : 1)
const nome = (j) => (j === 1 ? dados.sala.jogador1 : dados.sala.jogador2) || '...'

const novoJogo = (tipo) => ({ id: Math.random().toString(36).slice(2, 10), tipo, conteudo: gerarConteudo(tipo, modo()) })
const noite = () => dados?.sala?.perguntas?.noite || { 1: 0, 2: 0 }

// quem ganhou a partida que acabou (null = empate, ou jogo em que os dois jogam juntos)
function vencedorDaPartida(st) {
  const f = st.ev && fases[st.ev.i]
  if (f?.tipo !== 'final' || fases.jogo.tipo === 'sintonia') return null
  if (ehTermo(fases.jogo.tipo)) { const q = quemEstourou(st.resp)?.quem; return q?.length === 1 ? (q[0] === 1 ? 2 : 1) : null }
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
  const saiu = { 1: false, 2: false }
  let ev = null
  let ev0 = null
  let nova = null
  const rows = dados?.respostas || []
  const escolhas = { 1: { jogos: [], fechado: false }, 2: { jogos: [], fechado: false } }
  const topa = { 1: {}, 2: {} }
  for (const r of rows) {
    if (r.passo === P_ESCOLHA) escolhas[r.jogador] = { jogos: (r.valor?.jogos || []).filter((t) => JOGOS[t]), fechado: !!r.valor?.fechado }
    else if (r.passo === P_TOPA) topa[r.jogador] = r.valor || {}
  }
  const votacao = apurar(escolhas, topa, sessao.codigo, jogosDaSala())
  const lista = votacao.lista
  for (const r of rows) {
    if (r.passo >= 0) (resp[r.passo] ||= {})[r.jogador] = { ...r.valor, _em: lerData(r.criada_em) }
    else if (r.passo === P_PRONTO) prontos[r.jogador] = lista.length > 0 && r.valor?.lista === lista.join()
    else if (r.passo === P_RECOMECAR) votos[r.jogador] = r.valor?.quer ? r.valor.modo || 'menu' : false
    else if (r.passo === P_VISUAL) { if (r.jogador === outro()) chegouVisual(r.valor) }
    else if (r.passo === P_SAIU) saiu[r.jogador] = !!r.valor?.saiu
    else if (r.passo === P_NOVA_SALA) nova = r.valor?.codigo
    else if (r.passo <= -10 && r.passo > P_PING) {
      const k = -r.passo - 10
      inicio[r.valor.i] = lerData(r.criada_em)
      if (!ev || k > ev.k) ev = { k, i: r.valor.i, desde: lerData(r.criada_em) }
      if (k === 0) ev0 = r.valor
    }
  }
  if (ev0?.jogo && fases.jogo?.id !== ev0.jogo.id) {
    fases = montarFases(ev0.jogo)
    if (!ehTermo(ev0.jogo.tipo)) anotarUsados(ev0.jogo.conteudo)
  }
  return { resp, inicio, prontos, votos, saiu, ev, nova, escolhas, topa, votacao, lista, fila: ev0?.fila || [], seq: ev0?.seq || [], f: ev && fases[ev.i] }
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
  if (ehNovo(f)) return acabouNovo(f, a) && agora() - Math.max(a[1]?._v || 0, a[2]?._v || 0) >= (PAUSA_NO_FIM[f.tipo] || 0)
  if (ehExplicacao(f)) return !!(a[1]?.pular && a[2]?.pular) // os dois já sabem as regras
  if (f.tipo === 'stop') return !!(a[1]?.stop || a[2]?.stop)
  if (ehPergunta(f) || f.tipo === 'reflexo') return completo(f, a[1]) && completo(f, a[2])
  return false
}

// ------------------------------------------------------------ conexão
// Tudo que acontece na partida é uma linha (passo, jogador). A linha pode chegar de três lados: deste celular,
// direto do outro ou do banco. Vale sempre a versão mais nova (_v), então nada volta atrás na tela.
function aplicar(l, daqui = false) {
  if (!dados || !Number.isInteger(l?.passo) || ![1, 2].includes(l.jogador) || !l.valor) return false
  const k = l.passo + ':' + l.jogador
  const ja = dados.mapa.get(k)
  const v = l.valor._v || 0, vja = ja?.valor._v || 0
  if (ja && (v < vja || (v === vja && !ja.daqui))) return false
  dados.mapa.set(k, { passo: l.passo, jogador: l.jogador, valor: l.valor, criada_em: (daqui && ja?.criada_em) || l.criada_em, daqui })
  dados.respostas = [...dados.mapa.values()]
  return true
}

let naFila = false // junta várias mudanças num desenho só
function redesenharLogo() {
  if (naFila) return
  naFila = true
  queueMicrotask(() => { naFila = false; desenhar() })
}

async function recarregar() {
  if (!sessao) return
  const s = sessao
  try {
    const d = await backend.carregar(s.codigo)
    if (sessao !== s) return
    const novo = !dados
    if (novo) dados = { mapa: new Map(), respostas: [] }
    dados.sala = d.sala
    for (const l of d.respostas) aplicar(l)
    ligarChat()
    desenhar()
  } catch (e) {
    console.warn(e)
  }
}
function ligarChat() {
  if (contraRobo()) return
  if (dados?.sala?.jogador2) chat.ligar(dados.sala.perguntas?.chat || dados.sala.codigo, eu(), nome, modo())
}

// Guarda uma linha: aparece aqui na hora, vai direto pro outro celular e o banco recebe por trás.
const aGuardar = new Map()
let guardando = false
function gravar(passo, valor, jogador = eu()) {
  const ja = dados.mapa.get(passo + ':' + jogador)
  const l = { passo, jogador, criada_em: new Date(agora()).toISOString(), valor: { ...structuredClone(valor), _v: Math.max(Math.round(agora()), (ja?.valor._v || 0) + 1) } }
  aplicar(l, true)
  canal?.transmitir('linha', l)
  aGuardar.set(sessao.codigo + ':' + passo + ':' + jogador, { codigo: sessao.codigo, ...l })
  guardar()
  redesenharLogo()
}
async function guardar() {
  if (guardando) return
  guardando = true
  let falhas = 0
  while (aGuardar.size) {
    const [k, l] = aGuardar.entries().next().value
    aGuardar.delete(k)
    try {
      await backend.responder(l.codigo, l.passo, l.jogador, l.valor)
      falhas = 0
    } catch (e) {
      console.warn(e)
      if (!aGuardar.has(k)) aGuardar.set(k, l)
      falhas++
      await new Promise((ok) => setTimeout(ok, Math.min(5000, 600 * falhas)))
    }
    semRede.hidden = falhas < 2
  }
  guardando = false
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
  canal?.parar()
  salvarSessao(s)
  dados = null
  fases = []
  tentou = new Set()
  enviados = new Set()
  rascunhoStop = {}
  marcasStop = {}
  anotadas = new Set()
  novos.limpar()
  presenca.limpar()
  chegouVisual(null)
  robo.limpar()
  if (contraRobo()) offset = 0 // aqui o relógio é só o deste aparelho
  naoEsperar = false
  segurarAte = Date.now() + 3000
  limparVotacao()
  chaveTela = chaveBarra = ''
  canal = backend.assinar(s.codigo, {
    aoMudar: () => { if (sessao?.codigo === s.codigo) recarregar() },
    aoLinha: (l) => {
      if (sessao?.codigo !== s.codigo) return
      if (l?.jogador === outro() && l.passo > -10) presenca.chegou()
      if (aplicar(l)) redesenharLogo()
    },
    aoVivo: (m) => { if (sessao?.codigo === s.codigo && m?.j === outro()) presenca.chegou(m.fora) },
    aoCorrida: (m) => { if (sessao?.codigo === s.codigo && m?.j === outro()) { presenca.chegou(); chegouCorrida(m) } },
    aoTransmitir: robo.ouviu,
    aoTraco: (t) => { if (sessao?.codigo === s.codigo) novos.chegouTraco(t) },
  })
  if (!modoLocal && !offset && !contraRobo()) acertarRelogio()
  await recarregar()
  if (sessao === s && dados?.sala && estado().saiu[eu()]) gravar(P_SAIU, { saiu: false })
  if (sessao === s) mandarVisual()
  presenca.avisar()
}

// o outro aparelho precisa saber o que eu escolhi na loja
function mandarVisual() {
  if (!dados?.sala) return
  const meu = meuVisual(), la = dados.mapa.get(P_VISUAL + ':' + eu())?.valor
  if (JSON.stringify(limpo(la)) !== JSON.stringify(meu)) gravar(P_VISUAL, meu)
}
const loja = (jogo) => abrirLoja(jogo, () => { mandarVisual(); app.querySelectorAll('.prova-jogo').forEach((b) => (b.outerHTML = provaDoJogo(b.dataset.jogo))); vitrines() })
const vitrines = () => { pintarProvas(app); pintarVitrine(app, sessao && dados?.sala?.jogador2 ? [1, 2].map((j) => [visuais(eu())[j], corDoJogador(j)]) : [[meuVisual(), corDoJogador()]]) }
const corDoJogador = (j) => getComputedStyle(document.documentElement).getPropertyValue(j && j !== eu() ? '--vinho' : '--azul').trim()

function sair() {
  if (dados?.sala) {
    gravar(P_SAIU, { saiu: true })
    if (dados.sala.jogador2 && !contraRobo()) localStorage.setItem('quiz-casal:ultima', JSON.stringify({ codigo: sessao.codigo, nome: nome(eu()), com: nome(outro()), modo: modo(), em: Date.now() }))
  }
  chat.desligar()
  canal?.parar()
  canal = null
  salvarSessao(null)
  dados = null
  fases = []
  passoInicio = ''
  history.replaceState(null, '', location.pathname)
  chaveTela = ''
  desenhar(true)
}

async function tentarEvento(k, i, inicio) {
  if (tentou.has(k)) return
  tentou.add(k)
  const { codigo } = sessao
  const valor = { i, ...inicio }
  try {
    const r = await backend.inserir(codigo, P_EVENTO(k), 1, valor)
    if (sessao?.codigo !== codigo) return
    if (!r.ok) return recarregar()
    const l = { passo: P_EVENTO(k), jogador: 1, valor, criada_em: r.criada_em }
    canal?.transmitir('linha', l)
    if (aplicar(l)) desenhar()
  } catch (e) {
    console.warn(e)
    setTimeout(() => tentou.delete(k), 700)
  }
}

// o que a sala nova já traz combinado, conforme o que os dois pediram no fim do jogo
function proximaSala(st) {
  const tipo = fases.jogo?.tipo
  return {
    menu: {},
    pular: st.fila.length ? { proximos: st.fila, seq: st.seq } : {},
    proximo: { proximos: st.fila, seq: st.seq },
    denovo: { proximos: [tipo, ...st.fila], seq: st.seq },
    sequencia: { proximos: st.seq, seq: st.seq },
  }[st.votos[1]] || {}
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
        modo: modo(),
        ...(contraRobo() ? { robo: true } : {}),
        chat: dados.sala.perguntas?.chat || dados.sala.codigo,
        noite: noiteCom(st),
        ...proximaSala(st),
      })
      const r = await backend.inserir(sessao.codigo, P_NOVA_SALA, 1, { codigo: s.codigo })
      if (r.ok) {
        canal?.transmitir('linha', { passo: P_NOVA_SALA, jogador: 1, valor: { codigo: s.codigo }, criada_em: r.criada_em })
        await new Promise((ok) => setTimeout(ok, 60))
        await conectar({ ...s, nome: n1 })
      }
    }
  } catch (e) {
    console.warn(e)
  } finally {
    trocando = false
  }
}

// ------------------------------------------------------------ quem está na sala
const presenca = criarPresenca({ canal: () => (sessao ? canal : null), eu: () => eu() })
let naoEsperar = false // escolheu seguir jogando com o outro fora
let segurarAte = 0 // quem acabou de voltar não passa a rodada na frente do outro
let faltou = false
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') segurarAte = Date.now() + 3000 })

// devolve true enquanto o jogo deve esperar o outro voltar
function olharPresenca(st) {
  const falta = dados.sala.jogador2 && !st.saiu[outro()] ? presenca.ausente() : null
  if (!falta && !st.saiu[outro()]) naoEsperar = false
  const jogando = st.ev && fases[st.ev.i]?.tipo !== 'final'
  const el = app.querySelector('#presenca')
  const chave = falta ? `${falta}${!!jogando}${naoEsperar}` : ''
  if (el && el.dataset.chave !== chave) {
    el.dataset.chave = chave
    const o = esc(nome(outro()))
    el.innerHTML = falta ? `<p role="status"><b>${falta === 'fora' ? `${o} não está com o jogo aberto.` : `${o} está sem sinal.`}</b> ${jogando ? (naoEsperar ? 'O jogo segue assim mesmo.' : 'O jogo espera a volta.') : 'Pode voltar a qualquer momento.'}</p>${jogando && !naoEsperar ? '<button class="link" data-acao="nao-esperar">Seguir sem esperar</button>' : ''}` : ''
  }
  return !!falta && !naoEsperar
}

function telaSaiu() {
  const o = esc(nome(outro()))
  return `
    <section class="tela saiu">
      <p class="sobretitulo">Só você está na sala</p>
      <h1>${o} saiu da sala</h1>
      <p class="contexto">O jogo está parado e nada se perdeu. Quando ${o} entrar de novo com este código e o mesmo apelido, vocês continuam de onde pararam.</p>
      <div class="codigo-grande">${esc(sessao.codigo).split('').map((c) => `<span>${c}</span>`).join('')}</div>
      <p class="espera"><span class="pulso"></span> Esperando ${o} voltar</p>
      <div class="pe">
        <button class="btn largo" data-acao="compartilhar" data-volta="1">Chamar de volta</button>
        <button class="link" data-acao="sair">Sair também</button>
      </div>
    </section>`
}

// ------------------------------------------------------------ contra o robô
const robo = criarRobo({ gravar: (passo, valor) => gravar(passo, valor, 2), entrega: (m) => chegouCorrida(m), agora: () => agora() })
// O robô topa tudo que se combina fora do jogo: a lista, começar, pular a explicação, trocar ou repetir
function roboCombina(st) {
  const grava = (passo, valor) => { gravar(passo, valor, 2); return true }
  if (!dados.mapa.has(P_VISUAL + ':2')) return grava(P_VISUAL, robo.visual())
  if (st.votos[1] && st.votos[1] !== st.votos[2]) return grava(P_RECOMECAR, { quer: true, modo: st.votos[1] })
  if (st.ev) { if (ehExplicacao(st.f) && st.resp[st.ev.i]?.[1]?.pular && !st.resp[st.ev.i]?.[2]) return grava(st.ev.i, { pular: true }); return false }
  const meu = st.escolhas[1], dele = st.escolhas[2]
  if (meu.fechado !== dele.fechado || (meu.fechado && meu.jogos.join() !== dele.jogos.join())) return grava(P_ESCOLHA, { jogos: meu.fechado ? meu.jogos : [], fechado: meu.fechado })
  // com o robô não tem o que combinar: terminou de escolher, começa
  if (st.lista.length && !(st.prontos[1] && st.prontos[2])) { gravar(P_PRONTO, { lista: st.lista.join() }, 1); return grava(P_PRONTO, { lista: st.lista.join() }) }
  return false
}

// ------------------------------------------------------------ relógio do jogo
function tique() {
  if (grupo?.ativo() || !sessao || !dados?.sala) return
  const st = estado()
  if (st.nova) return irParaNovaSala(st.nova)
  if (contraRobo() && roboCombina(st)) return
  if (st.votos[1] && st.votos[1] === st.votos[2]) return irParaNovaSala(null)
  const esperando = olharPresenca(st)
  if (st.saiu[outro()]) { faltou = true; return }
  if (!st.ev) {
    const proximos = dados.sala.perguntas?.proximos || [] // veio de "próximo jogo": já está combinado, começa direto
    const lista = proximos.length ? proximos : st.prontos[1] && st.prontos[2] ? st.lista : []
    if (dados.sala.jogador2 && lista.length) tentarEvento(0, 0, { jogo: novoJogo(lista[0]), fila: lista.slice(1), seq: dados.sala.perguntas?.seq || lista })
    return
  }
  const f = fases[st.ev.i]
  if (!f) return
  if (contraRobo()) robo.pensa(f, st.ev, st.resp[st.ev.i] || {}, st.resp[f.ref]?.[2]?.n)
  const passou = (agora() - st.ev.desde) / 1000
  const resta = Math.max(0, f.dur - passou)

  const rel = app.querySelector('.relogio')
  if (rel) {
    rel.style.setProperty('--p', f.dur ? resta / f.dur : 0)
    const n = rel.querySelector('b')
    const s = f.dur ? String(Math.ceil(resta)) : ''
    if (n && n.textContent !== s) {
      n.textContent = s
      if (ehPergunta(f) && resta > 0 && resta <= 5 && 'fgs'.includes(chaveTela[0])) som('tique')
    }
    rel.classList.toggle('acabando', ehPergunta(f) && resta <= (ehImerso(f) ? 15 : 10))
  }
  const c = app.querySelector('.contagem-num')
  if (c) {
    const s = resta > 1 ? String(Math.ceil(resta - 1)) : 'Vai'
    if (c.textContent !== s || !c.dataset.tocou) { c.dataset.tocou = '1'; c.textContent = s; c.classList.remove('bate'); void c.offsetWidth; c.classList.add('bate'); som(s === 'Vai' ? 'vai' : 'conta') }
  }

  // memória: se o tempo acabar com texto digitado, manda o que tiver
  if (f.tipo === 'memoria' && resta < 1.2) {
    const ta = app.querySelector('textarea')
    if (ta?.value.trim()) enviar({ texto: ta.value.trim() })
  }

  // stop: quando alguém gritou stop, quem ainda não mandou manda o que escreveu
  if (f.tipo === 'parou' && !st.resp[f.ref]?.[eu()] && !enviados.has(f.ref)) {
    enviados.add(f.ref)
    gravar(f.ref, { r: f.cats.map((_, c) => rascunhoStop[f.ref]?.[c] || ''), stop: false })
  }
  if (f.tipo === 'stopnota' && resta < 1.2 && !st.resp[st.ev.i]?.[eu()] && !enviados.has(st.ev.i)) {
    enviados.add(st.ev.i)
    enviar({ validas: validasAtuais(f, st) })
  }

  if (ehNovo(f)) novos.auto(f, st.ev.i, st, resta)
  if (f.tipo === 'anagrama' && st.resp[st.ev.i]?.[outro()]?.ok) { const el = app.querySelector('[data-ja-achou]'); if (el) el.hidden = false }

  if (f.tipo === 'final') return
  const a = st.resp[st.ev.i] || {}
  if (ehExplicacao(f)) {
    if (fases.jogo?.tipo === 'kart') preparaKart()
    const meu = !!a[eu()]?.pular, dele = !!a[outro()]?.pular, txt = app.querySelector('[data-pulou]'), bt = app.querySelector('[data-acao=pular-regras]')
    if (txt) { txt.hidden = meu || !dele; txt.textContent = `${nome(outro())} já quer começar` }
    const rot = meu ? `Esperando ${nome(outro())}` : 'Começar'
    if (bt) { bt.disabled = meu; if (bt.textContent !== rot) bt.textContent = rot }
  }
  const acabou = resta <= 0 || acabouCedo(f, a)
  if (esperando) { faltou = true; if (acabou) return }
  else if (faltou) {
    // voltou: se o tempo da pergunta acabou na espera, ela recomeça pros dois
    faltou = false
    if (resta <= 0 && ehPergunta(f) && !acabouCedo(f, a)) return tentarEvento(st.ev.k + 1, st.ev.i)
  }
  if (acabou && resta <= 0 && Date.now() < segurarAte) return
  if (acabou) {
    // ciúme: se alguém estourou o termômetro, pula direto pro final
    const estourou = f.tipo === 'revela' && fases[f.ref]?.tipo === 'termo' && Math.max(...Object.values(termometro(st.resp, f.ref))) >= LIMITE
    tentarEvento(st.ev.k + 1, estourou ? fases.length - 1 : st.ev.i + 1)
  }
}
setInterval(tique, 200)

// ------------------------------------------------------------ placar
const LIMITE = TERMO.ciume.limite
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
    if (f.tipo !== 'termo' || i > ate) return
    for (const j of [1, 2]) t[j] = Math.min(LIMITE, t[j] + (resp[i]?.[j]?.v || 0))
  })
  return t
}
// quem estourou primeiro (e em qual carta)
function quemEstourou(resp) {
  for (let i = 0; i < fases.length; i++) {
    if (fases[i].tipo !== 'termo') continue
    const t = termometro(resp, i)
    const q = [1, 2].filter((j) => t[j] >= LIMITE)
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
    if (f.tipo === 'conhece') for (const j of [1, 2]) if (a[j]?.palpite != null && a[j].palpite === a[j === 1 ? 2 : 1]?.eu) pts[j]++
    if (f.tipo === 'termo') for (const j of [1, 2]) pts[j] = Math.min(LIMITE, pts[j] + (a[j]?.v || 0))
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
  if (pct >= 55) return 'Conhecem bastante, mas ainda tem coisa pra descobrir. Ótima desculpa pra passar mais tempo juntos.'
  if (pct >= 35) return 'Metade é intuição, metade é chute. O resto vocês aprendem juntos.'
  return 'Tá na cara que vocês precisam conversar mais. De preferência com comida na mesa.'
}

// ------------------------------------------------------------ telas
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','))

// Faixa no alto de toda tela em que se responde: diz sobre quem é e o que fazer.
// Azul é sempre sobre você, vinho é sempre sobre o outro.
function faixa(quem, fazer, rotulo) {
  const titulo = rotulo || { eu: 'Sobre você', outro: `Sobre ${esc(nome(outro()))}`, dois: 'Sobre vocês dois' }[quem]
  return `<p class="faixa f-${quem}"><b>${titulo}</b><span>${fazer}</span></p>`
}

function cabecalho(f, st) {
  if (!sessao) return passoInicio ? '<header class="topo"><a class="logo" href="#" data-acao="ir" data-ir="">Valendo<span class="ponto">.</span></a><button data-acao="ir" data-ir="" class="bt-topo">Voltar</button></header>' : ''
  const pts = st?.ev && f?.tipo !== 'final' && !ehExplicacao(f) && f?.tipo !== 'contagem' ? placar(st.resp, st.ev.i).pts : null
  const botoes = dados?.sala?.jogador2 ? botoesDoTopo(chat.novas(), contraRobo()) : ''
  const relogio = f && f.dur && !['contagem', 'reflexo', 'parou'].includes(f.tipo) && !ehExplicacao(f) ? `<div class="relogio ${ehPergunta(f) ? 'pergunta' : ''}" style="--p:1"><i></i><b></b></div>` : ''
  if (ehImerso(f)) return `<header class="hud">${relogio}${['kart', 'subida', 'arma'].includes(f.tipo) ? '<span></span>' : placarHud(['Você', esc(nome(outro()))], [pts[eu()], pts[outro()]].map(fmt), f.n ? `${f.n}/${f.de}` : '')}${botoes}</header>`
  const marca = f?.rodada ? RODADAS[f.rodada].nome : f?.titulo || ''
  return `
    <header class="topo">
      ${marca ? `<p class="onde"><b>${esc(marca)}</b>${f?.n ? `<span>${f.n}/${f.de}</span>` : ''}</p>` : '<a class="logo" href="#" data-acao="inicio">Valendo<span class="ponto">.</span></a>'}
      ${pts ? `<p class="placar-mini">${[eu(), outro()].map((j) => `<span class="pt ${j === eu() ? 'meu' : 'dele'}" aria-label="${esc(nome(j))}: ${fmt(pts[j])}"><b>${fmt(pts[j])}</b></span>`).join('')}</p>` : ''}
      ${botoes}
    </header>${relogio}`
}

let passoInicio = new URLSearchParams(location.search).get('sala') ? 'entrar' : ''
const lerUltima = () => { try { const u = JSON.parse(localStorage.getItem('quiz-casal:ultima')); return u && Date.now() - u.em < 12 * 3600e3 ? u : null } catch { return null } }
const convite = () => { const p = new URLSearchParams(location.search), m = p.get('modo'); return { cod: p.get('sala') || '', modoConvite: MODOS[m] || m === 'grupo' ? m : '' } }
const telaInicio = () => telaEntrada(passoInicio, { esc, ...convite(), apelido: localStorage.getItem('quiz-casal:nome') || '', ultima: lerUltima(), modoLocal })

// cada modo tem as próprias cores, da entrada até o fim
function vestir() {
  const m = sessao ? modo() : ['robo', 'grupo'].includes(passoInicio) ? 'amigos' : MODOS[passoInicio] ? passoInicio : (passoInicio && convite().modoConvite.replace('grupo', 'amigos')) || 'casal'
  if (sessao && !dados?.sala) return
  if (document.documentElement.dataset.modo === m) return
  document.documentElement.dataset.modo = m
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--papel').trim()
}

function telaEspera() {
  if (dados.sala.perguntas?.chat) return '<section class="tela"><p class="espera"><span class="pulso"></span> Preparando o próximo</p></section>'
  return `
    <section class="tela">
      <p class="selo-sala">${arteModo(modo())}<span>Sala de <b>${MODOS[modo()].nome.toLowerCase()}</b></span></p>
      <h1>Mande este código pra quem vai jogar com você</h1>
      <div class="codigo-grande">${esc(sessao.codigo).split('').map((c) => `<span>${c}</span>`).join('')}</div>
      <p class="espera"><span class="pulso"></span> Esperando a outra pessoa entrar</p>
      <div class="pe">
        <button class="btn largo" data-acao="compartilhar">Enviar convite</button>
        <button class="link" data-acao="sair">Cancelar</button>
      </div>
    </section>`
}

function telaSalaSumiu() {
  return `<section class="tela"><h1>Essa sala não existe mais.</h1><p class="lead">Talvez o código esteja errado ou a sala foi apagada.</p><button class="btn" data-acao="sair">Voltar ao início</button></section>`
}

function telaPronto(st) {
  if (dados.sala.perguntas?.proximos?.length) return '<section class="tela"><p class="espera"><span class="pulso"></span> Preparando o próximo</p></section>'
  return telaVotacao(st, { esc, nome, eu, outro, placar: linhaNoite(noite()), jogos: jogosDaSala(), robo: contraRobo() })
}

function telaContagem() {
  return `<section class="tela contagem"><p class="sobretitulo">Valendo</p><p class="contagem-num">3</p></section>`
}

const listaRegras = (l, resto) => `<ol class="regras">${l.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>${resto ? `<details class="a-fundo"><summary>Regras completas</summary><ul>${resto.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></details>` : ''}`
const peDaExplicacao = () => `
      <div class="pe">
        <p class="espera" data-pulou hidden></p>
        <button class="btn largo" data-acao="pular-regras">Começar</button>
        <button class="link" data-acao="recomecar-sim" data-modo="pular">Pular este jogo</button>
      </div>`
function telaIntro(f) {
  const r = RODADAS[f.rodada]
  return `
    <section class="tela intro">
      <div class="abertura">${arte('quiz')}<h1>${r.nome}</h1></div>
      ${listaRegras(r.regras(nome(outro())))}
      ${peDaExplicacao()}
    </section>`
}

const REGRAS = {
  stop: ['Sai uma letra e seis categorias.', 'Preencheu tudo? Aperte STOP.', 'Única vale 10, igual vale 5.'],
  reflexo: ['Ficou vermelho? Toque.', 'Azul é pegadinha.'],
  ciume: ['Leia a situação e marque como se sentiria.', 'Quanto mais ciúme, mais o termômetro enche.', 'Quem estourar primeiro perde.'],
  treta: ['Leia a situação e marque como reagiria.', 'Quanto mais treta, mais o termômetro enche.', 'Quem estourar primeiro perde.'],
  anagrama: ['As letras estão embaralhadas.', 'Descubra a palavra antes do outro.'],
  dilema: ['Marque a opção que você prefere.', 'Depois adivinhe a do outro.'],
}
function telaIntroJogo() {
  const j = fases.jogo.tipo
  return `
    <section class="tela intro">
      <div class="abertura">${arte(j)}<h1>${JOGOS[j].nome}</h1></div>
      ${listaRegras(REGRAS_NOVOS[j] || REGRAS[j], REGRAS_A_FUNDO[j])}
      ${provaDoJogo(j)}
      ${peDaExplicacao()}
    </section>`
}

// ---------- Stop
function formStop(f, i) {
  const r = rascunhoStop[i] || {}
  return `
    <section class="tela stop">
      <div class="letra-stop"><span>Letra</span><b>${f.letra}</b></div>
      <form data-form="stop" data-i="${i}" autocomplete="off">
        ${f.cats.map((c, n) => `<label><span>${esc(c)}</span><input name="c${n}" data-cat="${n}" value="${esc(r[n] || '')}" autocapitalize="sentences" spellcheck="false" placeholder="${f.letra}..."></label>`).join('')}
        <div class="pe"><button class="btn stop-btn largo" data-acao="stop" ${f.cats.every((_, n) => (r[n] || '').trim()) ? '' : 'disabled'}>Stop!</button></div>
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
      ${faixa('neutro', 'Toque no que não vale', `Confira as respostas de ${esc(nome(outro()))}`)}
      <p class="contexto">O que começa com ${f.letra} já está marcado como vale.</p>
      <table class="tabela stop-tabela">
        <thead><tr><th></th><th>Você</th><th>${esc(nome(outro()))}</th></tr></thead>
        <tbody>${f.cats.map((c, n) => {
          const dele = ans[outro()]?.r?.[n] || ''
          return `<tr><td>${esc(c)}</td><td>${esc(ans[eu()]?.r?.[n] || '—')}</td><td>${dele.trim()
            ? `<button class="marca ${marcas[n] ? 'vale' : 'naovale'}" data-acao="marcar" data-i="${i}" data-c="${n}">${esc(dele)}<small>${marcas[n] ? 'vale' : 'não vale'}</small></button>`
            : '<span class="vazio">em branco</span>'}</td></tr>`
        }).join('')}</tbody>
      </table>
      <div class="pe"><button class="btn largo" data-acao="confirmar-stop">Conferido</button></div>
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
let reflexoTimer = null, iscaTimer = null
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
  clearTimeout(iscaTimer)
  if (f.isca != null) {
    iscaTimer = setTimeout(() => {
      if (alvo.dataset.feito) return
      alvo.classList.add('isca')
      alvo.querySelector('span').textContent = 'Ainda não'
      setTimeout(() => { if (alvo.classList.contains('isca') && !alvo.dataset.feito) { alvo.classList.remove('isca'); alvo.querySelector('span').textContent = 'Espera...' } }, 700)
    }, Math.max(0, st.ev.desde + f.isca - agora()))
  }
  reflexoTimer = setTimeout(() => {
    reflexoInicio = performance.now()
    alvo.classList.remove('isca')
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

// ---------- Termômetros (ciúme e treta)
function barraTermo(v) {
  const n = Math.min(LIMITE, v)
  return `<span class="termo">${Array.from({ length: LIMITE }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`
}
function termometros(t) {
  return `<div class="termos">${[1, 2].map((j) => `<div><p class="quem">${esc(nome(j))}${j === eu() ? ' (você)' : ''}</p>${barraTermo(t[j])}<small>${t[j]}/${LIMITE}</small></div>`).join('')}</div>`
}
function formTermo(f, i, st) {
  const t = termometro(st.resp, i - 1)
  return `
    <section class="tela">
      ${faixa('eu', 'Marque em segredo', 'Como você se sentiria?')}
      <h1 class="pergunta">E se <em>${esc(nome(outro()))}</em> ${esc(f.s)}</h1>
      ${termometros(t)}
      <ol class="opcoes reacoes">${TERMO[fases.jogo.tipo].reacoes.map((r) => `<li><button type="button" class="opcao ${r.v === 10 ? 'explode' : ''}" data-escolha="termo" data-valor="${r.v}"><span class="letra">${r.v === 10 ? '!' : '+' + r.v}</span>${r.t}</button></li>`).join('')}</ol>
    </section>`
}
function revelaTermo(f, i, st) {
  const a = st.resp[i] || {}
  const t = termometro(st.resp, i)
  const rot = (j) => (a[j] ? TERMO[fases.jogo.tipo].reacoes.find((r) => r.v === a[j].v)?.t : 'não respondeu')
  const estourou = [1, 2].filter((j) => t[j] >= LIMITE)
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
        <p class="veredito-grande ok">Achou!</p>
        <div class="anagrama">${letras}</div>
        <h1 class="pergunta">${esc(f.w.p)}.</h1>
        <p class="espera"><span class="pulso"></span> ${st.resp[i]?.[outro()]?.ok ? '' : `Esperando ${esc(nome(outro()))}`}</p>
      </section>`
  }
  return `
    <section class="tela">
      ${faixa('neutro', 'Mande antes do outro', 'Que palavra é essa?')}
      <div class="anagrama">${letras}</div>
      <p class="contexto alerta" data-ja-achou hidden>${esc(nome(outro()))} já achou.</p>
      <p class="erro dica"></p>
      <form data-form="anagrama" data-i="${i}" autocomplete="off" class="chute pe">
        <input name="palpite" autocapitalize="characters" spellcheck="false" enterkeyhint="send" placeholder="A palavra" aria-label="A palavra">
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
  if (lista.length === 2) return `<div class="duelo">${lista.map((t, i) => `<button type="button" class="opcao grande" data-escolha="${campo}" data-valor="${i}">${esc(t)}</button>`).join('<span class="ou">ou</span>')}</div>`
  return `<ol class="opcoes">${lista
    .map((t, i) => `<li><button type="button" class="opcao ${sel === i ? 'on' : ''}" data-escolha="${campo}" data-valor="${i}"><span class="letra">${'abcd'[i]}</span>${esc(t)}</button></li>`)
    .join('')}</ol>`
}

function formConhece(f, minha) {
  const q = f.q
  if (minha?.eu === undefined) {
    return `
      <section class="tela">
        ${faixa('eu', 'Marque a sua resposta')}
        <h1 class="pergunta">${esc(q.voce)}</h1>
        ${opcoes(q.opcoes, 'eu')}
      </section>`
  }
  return `
    <section class="tela">
      ${faixa('outro', `Adivinhe o que ${esc(nome(outro()))} marcou`)}
      <h1 class="pergunta">${esc(comNome(q.dele, outro()))}</h1>
      <p class="contexto">Você, sobre você, marcou: <b>${esc(q.opcoes[minha.eu])}</b></p>
      ${opcoes(q.opcoes, 'palpite')}
    </section>`
}

function formEuVoce(f) {
  return `
    <section class="tela">
      ${faixa('dois', 'Aponte uma pessoa')}
      <h1 class="pergunta">${esc(f.q.texto)}</h1>
      <div class="duelo">
        <button class="opcao grande" data-escolha="voto" data-valor="${eu()}">${esc(nome(eu()))}<small>você</small></button>
        <span class="ou">ou</span>
        <button class="opcao grande" data-escolha="voto" data-valor="${outro()}">${esc(nome(outro()))}<small>quem joga com você</small></button>
      </div>
    </section>`
}

function formMemoria(f) {
  return `
    <section class="tela">
      ${faixa(f.q.texto.includes('{o}') ? 'outro' : 'dois', 'Escreva o que você lembra')}
      <h1 class="pergunta">${esc(comNome(f.q.texto, outro()))}</h1>
      <form data-form="memoria" class="pe">
        <textarea name="texto" rows="2" maxlength="200" placeholder="Sua lembrança" aria-label="Sua lembrança" required></textarea>
        <button class="btn largo">Guardar resposta</button>
      </form>
    </section>`
}

const textoDe = (a, j) => (a?.[j]?.texto ? esc(a[j].texto) : '<span class="vazio">não respondeu a tempo</span>')

function formNota(f, resp) {
  const a = resp[f.ref]
  return `
    <section class="tela">
      ${faixa('neutro', 'Você decide se está certa', `Resposta de ${esc(nome(outro()))}`)}
      <h1 class="pergunta menor">${esc(comNome(f.q.texto, eu()))}</h1>
      <div class="lado-a-lado">
        <div><p class="quem">${esc(nome(outro()))} escreveu</p><p class="citacao destaque">${textoDe(a, outro())}</p></div>
        <div><p class="quem">Você escreveu</p><p class="citacao">${textoDe(a, eu())}</p></div>
      </div>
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
      <p class="espera"><span class="pulso"></span> O resultado aparece pros dois ao mesmo tempo.</p>
    </section>`
}

const veredito = (ok) => `<span class="veredito ${ok ? 'ok' : 'nao'}">${ok ? 'acertou' : 'errou'}</span>`
const sem = '<span class="vazio">sem resposta</span>'

function revelaConhece(f, a) {
  const q = f.q
  const op = (v) => (v == null ? sem : esc(q.opcoes[v]))
  const linha = (j) => {
    const o = j === 1 ? 2 : 1
    const chute = a[o]?.palpite
    return `
      <div class="card">
        <p class="quem">${esc(nome(j))} respondeu</p>
        <p class="citacao">${op(a[j]?.eu)}</p>
        <p class="pequeno">${esc(nome(o))} achou que seria</p><p class="citacao ${chute != null && chute === a[j]?.eu ? 'destaque' : ''}">${op(chute)} ${chute != null ? veredito(chute === a[j]?.eu) : ''}</p>
      </div>`
  }
  return `<h1 class="pergunta menor">${f.titulo ? q.opcoes.map(esc).join(' ou ') + '?' : esc(q.voce)}</h1><div class="lado-a-lado">${linha(eu())}${linha(outro())}</div>`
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
    <p class="veredito-grande ${bateu ? 'ok' : 'nao'}">${bateu ? 'Bateu.' : 'Não bateu.'}</p>`
}

function revelaNota(f, a) {
  const rotulo = (n) => (n == null ? 'não deu nota a tempo' : n === 1 ? 'acertou' : n === 0.5 ? 'quase acertou' : 'errou feio')
  const dele = a[outro()]?.nota, minha = a[eu()]?.nota
  return `
    <h1 class="pergunta menor">${esc(comNome(f.q.texto, outro()))}</h1>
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
    : base.tipo === 'termo' ? revelaTermo(base, f.ref, st)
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
  if (ehTermo(fases.jogo.tipo)) return telaFinalTermo(st)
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
  const unid = (n) => (n === 1 ? 'ponto' : 'pontos')
  return `
    <section class="tela final">
      <p class="sobretitulo">${nomeJogo} · resultado</p>
      <h1 class="frase">${v ? `Vitória de` : 'Deu empate'}</h1>
      ${v ? `<p class="pct nome-vencedor">${esc(nome(v))}</p>` : ''}
      <table class="tabela">
        <tbody>
          <tr class="total"><td>${esc(nome(1))}</td><td>${fmt(pts[1])} ${unid(pts[1])}</td></tr>
          <tr class="total"><td>${esc(nome(2))}</td><td>${fmt(pts[2])} ${unid(pts[2])}</td></tr>
        </tbody>
      </table>
      <p class="resultado">${v ? `${esc(nome(v === 1 ? 2 : 1))}, ainda dá tempo de virar essa noite.` : 'Ninguém pode se gabar. Ainda.'}</p>
    </section>`
}

function telaFinalTermo(st) {
  const e = quemEstourou(st.resp)
  const t = termometro(st.resp, fases.length)
  const treta = fases.jogo.tipo === 'treta'
  const perdeu = e?.quem.length === 1 ? e.quem[0] : null
  const venceu = perdeu === 1 ? 2 : 1
  const titulo = !e ? 'Ninguém estourou' : perdeu ? `${esc(nome(perdeu))} ${treta ? 'perdeu a paciência primeiro' : 'sentiu ciúme primeiro'}` : 'Os dois estouraram juntos'
  const texto = !e
    ? 'Nenhuma situação abalou vocês. Ou é muita paz, ou é muita mentira.'
    : perdeu
      ? `${esc(nome(venceu))} venceu na frieza. ${treta ? `${esc(nome(perdeu))}, respira.` : `${esc(nome(perdeu))}, pelo menos agora a gente sabe que você se importa.`}`
      : treta ? 'Empate na treta. Façam as pazes.' : 'Empate no ciúme. Combina mais com vocês do que admitem.'
  const sobre = perdeu ? venceu : null
  return `
    <section class="tela final">
      <p class="sobretitulo">${JOGOS[fases.jogo.tipo].nome} · resultado</p>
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
          <tr><td>Quem dos dois?</td><td colspan="2">${p.porRodada[2].ok} de ${p.porRodada[2].max} bateram</td></tr>
        </tbody>
      </table>
      <p class="resultado">${vencedor ? `<em>${esc(nome(vencedor))}</em> conhece mais. ${esc(nome(vencedor === 1 ? 2 : 1))} vai ter que estudar.` : 'Empate. Nenhum dos dois pode se gabar.'}</p>
    </section>`
}

// barra de baixo: recomeçar com o ok dos dois
function barra(st, final) {
  if (!dados?.sala?.jogador2 || !st.ev) return ['', '']
  const v = st.votos, meu = v[eu()], dele = v[outro()]
  const o = esc(nome(outro()))
  const prox = st.fila.length ? JOGOS[st.fila[0]].nome : ''
  const oQue = (m) => ({ proximo: `jogar ${prox}`, pular: prox ? `pular este jogo e ir pra ${prox}` : 'pular este jogo e escolher outro', denovo: `jogar ${JOGOS[fases.jogo.tipo].nome} de novo`, sequencia: 'repetir a mesma sequência', menu: final ? 'escolher outros jogos' : 'encerrar este jogo' }[m] || 'mudar de jogo')
  if (meu && meu === dele) return ['ambos', `<div class="barra"><p class="espera"><span class="pulso"></span> Preparando</p></div>`]
  if (dele) return [`o${final}${dele}${meu}`, `<div class="barra alerta"><p><b>${o} quer ${oQue(dele)}.</b>${meu ? ` Você pediu pra ${oQue(meu)}.` : ''} Vamos?</p><div class="par"><button class="btn" data-acao="recomecar-sim" data-modo="${dele}">Vamos</button><button class="btn fantasma" data-acao="recomecar-nao">${final ? 'Agora não' : 'Continuar jogando'}</button></div></div>`]
  if (meu) return [`e${final}${meu}`, `<div class="barra"><p class="espera"><span class="pulso"></span> Você pediu pra ${oQue(meu)}. Falta ${o} aceitar.</p><button class="link" data-acao="recomecar-nao">Cancelar</button></div>`]
  if (!final) return ['', '']
  const bt = (m, t, c = 'fantasma') => `<button class="btn ${c}" data-acao="recomecar-sim" data-modo="${m}">${t}</button>`
  return ['fim', `<div class="barra">
    ${prox ? bt('proximo', `Próximo: ${prox}`, 'largo') : bt('denovo', 'Jogar de novo', 'largo')}
    <div class="par">${prox ? bt('denovo', 'Jogar de novo') : st.seq.length > 1 ? bt('sequencia', 'Repetir a sequência') : ''}${bt('menu', 'Escolher outros')}</div></div>`]
}

// ------------------------------------------------------------ menu da partida
const folha = document.createElement('dialog')
folha.className = 'folha-menu'
document.body.append(folha)
const semRede = document.createElement('p')
semRede.className = 'sem-rede'
semRede.hidden = true
semRede.textContent = 'Internet instável. Tentando de novo...'
document.body.append(semRede)
ligarControles(folha)
vestirPagina()
function abrirSom() {
  folha.innerHTML = `<p class="sobretitulo">Som</p>${controlesDeSom()}<button class="btn largo" data-m="voltar">Pronto</button>`
  folha.showModal()
}
function abrirMenu() {
  const st = estado()
  const jogando = st.ev && fases[st.ev.i]?.tipo !== 'final'
  folha.innerHTML = `
    <p class="sobretitulo">${contraRobo() ? 'Contra o robô' : `Sala ${esc(sessao.codigo)} · modo ${modo() === 'amigos' ? 'amigos' : 'casal'}`}</p>
    <button class="btn largo" data-m="voltar">${jogando ? 'Continuar jogando' : 'Voltar'}</button>
    ${jogando ? `${st.fila.length ? `<button class="btn largo fantasma" data-m="pular">Pular pra ${esc(JOGOS[st.fila[0]].nome)}</button>` : ''}<button class="btn largo fantasma" data-m="encerrar">${st.fila.length ? 'Encerrar e votar de novo' : 'Pular este jogo'}</button>${contraRobo() ? '' : `<p class="contexto">${esc(nome(outro()))} precisa aceitar.${st.fila.length ? '' : ' Depois vocês votam em outro jogo.'}</p>`}` : ''}
    <button class="btn largo fantasma" data-m="loja">Loja</button>
    ${podeEncher() ? `<button class="btn largo fantasma" data-m="cheia">${cheia() ? 'Sair da tela cheia' : 'Tela cheia'}</button>` : ''}
    ${controlesDeSom()}
    <button class="link" data-m="sair">Sair da sala</button>`
  folha.showModal()
}
folha.addEventListener('click', (ev) => {
  const m = ev.target.dataset.m
  if (ev.target === folha || m === 'voltar') return folha.close()
  if (m === 'loja') { folha.close(); loja() }
  if (m === 'cheia') { folha.close(); cheia() ? esvaziar(true) : encher(true) }
  if (m === 'encerrar') { folha.close(); votar(true) }
  if (m === 'pular') { folha.close(); votar(true, 'pular') }
  if (m === 'sair') {
    if (ev.target.dataset.certeza) { folha.close(); sair() }
    else { ev.target.dataset.certeza = '1'; ev.target.textContent = 'Toque de novo pra sair da sala' }
  }
})
// o botão voltar do celular fecha a conversa ou abre o menu, em vez de sair do jogo
function irNoInicio(passo) {
  if (!passo && history.state?.ir) return history.back()
  passoInicio = passo
  history.pushState({ ir: passo }, '', passo === 'entrar' ? location.href : location.pathname)
  desenhar(true)
  app.querySelector('main input:not([type=hidden])')?.focus()
}
function segurarVolta() { if ((sessao || grupo.ativo()) && !history.state?.jogo) history.pushState({ jogo: 1 }, '', location.href) }
addEventListener('popstate', () => {
  if (!sessao && !grupo.ativo()) { passoInicio = history.state?.ir || ''; return desenhar(true) }
  history.pushState({ jogo: 1 }, '', location.href)
  if (lojaAberta()) fecharLoja()
  else if (folha.open) folha.close()
  else if (chat.aberto()) chat.abrir(false)
  else (grupo.ativo() ? grupo : { abrirMenu }).abrirMenu()
})

// ------------------------------------------------------------ desenho
// muda quando chega uma resposta atrasada, pro resultado se corrigir sozinho
const assinatura = (a) => [1, 2].map((j) => (a?.[j] ? `${a[j]._v || 1}` : '')).join('/')
function decidirTela() {
  if (!sessao) return ['inicio' + passoInicio, null, telaInicio]
  if (!dados) return ['carregando', null, () => '<section class="tela"><p class="espera"><span class="pulso"></span> Abrindo a sala</p></section>']
  if (!dados.sala) return ['sumiu', null, telaSalaSumiu]
  if (!dados.sala.jogador2) return ['espera', null, telaEspera]
  const st = estado()
  if (st.saiu[outro()] && !st.nova) return ['saiu', null, telaSaiu]
  if (!st.ev) return [`pronto${st.votacao.etapa}|${JSON.stringify([st.escolhas, st.topa, st.prontos])}`, null, () => telaPronto(st)]
  const i = st.ev.i
  const f = fases[i]
  if (!f) return ['sumiu', null, telaSalaSumiu]
  if (f.tipo === 'contagem') return [`c${i}`, f, telaContagem]
  if (f.tipo === 'intro') return [`i${i}`, f, () => telaIntro(f)]
  if (f.tipo === 'final') return [`final|${JSON.stringify(placar(st.resp))}`, f, () => telaFinal(st).replace(/<\/section>\s*$/, linhaNoite(noiteCom(st)) + '</section>')]
  if (f.tipo === 'introjogo') return [`i${i}`, f, () => telaIntroJogo(f)]
  if (f.tipo === 'revela') return [`r${i}|${assinatura(st.resp[f.ref])}`, f, () => telaRevela(f, st)]
  if (f.tipo === 'parou') return [`p${i}`, f, () => telaParou(f, st)]
  if (f.tipo === 'reflexo') return [`x${i}:${!!st.resp[i]?.[eu()]}`, f, () => telaReflexo(f, i, st)]
  if (f.tipo === 'termo' && !st.resp[i]?.[eu()]) return [`f${i}`, f, () => formTermo(f, i, st)]
  if (f.tipo === 'anagrama') return [`g${i}:${!!st.resp[i]?.[eu()]?.ok}`, f, () => formAnagrama(f, i, st)]
  if (f.tipo === 'stop') return [`s${i}`, f, () => formStop(f, i)]
  if (ehNovo(f)) {
    const [chave, espera] = novos.chave(f, i, st)
    const pronto = completo(f, st.resp[i]?.[eu()])
    return [chave, f, () => espera || (pronto ? telaAguardando(f) : novos.tela(f, i, st))]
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

// o som de cada virada de tela
let pontosAntes = 0
function soarTela(chave, antes, f, st) {
  const era = antes.split('|')[0]
  if (chave === 'saiu') return som('saiu')
  if (era === 'saiu' || (era === 'espera' && chave.startsWith('pronto'))) return som('entrou')
  if (!f || !era) return
  if (f.tipo === 'contagem') { pontosAntes = 0; soou = -1; return }
  if (f.tipo === 'final') { festejar(vencedorDaPartida(st), eu()); const v = vencedorDaPartida(st); return som(v ? (v === eu() ? 'vitoria' : 'derrota') : fases.jogo.tipo === 'sintonia' || fases.jogo.tipo === 'quiz' ? 'vitoria' : 'empate') }
  if (f.tipo === 'parou') return som('stop')
  if (f.tipo === 'revela') {
    const p = ehTermo(fases.jogo.tipo) ? 0 : placar(st.resp, st.ev.i).pts[eu()]
    som(p > pontosAntes ? 'certo' : 'virada')
    pontosAntes = p
    return
  }
  if (f.tipo === 'intro' || f.tipo === 'introjogo') return som('passa')
  // só quando a pergunta é nova, não quando a mesma muda de etapa
  if (ehPergunta(f) && chave[0] !== 'a' && soou !== st.ev.i) { soou = st.ev.i; som('pergunta') }
}
let soou = -1

let anotadas = new Set() // cartas do termômetro que já apareceram de verdade
function desenhar(forcar = false) {
  if (grupo?.ativo()) return // a sala em grupo cuida da própria tela
  const [chave, f, fn] = decidirTela()
  const st = dados?.sala ? estado() : null
  vestir()
  vestirImerso(f)
  if (!st?.ev || f?.tipo === 'final') esvaziar()
  const [cb, htmlBarra] = st && chave !== 'saiu' ? barra(st, f?.tipo === 'final') : ['', '']
  if (forcar || chave !== chaveTela) {
    // o que vem depois da barra vertical na chave atualiza a tela sem pular pro topo nem animar de novo
    const mudouTela = chave.split('|')[0] !== chaveTela.split('|')[0]
    const rolagem = app.querySelector('main')?.scrollTop || 0, rolagemPagina = scrollY
    const antes = chaveTela
    chaveTela = chave
    if (mudouTela) soarTela(chave, antes, f, st)
    rascunho = mudouTela ? {} : rascunho
    app.innerHTML = cabecalho(f, st) + `<div id="presenca"></div><main class="${mudouTela ? '' : 'parado'}">${fn()}</main><div id="barra"></div>`
    chaveBarra = ''
    if (mudouTela) scrollTo(0, 0)
    else { app.querySelector('main').scrollTop = rolagem; scrollTo(0, rolagemPagina) }
    // não rouba o cursor de quem está escrevendo no chat
    if (st?.ev && !(chat.aberto() && celular()) && !document.activeElement?.closest('#chat')) app.querySelector('main textarea, main form input:not([type=range])')?.focus({ preventScroll: true })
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
  if (f?.tipo === 'termo' && !anotadas.has(st.ev.i)) { anotadas.add(st.ev.i); anotarUsados({ usados: { [fases.jogo.tipo]: [f.s] } }) }
  vitrines()
  musica(dados?.sala ? modo() : null)
  tique()
}

// ------------------------------------------------------------ eventos
function mostrarErro(msg) {
  const el = app.querySelector('.erro')
  if (el) el.textContent = msg
  else alert(msg)
}

function enviar(valor) {
  const { ev } = estado()
  if (ev) gravar(ev.i, valor)
}
function votar(quer, modoPedido = 'menu') {
  gravar(P_RECOMECAR, { quer, modo: modoPedido })
  if (!quer) gravar(P_RECOMECAR, { quer: false }, outro())
}
const criarSala = (nomeLimpo, m) => backend.criarSala(nomeLimpo, m === 'robo' ? { modo: 'amigos', robo: true } : { modo: m === 'amigos' ? 'amigos' : 'casal' })

app.addEventListener('submit', async (ev) => {
  ev.preventDefault()
  if (grupo.ativo()) return
  const f = ev.target
  const d = Object.fromEntries(new FormData(f))
  const btn = f.querySelector('.btn')
  const deEntrada = ['criar', 'entrar'].includes(f.dataset.form)
  try {
    if (deEntrada) { btn.disabled = true; if (d.nome.trim()) localStorage.setItem('quiz-casal:nome', d.nome.trim()) }
    if (f.dataset.form === 'criar') {
      const nomeLimpo = d.nome.trim()
      if (!nomeLimpo) return
      if (d.modo === 'grupo') return await grupo.criar(nomeLimpo)
      await conectar({ ...(await criarSala(nomeLimpo, d.modo)), nome: nomeLimpo })
    } else if (f.dataset.form === 'entrar') {
      const codigo = d.codigo.trim().toUpperCase()
      const nomeLimpo = d.nome.trim()
      if (!codigo || !nomeLimpo) return
      if ((await backend.olharSala(codigo))?.perguntas?.grupo) return await entrarNoGrupo(codigo, nomeLimpo)
      await conectar({ ...(await backend.entrarSala(codigo, nomeLimpo)), nome: nomeLimpo })
    } else if (['cinco', 'chute', 'chutepalavra', 'fatos', 'palavra', 'dica', 'emoji', 'lista'].includes(f.dataset.form)) {
      novos.submeter(f, d)
    } else if (f.dataset.form === 'anagrama') {
      const i = Number(f.dataset.i)
      const inp = f.querySelector('input')
      if (normalizar(d.palpite).replace(/ /g, '') === normalizar(fases[i].w.p).replace(/ /g, '')) {
        enviar({ ok: true })
        navigator.vibrate?.(40)
        som('certo')
      } else if (d.palpite.trim()) {
        app.querySelector('.dica').textContent = `${d.palpite.trim()} não é. Tente de novo.`
        inp.value = ''
        som('erro')
        inp.classList.remove('treme'); void inp.offsetWidth; inp.classList.add('treme')
        inp.focus()
      }
    } else if (f.dataset.form === 'memoria') {
      const t = d.texto.trim()
      if (t) enviar({ texto: t })
    }
  } catch (e) {
    mostrarErro(e.message)
  } finally {
    if (deEntrada && btn.isConnected) btn.disabled = false
  }
})

// o apelido já está na sala em outro aparelho: pode ser a mesma pessoa, que trocou de celular ou de navegador
async function entrarNoGrupo(codigo, nomeLimpo, souEu) {
  const { repetido } = await grupo.entrar(codigo, nomeLimpo, souEu)
  const el = app.querySelector('.erro')
  if (!repetido || !el) return
  el.innerHTML = `Já tem alguém com o apelido ${esc(nomeLimpo)} nessa sala. Se não for você, escolha outro. <button type="button" class="link" data-acao="sou-eu" data-codigo="${esc(codigo)}" data-nome="${esc(nomeLimpo)}">Sou eu, quero voltar</button>`
}

// tocar em Chutar ou Mandar não pode fechar o teclado
app.addEventListener('mousedown', (ev) => { if (ev.target.closest('.chute .btn')) ev.preventDefault() })

app.addEventListener('click', async (ev) => {
  const el = grupo.ativo() ? null : ev.target.closest('[data-acao], [data-escolha]')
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
    if (campo === 'termo') return enviar({ v })
  }
  if (acao === 'pronto') { if (celular() && jogoCheio(estado().lista[0])) encher(); return gravar(P_PRONTO, { lista: estado().lista.join() }) }
  if (acao === 'ir') return irNoInicio(el.dataset.ir)
  if (acao === 'som') return abrirSom()
  if (acao === 'loja') return loja(el.dataset.jogo)
  if (acao === 'nivel') { mudarNivel(el.dataset.nivel); app.querySelectorAll('[data-nivel]').forEach((b) => b.setAttribute('aria-pressed', b === el)); return }
  if (acao === 'filtrar') { filtrar(el.dataset.tipo); desenhar(true); return app.querySelector('.ancora')?.scrollIntoView({ block: 'start' }) }
  if (acao === 'nao-esperar') { naoEsperar = true; return tique() }
  if (acao === 'voltar-sala') {
    const u = lerUltima()
    if (!u) return desenhar(true)
    el.disabled = true
    try { u.modo === 'grupo' ? await entrarNoGrupo(u.codigo, u.nome, true) : await conectar({ ...(await backend.entrarSala(u.codigo, u.nome)), nome: u.nome }) }
    catch (e) { localStorage.removeItem('quiz-casal:ultima'); desenhar(true); mostrarErro(e.message) }
    return
  }
  if (acao === 'sou-eu') { el.disabled = true; try { await entrarNoGrupo(el.dataset.codigo, el.dataset.nome, true) } catch (e) { mostrarErro(e.message) } return }
  if (acao === 'conversa') { esvaziar(); return chat.abrir(!chat.aberto()) }
  if (acao === 'menu') return abrirMenu()
  if (acao === 'escolher' || acao === 'fechar-voto' || acao === 'reabrir-voto') {
    const { jogos, fechado } = estado().escolhas[eu()]
    const t = el.dataset.jogo
    if (acao === 'escolher' && fechado) return
    return gravar(P_ESCOLHA, acao === 'escolher'
      ? { jogos: jogos.includes(t) ? jogos.filter((x) => x !== t) : [...jogos, t], fechado: false }
      : { jogos, fechado: acao === 'fechar-voto' })
  }
  if (acao === 'topar') {
    const { _v, ...antes } = estado().topa[eu()]
    return gravar(P_TOPA, { ...antes, [el.dataset.jogo]: el.dataset.v === '1' })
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
  if ((el.dataset.i != null || ['lance', 'bomba'].includes(acao)) && novos.clique(acao, el, estado())) return
  if (acao === 'pular-regras') { const st = estado(); if (ehExplicacao(st.f)) { if (celular() && jogoCheio(fases.jogo.tipo)) encher(); el.disabled = true; gravar(st.ev.i, { pular: true }); tique() } return }
  if (acao === 'recomecar-sim') return votar(true, el.dataset.modo)
  if (acao === 'recomecar-nao') return votar(false)
  if (acao === 'sair') return sair()
  if (acao === 'inicio') { if (!sessao) return desenhar(true); if (dados?.sala?.jogador2) return abrirMenu(); return sair() }
  if (acao === 'compartilhar') {
    const link = `${location.origin}${location.pathname}?sala=${sessao.codigo}&modo=${modo()}`
    const texto = el.dataset.volta ? `Volta pro jogo! O código é ${sessao.codigo}: ${link}` : `Bora jogar ${MODOS[modo()].com}? Entra com o código ${sessao.codigo}: ${link}`
    if (navigator.share) { try { await navigator.share({ text: texto }) } catch {} return }
    try { await navigator.clipboard.writeText(texto); el.textContent = 'Convite copiado' } catch { prompt('Copia e manda:', texto) }
  }
})

app.addEventListener('input', (ev) => {
  if (grupo.ativo()) return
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
  if (grupo.ativo() || !alvo || alvo.dataset.feito) return
  ev.preventDefault()
  alvo.dataset.feito = '1'
  const ja = alvo.classList.contains('ja')
  clearTimeout(reflexoTimer)
  const ms = Math.round(performance.now() - reflexoInicio)
  if (ja) alvo.querySelector('span').textContent = ms + ' ms'
  else { alvo.classList.add('queimou'); alvo.querySelector('span').textContent = 'Queimou!' }
  som(ja ? 'certo' : 'erro')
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
  if ((!sessao && !grupo.ativo()) || document.visibilityState !== 'visible' || (trava && !trava.released)) return
  try { trava = await navigator.wakeLock?.request('screen') } catch {}
}
document.addEventListener('visibilitychange', () => { telaAcesa(); if (document.visibilityState === 'visible') recarregar() })
app.addEventListener('pointerdown', () => { telaAcesa(); segurarVolta() })

const chat = criarChat({
  esc,
  aoMudarTamanho: medir,
  aoContar(n) { const b = app.querySelector('[data-novas]'); if (b) { b.hidden = !n; b.textContent = n } },
})
vigiarTela(() => { if (chat.aberto()) chat.proFim() })
const novos = criarNovos({ app, esc, nome, eu, outro, gravar, faixa, comNome, transmitir: (ev, d) => canal?.transmitir(ev, d), fases: () => fases, redesenhar: () => desenhar(true) })
novos.ligarCanvas()

// ------------------------------------------------------------ início
const grupo = criarGrupo({ app, chat, folha, aoEntrar: limparConvite, aoSair() { passoInicio = ''; history.replaceState(null, '', location.pathname); chaveTela = ''; desenhar(true) } })
// abriu um convite de outra sala: o convite vale mais do que a sala em que este aparelho estava
const chamado = convite().cod.toUpperCase()
if (chamado && sessao && sessao.codigo !== chamado) salvarSessao(null)
if (!grupo.retomar(chamado)) sessao ? conectar(sessao) : desenhar(true)
if (modoLocal) window.__som = estadoDoSom // só pros testes
