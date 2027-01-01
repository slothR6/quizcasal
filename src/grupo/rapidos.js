// Jogos em que todo mundo joga ao mesmo tempo: Stop, Lista, Mão rápida, Desembaralha, Cor enganosa, Sequência e Cabo de guerra.
import { som, nota } from '../som.js'
import { mesma, normalizar } from '../jogos.js'
import { TINTAS } from '../disputa.js'
import { porOrdem, cor, esc, linhas, caraDe, campo, treme, faixa, guardado, seg, plural, calmo } from './base.js'

const ordemMs = (c, a) => c.filter((j) => a[j]?.ok).sort((x, y) => a[x].ms - a[y].ms)
const agoraMs = (c) => Math.max(0, Math.round(c.agora() - c.desde))

// ------------------------------------------------------------ correção em turma (Stop e Lista)
// itens de cada pessoa: [{ j, k, t }]. Cai quando mais da metade dos outros (que opinaram) marcou que não vale
function caiu(resp, j, k) {
  const outros = Object.keys(resp).map(Number).filter((x) => x !== j)
  return outros.filter((x) => resp[x].n?.includes(`${j}.${k}`)).length * 2 > outros.length
}
const contra = (resp, j, k) => Object.entries(resp).filter(([x, r]) => Number(x) !== j && r.n?.includes(`${j}.${k}`)).length
function pedaco(c, { j, k, t }, classe = '') {
  const n = contra(c.resp, j, k), meu = c.minha?.n?.includes(`${j}.${k}`)
  return `<button type="button" class="g-pedaco ${classe} ${meu ? 'on' : ''} ${caiu(c.resp, j, k) ? 'caiu' : ''}" data-acao="corta" data-q="${j}.${k}" ${j === c.eu || c.espectador || classe ? 'disabled' : ''} style="--j:${cor(j)}">${caraDe(c, j)}<span>${esc(t)}</span>${n ? `<i>${n}</i>` : ''}</button>`
}
const correcao = {
  assiste: true,
  chave: (c) => `|${JSON.stringify(c.resp)}`,
  completo: (c, j) => !!c.resp[j]?.fim,
  ultima(c) { if (!c.minha) c.gravar({ n: [] }) },
  toque(c, el) {
    const n = c.minha?.n || []
    if (el.dataset.acao === 'corta') { const q = el.dataset.q; som(n.includes(q) ? 'desmarca' : 'marca'); c.gravar({ n: n.includes(q) ? n.filter((x) => x !== q) : [...n, q], fim: c.minha?.fim }) }
    if (el.dataset.acao === 'corrigido') c.gravar({ n, fim: true })
  },
}
const peCorrecao = (c) => `<div class="pe"><button class="btn largo" data-acao="corrigido" ${c.minha?.fim || c.espectador ? 'disabled' : ''}>${c.minha?.fim ? 'Esperando a turma' : 'Está certo'}</button></div>`

