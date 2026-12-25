// Jogos: Sintonia fina, Só emoji, Lista relâmpago, Verdade ou desafio. Os de disputa ficam em disputa.js.
// Mesma ideia de novos.js: cada tipo de fase tem tela, resultado, regra de fim e o que mandar quando o tempo acaba.
import { mesma } from './jogos.js'
import { TEMPO_DISPUTA, REGRAS_DISPUTA, fasesDisputa, pontosDisputa, completoDisputa, acabouDisputa, criarDisputa } from './disputa.js'

export const TEMPO_MAIS = { dica: 50, mira: 35, emoji: 70, adivinha: 60, lista: 40, corta: 25, vdescolhe: 20, vdfaz: 120, ...TEMPO_DISPUTA }
const ehDisputa = (f) => f.tipo in TEMPO_DISPUTA
export const REGRAS_MAIS = {
  escala: ['Cada um recebe uma escala, como de "frio" a "quente", com um ponto secreto marcado.', 'Escreva uma dica que combine com aquele ponto.', 'Depois veja a dica do outro e arraste até onde acha que está o ponto dele. Quanto mais perto, mais pontos: até 3.'],
  emoji: ['Cada um recebe um filme, uma expressão ou uma cena.', 'Explique usando só emoji, sem letra nem número.', 'Depois adivinhe o do outro. Acertou, 2 pontos pra você (3 antes da dica) e 1 pra quem escreveu.'],
  lista: ['Aparece um tema. Escreva o máximo de coisas que conseguir em 40 segundos.', 'O que os dois escreveram não vale nada.', 'Cada coisa que só você pensou vale 1 ponto.'],
  vd: ['Vocês se revezam. Na sua vez, escolha verdade ou desafio.', 'O outro acompanha e diz se você cumpriu.', 'Verdade vale 1 ponto, desafio vale 2.'],
  ...REGRAS_DISPUTA,
}
const contra = (j) => (j === 1 ? 2 : 1)

export function fasesMais(jogo, add, revela) {
  const c = jogo.conteudo
  if (jogo.tipo === 'escala') c.rodadas.forEach((r, n, a) => {
    const base = { titulo: 'Sintonia', n: n + 1, de: a.length, r }
    const d = add({ tipo: 'dica', ...base })
    const m = add({ tipo: 'mira', ref: d, ...base })
    add({ tipo: 'revela', ref: m, ...base, dur: revela + 3 })
  })
  if (jogo.tipo === 'emoji') c.rodadas.forEach((w, n, a) => {
    const base = { titulo: 'Só emoji', n: n + 1, de: a.length, w }
    const e = add({ tipo: 'emoji', ...base })
    const g = add({ tipo: 'adivinha', ref: e, ...base })
    add({ tipo: 'revela', ref: g, ...base, dur: revela })
  })
  if (jogo.tipo === 'lista') c.temas.forEach((tema, n, a) => {
    const base = { titulo: 'Lista', n: n + 1, de: a.length, tema }
    const l = add({ tipo: 'lista', ...base })
    const x = add({ tipo: 'corta', ref: l, ...base })
    add({ tipo: 'revela', ref: x, ...base, dur: revela + 3 })
  })
  if (jogo.tipo === 'vd') c.rodadas.forEach((r, n, a) => {
    const base = { titulo: 'Carta', n: n + 1, de: a.length, ...r, vez: n % 2 ? contra(c.comeca) : c.comeca }
    const e = add({ tipo: 'vdescolhe', ...base })
    const f = add({ tipo: 'vdfaz', ref: e, ...base })
    add({ tipo: 'revela', ref: f, ...base, dur: 4 })
  })
  fasesDisputa(jogo, add, revela)
}

