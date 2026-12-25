// Jogos: Cinco coisas, Desenha aí, Duas verdades e uma mentira, Mesma palavra.
// Cada tipo de fase diz como desenhar a tela, quando está completa e o que mandar sozinha quando o tempo acaba.
import { som } from './som.js'
import { parecida, normalizar } from './jogos.js'
import { TEMPO_MAIS, REGRAS_MAIS, fasesMais, pontosMais, completoMais, acabouMais, criarMais } from './mais.js'

export const TEMPO_NOVOS = { cinco: 80, chuta: 80, confere: 30, aovivo: 75, fatos: 100, achafalso: 35, palavra: 25, ...TEMPO_MAIS }
export const TIPOS_NOVOS = Object.keys(TEMPO_NOVOS)
const CORES = ['#1f1a17', '#7b2330', '#2f5d8a', '#c98a1b']
const MAX_PONTOS = 4000

const ehMais = (f) => f.tipo in TEMPO_MAIS

export const REGRAS_NOVOS = {
  cinco: ['Primeiro cada um escreve, em segredo, cinco coisas sobre o outro.', 'Depois você tenta adivinhar o que o outro escreveu sobre você.', 'Cada palavra certa vale 1 ponto. Palavra em branco dá o ponto de graça.'],
  desenho: ['Um recebe uma palavra e desenha. O outro vê o traço ao vivo e chuta.', 'Quem adivinha ganha 2 pontos (3 antes da dica). Quem desenhou ganha 1.', 'Depois troca. Não vale escrever a palavra.'],
  mentira: ['Escreva duas verdades e uma mentira sobre você.', 'Depois aponte qual das três do outro é a mentira.', 'Acertou, o ponto é seu. Errou, é de quem enganou.'],
  sintonia: ['Aparece um tema e cada um escreve a primeira palavra que vier.', 'Se for a mesma, é ponto dos dois. Aqui vocês jogam juntos.', 'Nada de combinar na conversa.'],
  ...REGRAS_MAIS,
}

export function fasesNovas(jogo, add, revela) {
  const c = jogo.conteudo
  fasesMais(jogo, add, revela)
  if (jogo.tipo === 'cinco') c.temas.forEach((tema, n, a) => {
    const base = { titulo: 'Cinco', n: n + 1, de: a.length, tema }
    const e = add({ tipo: 'cinco', ...base })
    const g = add({ tipo: 'chuta', ref: e, ...base })
    const v = add({ tipo: 'confere', ref: g, esc: e, ...base })
    add({ tipo: 'revela', ref: v, ...base, dur: revela + 4 })
  })
  if (jogo.tipo === 'desenho') c.palavras.forEach((w, n, a) => {
    const base = { titulo: 'Desenho', n: n + 1, de: a.length, w, artista: n % 2 ? contra(c.comeca) : c.comeca }
    const e = add({ tipo: 'aovivo', ...base })
    add({ tipo: 'revela', ref: e, ...base, dur: revela - 2 })
  })
  if (jogo.tipo === 'mentira') c.rodadas.forEach((r, n, a) => {
    const base = { titulo: 'Mentira', n: n + 1, de: a.length, ...r }
    const e = add({ tipo: 'fatos', ...base })
    const g = add({ tipo: 'achafalso', ref: e, ...base })
    add({ tipo: 'revela', ref: g, ...base, dur: revela + 2 })
  })
  if (jogo.tipo === 'sintonia') c.temas.forEach((tema, n, a) => {
    const base = { titulo: 'Palavra', n: n + 1, de: a.length, tema }
    const e = add({ tipo: 'palavra', ...base })
    add({ tipo: 'revela', ref: e, ...base, dur: revela - 3 })
  })
}

const contra = (j) => (j === 1 ? 2 : 1)

// quais das cinco palavras de "o" o jogador j acertou
function acertosCinco(f, i, resp, j) {
  const o = contra(j)
  const palavras = resp[f.esc]?.[o]?.p
  if (!palavras) return []
  return palavras.map((p, k) => !p.trim() || !!resp[f.ref]?.[j]?.achou?.[k] || !!resp[i]?.[o]?.vale?.[k])
}

