import './style.css'
import { backend, modoLocal } from './backend.js'
import { conhece, euVoce, memorias, POR_PARTIDA } from './perguntas.js'

// Tempo de cada parte, em segundos
const TEMPO = { contagem: 4, intro: 7, conhece: 30, euvoce: 30, memoria: 60, nota: 25, revela: 9 }
if (new URLSearchParams(location.search).has('teste-rapido')) for (const k in TEMPO) TEMPO[k] = Math.max(2, TEMPO[k] / 5)

// Linhas especiais em quiz_respostas (passo negativo)
const P_PRONTO = -1 // cada um avisa que está pronto
const P_RECOMECAR = -2 // cada um pede/topa recomeçar
const P_NOVA_SALA = -3 // código da sala nova da revanche
const P_EVENTO = (k) => -(10 + k) // avanço k do jogo; só um dos dois consegue gravar cada um
const P_PING = -1000000 // acerta o relógio do celular com o do servidor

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
function montarFases(p) {
  const l = []
  const add = (f) => (l.push({ dur: TEMPO[f.tipo], ...f }), l.length - 1)
  add({ tipo: 'contagem' })
  add({ tipo: 'intro', rodada: 1 })
  p.conhece.map((id) => banco.conhece[id]).filter(Boolean).forEach((q, n, a) => {
    const i = add({ tipo: 'conhece', q, rodada: 1, n: n + 1, de: a.length })
    add({ tipo: 'revela', ref: i, q, rodada: 1, n: n + 1, de: a.length, dur: TEMPO.revela + 2 })
  })
  add({ tipo: 'intro', rodada: 2 })
  p.euVoce.map((id) => banco.euVoce[id]).filter(Boolean).forEach((q, n, a) => {
    const i = add({ tipo: 'euvoce', q, rodada: 2, n: n + 1, de: a.length })
    add({ tipo: 'revela', ref: i, q, rodada: 2, n: n + 1, de: a.length, dur: TEMPO.revela - 2 })
  })
  add({ tipo: 'intro', rodada: 3 })
  p.memorias.map((id) => banco.memorias[id]).filter(Boolean).forEach((q, n, a) => {
    const m = add({ tipo: 'memoria', q, rodada: 3, n: n + 1, de: a.length })
    const i = add({ tipo: 'nota', ref: m, q, rodada: 3, n: n + 1, de: a.length })
    add({ tipo: 'revela', ref: i, q, rodada: 3, n: n + 1, de: a.length })
  })
  add({ tipo: 'final', dur: 0 })
  return l
}
const ehPergunta = (f) => ['conhece', 'euvoce', 'memoria', 'nota'].includes(f.tipo)

// ------------------------------------------------------------ leitura do estado
const eu = () => sessao.jogador
const outro = () => (sessao.jogador === 1 ? 2 : 1)
const nome = (j) => (j === 1 ? dados.sala.jogador1 : dados.sala.jogador2) || '...'

function estado() {
  const resp = {}
  const prontos = { 1: false, 2: false }
  const votos = { 1: false, 2: false }
  let ev = null
  let nova = null
  for (const r of dados?.respostas || []) {
    if (r.passo >= 0) (resp[r.passo] ||= {})[r.jogador] = r.valor
    else if (r.passo === P_PRONTO) prontos[r.jogador] = true
    else if (r.passo === P_RECOMECAR) votos[r.jogador] = !!r.valor?.quer
    else if (r.passo === P_NOVA_SALA) nova = r.valor?.codigo
    else if (r.passo <= -10 && r.passo > P_PING) {
      const k = -r.passo - 10
      if (!ev || k > ev.k) ev = { k, i: r.valor.i, desde: lerData(r.criada_em) }
    }
  }
  return { resp, prontos, votos, ev, nova }
}

function completo(f, a) {
  if (!a) return false
  if (f.tipo === 'conhece') return a.palpite !== undefined
  return true
}