// ---------- Stop
const respostas = (st, ref) => st.resp[ref] || {}
const comeca = (t, letra) => normalizar(t).startsWith(letra)
function notasStop(f, i, st) { // [categoria] = [{ j, k, t, pts }]
  const a = respostas(st, f.ref), v = st.resp[i] || {}
  return f.cats.map((_, k) => {
    const l = st.jog.filter((j) => a[j]?.p?.[k]?.trim()).map((j) => { const t = a[j].p[k].trim(); return { j, k, t, vale: comeca(t, f.letra) && !caiu(v, j, k) } })
    return l.map((x) => ({ ...x, pts: !x.vale ? 0 : l.some((y) => y !== x && y.vale && mesma(x.t, y.t)) ? 5 : 10 }))
  })
}
const stop = {
  dur: 90,
  html(c) {
    const r = (c.rasc.p ||= [...(c.minha?.p || Array(6).fill(''))])
    return `<section class="tela stop"><div class="letra-stop"><span>Com a letra</span><b>${c.f.letra}</b></div>
      <form data-envio="stop" autocomplete="off">${c.f.cats.map((t, k) => `<label>${esc(t)}<input data-k="${k}" maxlength="40" value="${esc(r[k])}" enterkeyhint="${k < 5 ? 'next' : 'done'}" spellcheck="false"></label>`).join('')}
      <div class="pe"><button class="btn largo stop-btn" ${r.every((x) => x.trim()) ? '' : 'disabled'}>Stop!</button></div></form></section>`
  },
  digitou(c, inp) { if (inp.dataset.k == null || !c.rasc.p) return; c.rasc.p[inp.dataset.k] = inp.value; const b = c.app.querySelector('.stop-btn'); if (b) b.disabled = !c.rasc.p.every((x) => x.trim()) },
  envio(c, _, form) {
    const p = c.rasc.p, vazio = [...form.querySelectorAll('input')].find((x) => !x.value.trim())
    if (vazio) return vazio.focus()
    som('stop'); c.gravar({ p, fim: agoraMs(c) })
  },
  ultima(c) { if (!c.minha) c.gravar({ p: c.rasc.p || [] }) },
  completo: (c, j) => !!c.resp[j]?.fim,
  acabou: (c) => c.jog.some((j) => c.resp[j]?.fim),
  pausa: 0,
}
const parou = {
  dur: 3, semRelogio: true,
  html(c) {
    const a = c.de(c.f.ref), q = a.jog.filter((j) => a.resp[j]?.fim).sort((x, y) => a.resp[x].fim - a.resp[y].fim)[0]
    return `<section class="tela contagem"><p class="stop-grito">Stop!</p><p class="contexto">${q == null ? 'O tempo acabou.' : q === c.eu ? 'Foi você quem parou.' : `${c.nome(q)} parou todo mundo.`}</p></section>`
  },
  // quem foi interrompido manda o que tinha escrito até aqui
  depois(c) { const a = c.de(c.f.ref); som('stop'); if (!a.minha && !c.espectador) a.gravar({ p: a.rasc.p || [] }) },
}
const corrige = {
  ...correcao, dur: 60,
  html(c) {
    return `<section class="tela g-corrige">${faixa('Alguma não vale?', 'Toque pra cortar.')}<dl>${notasStop(c.f, c.i, c.st).map((l, k) => `<dt>${esc(c.f.cats[k])}</dt><dd>${l.map((x) => pedaco(c, x, comeca(x.t, c.f.letra) ? '' : 'fora')).join('') || '<em>ninguém respondeu</em>'}</dd>`).join('')}</dl>${peCorrecao(c)}</section>`
  },
  pontos(f, i, st) { const p = Object.fromEntries(st.jog.map((j) => [j, 0])); for (const x of notasStop(f, i, st).flat()) p[x.j] += x.pts; return p },
  revela(c) {
    const p = corrige.pontos(c.f, c.i, c.st), l = [...c.jog].sort((a, b) => p[b] - p[a])
    return `<h1 class="pergunta menor">Letra ${c.f.letra}</h1>${linhas(c, l.map((j) => ({ j, pts: p[j] })))}<dl class="g-corrige">${notasStop(c.f, c.i, c.st).map((n, k) => `<dt>${esc(c.f.cats[k])}</dt><dd>${n.map((x) => `<span class="g-pedaco ${x.pts ? '' : 'caiu'}" style="--j:${cor(x.j)}">${caraDe(c, x.j)}<span>${esc(x.t)}</span><i>${x.pts}</i></span>`).join('') || '<em>ninguém respondeu</em>'}</dd>`).join('')}</dl>`
  },
}