// pontos que uma fase deu para cada um
export function pontosNovos(f, i, resp) {
  if (ehMais(f)) return pontosMais(f, i, resp)
  const a = resp[i] || {}
  const p = { 1: 0, 2: 0 }
  if (f.tipo === 'confere') for (const j of [1, 2]) p[j] = acertosCinco(f, i, resp, j).filter(Boolean).length
  if (f.tipo === 'aovivo' && a[contra(f.artista)]?.ok) { p[contra(f.artista)] = a[contra(f.artista)].rapido ? 3 : 2; p[f.artista] = 1 }
  if (f.tipo === 'achafalso') for (const j of [1, 2]) {
    if (a[j]?.k == null) continue
    p[a[j].k === 2 ? j : contra(j)]++
  }
  if (f.tipo === 'palavra' && bateu(a)) { p[1]++; p[2]++ }
  return p
}
const bateu = (a) => !!a[1]?.p && !!a[2]?.p && (parecida(a[1].p, a[2].p) || parecida(a[2].p, a[1].p))

export function completoNovo(f, a) {
  if (ehMais(f)) return completoMais(f, a)
  if (!a) return false
  return f.tipo === 'chuta' || f.tipo === 'aovivo' ? !!a.fim : true
}
// no desenho basta quem adivinha ter acertado
export const acabouNovo = (f, a) => (ehMais(f) ? acabouMais(f, a) : f.tipo === 'aovivo' ? !!a[contra(f.artista)]?.fim : completoNovo(f, a[1]) && completoNovo(f, a[2]))

// ------------------------------------------------------------ desenho no canvas
function pintar(cv, tracos) {
  const lado = cv.width
  const g = cv.getContext('2d')
  g.clearRect(0, 0, lado, lado)
  g.lineCap = g.lineJoin = 'round'
  g.lineWidth = lado * 0.012
  for (const t of tracos) {
    g.strokeStyle = g.fillStyle = CORES[t.c] || CORES[0]
    g.beginPath()
    for (let k = 0; k < t.p.length; k += 2) {
      const x = (t.p[k] / 1000) * lado, y = (t.p[k + 1] / 1000) * lado
      if (k === 0) { g.moveTo(x, y); g.lineTo(x + 0.1, y) } else g.lineTo(x, y)
    }
    g.stroke()
  }
}

