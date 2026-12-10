import './style.css'
import { backend, modoLocal } from './backend.js'
import { conhece, euVoce, memorias, POR_PARTIDA } from './perguntas.js'

const app = document.getElementById('app')
const store = modoLocal ? sessionStorage : localStorage
const banco = {
  conhece: Object.fromEntries(conhece.map((q) => [q.id, q])),
  euVoce: Object.fromEntries(euVoce.map((q) => [q.id, q])),
  memorias: Object.fromEntries(memorias.map((q) => [q.id, q])),
}

const RODADAS = {
  1: { nome: 'Quem me conhece mais', texto: (o) => `Primeiro você responde sobre você. Depois tenta adivinhar o que ${o} respondeu sobre si. Acertou, ponto.` },
  2: { nome: 'Eu ou você?', texto: (o) => `Uma frase, duas opções: você ou ${o}. Se os dois apontarem a mesma pessoa, ponto de sintonia pro casal.` },
  3: { nome: 'Memórias', texto: (o) => `Perguntas sobre a história de vocês. Cada um escreve o que lembra e depois dá nota pra resposta do outro. Sem consultar o celular, hein, ${o}.` },
}

// ------------------------------------------------------------ estado
let sessao = JSON.parse(store.getItem('quiz-casal:sessao') || 'null')
let dados = null
let passos = []
let passo = -1
let chaveTela = ''
let desassinar = null
let rascunho = {} // escolhas ainda não enviadas da tela atual

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const embaralhar = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1])
const chavePasso = () => `quiz-casal:passo:${sessao.codigo}:${sessao.jogador}`

function salvarSessao(s) {
  sessao = s
  if (s) store.setItem('quiz-casal:sessao', JSON.stringify(s))
  else store.removeItem('quiz-casal:sessao')
}
function irPara(n) {
  passo = n
  rascunho = {}
  store.setItem(chavePasso(), String(n))
  desenhar(true)
}

function sortearPerguntas() {
  return {
    conhece: embaralhar(conhece).slice(0, POR_PARTIDA.conhece).map((q) => q.id),
    euVoce: embaralhar(euVoce).slice(0, POR_PARTIDA.euVoce).map((q) => q.id),
    memorias: embaralhar(memorias).slice(0, POR_PARTIDA.memorias).map((q) => q.id),
  }
}

function montarPassos(p) {
  const l = []
  l.push({ tipo: 'intro', rodada: 1 })
  p.conhece.forEach((id, i) => l.push({ tipo: 'conhece', q: banco.conhece[id], rodada: 1, n: i + 1, de: p.conhece.length }))
  l.push({ tipo: 'intro', rodada: 2 })
  p.euVoce.forEach((id, i) => l.push({ tipo: 'euvoce', q: banco.euVoce[id], rodada: 2, n: i + 1, de: p.euVoce.length }))
  l.push({ tipo: 'intro', rodada: 3 })
  p.memorias.forEach((id, i) => {
    const q = banco.memorias[id]
    l.push({ tipo: 'memoria', q, rodada: 3, n: i + 1, de: p.memorias.length })
    l.push({ tipo: 'nota', q, rodada: 3, n: i + 1, de: p.memorias.length, ref: l.length - 1 })
  })
  l.push({ tipo: 'final' })
  return l.filter((s) => s.tipo === 'intro' || s.tipo === 'final' || s.q)
}

// ------------------------------------------------------------ dados
function respostas() {
  const m = {}
  for (const r of dados?.respostas || []) (m[r.passo] ||= {})[r.jogador] = r.valor
  return m
}
const eu = () => sessao.jogador
const outro = () => (sessao.jogador === 1 ? 2 : 1)
const nome = (j) => (j === 1 ? dados.sala.jogador1 : dados.sala.jogador2) || '...'

async function recarregar() {
  try {
    dados = await backend.carregar(sessao.codigo)
    if (dados.sala && !passos.length) passos = montarPassos(dados.sala.perguntas)
    desenhar()
  } catch (e) {
    console.warn(e)
  }
}

async function conectar(s) {
  salvarSessao(s)
  passos = []
  passo = Number(store.getItem(chavePasso()) ?? -1)
  desassinar?.()
  desassinar = backend.assinar(s.codigo, recarregar)
  await recarregar()
}