// ---------- Lista relâmpago
const lista = {
  dur: 45,
  html(c) {
    const l = (c.rasc.l ||= [...(c.minha?.l || [])])
    return `<section class="tela">${faixa('Escreva o máximo que der', 'Só vale o que ninguém mais escrever.')}<h1 class="pergunta">${esc(c.f.t)}</h1><p class="g-palavras" data-lista>${l.map((t) => `<span>${esc(t)}</span>`).join('')}</p>${campo('item', 'Mais uma', 'Pôr', 'maxlength="30"')}</section>`
  },
  envio(c, t, form) {
    const inp = form.querySelector('input'), l = c.rasc.l
    inp.value = ''; inp.focus({ preventScroll: true })
    if (!t) return
    if (l.some((x) => mesma(x, t))) { som('erro'); return treme(inp) }
    l.push(t); som('marca'); c.gravar({ l })
    const el = c.app.querySelector('[data-lista]'); el.insertAdjacentHTML('beforeend', `<span>${esc(t)}</span>`); el.scrollTop = el.scrollHeight
  },
  aoVivo: (c) => ({ ...c.st.pts }),
}
function notasLista(f, i, st) { // [{ j, l: [{ k, t, rep, vale }] }]
  const a = respostas(st, f.ref), v = st.resp[i] || {}
  return st.jog.map((j) => ({ j, l: (a[j]?.l || []).map((t, k) => { const rep = st.jog.some((o) => o !== j && a[o]?.l?.some((x) => mesma(x, t))); return { j, k, t, rep, vale: !rep && !caiu(v, j, k) } }) }))
}
const corta = {
  ...correcao, dur: 45,
  html(c) {
    return `<section class="tela g-corrige">${faixa('Alguma não vale?', 'Toque pra cortar. Repetida já saiu.')}<h1 class="pergunta menor">${esc(c.f.t)}</h1><dl>${notasLista(c.f, c.i, c.st).map(({ j, l }) => `<dt style="--j:${cor(j)}">${c.nome(j)}</dt><dd>${l.map((x) => pedaco(c, x, x.rep ? 'fora' : '')).join('') || '<em>nada a tempo</em>'}</dd>`).join('')}</dl>${peCorrecao(c)}</section>`
  },
  pontos: (f, i, st) => Object.fromEntries(notasLista(f, i, st).map(({ j, l }) => [j, l.filter((x) => x.vale).length])),
  revela(c) {
    const n = notasLista(c.f, c.i, c.st).map((x) => ({ ...x, pts: x.l.filter((y) => y.vale).length })).sort((a, b) => b.pts - a.pts)
    return `<h1 class="pergunta menor">${esc(c.f.t)}</h1>${linhas(c, n.map(({ j, l, pts }) => ({ j, pts, texto: l.map((x) => (x.vale ? esc(x.t) : `<s>${esc(x.t)}</s>`)).join(', ') || 'nada a tempo' })))}`
  },
}