// ---------- regras
const pontosMira = (alvo, v) => { const d = Math.abs(alvo - v); return v == null ? 0 : d <= 5 ? 3 : d <= 13 ? 2 : d <= 24 ? 1 : 0 }
export function valemLista(f, i, resp, j) {
  const minhas = resp[f.ref]?.[j]?.l || [], dele = resp[f.ref]?.[contra(j)]?.l || []
  const cortes = resp[i]?.[contra(j)]?.x || {}
  return minhas.map((p, k) => (cortes[k] ? 'cortada' : dele.some((q) => mesma(p, q)) ? 'repetida' : 'ok'))
}
export function pontosMais(f, i, resp) {
  if (ehDisputa(f)) return pontosDisputa(f, resp[i] || {})
  const a = resp[i] || {}, p = { 1: 0, 2: 0 }
  if (f.tipo === 'mira') for (const j of [1, 2]) p[j] = pontosMira(f.r[contra(j)].alvo, a[j]?.v)
  if (f.tipo === 'adivinha') for (const j of [1, 2]) {
    if (!resp[f.ref]?.[contra(j)]?.e) p[j] += 2
    else if (a[j]?.ok) { p[j] += a[j].rapido ? 3 : 2; p[contra(j)]++ }
  }
  if (f.tipo === 'corta') for (const j of [1, 2]) p[j] = valemLista(f, i, resp, j).filter((x) => x === 'ok').length
  if (f.tipo === 'vdfaz' && a[contra(f.vez)]?.ok) p[f.vez] = resp[f.ref]?.[f.vez]?.k === 'd' ? 2 : 1
  return p
}
export const completoMais = (f, a) => (ehDisputa(f) ? completoDisputa(f, a) : f.tipo === 'adivinha' || f.tipo === 'lista' ? !!a?.fim : !!a)
export function acabouMais(f, a) {
  if (f.tipo === 'vdescolhe') return !!a[f.vez]
  if (f.tipo === 'vdfaz') return !!a[contra(f.vez)] || !!a[f.vez]?.fugiu
  if (ehDisputa(f)) return acabouDisputa(f, a)
  return completoMais(f, a[1]) && completoMais(f, a[2])
}