export function criarNovos({ app, esc, nome, eu, outro, gravar, transmitir, faixa, comNome, fases, redesenhar }) {
  let meu = {} // rascunho por fase
  let enviados = new Set()
  const umaVez = (i, valor) => { if (!enviados.has(i)) { enviados.add(i); gravar(i, valor) } }
  // os traços do outro que chegaram direto, antes do banco: { fase: { ep, tracos } }
  let vivo = {}
  const rascunho = (i, ini) => (meu[i] ||= ini)
  const estadoChute = (i, st) => rascunho(i, { chutes: [...(st.resp[i]?.[eu()]?.chutes || [])], achou: { ...(st.resp[i]?.[eu()]?.achou || {}) }, dica: false })
  const quadro = (id) => `<canvas class="quadro" width="800" height="800" ${id}></canvas>`

  const listaChutes = (cs, certo) => cs.map((c) => `<span class="${certo(c) ? 'certo' : ''}">${esc(c)}</span>`).join('')

  function casas(palavras, achou, dica) {
    return palavras.map((p, k) => {
      if (!p.trim()) return `<li class="ok"><span class="num">${k + 1}</span><b>em branco</b><small>ponto seu</small></li>`
      if (achou[k]) return `<li class="ok"><span class="num">${k + 1}</span><b>${esc(p)}</b></li>`
      const mascara = [...p.trim()].map((ch, n) => (ch === ' ' ? '\u2002' : dica && n === 0 ? esc(ch.toUpperCase()) : '_')).join(' ')
      return `<li><span class="num">${k + 1}</span><i>${mascara}</i></li>`
    }).join('')
  }

  const mascara = (w, dica) => [...w].map((c, n) => (/\s/.test(c) ? '\u2002' : /[\p{L}\d]/u.test(c) ? (dica && n === 0 ? c : '_') : c)).join(' ')
  const mais = criarMais({ app, esc, nome, eu, outro, gravar, transmitir, faixa, rascunho, meu: (i) => meu[i], umaVez, listaChutes, mascara, redesenhar, comNome })
  const pontosDe = (ts) => (ts || []).reduce((s, t) => s + t.p.length, 0)
  // o desenho mais completo que este celular conhece
  function tracosDe(j, i, st) {
    const doBanco = st.resp[i]?.[j], v = j === eu() ? meu[i] && { ep: meu[i].ep, tracos: meu[i].tracos } : vivo[i]
    if (!doBanco?.tracos) return v?.tracos || []
    return v?.tracos && (v.ep > doBanco.ep || (v.ep === doBanco.ep && pontosDe(v.tracos) >= pontosDe(doBanco.tracos))) ? v.tracos : doBanco.tracos
  }
  const acertou = (texto, detalhe) => `<section class="tela acertou"><p class="veredito-grande ok">${texto}</p><h1 class="pergunta">${detalhe}</h1></section>`

  const telas = {
    cinco(f, i) {
      const r = rascunho(i, {})
      return `
        <section class="tela campos">
          ${faixa('outro', `Escreva sobre ${esc(nome(outro()))}, em segredo`)}
          <h1 class="pergunta">${esc(comNome(f.tema, outro()))}</h1>
          <form data-form="cinco" data-i="${i}" autocomplete="off">
            ${[0, 1, 2, 3, 4].map((k) => `<label class="linha"><span class="num">${k + 1}</span><input data-k="${k}" maxlength="30" value="${esc(r[k] || '')}" enterkeyhint="${k < 4 ? 'next' : 'done'}" spellcheck="false" aria-label="Coisa ${k + 1}"></label>`).join('')}
            <p class="erro dica"></p>
            <button class="btn largo">Guardar as cinco</button>
          </form>
        </section>`
    },
    chuta(f, i, st) {
      const palavras = st.resp[f.ref]?.[outro()]?.p
      if (!palavras) return `<section class="tela"><h1 class="pergunta">Pegando as palavras de ${esc(nome(outro()))}...</h1></section>`
      const e = estadoChute(i, st)
      return `
        <section class="tela campos">
          ${faixa('eu', `Adivinhe o que ${esc(nome(outro()))} escreveu sobre você`)}
          <h1 class="pergunta menor">${esc(comNome(f.tema, eu()))}</h1>
          <ol class="casas">${casas(palavras, e.achou, e.dica)}</ol>
          <p class="chutes">${listaChutes(e.chutes, (c) => palavras.some((p) => parecida(c, p)))}</p>
          <button class="link" data-acao="desistir" data-i="${i}">Não sei mais nenhuma</button>
          <form data-form="chute" data-i="${i}" autocomplete="off" class="chute pe">
            <input name="palpite" maxlength="30" enterkeyhint="send" spellcheck="false" placeholder="Seu chute" aria-label="Seu chute">
            <button class="btn">Chutar</button>
          </form>
        </section>`
    },
    confere(f, i, st) {
      const minhas = st.resp[f.esc]?.[eu()]?.p || []
      const dele = st.resp[f.ref]?.[outro()] || {}
      const vale = rascunho(i, {})
      const errados = (dele.chutes || []).filter((c) => !minhas.some((p) => parecida(c, p)))
      return `
        <section class="tela">
          ${faixa('neutro', 'Algum chute quase foi?', `Confira os chutes de ${esc(nome(outro()))}`)}
          <h1 class="pergunta menor">${esc(nome(outro()))} chutou: ${errados.map((c) => `<em>${esc(c)}</em>`).join(', ')}</h1>
          <p class="contexto">Se um chute quis dizer o mesmo que uma palavra sua, toque na palavra pra dar o ponto.</p>
          <ol class="opcoes">${minhas.map((p, k) => {
            const ok = !p.trim() || dele.achou?.[k]
            return `<li><button type="button" class="opcao ${vale[k] ? 'on' : ''}" ${ok ? 'disabled' : ''} data-acao="valer" data-i="${i}" data-k="${k}"><span class="letra">${k + 1}</span>${esc(p) || 'em branco'}<small class="lado">${ok ? 'já acertou' : vale[k] ? 'dei o ponto' : ''}</small></button></li>`
          }).join('')}</ol>
          <div class="pe"><button class="btn largo" data-acao="fim-confere" data-i="${i}">Conferido</button></div>
        </section>`
    },
    aovivo(f, i, st) {
      if (f.artista === eu()) {
        const r = rascunho(i, { tracos: structuredClone(st.resp[i]?.[eu()]?.tracos || []), cor: 0, versao: 0, salva: 0, ep: st.resp[i]?.[eu()]?.ep || 0, foi: { ep: 0, k: 0, s: 0 } })
        return `
          <section class="tela desenho">
            ${faixa('neutro', `${esc(nome(outro()))} vê ao vivo e tenta adivinhar`, 'Sua vez de desenhar')}
            <h1 class="pergunta menor"><em>${esc(f.w)}</em></h1>
            <div class="folha">${quadro(`data-quadro="meu" data-i="${i}"`)}</div>
            <div class="ferramentas">
              ${CORES.map((c, k) => `<button class="tinta ${r.cor === k ? 'on' : ''}" style="--c:${c}" data-acao="cor" data-i="${i}" data-k="${k}" aria-label="Cor ${k + 1}"></button>`).join('')}
              <button class="link" data-acao="desfazer" data-i="${i}">Desfazer</button>
              <button class="link" data-acao="limpar" data-i="${i}">Limpar</button>
            </div>
            <p class="chutes grande" data-chutes-dele></p>
          </section>`
      }
      const e = estadoChute(i, st)
      return `
        <section class="tela desenho">
          ${faixa('neutro', `O que ${esc(nome(outro()))} está desenhando?`, 'Sua vez de adivinhar')}
          <div class="folha">${quadro('data-quadro="dele"')}</div>
          <p class="mascara">${mascara(f.w, e.dica)}</p>
          <p class="chutes">${listaChutes(e.chutes, () => false)}</p>
          <form data-form="chutepalavra" data-i="${i}" autocomplete="off" class="chute pe">
            <input name="palpite" maxlength="30" enterkeyhint="send" spellcheck="false" placeholder="Seu chute" aria-label="Seu chute">
            <button class="btn">Chutar</button>
          </form>
        </section>`
    },
    fatos(f, i) {
      const r = rascunho(i, {})
      const rot = ['Uma verdade', 'Outra verdade', 'A mentira']
      return `
        <section class="tela campos">
          ${faixa('eu', 'Duas verdades e uma mentira')}
          <h1 class="pergunta menor">Conte sobre ${esc(f.tema)}</h1>
          <form data-form="fatos" data-i="${i}" autocomplete="off">
            ${rot.map((t, k) => `<label class="${k === 2 ? 'falsa' : ''}">${t}<input data-k="${k}" maxlength="90" value="${esc(r[k] || '')}" enterkeyhint="${k < 2 ? 'next' : 'done'}"></label>`).join('')}
            <p class="erro dica"></p>
            <button class="btn largo">Guardar as três</button>
          </form>
        </section>`
    },
    achafalso(f, i, st) {
      const t = st.resp[f.ref]?.[outro()]?.t
      if (!t) return `<section class="tela"><h1 class="pergunta">Pegando as histórias de ${esc(nome(outro()))}...</h1></section>`
      return `
        <section class="tela">
          ${faixa('outro', `Descubra onde ${esc(nome(outro()))} mentiu`)}
          <h1 class="pergunta">Qual destas é mentira?</h1>
          <ol class="opcoes">${f.ordem[outro()].map((k, n) => `<li><button type="button" class="opcao" data-acao="falso" data-i="${i}" data-k="${k}"><span class="letra">${'abc'[n]}</span>${esc(t[k]) || '(em branco)'}</button></li>`).join('')}</ol>
        </section>`
    },
    palavra(f, i) {
      return `
        <section class="tela">
          ${faixa('dois', 'Escreva o que o outro escreveria', 'Vocês jogam juntos')}
          <h1 class="pergunta">${esc(f.tema)}</h1>
          <form data-form="palavra" data-i="${i}" autocomplete="off" class="chute pe">
            <input name="palpite" maxlength="30" enterkeyhint="send" spellcheck="false" value="${esc(meu[i]?.p || '')}" placeholder="A primeira que vier" aria-label="Sua palavra">
            <button class="btn">Mandar</button>
          </form>
        </section>`
    },
  }

  const revelas = {
    confere(f, i, st) {
      const col = (j) => { // palavras escritas por j, e o que o outro acertou
        const o = contra(j)
        const ps = st.resp[f.esc]?.[j]?.p || []
        const ok = acertosCinco(f, i, st.resp, o)
        return `<div class="card"><p class="quem">${esc(nome(j))} escreveu</p><ul class="lista-cinco">${ps.map((p, k) => `<li class="${ok[k] ? 'ok' : ''}">${esc(p) || 'em branco'}</li>`).join('') || '<li>nada</li>'}</ul><p class="rodape-card">${esc(nome(o))} acertou ${ok.filter(Boolean).length}</p></div>`
      }
      return `<h1 class="pergunta menor">Em destaque, o que foi adivinhado</h1><div class="lado-a-lado sempre">${col(1)}${col(2)}</div>`
    },
    aovivo(f, i, st) {
      const o = contra(f.artista)
      const ok = st.resp[i]?.[o]?.ok
      return `<h1 class="pergunta menor">Era <em>${esc(f.w)}</em>. ${esc(nome(o))} ${ok ? 'acertou' : 'não acertou'}.</h1>
        ${quadro(`data-quadro="fim" data-j="${f.artista}" data-ref="${i}"`)}
        <p class="mascara">Obra de ${esc(nome(f.artista))}</p>`
    },
    achafalso(f, i, st) {
      const col = (j) => {
        const t = st.resp[f.ref]?.[j]?.t || []
        const k = st.resp[i]?.[contra(j)]?.k
        const o = esc(nome(contra(j)))
        return `<div class="card"><p class="quem">A mentira de ${esc(nome(j))}</p><p class="citacao"><em>${esc(t[2]) || 'não escreveu'}</em></p><p class="rodape-card">${k == null ? `${o} não respondeu` : k === 2 ? `${o} pegou` : `${o} caiu. Era verdade: ${esc(t[k])}`}</p></div>`
      }
      return `<div class="lado-a-lado">${col(1)}${col(2)}</div>`
    },
    palavra(f, i, st) {
      const a = st.resp[i] || {}
      const ok = bateu(a)
      const col = (j) => `<div class="card"><p class="quem">${esc(nome(j))}</p><p class="citacao">${a[j]?.p ? esc(a[j].p) : '<span class="vazio">nada a tempo</span>'}</p></div>`
      return `<p class="contexto">${esc(f.tema)}</p><p class="veredito-grande ${ok ? 'ok' : 'nao'}">${ok ? 'A mesma!' : 'Não foi dessa vez.'}</p><div class="lado-a-lado sempre">${col(1)}${col(2)}</div>`
    },
  }

  function espera(f, i, st) {
    const o = st.resp[i]?.[outro()], a = st.resp[i]?.[eu()]
    if (f.tipo === 'aovivo') return acertou(f.artista === eu() ? `${esc(nome(outro()))} acertou!` : 'Acertou!', `Era <em>${esc(f.w)}</em>.`)
    if (f.tipo === 'adivinha' && a?.ok) return acertou('Acertou!', `Era <em>${esc(f.w[outro()])}</em>.`)
    if (f.tipo === 'chuta') {
      const minhas = st.resp[f.ref]?.[eu()]?.p || []
      return `<section class="tela">${faixa('neutro', `Olha ${esc(nome(outro()))} tentando`, 'Você terminou')}<h1 class="pergunta menor">${esc(comNome(f.tema, outro()))}</h1>
        <p class="chutes grande">${listaChutes(o?.chutes || [], (c) => minhas.some((p) => parecida(c, p))) || '<i>Nenhum chute ainda</i>'}</p></section>`
    }
    return null
  }

  function chutar(form, texto) {
    const i = Number(form.dataset.i)
    const f = fases()[i]
    const inp = form.querySelector('input')
    texto = texto.trim()
    inp.value = ''
    inp.focus({ preventScroll: true })
    const e = meu[i]
    if (!texto || !e || e.fim) return
    if (e.chutes.some((c) => normalizar(c) === normalizar(texto))) return
    e.chutes.push(texto)
    const lista = app.querySelector('.chutes')
    let certo = false
    if (f.tipo === 'chuta') {
      const palavras = e.palavras
      palavras.forEach((p, k) => { if (!e.achou[k] && parecida(texto, p)) { e.achou[k] = true; certo = true } })
      app.querySelector('.casas').innerHTML = casas(palavras, e.achou, e.dica)
      e.fim = palavras.every((p, k) => !p.trim() || e.achou[k])
      lista.innerHTML = listaChutes(e.chutes, (c) => palavras.some((p) => parecida(c, p)))
      gravar(i, { chutes: e.chutes, achou: e.achou, fim: e.fim })
    } else {
      certo = parecida(texto, f.tipo === 'adivinha' ? f.w[outro()] : f.w)
      e.fim = certo
      if (!certo) lista.innerHTML = listaChutes(e.chutes, () => false)
      gravar(i, { chutes: e.chutes, ok: certo, fim: certo, rapido: !e.dica })
    }
    lista.scrollTop = lista.scrollHeight
    if (certo) { navigator.vibrate?.(40); som('certo') }
    else { som('erro'); inp.classList.remove('treme'); void inp.offsetWidth; inp.classList.add('treme') }
  }

  const camposDe = (i, n) => Array.from({ length: n }, (_, k) => (meu[i]?.[k] || '').trim())

  // manda pro outro só o pedaço novo do desenho, umas dez vezes por segundo
  setInterval(() => {
    for (const [i, e] of Object.entries(meu)) {
      if (!e.tracos || !e.foi) continue
      const { foi } = e
      if (foi.ep !== e.ep) { transmitir('traco', { i: Number(i), ep: e.ep, tudo: e.tracos }); e.foi = { ep: e.ep, k: Math.max(0, e.tracos.length - 1), s: e.tracos.at(-1)?.p.length || 0 }; continue }
      const partes = []
      for (let k = foi.k; k < e.tracos.length; k++) {
        const s = k === foi.k ? foi.s : 0, t = e.tracos[k]
        if (t.p.length > s) partes.push({ k, s, c: t.c, p: t.p.slice(s) })
      }
      if (partes.length) { transmitir('traco', { i: Number(i), ep: e.ep, partes }); const u = partes.at(-1); e.foi = { ep: e.ep, k: u.k, s: u.s + u.p.length } }
    }
  }, 100)

  return {
    limpar() { meu = {}; enviados = new Set(); vivo = {} },
    tela: (f, i, st) => (telas[f.tipo] || mais.telas[f.tipo])(f, i, st),
    revela: (f, i, st) => (revelas[f.tipo] || mais.revelas[f.tipo])(f, i, st),
    tracosDe,

    chegouTraco(m) {
      if (!m || !Number.isInteger(m.i)) return
      if (m.tudo) vivo[m.i] = { ep: m.ep, tracos: m.tudo }
      else {
        const v = (vivo[m.i] ||= { ep: 0, tracos: [] })
        if (v.ep !== m.ep) return
        for (const { k, s, c, p } of m.partes || []) {
          if (k === v.tracos.length && s === 0) v.tracos.push({ c, p: [...p] })
          else if (v.tracos[k]?.p.length >= s) v.tracos[k].p.splice(s, p.length, ...p)
        }
      }
      const cv = app.querySelector('[data-quadro=dele]')
      if (cv) requestAnimationFrame(() => pintar(cv, vivo[m.i].tracos))
    },
    chave(f, i, st) {
      const propria = ehMais(f) && mais.chave(f, i, st)
      if (propria) return propria
      if (f.tipo === 'aovivo') return st.resp[i]?.[contra(f.artista)]?.fim ? [`a${i}`, espera(f, i, st)] : [`f${i}`, undefined]
      const a = st.resp[i]?.[eu()]
      if (completoNovo(f, a)) return [`a${i}|${st.resp[i]?.[outro()]?.chutes?.length || 0}`, espera(f, i, st)]
      return [`f${i}:${f.ref == null ? '' : !!st.resp[f.ref]?.[outro()]}`, undefined]
    },

    // chamado várias vezes por segundo
    auto(f, i, st, resta) {
      const minha = st.resp[i]?.[eu()]
      const acabando = resta < 1.2
      if (ehMais(f)) return mais.auto(f, i, st, resta)
      if (f.tipo === 'cinco' && !minha && acabando) umaVez(i, { p: camposDe(i, 5) })
      if (f.tipo === 'fatos' && !minha && acabando) umaVez(i, { t: camposDe(i, 3) })
      if (f.tipo === 'aovivo') {
        const e = meu[i]
        if (!e) return
        if (f.artista === eu()) {
          // o desenho inteiro vai pro banco de vez em quando, pra quem perdeu algum pedaço
          if (e.versao !== e.salva && (performance.now() - (e.quando || 0) > 1500 || acabando)) {
            e.quando = performance.now()
            e.salva = e.versao
            gravar(i, { tracos: e.tracos, ep: e.ep })
          }
          const cs = st.resp[i]?.[outro()]?.chutes || []
          const el = app.querySelector('[data-chutes-dele]')
          if (el && e.vistos !== cs.length) { e.vistos = cs.length; el.innerHTML = cs.length ? listaChutes(cs.slice(-4), () => false) : `<i>Os chutes de ${esc(nome(outro()))} aparecem aqui</i>` }
        } else {
          const cv = app.querySelector('[data-quadro=dele]')
          const ts = tracosDe(outro(), i, st)
          const marca = `${ts.length}:${pontosDe(ts)}`
          if (cv && cv.dataset.marca !== marca) { cv.dataset.marca = marca; pintar(cv, ts) }
          if (ts !== vivo[i]?.tracos && st.resp[i]?.[outro()]?.tracos) vivo[i] = { ep: st.resp[i][outro()].ep || 0, tracos: structuredClone(ts) }
          if (!e.dica && resta < f.dur / 2) { e.dica = true; const m = app.querySelector('.mascara'); if (m) m.textContent = mascara(f.w, true) }
        }
      }
      if (f.tipo === 'palavra' && !minha && acabando && meu[i]?.p?.trim()) umaVez(i, { p: meu[i].p.trim() })
      if (f.tipo === 'chuta') {
        const palavras = st.resp[f.ref]?.[outro()]?.p
        const e = meu[i]
        if (palavras && e && !e.fim) {
          e.palavras = palavras
          if (palavras.every((p) => !p.trim())) { e.fim = true; gravar(i, { chutes: [], achou: {}, fim: true }) }
          // na metade do tempo aparece a primeira letra
          if (!e.dica && resta < f.dur / 2) {
            e.dica = true
            const ul = app.querySelector('.casas')
            if (ul) ul.innerHTML = casas(palavras, e.achou, true)
          }
        }
      }
      if (f.tipo === 'confere' && !minha) {
        const minhas = st.resp[f.esc]?.[eu()]?.p || []
        const dele = st.resp[f.ref]?.[outro()] || {}
        const temDuvida = minhas.some((p, k) => p.trim() && !dele.achou?.[k]) && (dele.chutes || []).some((c) => !minhas.some((p) => parecida(c, p)))
        if (!temDuvida) umaVez(i, { vale: {} })
        else if (acabando) umaVez(i, { vale: meu[i] || {} })
      }
    },

    // depois que a tela entra no ar
    depois(f, i, st) {
      if (f.tipo === 'revela') mais.depois(f, st, fases()[f.ref])
      const meuQuadro = app.querySelector('[data-quadro=meu]')
      if (meuQuadro) pintar(meuQuadro, meu[i].tracos)
      app.querySelectorAll('[data-quadro=fim]').forEach((cv) => pintar(cv, tracosDe(Number(cv.dataset.j), Number(cv.dataset.ref), st)))
    },

    clique(acao, el, st) {
      if (mais.clique(acao, el, st)) return true
      const i = Number(el.dataset.i), k = Number(el.dataset.k)
      const e = meu[i]
      if (!['desistir', 'valer', 'fim-confere', 'falso', 'cor', 'desfazer', 'limpar'].includes(acao)) return false
      if (acao === 'desistir') { e.fim = true; gravar(i, { chutes: e.chutes, achou: e.achou, fim: true }) }
      else if (acao === 'valer') { e[k] = !e[k]; redesenhar() }
      else if (acao === 'fim-confere') { el.disabled = true; umaVez(i, { vale: e }) }
      else if (acao === 'falso') {
        app.querySelectorAll('[data-acao=falso]').forEach((b) => (b.disabled = true))
        el.classList.add('on')
        umaVez(i, { k })
      } else if (acao === 'cor') { e.cor = k; app.querySelectorAll('.tinta').forEach((b, n) => b.classList.toggle('on', n === k)) }
      else if (acao === 'desfazer') { e.tracos.pop(); e.ep++; e.versao++; pintar(app.querySelector('.quadro'), e.tracos) }
      else if (acao === 'limpar') { e.tracos = []; e.ep++; e.versao++; pintar(app.querySelector('.quadro'), e.tracos) }
      return true
    },

    submeter(form, d) {
      const tipo = form.dataset.form
      const i = Number(form.dataset.i)
      if (tipo === 'chute' || tipo === 'chutepalavra') return chutar(form, d.palpite)
      if (d.palpite != null && mais.submeter(form, d.palpite)) return
      if (tipo === 'palavra') { if (d.palpite.trim()) umaVez(i, { p: d.palpite.trim() }); return }
      const n = tipo === 'cinco' ? 5 : 3
      const v = camposDe(i, n)
      const falta = v.findIndex((x) => !x)
      if (falta >= 0) {
        form.querySelector('.dica').textContent = n === 5 ? 'Faltou preencher. Em branco, o ponto vai de graça.' : 'Preenche as três.'
        form.querySelectorAll('input')[falta].focus()
        return
      }
      umaVez(i, tipo === 'cinco' ? { p: v } : { t: v })
    },

    digitou(inp) {
      if (mais.digitou(inp)) return
      const form = inp.closest('form')
      if (!form?.dataset.i) return
      const i = Number(form.dataset.i)
      if (inp.dataset.k) (meu[i] ||= {})[inp.dataset.k] = inp.value
      else if (form.dataset.form === 'palavra') meu[i] = { p: inp.value }
    },

    ligarCanvas() {
      let traco = null, cv = null, e = null
      const ponto = (ev) => {
        const r = cv.getBoundingClientRect()
        const lim = (v) => Math.max(0, Math.min(1000, Math.round(v * 1000)))
        return [lim((ev.clientX - r.left) / r.width), lim((ev.clientY - r.top) / r.height)]
      }
      app.addEventListener('pointerdown', (ev) => {
        const alvo = ev.target.closest('[data-quadro=meu]')
        if (!alvo || traco) return
        ev.preventDefault()
        cv = alvo
        e = meu[Number(cv.dataset.i)]
        if (e.tracos.reduce((s, t) => s + t.p.length / 2, 0) > MAX_PONTOS) return
        cv.setPointerCapture(ev.pointerId)
        traco = { c: e.cor, p: ponto(ev), id: ev.pointerId }
        Object.defineProperty(traco, 'id', { enumerable: false })
        e.tracos.push(traco)
        e.versao++
        pintar(cv, e.tracos)
      })
      app.addEventListener('pointermove', (ev) => {
        if (!traco || ev.pointerId !== traco.id) return
        const [x, y] = ponto(ev)
        const n = traco.p.length
        if (Math.hypot(x - traco.p[n - 2], y - traco.p[n - 1]) < 6) return
        traco.p.push(x, y)
        e.versao++
        pintar(cv, e.tracos)
      })
      const solta = (ev) => { if (traco && ev.pointerId === traco.id) traco = null }
      app.addEventListener('pointerup', solta)
      app.addEventListener('pointercancel', solta)
    },
  }
}