// ---------- Mão rápida
const reflexo = {
  semRelogio: true,
  html: () => '<section class="tela reflexo-tela"><button class="alvo" data-rapido aria-label="Toque quando ficar vermelho"><span>Espera...</span></button></section>',
  depois(c, main) {
    const alvo = main.querySelector('.alvo'), r = c.rasc, { f } = c, diz = (classe, t) => { alvo.className = `alvo ${classe}`; alvo.firstElementChild.textContent = t }
    if (c.minha) return diz(c.minha.ok ? 'ja' : 'queimou', c.minha.ok ? `${c.minha.ms} ms` : 'Queimou!')
    const em = (ms, fn) => setTimeout(() => alvo.isConnected && !r.feito && fn(), Math.max(0, c.desde + ms - c.agora()))
    if (f.isca != null) { em(f.isca, () => diz('isca', 'Ainda não')); em(f.isca + 700, () => diz('', 'Espera...')) }
    em(f.espera, () => { r.t = performance.now(); diz('ja', 'Agora!') })
  },
  rapido(c, el) {
    const r = c.rasc
    if (r.feito || c.minha) return
    r.feito = true
    const ok = r.t != null, ms = ok ? Math.round(performance.now() - r.t) : null
    el.className = `alvo ${ok ? 'ja' : 'queimou'}`; el.firstElementChild.textContent = ok ? `${ms} ms` : 'Queimou!'
    som(ok ? 'certo' : 'erro'); c.gravar(ok ? { ok, ms } : { queimou: true })
  },
  tecla(c, ev) { if (ev.code !== 'Space' || ev.repeat) return false; const b = c.app.querySelector('.alvo'); if (b) reflexo.rapido(c, b); return true },
  completo: (c, j) => !!c.resp[j],
  pontos: (f, i, st) => { const a = st.resp[i] || {}; return porOrdem(ordemMs(st.jog, a), (j) => a[j].ms, [3, 2, 1], 0) },
  revela(c) {
    const o = ordemMs(c.jog, c.resp), p = reflexo.pontos(c.f, c.i, c.st), resto = c.jog.filter((j) => !o.includes(j))
    return `<h1 class="pergunta menor">${o.length ? `<em>${c.nome(o[0])}</em> foi mais rápido.` : 'Ninguém levou essa.'}</h1>${linhas(c, [...o, ...resto].map((j) => ({ j, pts: p[j] || 0, texto: c.resp[j]?.ok ? `${c.resp[j].ms} ms` : c.resp[j]?.queimou ? 'queimou' : 'não tocou' })))}`
  },
}

// ---------- Desembaralha
const letras = (e) => `<p class="anagrama">${[...e].map((l) => `<span>${l}</span>`).join('')}</p>`
const anagrama = {
  dur: 30,
  chave: (c) => (c.minha?.ok ? 'ok' : ''),
  html(c) {
    if (c.minha?.ok) return guardado(`Acertou em ${seg(c.minha.ms)}.`, letras(normalizar(c.f.p)))
    return `<section class="tela">${faixa('Que palavra é essa?')}${letras(c.f.e)}<p class="contexto" data-dica></p>${campo('palavra', 'A palavra', 'Mandar', 'maxlength="24" spellcheck="false" autocapitalize="characters"')}</section>`
  },
  pinta(c, main) { const d = main.querySelector('[data-dica]'); if (d && !d.textContent && c.passou > c.f.dur / 2) d.textContent = `Começa com ${normalizar(c.f.p)[0]}.` },
  envio(c, t, form) {
    const inp = form.querySelector('input')
    if (!t || c.minha?.ok) return
    if (normalizar(t).replace(/ /g, '') === normalizar(c.f.p).replace(/ /g, '')) { som('certo'); navigator.vibrate?.(40); return c.gravar({ ok: true, ms: agoraMs(c) }) }
    som('erro'); treme(inp); inp.select()
  },
  completo: (c, j) => !!c.resp[j]?.ok,
  pontos: (f, i, st) => { const a = st.resp[i] || {}; return porOrdem(ordemMs(st.jog, a), (j) => a[j].ms) },
  revela(c) {
    const o = ordemMs(c.jog, c.resp), p = anagrama.pontos(c.f, c.i, c.st)
    return `<h1 class="pergunta">Era <em>${esc(c.f.p)}</em>.</h1>${linhas(c, [...o, ...c.jog.filter((j) => !o.includes(j))].map((j) => ({ j, pts: p[j] || 0, texto: c.resp[j]?.ok ? seg(c.resp[j].ms) : 'não achou' })))}`
  },
}