function sair() {
  desassinar?.()
  desassinar = null
  salvarSessao(null)
  dados = null
  passos = []
  history.replaceState(null, '', location.pathname)
  desenhar(true)
}

// ------------------------------------------------------------ placar
function placar() {
  const r = respostas()
  const pts = { 1: 0, 2: 0 }
  const porRodada = { 1: { 1: 0, 2: 0, max: 0 }, 2: { ok: 0, max: 0 }, 3: { 1: 0, 2: 0, max: 0 } }
  passos.forEach((s, i) => {
    const a = r[i] || {}
    if (s.tipo === 'conhece') {
      porRodada[1].max++
      for (const j of [1, 2]) {
        const o = j === 1 ? 2 : 1
        if (a[j] && a[o] && a[j].palpite === a[o].eu) { pts[j]++; porRodada[1][j]++ }
      }
    }
    if (s.tipo === 'euvoce') {
      porRodada[2].max++
      if (a[1] && a[2] && a[1].voto === a[2].voto) porRodada[2].ok++
    }
    if (s.tipo === 'nota') {
      porRodada[3].max++
      for (const j of [1, 2]) {
        const o = j === 1 ? 2 : 1
        const n = a[o]?.nota || 0 // nota que o outro deu pra resposta de j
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

function cabecalho(s) {
  const pontos = dados?.sala && passo >= 0 ? placar().pts : null
  const marca = s?.rodada
    ? `<span>Rodada ${s.rodada}${s.n ? ` · ${s.n}/${s.de}` : ''}</span>`
    : '<span>Para dois</span>'
  return `
    <header class="topo">
      <a class="logo" href="#" data-acao="inicio">Quem conhece quem<span class="ponto">.</span></a>
      <div class="meta">${marca}${sessao ? `<span class="cod">${esc(sessao.codigo)}</span>` : ''}</div>
    </header>
    ${pontos && dados.sala.jogador2 ? `<div class="placar-mini"><span>${esc(nome(1))} <b>${fmt(pontos[1])}</b></span><span>${esc(nome(2))} <b>${fmt(pontos[2])}</b></span></div>` : ''}`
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

function telaSalaSumiu() {
  return `<section class="tela"><h1>Essa sala não existe mais.</h1><p class="lead">Talvez o código esteja errado ou a sala foi apagada.</p><button class="btn" data-acao="sair">Voltar ao início</button></section>`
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

function telaPronto() {
  return `
    <section class="tela">
      <p class="sobretitulo">Tudo pronto</p>
      <h1>${esc(nome(1))} <em>&amp;</em> ${esc(nome(2))}</h1>
      <p class="lead">Respondam com sinceridade. Ninguém vê a sua resposta antes de responder também.</p>
      <ol class="indice">
        ${[1, 2, 3].map((n) => `<li><span class="num">${['I', 'II', 'III'][n - 1]}.</span> ${RODADAS[n].nome}</li>`).join('')}
      </ol>
      <button class="btn" data-acao="avancar">Começar</button>
    </section>`
}

function telaIntro(s) {
  const r = RODADAS[s.rodada]
  return `
    <section class="tela intro">
      <p class="sobretitulo">Rodada ${s.rodada}</p>
      <h1 class="grande">${r.nome}</h1>
      <p class="lead">${esc(r.texto(nome(outro())))}</p>
      <button class="btn" data-acao="avancar">Bora</button>
    </section>`
}

function opcoes(lista, campo, sel) {
  return `<ol class="opcoes">${lista
    .map((t, i) => `<li><button type="button" class="opcao ${sel === i ? 'on' : ''}" data-escolha="${campo}" data-valor="${i}"><span class="letra">${'abcd'[i]}</span>${esc(t)}</button></li>`)
    .join('')}</ol>`
}

function formConhece(s) {
  const q = s.q
  if (rascunho.eu === undefined) {
    return `
      <section class="tela">
        <p class="sobretitulo">Sobre você</p>
        <h1 class="pergunta">${esc(q.texto)}</h1>
        ${opcoes(q.opcoes, 'eu')}
      </section>`
  }
  return `
    <section class="tela">
      <p class="sobretitulo">Agora adivinha</p>
      <h1 class="pergunta">O que ${esc(nome(outro()))} respondeu?</h1>
      <p class="contexto">${esc(q.texto)}</p>
      ${opcoes(q.opcoes, 'palpite')}
      <a href="#" class="link" data-acao="voltar-eu">Voltar e mudar a minha resposta</a>
    </section>`
}

function formEuVoce(s) {
  return `
    <section class="tela">
      <p class="sobretitulo">Eu ou você?</p>
      <h1 class="pergunta">${esc(s.q.texto)}</h1>
      <div class="duelo">
        <button class="opcao grande" data-escolha="voto" data-valor="${eu()}">Eu<small>${esc(nome(eu()))}</small></button>
        <span class="ou">ou</span>
        <button class="opcao grande" data-escolha="voto" data-valor="${outro()}">Você<small>${esc(nome(outro()))}</small></button>
      </div>
    </section>`
}

function formMemoria(s) {
  return `
    <section class="tela">
      <p class="sobretitulo">Memórias</p>
      <h1 class="pergunta">${esc(s.q.texto)}</h1>
      <form data-form="memoria">
        <textarea name="texto" rows="3" maxlength="200" placeholder="Escreve o que você lembra" required></textarea>
        <button class="btn">Guardar resposta</button>
      </form>
    </section>`
}

function formNota(s, r) {
  const a = r[s.ref]
  return `
    <section class="tela">
      <p class="sobretitulo">Memórias</p>
      <h1 class="pergunta">${esc(s.q.texto)}</h1>
      <div class="lado-a-lado">
        <div><p class="quem">Você escreveu</p><p class="citacao">${esc(a[eu()].texto)}</p></div>
        <div><p class="quem">${esc(nome(outro()))} escreveu</p><p class="citacao destaque">${esc(a[outro()].texto)}</p></div>
      </div>
      <p class="contexto">E aí, ${esc(nome(outro()))} acertou?</p>
      <div class="notas">
        <button class="opcao" data-escolha="nota" data-valor="1">Acertou</button>
        <button class="opcao" data-escolha="nota" data-valor="0.5">Quase</button>
        <button class="opcao" data-escolha="nota" data-valor="0">Errou feio</button>
      </div>
    </section>`
}

function telaAguardando(s) {
  return `
    <section class="tela">
      <p class="sobretitulo">${s.tipo === 'nota' ? 'Nota dada' : 'Resposta guardada'}</p>
      <h1 class="pergunta">Agora é com ${esc(nome(outro()))}.</h1>
      <p class="espera"><span class="pulso"></span> Esperando responder</p>
    </section>`
}

const veredito = (ok) => `<span class="veredito ${ok ? 'ok' : 'nao'}">${ok ? 'acertou' : 'errou'}</span>`

function revelaConhece(s, a) {
  const q = s.q
  const linha = (j) => {
    const o = j === 1 ? 2 : 1
    return `
      <div class="card">
        <p class="quem">${esc(nome(j))}${j === eu() ? ' (você)' : ''}</p>
        <p class="pequeno">Sobre si</p><p class="citacao">${esc(q.opcoes[a[j].eu])}</p>
        <p class="pequeno">Chute sobre ${esc(nome(o))}</p><p class="citacao">${esc(q.opcoes[a[j].palpite])} ${veredito(a[j].palpite === a[o].eu)}</p>
      </div>`
  }
  return `<h1 class="pergunta">${esc(q.texto)}</h1><div class="lado-a-lado">${linha(eu())}${linha(outro())}</div>`
}

function revelaEuVoce(s, a) {
  const bateu = a[1].voto === a[2].voto
  return `
    <h1 class="pergunta">${esc(s.q.texto)}</h1>
    <p class="resultado">${bateu
      ? `Os dois apontaram <em>${esc(nome(a[1].voto))}</em>.`
      : `Você disse <em>${esc(nome(a[eu()].voto))}</em>, ${esc(nome(outro()))} disse <em>${esc(nome(a[outro()].voto))}</em>.`}</p>
    <p class="veredito-grande ${bateu ? 'ok' : 'nao'}">${bateu ? 'Bateu.' : 'Não bateu. Conversem.'}</p>`
}

function revelaNota(s, a) {
  const rotulo = (n) => (n === 1 ? 'acertou' : n === 0.5 ? 'quase' : 'errou feio')
  return `
    <h1 class="pergunta">${esc(s.q.texto)}</h1>
    <div class="lado-a-lado">
      <div class="card"><p class="quem">Pra você</p><p class="citacao">${esc(nome(outro()))} disse que você <em>${rotulo(a[outro()].nota)}</em>.</p></div>
      <div class="card"><p class="quem">Pra ${esc(nome(outro()))}</p><p class="citacao">Você disse que ${esc(nome(outro()))} <em>${rotulo(a[eu()].nota)}</em>.</p></div>
    </div>`
}

function telaRevela(s, a) {
  const corpo = s.tipo === 'conhece' ? revelaConhece(s, a) : s.tipo === 'euvoce' ? revelaEuVoce(s, a) : revelaNota(s, a)
  const ultimo = s.n === s.de
  return `
    <section class="tela revela">
      <p class="sobretitulo">Resultado</p>
      ${corpo}
      <button class="btn" data-acao="avancar">${ultimo ? 'Fechar a rodada' : 'Próxima'}</button>
    </section>`
}

function telaFinal() {
  const p = placar()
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
      <div class="acoes"><button class="btn" data-acao="sair">Jogar de novo</button></div>
    </section>`
}

// ------------------------------------------------------------ desenho
function decidirTela() {
  if (!sessao) return ['inicio', telaInicio]
  if (!dados) return ['carregando', () => '<section class="tela"><p class="espera"><span class="pulso"></span> Abrindo a sala</p></section>']
  if (!dados.sala) return ['sumiu', telaSalaSumiu]
  if (!dados.sala.jogador2) return ['espera', telaEspera]
  if (passo < 0) return ['pronto', telaPronto]
  const s = passos[Math.min(passo, passos.length - 1)]
  if (s.tipo === 'intro') return ['intro' + passo, () => telaIntro(s)]
  if (s.tipo === 'final') return ['final' + (dados.respostas?.length || 0), telaFinal]
  const a = respostas()[passo] || {}
  if (!a[eu()]) {
    if (s.tipo === 'conhece') return [`f${passo}:${rascunho.eu}`, () => formConhece(s)]
    if (s.tipo === 'euvoce') return [`f${passo}`, () => formEuVoce(s)]
    if (s.tipo === 'memoria') return [`f${passo}`, () => formMemoria(s)]
    if (s.tipo === 'nota') return [`f${passo}`, () => formNota(s, respostas())]
  }
  if (!a[outro()]) return [`a${passo}`, () => telaAguardando(s)]
  if (s.tipo === 'memoria') return ['pular', null]
  return [`r${passo}`, () => telaRevela(s, a)]
}

function desenhar(forcar = false) {
  const [chave, fn] = decidirTela()
  if (chave === 'pular') return irPara(passo + 1)
  if (!forcar && chave === chaveTela) return
  chaveTela = chave
  const s = sessao && passos.length && passo >= 0 ? passos[Math.min(passo, passos.length - 1)] : null
  app.innerHTML = cabecalho(s) + `<main>${fn()}</main>`
  window.scrollTo({ top: 0 })
  app.querySelector('main textarea')?.focus({ preventScroll: true })
}

// ------------------------------------------------------------ eventos
function mostrarErro(msg) {
  const el = app.querySelector('.erro')
  if (el) el.textContent = msg
  else alert(msg)
}

async function enviar(valor) {
  const botoes = app.querySelectorAll('main button')
  botoes.forEach((b) => (b.disabled = true))
  try {
    await backend.responder(sessao.codigo, passo, eu(), valor)
    await recarregar()
  } catch (e) {
    botoes.forEach((b) => (b.disabled = false))
    alert('Não consegui enviar. Confere a internet e tenta de novo.\n' + e.message)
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
      if (t) await enviar({ texto: t })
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
    el.classList.add('on')
    if (campo === 'eu') { rascunho.eu = v; setTimeout(() => desenhar(), 180); return }
    if (campo === 'palpite') return enviar({ eu: rascunho.eu, palpite: v })
    if (campo === 'voto') return enviar({ voto: v })
    if (campo === 'nota') return enviar({ nota: v })
  }
  if (acao === 'avancar') return irPara(passo + 1)
  if (acao === 'voltar-eu') { rascunho = {}; return desenhar() }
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