// ------------------------------------------------------------ conexão
async function recarregar() {
  if (!sessao) return
  try {
    const d = await backend.carregar(sessao.codigo)
    if (!sessao || d.sala?.codigo !== sessao.codigo && d.sala) return
    dados = d
    if (dados.sala && !fases.length) fases = montarFases(dados.sala.perguntas)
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
  rascunho = {}
  chaveTela = chaveBarra = ''
  desassinar?.()
  desassinar = backend.assinar(s.codigo, recarregar)
  if (!modoLocal) acertarRelogio()
  await recarregar()
}

function sair() {
  desassinar?.()
  desassinar = null
  salvarSessao(null)
  dados = null
  fases = []
  history.replaceState(null, '', location.pathname)
  chaveTela = ''
  desenhar(true)
}

async function tentarEvento(k, i) {
  if (tentou.has(k)) return
  tentou.add(k)
  try {
    await backend.inserir(sessao.codigo, P_EVENTO(k), 1, { i })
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
      const n1 = dados.sala.jogador1
      const s = await backend.criarSala(n1, sortearPerguntas())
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
    if (st.prontos[1] && st.prontos[2]) tentarEvento(0, 0)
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

  if (f.tipo === 'final') return
  const a = st.resp[st.ev.i] || {}
  const acabou = resta <= 0 || (ehPergunta(f) && completo(f, a[1]) && completo(f, a[2]))
  if (acabou) tentarEvento(st.ev.k + 1, st.ev.i + 1)
}
setInterval(tique, 250)

// ------------------------------------------------------------ placar
function placar(resp) {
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
  const marca = f?.rodada ? `<span>Rodada ${f.rodada}${f.n ? ` · ${f.n}/${f.de}` : ''}</span>` : '<span>Para dois</span>'
  const pts = st?.ev ? placar(st.resp).pts : null
  const comRelogio = f && f.dur && f.tipo !== 'contagem'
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
      <p class="lead">Três rodadas, umas vinte perguntas e nenhuma desculpa. Cada um no seu celular, e no final a verdade aparece em porcentagem.</p>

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
  const linha = (j) => `<li><span>${esc(nome(j))}${j === eu() ? ' (você)' : ''}</span><span class="status ${st.prontos[j] ? 'ok' : ''}">${st.prontos[j] ? 'Pronto' : 'Esperando'}</span></li>`
  const euPronto = st.prontos[eu()]
  return `
    <section class="tela">
      <p class="sobretitulo">Tudo pronto?</p>
      <h1>${esc(nome(1))} <em>&amp;</em> ${esc(nome(2))}</h1>
      <p class="lead">O jogo é ao vivo: as perguntas aparecem ao mesmo tempo pros dois, com ${TEMPO.conhece} segundos pra responder. Começa quando os dois disserem que estão prontos.</p>
      <ol class="indice prontos">${linha(1)}${linha(2)}</ol>
      ${euPronto
        ? `<p class="espera"><span class="pulso"></span> Esperando ${esc(nome(outro()))} ficar pronto</p>`
        : '<button class="btn" data-acao="pronto">Tô pronto</button>'}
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

function telaRevela(f, resp) {
  const base = fases[f.ref]
  const a = resp[f.ref] || {}
  const corpo = base.tipo === 'conhece' ? revelaConhece(base, a) : base.tipo === 'euvoce' ? revelaEuVoce(base, a) : revelaNota(base, a)
  return `
    <section class="tela revela">
      <p class="sobretitulo">Resultado</p>
      ${corpo}
      <p class="espera"><span class="pulso"></span> ${f.n === f.de ? 'Fechando a rodada' : 'Próxima pergunta já vem'}</p>
    </section>`
}

function telaFinal(st) {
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
  const rotulo = final ? 'revanche' : 'recomeçar'
  if (v[eu()] && !v[outro()])
    return [`e${final}`, `<div class="barra"><p><span class="pulso"></span> Pedido de ${rotulo} enviado. Esperando ${o} topar.</p><button class="link" data-acao="recomecar-nao">Cancelar</button></div>`]
  if (v[outro()] && !v[eu()])
    return [`o${final}`, `<div class="barra alerta"><p>${o} quer ${final ? 'uma revanche' : 'encerrar e recomeçar'}. Topa?</p><div><button class="btn" data-acao="recomecar-sim">Topo</button><button class="btn fantasma" data-acao="recomecar-nao">${final ? 'Agora não' : 'Continuar jogando'}</button></div></div>`]
  if (v[1] && v[2]) return ['ambos', `<div class="barra"><p><span class="pulso"></span> Preparando outra partida</p></div>`]
  return [`n${final}`, final
    ? `<div class="barra"><button class="btn" data-acao="recomecar-sim">Pedir revanche</button><button class="link" data-acao="sair">Sair</button></div>`
    : `<div class="barra discreta"><button class="link" data-acao="recomecar-sim">Encerrar e recomeçar</button></div>`]
}

// ------------------------------------------------------------ desenho
function decidirTela() {
  if (!sessao) return ['inicio', null, telaInicio]
  if (!dados) return ['carregando', null, () => '<section class="tela"><p class="espera"><span class="pulso"></span> Abrindo a sala</p></section>']
  if (!dados.sala) return ['sumiu', null, telaSalaSumiu]
  if (!dados.sala.jogador2) return ['espera', null, telaEspera]
  const st = estado()
  if (!st.ev) return [`pronto${st.prontos[1]}${st.prontos[2]}`, null, () => telaPronto(st)]
  const i = st.ev.i
  const f = fases[i]
  if (!f) return ['sumiu', null, telaSalaSumiu]
  if (f.tipo === 'contagem') return [`c${i}`, f, telaContagem]
  if (f.tipo === 'intro') return [`i${i}`, f, () => telaIntro(f)]
  if (f.tipo === 'final') return ['final', f, () => telaFinal(st)]
  if (f.tipo === 'revela') return [`r${i}`, f, () => telaRevela(f, st.resp)]
  const minha = st.resp[i]?.[eu()]
  if (!completo(f, minha)) {
    if (f.tipo === 'conhece') return [`f${i}:${minha?.eu}`, f, () => formConhece(f, minha)]
    if (f.tipo === 'euvoce') return [`f${i}`, f, () => formEuVoce(f)]
    if (f.tipo === 'memoria') return [`f${i}`, f, () => formMemoria(f)]
    if (f.tipo === 'nota') return [`f${i}`, f, () => formNota(f, st.resp)]
  }
  return [`a${i}`, f, () => telaAguardando(f)]
}

function desenhar(forcar = false) {
  const [chave, f, fn] = decidirTela()
  const st = dados?.sala ? estado() : null
  const [cb, htmlBarra] = st ? barra(st, f?.tipo === 'final') : ['', '']
  if (forcar || chave !== chaveTela) {
    const mudouTela = chave !== chaveTela
    chaveTela = chave
    rascunho = mudouTela ? {} : rascunho
    app.innerHTML = cabecalho(f, st) + `<main>${fn()}</main><div id="barra"></div>`
    chaveBarra = ''
    if (mudouTela) window.scrollTo({ top: 0 })
    app.querySelector('main textarea')?.focus({ preventScroll: true })
  }
  if (cb !== chaveBarra) {
    chaveBarra = cb
    const el = app.querySelector('#barra')
    if (el) el.innerHTML = htmlBarra
  }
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

async function votar(quer, ambos = false) {
  try {
    await backend.responder(sessao.codigo, P_RECOMECAR, eu(), { quer })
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
  }
  if (acao === 'pronto') {
    el.disabled = true
    try { await backend.responder(sessao.codigo, P_PRONTO, eu(), { pronto: true }); await recarregar() } catch (e) { el.disabled = false; alert(e.message) }
    return
  }
  if (acao === 'recomecar-sim') return votar(true)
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

// ------------------------------------------------------------ início
if (sessao) conectar(sessao)
else desenhar(true)