export function criarMais({ app, esc, nome, eu, outro, gravar, transmitir, faixa, rascunho, meu, umaVez, listaChutes, mascara, redesenhar, comNome }) {
  const regua = (r, marcas) => `
    <div class="regua"><div class="trilho">${marcas.map((m) => `<i class="${m.c}" style="left:${m.v}%"><b>${m.t || ''}</b></i>`).join('')}</div>
    <p><span>${esc(r.a)}</span><span>${esc(r.b)}</span></p></div>`

  const telas = {
    dica(f, i) {
      const r = f.r[eu()]
      return `<section class="tela">
        ${faixa('neutro', 'Só você vê o ponto', 'Sua vez de dar a dica')}
        <h1 class="pergunta menor">Que coisa ficaria bem neste ponto?</h1>
        ${regua(r, [{ v: r.alvo, c: 'alvo-ponto', t: 'aqui' }])}
        <p class="contexto">${esc(nome(outro()))} vai ler a sua dica e tentar achar o ponto.</p>
        <form data-form="dica" data-i="${i}" autocomplete="off" class="chute pe">
          <input name="palpite" maxlength="40" enterkeyhint="send" value="${esc(meu(i)?.p || '')}" placeholder="Sua dica" aria-label="Sua dica"><button class="btn">Mandar</button>
        </form></section>`
    },
    mira(f, i, st) {
      const r = f.r[outro()], d = st.resp[f.ref]?.[outro()]?.d
      const e = rascunho(i, { v: 50 })
      return `<section class="tela">
        ${faixa('neutro', 'Arraste até onde acha que está', 'Sua vez de adivinhar')}
        <p class="contexto">Dica de ${esc(nome(outro()))}:</p>
        <h1 class="pergunta">${d ? esc(d) : 'Não deu tempo de escrever. Vai no chute.'}</h1>
        <div class="regua"><input type="range" min="0" max="100" value="${e.v}" data-mira="${i}" aria-label="Posição na escala, de ${esc(r.a)} a ${esc(r.b)}"><p><span>${esc(r.a)}</span><span>${esc(r.b)}</span></p></div>
        <div class="pe"><button class="btn largo" data-acao="mirar" data-i="${i}">É aqui</button></div></section>`
    },
    emoji(f, i) {
      return `<section class="tela">
        ${faixa('neutro', `${esc(nome(outro()))} vai tentar adivinhar`, 'Sua vez de explicar')}
        <p class="contexto">Explique só com emoji:</p>
        <h1 class="pergunta"><em>${esc(f.w[eu()])}</em></h1>
        <p class="erro dica"></p>
        <form data-form="emoji" data-i="${i}" autocomplete="off" class="chute pe">
          <input name="palpite" maxlength="60" enterkeyhint="send" value="${esc(meu(i)?.p || '')}" placeholder="Seus emojis" aria-label="Seus emojis"><button class="btn">Mandar</button>
        </form></section>`
    },
    adivinha(f, i, st) {
      const e = rascunho(i, { chutes: [...(st.resp[i]?.[eu()]?.chutes || [])] })
      const deles = st.resp[f.ref]?.[outro()]?.e
      return `<section class="tela">
        ${faixa('neutro', `O que ${esc(nome(outro()))} quis dizer?`, 'Sua vez de adivinhar')}
        <p class="emojis">${esc(deles || '...')}</p>
        <p class="mascara">${mascara(f.w[outro()], e.dica)}</p>
        <p class="chutes">${listaChutes(e.chutes, () => false)}</p>
        <form data-form="chutepalavra" data-i="${i}" autocomplete="off" class="chute pe">
          <input name="palpite" maxlength="40" enterkeyhint="send" spellcheck="false" placeholder="Seu chute" aria-label="Seu chute"><button class="btn">Chutar</button>
        </form></section>`
    },
    lista(f, i, st) {
      const e = rascunho(i, { l: [...(st.resp[i]?.[eu()]?.l || [])] })
      return `<section class="tela">
        ${faixa('neutro', 'O que os dois escreverem não vale', 'Cada um escreve a sua lista')}
        <h1 class="pergunta">${esc(f.tema)}</h1>
        <p class="etiquetas" data-lista>${e.l.map((x) => `<span>${esc(x)}</span>`).join('')}</p>
        <form data-form="lista" data-i="${i}" autocomplete="off" class="chute pe">
          <input name="palpite" maxlength="30" enterkeyhint="send" placeholder="Uma coisa" aria-label="Mais uma coisa"><button class="btn">Mais uma</button>
        </form></section>`
    },
    corta(f, i, st) {
      const dele = st.resp[f.ref]?.[outro()]?.l || []
      const x = rascunho(i, {})
      return `<section class="tela">
        ${faixa('outro', 'Tem algo que não vale?', `Lista de ${esc(nome(outro()))}`)}
        <h1 class="pergunta menor">${esc(f.tema)}</h1>
        <p class="contexto">Toque só no que não tem nada a ver. As repetidas já saem sozinhas.</p>
        <div class="etiquetas">${dele.map((p, k) => `<button type="button" class="${x[k] ? 'cortada' : ''}" data-acao="cortar" data-i="${i}" data-k="${k}">${esc(p)}</button>`).join('') || '<span class="vazio">Não escreveu nada</span>'}</div>
        <div class="pe"><button class="btn largo" data-acao="fim-corta" data-i="${i}">Tudo certo</button></div></section>`
    },
    vdescolhe(f, i) {
      if (f.vez !== eu()) return `<section class="tela">${faixa('outro', 'Está escolhendo', `Vez de ${esc(nome(outro()))}`)}<h1 class="pergunta">Verdade ou desafio?</h1><p class="espera"><span class="pulso"></span> Você vai ver a carta e julgar</p></section>`
      return `<section class="tela">${faixa('eu', 'Escolha um dos dois', 'Sua vez')}
        <h1 class="pergunta">Verdade ou desafio?</h1>
        <div class="duelo"><button class="opcao grande" data-acao="vd" data-i="${i}" data-v="v">Verdade<small>1 ponto</small></button><span class="ou">ou</span><button class="opcao grande" data-acao="vd" data-i="${i}" data-v="d">Desafio<small>2 pontos</small></button></div></section>`
    },
    vdfaz(f, i, st) {
      const d = st.resp[f.ref]?.[f.vez]?.k === 'd'
      const carta = esc(comNome(d ? f.d : f.v, contra(f.vez)))
      const minha = f.vez === eu()
      return `<section class="tela">${minha ? faixa('eu', d ? 'Faça o que a carta pede' : 'Responda em voz alta ou na conversa', 'Sua vez') : faixa('outro', 'Você julga', `Vez de ${esc(nome(outro()))}`)}
        <p class="sobretitulo">${d ? 'Desafio' : 'Verdade'}</p>
        <h1 class="pergunta">${carta}</h1>
        ${minha
          ? `<div class="pe"><p class="espera"><span class="pulso"></span> ${esc(nome(outro()))} diz se você cumpriu</p><button class="btn fantasma largo" data-acao="fugir" data-i="${i}">Não vou fazer</button></div>`
          : `<div class="pe"><p class="contexto">${esc(nome(outro()))} cumpriu?</p><div class="par"><button class="btn" data-acao="julgar" data-i="${i}" data-v="1">Cumpriu</button><button class="btn fantasma" data-acao="julgar" data-i="${i}" data-v="0">Fugiu</button></div></div>`}</section>`
    },
  }

  const revelas = {
    mira(f, i, st) {
      const col = (j) => { // escala de j, chute do outro
        const o = contra(j), r = f.r[j], v = st.resp[i]?.[o]?.v, p = pontosMira(r.alvo, v)
        return `<div class="card"><p class="quem">Dica de ${esc(nome(j))}</p><p class="citacao">${esc(st.resp[f.ref]?.[j]?.d) || '<span class="vazio">nada</span>'}</p>
          ${regua(r, [{ v: r.alvo, c: 'alvo-ponto', t: 'certo' }, ...(v == null ? [] : [{ v, c: 'chute-ponto', t: 'chute' }])])}
          <p class="rodape-card">${v == null ? `${esc(nome(o))} não marcou` : `${esc(nome(o))} fez ${p} ${p === 1 ? 'ponto' : 'pontos'}`}</p></div>`
      }
      return `<div class="lado-a-lado">${col(1)}${col(2)}</div>`
    },
    adivinha(f, i, st) {
      const col = (j) => {
        const o = contra(j), e = st.resp[f.ref]?.[j]?.e
        return `<div class="card"><p class="quem">${esc(nome(j))} mandou</p><p class="emojis menor">${esc(e) || '<span class="vazio">nada a tempo</span>'}</p><p class="citacao"><em>${esc(f.w[j])}</em></p><p class="rodape-card">${esc(nome(o))} ${!e ? 'ganhou os pontos' : st.resp[i]?.[o]?.ok ? 'acertou' : 'não acertou'}</p></div>`
      }
      return `<div class="lado-a-lado">${col(1)}${col(2)}</div>`
    },
    corta(f, i, st) {
      const col = (j) => {
        const v = valemLista(f, i, st.resp, j), l = st.resp[f.ref]?.[j]?.l || []
        return `<div class="card"><p class="quem">${esc(nome(j))}: ${v.filter((x) => x === 'ok').length}</p><ul class="lista-cinco">${l.map((p, k) => `<li class="${v[k] === 'ok' ? 'ok' : 'riscado'}">${esc(p)}</li>`).join('') || '<li>nada</li>'}</ul></div>`
      }
      return `<h1 class="pergunta menor">${esc(f.tema)}</h1><p class="contexto">Riscado: repetido ou não valeu.</p><div class="lado-a-lado sempre">${col(1)}${col(2)}</div>`
    },
    vdfaz(f, i, st) {
      const a = st.resp[i] || {}, ok = a[contra(f.vez)]?.ok
      return `<p class="veredito-grande ${ok ? 'ok' : 'nao'}">${ok ? 'Cumpriu!' : 'Fugiu.'}</p><p class="resultado">${esc(nome(f.vez))} ${ok ? `ganhou ${st.resp[f.ref]?.[f.vez]?.k === 'd' ? '2 pontos' : '1 ponto'}.` : 'ficou sem ponto.'}</p>`
    },
  }

  const mandarCortes = (i) => umaVez(i, { x: Object.fromEntries(Object.entries(meu(i) || {}).filter(([, v]) => v)) })

  const disputa = criarDisputa({ app, esc, nome, eu, outro, gravar, transmitir, faixa, rascunho, meu, umaVez })
  Object.assign(telas, disputa.telas)
  Object.assign(revelas, disputa.revelas)

  return {
    telas, revelas,
    depois: disputa.depois,
    chave(f, i, st) {
      const a = st.resp[i] || {}
      if (f.tipo === 'vdescolhe') return [`f${i}:${!!a[f.vez]}`, a[eu()] ? null : undefined]
      if (f.tipo === 'vdfaz') return [`f${i}:${st.resp[f.ref]?.[f.vez]?.k}`, undefined]
      if (ehDisputa(f)) return disputa.chave(f, i, a)
      return null
    },
    auto(f, i, st, resta) {
      if (ehDisputa(f)) return disputa.auto(f, i, st, resta)
      const minha = st.resp[i]?.[eu()], e = meu(i), acabando = resta < 1.2
      if (f.tipo === 'dica' && !minha && acabando) umaVez(i, { d: (e?.p || '').trim() })
      if (f.tipo === 'emoji' && !minha && acabando) umaVez(i, { e: soEmoji(e?.p) ? e.p.trim() : '' })
      if (f.tipo === 'mira' && !minha && acabando) umaVez(i, { v: e?.mexeu ? e.v : null })
      if (f.tipo === 'corta' && !minha) {
        if (!(st.resp[f.ref]?.[outro()]?.l || []).length || acabando) mandarCortes(i)
      }
      if (f.tipo === 'adivinha' && e && !e.fim) {
        const dele = st.resp[f.ref]?.[outro()]
        if (dele && !dele.e) { e.fim = true; gravar(i, { chutes: [], fim: true }) }
        const el = app.querySelector('.emojis')
        if (el && dele?.e && el.textContent !== dele.e) el.textContent = dele.e
        if (!e.dica && resta < f.dur / 2) { e.dica = true; const m = app.querySelector('.mascara'); if (m) m.textContent = mascara(f.w[outro()], true) }
      }
    },
    clique(acao, el, st) {
      const i = Number(el.dataset.i), k = Number(el.dataset.k)
      if (acao === 'mirar') { umaVez(i, { v: meu(i).v }); return true }
      if (acao === 'cortar') { meu(i)[k] = !meu(i)[k]; el.classList.toggle('cortada', meu(i)[k]); return true }
      if (acao === 'fim-corta') { mandarCortes(i); return true }
      if (acao === 'vd') { umaVez(i, { k: el.dataset.v }); return true }
      if (acao === 'julgar') { umaVez(i, { ok: el.dataset.v === '1' }); return true }
      if (acao === 'fugir') { umaVez(i, { fugiu: true }); return true }
      return disputa.clique(acao, el, st)
    },
    submeter(form, texto) {
      const i = Number(form.dataset.i), tipo = form.dataset.form, inp = form.querySelector('input')
      texto = texto.trim()
      if (tipo === 'dica') { if (texto) umaVez(i, { d: texto }); return true }
      if (tipo === 'emoji') {
        if (!texto) return true
        if (!soEmoji(texto)) { app.querySelector('.dica').textContent = 'Só emoji. Tira as letras e os números.'; return true }
        umaVez(i, { e: texto })
        return true
      }
      if (tipo === 'lista') {
        const e = meu(i)
        inp.value = ''
        inp.focus({ preventScroll: true })
        if (texto && !e.l.some((x) => mesma(x, texto)) && e.l.length < 40) {
          e.l.push(texto)
          app.querySelector('[data-lista]').insertAdjacentHTML('afterbegin', `<span>${esc(texto)}</span>`)
          gravar(i, { l: e.l })
        }
        return true
      }
      return false
    },
    digitou(inp) {
      if (inp.dataset.mira) { const e = meu(Number(inp.dataset.mira)); e.v = Number(inp.value); e.mexeu = true; return true }
      const form = inp.closest('form')
      if (['dica', 'emoji'].includes(form?.dataset.form)) { rascunho(Number(form.dataset.i), {}).p = inp.value; return true }
      return false
    },
  }
}
const soEmoji = (t) => !!t?.trim() && !/[\p{L}]|[0-9](?!\uFE0F?\u20E3)/u.test(t)