// ---------- Cor enganosa
const saldo = (r) => Math.max(0, (r?.c || 0) - (r?.e || 0))
const cores = {
  dur: 30, cheio: 'mesa',
  html(c) {
    c.rasc.c ??= c.minha?.c || 0; c.rasc.e ??= c.minha?.e || 0
    return `<section class="tela cores"><p class="ordem">Toque na cor ${c.f.regra === 'tinta' ? 'da <b>tinta</b>' : '<b>escrita</b>'}</p><p class="palavra-cor"></p><div class="botoes-cor">${TINTAS.map(([n, x], k) => `<button data-mudo data-rapido="${k}" style="--c:${x}" aria-label="${n}"></button>`).join('')}</div></section>`
  },
  depois(c) { mostraPalavra(c) },
  rapido(c, el) {
    const r = c.rasc
    if (r.preso || c.resta <= 0) return
    const [p, t] = c.f.serie[(r.c + r.e) % c.f.serie.length], certo = Number(el.dataset.rapido) === (c.f.regra === 'tinta' ? t : p)
    certo ? r.c++ : r.e++
    if (certo) { som('marca'); mostraPalavra(c) } else {
      som('erro'); navigator.vibrate?.(60); r.preso = true
      const w = c.app.querySelector('.palavra-cor'); treme(w)
      setTimeout(() => { r.preso = false; if (w.isConnected) mostraPalavra(c) }, 450)
    }
  },
  // o placar vai de tempos em tempos: um aviso por toque seria mensagem demais com a sala cheia
  pinta(c) { const r = c.rasc; if (c.espectador) return; if ((r.c !== (c.minha?.c || 0) || r.e !== (c.minha?.e || 0)) && (performance.now() - (r.em || 0) > Math.max(700, c.ritmo * 2) || c.resta < 0.6)) { r.em = performance.now(); c.gravar({ c: r.c, e: r.e }) } },
  aoVivo: (c) => Object.fromEntries(c.jog.map((j) => [j, (c.st.pts[j] || 0) + saldo(j === c.eu ? c.rasc : c.resp[j])])),
  pontos: (f, i, st) => Object.fromEntries(st.jog.map((j) => [j, saldo(st.resp[i]?.[j])])),
  revela(c) {
    const l = [...c.jog].sort((a, b) => saldo(c.resp[b]) - saldo(c.resp[a]))
    return `<h1 class="pergunta menor"><em>${c.nome(l[0])}</em> não caiu no truque.</h1>${linhas(c, l.map((j) => ({ j, pts: saldo(c.resp[j]), texto: `${c.resp[j]?.c || 0} certas, ${c.resp[j]?.e || 0} erradas` })))}`
  },
}
function mostraPalavra(c) {
  const el = c.app.querySelector('.palavra-cor')
  if (!el) return
  const [p, t] = c.f.serie[(c.rasc.c + c.rasc.e) % c.f.serie.length]
  el.textContent = TINTAS[p][0]; el.style.color = TINTAS[t][1]
  if (!calmo()) el.animate([{ transform: 'scale(.8)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 130, easing: 'ease-out' })
}

// ---------- Sequência
const acende = (b, k, ms) => { if (!b) return; b.classList.add('aceso'); nota([60, 64, 67, 72][k], ms / 1000); setTimeout(() => b.classList.remove('aceso'), ms * 0.8) }
function tocaOrdem(c, main) {
  const r = c.rasc, caixa = main.querySelector('.pads'), passo = Math.max(230, 520 - r.n * 28), rodada = (r.vez = (r.vez || 0) + 1)
  const em = (ms, fn) => setTimeout(() => caixa?.isConnected && r.vez === rodada && !r.fim && fn(), ms), diz = (t) => (main.querySelector('[data-aviso]').textContent = t)
  r.fase = 'mostra'; r.pos = 0
  if (!caixa) return
  diz('Olhe a ordem'); caixa.classList.add('trava')
  for (let k = 0; k <= r.n; k++) em(550 + k * passo * 1.15, () => acende(caixa.children[c.f.ordem[k]], c.f.ordem[k], passo))
  em(550 + (r.n + 1) * passo * 1.15, () => { r.fase = 'repete'; diz('Agora repita'); caixa.classList.remove('trava') })
}
const genius = {
  dur: 75, cheio: 'mesa', semTique: true,
  chave: (c) => (c.minha?.fim ? 'fim' : ''),
  html(c) {
    if (c.minha?.fim) return guardado(c.minha.n ? `Você completou ${plural(c.minha.n, 'ordem', 'ordens')}.` : 'Errou de primeira.')
    c.rasc.n ??= c.minha?.n || 0
    return `<section class="tela genius"><p class="ordem" data-aviso>Olhe a ordem</p><div class="folha"><div class="tampo pads trava" style="--r:1">${TINTAS.map(([n, x], k) => `<button data-mudo data-rapido="${k}" style="--c:${x}" aria-label="${n}"></button>`).join('')}</div></div></section>`
  },
  depois(c, main) { if (!c.minha?.fim && !c.espectador) tocaOrdem(c, main) },
  rapido(c, el) {
    const r = c.rasc, k = Number(el.dataset.rapido)
    if (r.fase !== 'repete' || r.fim) return
    if (c.f.ordem[r.pos] !== k) { r.fim = true; som('erro'); navigator.vibrate?.(80); return c.gravar({ n: r.n, fim: true }) }
    acende(el, k, 220)
    if (++r.pos <= r.n) return
    r.n++; r.fase = 'mostra'; c.gravar({ n: r.n })
    const main = el.closest('main'); setTimeout(() => { if (!r.fim && main.isConnected) tocaOrdem(c, main) }, 350)
  },
  completo: (c, j) => !!c.resp[j]?.fim,
  aoVivo: (c) => Object.fromEntries(c.jog.map((j) => [j, (c.st.pts[j] || 0) + (c.resp[j]?.n || 0)])),
  pontos: (f, i, st) => Object.fromEntries(st.jog.map((j) => [j, st.resp[i]?.[j]?.n || 0])),
  revela(c) {
    const n = (j) => c.resp[j]?.n || 0, l = [...c.jog].sort((a, b) => n(b) - n(a))
    return `<h1 class="pergunta menor">${l.length > 1 && n(l[0]) === n(l[1]) ? 'Empate lá em cima.' : `<em>${c.nome(l[0])}</em> foi mais longe.`}</h1>${linhas(c, l.map((j) => ({ j, pts: n(j) })))}`
  },
}

// ---------- Cabo de guerra
const LADOS = ['#2f5d8a', '#c2521c'], NOMES = ['Azul', 'Laranja']
const ladoDe = (f, j) => { const n = f.time.indexOf(j); return (n < 0 ? j : n) % 2 } // quem chega no meio entra pelo número do lugar
const times = (f, jog) => [0, 1].map((t) => jog.filter((j) => ladoDe(f, j) === t))
const media = (l, v) => (l.length ? l.reduce((s, j) => s + v(j), 0) / l.length : 0)
const FORCA = 22 // vantagem, em toques por pessoa, pra levar a corda toda
const gente = (x, d, n, q) => Array.from({ length: Math.min(4, n) }, (_, k) => `<g transform="translate(${x + d * k * -27} 0) scale(${d} 1)" style="--peca:${LADOS[q]}"><circle cx="0" cy="26" r="9"/><path d="M0 36L-9 62M-9 62L6 86M-9 62L-20 86M-1 42L22 47M-1 44L18 53"/></g>`).join('')
const corda = (t) => `<div class="arena"><svg viewBox="0 0 360 120"><path class="chao" d="M0 88h360"/><path class="meio" d="M180 70v26"/><g class="corda-anda"><path class="fio" d="M66 50H294"/><path class="lenco" d="M174 44h12v24l-6-6-6 6z"/>${gente(122, 1, t[0].length, 0)}${gente(238, -1, t[1].length, 1)}</g></svg></div>`
const anda = (main, d) => main.querySelector('.arena')?.style.setProperty('--anda', `${Math.max(-1, Math.min(1, d / FORCA)) * 38}px`)
const ladosHtml = (c, t) => `<div class="g-times">${t.map((l, q) => `<p style="--j:${LADOS[q]}"><b>${NOMES[q]}</b><span>${l.map((j) => caraDe(c, j)).join('')}</span></p>`).join('')}</div>`
const INICIO = 3.4
const puxa = {
  dur: 13.5, cheio: 'mesa', semTique: true, semRelogio: true,
  html(c) {
    const meu = ladoDe(c.f, c.eu)
    c.rasc.t ??= c.minha?.t || 0
    return `<section class="tela puxa">${ladosHtml(c, times(c.f, c.jog))}${corda(times(c.f, c.jog))}<p class="grito" data-grito>Você é do time ${NOMES[meu]}</p><button class="puxador" data-mudo data-rapido style="background:${LADOS[meu]}" disabled><span>Espera</span></button><p class="dica-teclado">Clique ou use a barra de espaço</p></section>`
  },
  pinta(c, main) {
    const r = c.rasc, ja = c.passou > INICIO && c.resta > 0.4, b = main.querySelector('.puxador'), g = main.querySelector('[data-grito]')
    if (!b) return
    if (ja !== !!r.ja) { r.ja = ja; b.disabled = !ja; b.firstElementChild.textContent = ja ? 'Puxa!' : 'Solta'; g.textContent = ja ? 'Já!' : 'Acabou'; som(ja ? 'vai' : 'passa'); if (ja) navigator.vibrate?.(50) }
    if (r.t !== (c.minha?.t || 0) && (performance.now() - (r.em || 0) > Math.max(600, c.ritmo * 1.5) || c.resta < 0.5)) { r.em = performance.now(); c.gravar({ t: r.t }) }
    const t = times(c.f, c.jog), v = (j) => (j === c.eu ? r.t : c.resp[j]?.t || 0)
    anda(main, media(t[1], v) - media(t[0], v))
  },
  rapido(c, el) { const r = c.rasc; if (!r.ja || el.disabled) return; r.t++; som('toque'); if (!calmo()) el.animate([{ transform: 'scale(.93)' }, { transform: 'none' }], 110) },
  tecla(c, ev) { if (ev.code !== 'Space') return false; const b = c.app.querySelector('.puxador'); if (b && !ev.repeat) puxa.rapido(c, b); return true },
  resultado(f, i, st) {
    const v = (j) => st.resp[i]?.[j]?.t || 0, t = times(f, st.jog), [a, b] = t.map((l) => media(l, v)), venceu = Math.abs(a - b) < 0.01 ? null : a > b ? 0 : 1
    const topo = Math.max(0, ...st.jog.map(v))
    return { v, t, venceu, dif: b - a, topo }
  },
  pontos(f, i, st) { const { v, t, venceu, topo } = puxa.resultado(f, i, st); return Object.fromEntries(st.jog.map((j) => [j, (venceu != null && t[venceu].includes(j) ? 2 : 0) + (topo && v(j) === topo ? 1 : 0)])) },
  revela(c) {
    const { v, t, venceu, topo } = puxa.resultado(c.f, c.i, c.st), p = puxa.pontos(c.f, c.i, c.st), l = [...c.jog].sort((a, b) => p[b] - p[a] || v(b) - v(a))
    return `<h1 class="pergunta menor">${venceu == null ? 'A corda nem saiu do lugar.' : `Time <em style="color:${LADOS[venceu]}">${NOMES[venceu]}</em> levou a corda.`}</h1>${corda(t)}${linhas(c, l.map((j) => ({ j, pts: p[j], texto: `${plural(v(j), 'toque', 'toques')}${topo && v(j) === topo ? ', o mais rápido' : ''}` })))}`
  },
  revelou(c, main) { anda(main, puxa.resultado(c.f, c.i, c.st).dif) },
}

export const rapidos = { stop, parou, corrige, lista, corta, reflexo, anagrama, cores, genius, puxa }
