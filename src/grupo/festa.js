// Jogos de turma: Desenha aí, Só emoji, Mesma palavra, Quem do grupo, Isso ou aquilo, Duas verdades e Impostor.
import { som } from '../som.js'
import { mesma, normalizar, parecida } from '../jogos.js'
import { pintar, CORES } from '../novos.js'
import { soEmoji } from '../mais.js'
import { porOrdem, cor, esc, linhas, caraDe, campo, treme, faixa, guardado, seg, plural, igualTexto, esperando, juntos } from './base.js'

const agoraMs = (c) => Math.max(0, Math.round(c.agora() - c.desde))
const zero = (st) => Object.fromEntries(st.jog.map((j) => [j, 0]))
const sumiu = (st, j) => !st.membros[j] || st.membros[j].saiu

// ------------------------------------------------------------ adivinhar: serve pro desenho e pro emoji
const acertaram = (jog, a, dono) => jog.filter((j) => j !== dono && a[j]?.ok).sort((x, y) => a[x].ms - a[y].ms)
function pontosAdivinha(f, i, st) {
  const a = st.resp[i] || {}, o = acertaram(st.jog, a, f.j), p = { ...zero(st), ...porOrdem(o, (j) => a[j].ms, [5, 4, 3, 2], 1) }
  if (o.length && f.j in p) p[f.j] = Math.min(5, o.length + 1) // quem fez a pista ganha com os acertos
  return p
}
// o que todo mundo vê passando: quem acertou e o que os outros chutaram
function conversa(c, main) {
  const el = main.querySelector('[data-chutes]')
  if (!el) return
  const l = c.jog.filter((j) => j !== c.f.j).flatMap((j) => { const r = c.resp[j]; return [...(r?.chutes || []).slice(-3).map((t) => `<span style="--j:${cor(j)}">${caraDe(c, j)}${esc(t)}</span>`), ...(r?.ok ? [`<span class="ok" style="--j:${cor(j)}">${caraDe(c, j)}acertou!</span>`] : [])] }).join('')
  if (el.dataset.h === l) return
  const sons = c.jog.filter((j) => c.resp[j]?.ok && j !== c.eu).length
  if (sons > Number(el.dataset.ok || 0)) som('entrou')
  el.dataset.ok = sons; el.dataset.h = l; el.innerHTML = l; el.scrollTop = el.scrollHeight
}
function chuta(c, t, form, certa) {
  const inp = form.querySelector('input'), antes = c.minha?.chutes || []
  inp.value = ''; inp.focus({ preventScroll: true })
  if (!t || c.minha?.ok || c.eu === c.f.j || antes.some((x) => igualTexto(x, t))) return
  if (parecida(t, certa)) { som('certo'); navigator.vibrate?.(40); return c.gravar({ chutes: antes, ok: true, ms: agoraMs(c) }) }
  som('erro'); treme(inp); c.gravar({ chutes: [...antes, t] })
}
const todosAcharam = (c) => { const l = c.quem.filter((j) => c.jog.includes(j) && j !== c.f.j); return l.length > 0 && l.every((j) => c.resp[j]?.ok) }
const mascara = (w, abre) => [...w].map((x, n) => (/\s/.test(x) ? '\u2003' : /[\p{L}\d]/u.test(x) ? (abre && n === 0 ? x.toUpperCase() : '_') : x)).join(' ')
const pintaMascara = (c, main, w) => { const el = main.querySelector('.mascara'), t = mascara(w, c.passou > c.f.dur / 2); if (el && el.textContent !== t) el.textContent = t }
const placarAdivinha = (c, p) => linhas(c, [...c.jog].sort((a, b) => p[b] - p[a]).map((j) => ({ j, pts: p[j], texto: j === c.f.j ? '' : c.resp[j]?.ok ? `acertou em ${seg(c.resp[j].ms)}` : 'não achou' })))

// ---------- Desenha aí
const palavra = (c) => c.f.w[c.resp[c.f.j]?.k || 0]
const somaPontos = (ts) => ts.reduce((s, t) => s + t.p.length, 0)
function desenhoDe(c) { // o mais completo que este aparelho conhece
  const r = c.rasc, b = c.lerDesenho()
  if (!b) return r.ts || []
  if (!r.ts || b.ep > r.ep || (b.ep === r.ep && somaPontos(b.ts) > somaPontos(r.ts))) { r.ts = structuredClone(b.ts); r.ep = b.ep; r.v = (r.v || 0) + 1 }
  return r.ts
}
const quadro = '<canvas class="quadro" width="800" height="800"></canvas>'
const desenho = {
  dur: 80, assiste: true, pausa: 900,
  html(c) {
    if (c.eu === c.f.j) return `<section class="tela desenho">${faixa('Sua vez de desenhar')}
      <h1 class="pergunta menor g-palavra"><em>${esc(palavra(c))}</em><button class="link" data-acao="outra">Outra palavra</button></h1>
      <div class="folha">${quadro}</div>
      <div class="ferramentas">${CORES.map((x, k) => `<button class="tinta ${(c.rasc.cor || 0) === k ? 'on' : ''}" style="--c:${x}" data-acao="tinta" data-k="${k}" aria-label="Cor ${k + 1}"></button>`).join('')}<button class="link" data-acao="desfazer">Desfazer</button><button class="link" data-acao="limpar">Limpar</button></div>
      <p class="g-chutes" data-chutes></p></section>`
    const topo = `<p class="faixa g-quem">${caraDe(c, c.f.j)}<b style="color:${cor(c.f.j)}">${c.nome(c.f.j)}</b><span>está desenhando</span></p>`
    return `<section class="tela desenho">${topo}<div class="folha">${quadro}</div>
      <p class="mascara">${c.minha?.ok ? `<em>${esc(palavra(c))}</em>` : ''}</p><p class="g-chutes" data-chutes></p>${c.minha?.ok || c.espectador ? `<div class="pe g-fim">${c.minha?.ok ? esperando('Você acertou! Esperando o resto') : ''}</div>` : campo('chute', 'O que é?', 'Chutar', 'maxlength="30" spellcheck="false"')}</section>`
  },
  chave: (c) => `${c.minha?.ok ? 'ok' : ''}${c.eu === c.f.j ? c.resp[c.f.j]?.k || 0 : ''}`,
  depois(c, main) {
    const cv = main.querySelector('.quadro'), r = c.rasc
    desenhoDe(c); r.ts ||= []; r.ep ||= 1
    r.cv = cv; pintar(cv, r.ts); r.pintado = r.v
    if (c.eu === c.f.j) { r.foi ||= { ep: r.ep, n: r.ts.length, p: r.ts.at(-1)?.p.length || 0 }; ligarCaneta(c, cv) }
  },
  pinta(c, main) {
    const r = c.rasc
    if (c.eu === c.f.j) {
      const b = main.querySelector('[data-acao=outra]'); if (b) b.hidden = (r.ts?.length || 0) > 0 || (c.resp[c.eu]?.k || 0) >= 2
      guardarDesenho(c)
    } else {
      desenhoDe(c)
      if (r.cv?.isConnected && r.pintado !== r.v) { r.pintado = r.v; pintar(r.cv, r.ts) }
      if (!c.minha?.ok) pintaMascara(c, main, palavra(c))
      if (r.buraco && performance.now() - (r.pediu || 0) > 1600) { r.pediu = performance.now(); r.buraco = false; c.buscarDesenho() }
    }
    conversa(c, main)
  },
  toque(c, el) {
    const r = c.rasc, a = el.dataset.acao
    if (c.eu !== c.f.j) return
    if (a === 'tinta') { r.cor = Number(el.dataset.k); c.app.querySelectorAll('.tinta').forEach((b, k) => b.classList.toggle('on', k === r.cor)) }
    if (a === 'outra') c.gravar({ k: Math.min(2, (c.minha?.k || 0) + 1) })
    if (a === 'desfazer' || a === 'limpar') { if (!r.ts.length) return; r.ts = a === 'limpar' ? [] : r.ts.slice(0, -1); r.ep++; r.v = (r.v || 0) + 1; pintar(r.cv, r.ts) }
  },
  envio(c, t, form) { chuta(c, t, form, palavra(c)) },
  // pedaço novo do desenho, direto de quem desenha: { i, ep, n: traço, p: a partir de qual ponto, ts }
  chegou(c, ev, m) {
    const r = c.rasc
    if (ev !== 'traco' || m.i !== c.i || c.eu === c.f.j) return
    if (!r.ts || m.ep > r.ep) { if (m.n || m.p) { r.buraco = true; return } r.ts = []; r.ep = m.ep }
    if (m.ep < r.ep) return
    m.ts.forEach((t, k) => {
      const n = m.n + k, de = k ? 0 : m.p, ja = r.ts[n]
      if (n > r.ts.length || (ja ? ja.p.length : 0) < de) { r.buraco = true; return }
      r.ts[n] = { c: t.c, p: [...(ja ? ja.p.slice(0, de) : []), ...t.p] }
    })
    r.v = (r.v || 0) + 1
    if (r.cv?.isConnected) { r.pintado = r.v; pintar(r.cv, r.ts) }
  },
  ultima(c) { if (c.eu === c.f.j) guardarDesenho(c, true) },
  completo: (c, j) => !!c.resp[j]?.ok,
  acabou: (c) => todosAcharam(c) || (c.ausente(c.f.j) && c.passou > 4),
  pula: (f, st) => sumiu(st, f.j),
  pontos: pontosAdivinha,
  revela(c) {
    const o = acertaram(c.jog, c.resp, c.f.j)
    return `<h1 class="pergunta menor">Era <em>${esc(palavra(c))}</em>. ${o.length ? '' : 'Ninguém acertou.'}</h1><div class="g-obra">${quadro}${placarAdivinha(c, pontosAdivinha(c.f, c.i, c.st))}</div>`
  },
  revelou(c, main) { const cv = main.querySelector('.quadro'); if (cv) pintar(cv, desenhoDe(c)) },
}
function ligarCaneta(c, cv) {
  const r = c.rasc, lugar = (ev) => { const q = cv.getBoundingClientRect(); return [ev.clientX - q.left, ev.clientY - q.top].map((v, k) => Math.round(Math.max(0, Math.min(1, v / (k ? q.height : q.width))) * 1000)) }
  let dedo = null
  cv.addEventListener('pointerdown', (ev) => { if (dedo != null || ev.button) return; ev.preventDefault(); dedo = ev.pointerId; try { cv.setPointerCapture(dedo) } catch {} r.ts.push({ c: r.cor || 0, p: lugar(ev) }); pintar(cv, r.ts) })
  cv.addEventListener('pointermove', (ev) => {
    if (ev.pointerId !== dedo) return
    const t = r.ts.at(-1)
    if (!t) return
    for (const e of ev.getCoalescedEvents?.().length ? ev.getCoalescedEvents() : [ev]) { const [x, y] = lugar(e), [u, v] = t.p.slice(-2); if (Math.hypot(x - u, y - v) > 5) t.p.push(x, y) }
    pintar(cv, r.ts)
  })
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(t, (ev) => { if (ev.pointerId === dedo) dedo = null })
}
function guardarDesenho(c, ja) {
  const r = c.rasc, agora = performance.now(), chave = `${r.ep}:${somaPontos(r.ts || [])}`
  if (!r.ts || !r.foi) return
  const atual = `${r.foi.ep}:${r.foi.n}:${r.foi.p}`, n = Math.max(0, r.ts.length - 1), p = r.ts[n]?.p.length || 0
  if (agora - (r.mandou || 0) > Math.max(160, c.ritmo) && atual !== `${r.ep}:${n}:${p}`) {
    r.mandou = agora
    const de = r.foi.ep === r.ep ? r.foi : { n: 0, p: 0 }
    c.transmitir('traco', { i: c.i, ep: r.ep, n: de.n, p: de.p, ts: r.ts.slice(de.n).map((t, k) => ({ c: t.c, p: k ? t.p : t.p.slice(de.p) })) })
    r.foi = { ep: r.ep, n, p }
  }
  // inteiro no banco de vez em quando, pra quem chegou agora ou perdeu um pedaço
  if (chave !== r.salvo && (ja || agora - (r.salvou || 0) > 3000)) { r.salvo = chave; r.salvou = agora; c.guardarDesenho({ ep: r.ep, ts: r.ts }) }
}

// ---------- Só emoji
const PALETA = [...'😀😂😍😎😭😡😱😴🤢🤔👻💀👑👶👦👧👨👩👴👵👮👰💪👀👂👃👄🦵🦶🧠❤💔💋💍🐶🐱🦁🐵🐸🐟🦈🐘🐭🐔🐍🦖🕷🐝🌹🌳🌵🍎🍌🍕🍔🍟🍫🎂☕🍺🍷⚽🏊🏃💃🎸🎤🎬🎮🎁🚗🚌✈🚀🚢⛵🏠🏥🏫🏖⛰🌋🌊☀🌙⭐⚡🔥❄🌈☔⏰📱💻📷💰💣🔪🔑🚪🛏🚿🚽👗👠🎩👓✅❌➕➡⬆⬇❓❗']
const emoji = {
  dur: 75,
  chave: (c) => (c.minha ? 'ok' : ''),
  html(c) {
    const t = c.f.t[c.eu]
    if (c.minha || !t) return guardado(c.minha?.e ? `<span class="emojis">${esc(c.minha.e)}</span>` : 'Ficou sem pista dessa vez.')
    return `<section class="tela">${faixa('Explique só com emoji', 'Ninguém viu o seu tema.')}<h1 class="pergunta"><em>${esc(t)}</em></h1><div class="g-paleta">${PALETA.map((e) => `<button type="button" data-acao="poe" data-e="${e}">${e}</button>`).join('')}</div><p class="erro dica"></p>${campo('emoji', 'Seus emojis', 'Mandar', `maxlength="60" value="${esc(c.rasc.t || '')}"`)}</section>`
  },
  toque(c, el) { if (el.dataset.acao !== 'poe') return; const inp = c.app.querySelector('form input'); if (inp.value.length < 56) { inp.value += el.dataset.e; c.rasc.t = inp.value; som('toque') } },
  digitou(c, inp) { c.rasc.t = inp.value },
  envio(c, t, form) {
    if (!t) return
    if (!soEmoji(t)) { som('erro'); treme(form.querySelector('input')); c.app.querySelector('.dica').textContent = 'Só emoji. Tire as letras e os números.'; return }
    som('marca'); c.gravar({ e: t })
  },
  ultima(c) { if (!c.minha) c.gravar({ e: soEmoji(c.rasc.t) ? c.rasc.t.trim() : '' }) },
  completo: (c, j) => !!c.resp[j] || !c.f.t[j],
}
const pista = (c) => c.st.resp[c.f.esc]?.[c.f.j]?.e || ''
const adivinha = {
  dur: 35, pausa: 700, assiste: true,
  chave: (c) => (c.minha?.ok ? 'ok' : ''),
  html(c) {
    const meu = c.eu === c.f.j
    return `<section class="tela g-adivinha"><p class="faixa g-quem">${caraDe(c, c.f.j)}<b style="color:${cor(c.f.j)}">${meu ? 'Seus emojis' : c.nome(c.f.j)}</b><span>${meu ? 'A turma está tentando.' : 'O que é isso?'}</span></p>
      <p class="emojis">${esc(pista(c))}</p><p class="mascara">${meu || c.minha?.ok ? `<em>${esc(c.f.w)}</em>` : ''}</p><p class="g-chutes" data-chutes></p>${meu || c.minha?.ok || c.espectador ? `<div class="pe">${c.espectador ? '' : esperando(meu ? 'Torça pra alguém acertar' : 'Você acertou! Esperando o resto')}</div>` : campo('chute', 'O que é?', 'Chutar', 'maxlength="40" spellcheck="false"')}</section>`
  },
  pinta(c, main) { if (c.eu !== c.f.j && !c.minha?.ok) pintaMascara(c, main, c.f.w); conversa(c, main) },
  envio(c, t, form) { chuta(c, t, form, c.f.w) },
  completo: (c, j) => !!c.resp[j]?.ok,
  acabou: todosAcharam,
  pula: (f, st) => !st.resp[f.esc]?.[f.j]?.e,
  pontos: pontosAdivinha,
  revela: (c) => `<h1 class="pergunta">Era <em>${esc(c.f.w)}</em>.</h1><p class="emojis menor">${esc(pista(c))}</p>${placarAdivinha(c, pontosAdivinha(c.f, c.i, c.st))}`,
}

// ---------- Mesma palavra
const iguais = (jog, a, j) => (a[j]?.t ? jog.filter((o) => o !== j && a[o]?.t && mesma(a[o].t, a[j].t)).length : 0)
const sintonia = {
  dur: 25,
  chave: (c) => (c.minha ? 'ok' : ''),
  html: (c) => (c.minha ? guardado(c.minha.t ? `Você escreveu <em>${esc(c.minha.t)}</em>.` : 'Passou.') : `<section class="tela">${faixa('O que os outros escreveriam?')}<h1 class="pergunta">${esc(c.f.t)}</h1>${campo('palavra', 'Uma palavra', 'Mandar', 'maxlength="24" spellcheck="false"')}</section>`),
  digitou(c, inp) { c.rasc.t = inp.value },
  envio(c, t) { if (!t || c.minha) return; som('marca'); c.gravar({ t }) },
  ultima(c) { if (!c.minha) c.gravar({ t: (c.rasc.t || '').trim() }) },
  completo: (c, j) => !!c.resp[j],
  pontos: (f, i, st) => Object.fromEntries(st.jog.map((j) => [j, iguais(st.jog, st.resp[i] || {}, j)])),
  revela(c) {
    const grupos = []
    for (const j of c.jog) { const t = c.resp[j]?.t; if (!t) continue; const g = grupos.find((x) => mesma(x.t, t)); if (g) g.js.push(j); else grupos.push({ t, js: [j] }) }
    grupos.sort((a, b) => b.js.length - a.js.length)
    const nada = c.jog.filter((j) => !c.resp[j]?.t)
    return `<p class="contexto">${esc(c.f.t)}</p><h1 class="pergunta">${!grupos.length || grupos[0].js.length < 2 ? 'Cada um pensou uma coisa.' : grupos.length === 1 && !nada.length ? 'Todo mundo igual!' : `${plural(grupos[0].js.length, 'pessoa', 'pessoas')} com a mesma cabeça.`}</h1><ul class="g-grupos">${grupos.map((g) => `<li class="${g.js.length > 1 ? 'bateu' : ''}"><b>${esc(g.t)}</b><span>${g.js.map((j) => `${caraDe(c, j)}`).join('')}</span><i>${g.js.length > 1 ? `+${g.js.length - 1}` : '0'}</i></li>`).join('')}</ul>${nada.length ? `<p class="contexto">Sem resposta: ${nada.map(c.nome).join(', ')}</p>` : ''}`
  },
}

// ---------- votar em alguém (Quem do grupo e Impostor)
const contar = (jog, a) => { const n = {}; for (const j of jog) { const v = a[j]?.v; if (v != null) n[v] = (n[v] || 0) + 1 } return n }
const opcoesGente = (c, fora, sub = () => '') => `<ul class="g-votar">${c.jog.filter((j) => !fora?.includes(j) && !sumiu(c.st, j)).map((j) => `<li><button type="button" class="${c.minha?.v === j ? 'on' : ''}" data-acao="voto" data-v="${j}" style="--j:${cor(j)}" ${c.espectador ? 'disabled' : ''}>${caraDe(c, j)}<b>${c.nome(j)}${sub(j)}</b></button></li>`).join('')}</ul>`
const urnas = (c, n, marca) => `<ul class="g-urnas">${[...c.jog].filter((j) => n[j]).sort((a, b) => n[b] - n[a]).map((j) => `<li class="${marca(j) ? 'topo' : ''}" style="--j:${cor(j)}">${caraDe(c, j)}<b>${c.nome(j)}</b><span>${c.jog.filter((x) => c.resp[x]?.v === j).map((x) => caraDe(c, x)).join('')}</span></li>`).join('')}</ul>`
const votou = { // dá pra trocar o voto até todo mundo votar
  toque(c, el) { if (el.dataset.acao !== 'voto') return; const v = Number(el.dataset.v); if (c.minha?.v === v) return; som('marca'); c.gravar({ v }) },
  completo: (c, j) => c.resp[j]?.v != null,
  chave: (c) => `|${c.minha?.v ?? ''}${Object.values(c.st.membros).map((m) => +!!m.saiu).join('')}`,
  pausa: 1100,
}
const quem = {
  ...votou, dur: 25,
  html: (c) => `<section class="tela">${faixa('Quem do grupo')}<h1 class="pergunta">${esc(c.f.t)}</h1>${opcoesGente(c)}</section>`,
  tops(jog, a) { const n = contar(jog, a), m = Math.max(0, ...Object.values(n)); return m ? Object.keys(n).filter((j) => n[j] === m).map(Number) : [] },
  pontos(f, i, st) { const a = st.resp[i] || {}, t = quem.tops(st.jog, a), n = contar(st.jog, a), vale = t.length && n[t[0]] > 1; return Object.fromEntries(st.jog.map((j) => [j, vale && t.includes(a[j]?.v) ? 1 : 0])) },
  revela(c) {
    const t = quem.tops(c.jog, c.resp), n = contar(c.jog, c.resp)
    return `<p class="contexto">Quem do grupo ${esc(c.f.t)}</p><h1 class="pergunta">${!t.length ? 'Ninguém votou.' : n[t[0]] < 2 ? 'Cada um foi pra um lado.' : t.length > 1 ? `Deu empate: ${juntos(t.map(c.nome))}.` : `<em style="color:${cor(t[0])}">${c.nome(t[0])}</em>, sem dúvida.`}</h1>${urnas(c, n, (j) => t.includes(j) && n[j] > 1)}`
  },
}

// ---------- Isso ou aquilo
const lados = (jog, a) => [0, 1].map((k) => jog.filter((j) => a[j]?.v === k))
const dilema = {
  ...votou, dur: 20,
  html: (c) => `<section class="tela"><p class="faixa"><b>O que você prefere?</b></p><div class="duelo">${c.f.op.map((t, k) => `<button type="button" class="opcao grande ${c.minha?.v === k ? 'on' : ''}" data-acao="voto" data-v="${k}">${esc(t)}</button>`).join('<span class="ou">ou</span>')}</div></section>`,
  chave: (c) => `|${c.minha?.v ?? ''}`,
  pontos(f, i, st) { const l = lados(st.jog, st.resp[i] || {}), m = l[0].length === l[1].length ? null : l[0].length > l[1].length ? 0 : 1; return Object.fromEntries(st.jog.map((j) => [j, m != null && l[m].includes(j) ? 1 : 0])) },
  revela(c) {
    const l = lados(c.jog, c.resp), m = l[0].length === l[1].length ? null : l[0].length > l[1].length ? 0 : 1, so = m != null && l[1 - m].length === 1 ? l[1 - m][0] : null
    return `<h1 class="pergunta menor">${m == null ? 'A turma rachou no meio.' : !l[1 - m].length ? 'Todo mundo junto.' : so != null ? `${c.nome(so)} contra todos.` : 'A maioria decidiu.'}</h1><div class="g-lados">${c.f.op.map((t, k) => `<div class="${m === k ? 'ganhou' : ''}"><b>${esc(t)}</b><span>${l[k].map((j) => caraDe(c, j)).join('') || '<em>ninguém</em>'}</span></div>`).join('')}</div>`
  },
}

// ---------- Duas verdades e uma mentira
const fatos = {
  dur: 110,
  chave: (c) => (c.minha ? 'ok' : ''),
  html(c) {
    if (c.minha) return guardado('Guardado.')
    const r = (c.rasc.p ||= ['', '', ''])
    return `<section class="tela campos">${faixa('Duas verdades e uma mentira')}<h1 class="pergunta menor">Conte sobre ${esc(c.f.t)}</h1><form data-envio="fatos" autocomplete="off">${['Uma verdade', 'Outra verdade', 'A mentira'].map((t, k) => `<label class="${k === 2 ? 'falsa' : ''}">${t}<input data-k="${k}" maxlength="90" value="${esc(r[k])}" enterkeyhint="${k < 2 ? 'next' : 'done'}"></label>`).join('')}<button class="btn largo">Guardar as três</button></form></section>`
  },
  digitou(c, inp) { if (inp.dataset.k != null && c.rasc.p) c.rasc.p[inp.dataset.k] = inp.value },
  envio(c, _, form) { const vazio = [...form.querySelectorAll('input')].find((x) => !x.value.trim()); if (vazio) { vazio.focus(); return treme(vazio) } som('marca'); c.gravar({ p: c.rasc.p.map((x) => x.trim()) }) },
  ultima(c) { if (!c.minha) c.gravar({ p: (c.rasc.p || []).map((x) => x.trim()) }) },
  completo: (c, j) => !!c.resp[j],
}
const historias = (c) => c.st.resp[c.f.esc]?.[c.f.j]?.p || []
const achafalso = {
  ...votou, dur: 30, assiste: true, chave: (c) => `|${c.minha?.v ?? ''}`,
  html(c) {
    const t = historias(c), meu = c.eu === c.f.j
    return `<section class="tela"><p class="faixa g-quem">${caraDe(c, c.f.j)}<b style="color:${cor(c.f.j)}">${meu ? 'Suas histórias' : c.nome(c.f.j)}</b><span>${meu ? 'Faça cara de paisagem.' : 'Qual destas é mentira?'}</span></p><ol class="opcoes">${c.f.ordem.map((k, n) => `<li><button type="button" class="opcao ${c.minha?.v === k ? 'on' : ''}" data-acao="voto" data-v="${k}" ${meu || c.espectador ? 'disabled' : ''}><span class="letra">${'abc'[n]}</span>${esc(t[k])}</button></li>`).join('')}</ol></section>`
  },
  completo: (c, j) => j === c.f.j || c.resp[j]?.v != null,
  pula: (f, st) => { const p = st.resp[f.esc]?.[f.j]?.p; return !p || p.length < 3 || p.some((x) => !x) },
  pontos(f, i, st) { const a = st.resp[i] || {}, p = zero(st); for (const j of st.jog) if (j !== f.j && a[j]?.v != null) { if (a[j].v === 2) p[j] += 2; else if (f.j in p) p[f.j]++ } return p },
  revela(c) {
    const t = historias(c), pegos = c.jog.filter((j) => j !== c.f.j && c.resp[j]?.v != null), caiu = pegos.filter((j) => c.resp[j].v !== 2)
    return `<h1 class="pergunta menor">${!pegos.length ? 'Ninguém respondeu.' : !caiu.length ? `Ninguém caiu na de ${c.nome(c.f.j)}.` : `${c.nome(c.f.j)} enganou ${plural(caiu.length, 'pessoa', 'pessoas')}.`}</h1><ul class="g-grupos historias">${c.f.ordem.map((k) => `<li class="${k === 2 ? 'bateu' : ''}"><b>${esc(t[k])}</b><small>${k === 2 ? 'Mentira' : 'Verdade'}</small><span>${pegos.filter((j) => c.resp[j].v === k).map((j) => caraDe(c, j)).join('')}</span></li>`).join('')}</ul>`
  },
}

// ---------- Impostor
const cartao = (c) => { const eu = c.eu === c.f.quem; return `<div class="g-segredo ${eu ? 'impostor' : ''}"><small>${eu ? `Tema: ${esc(c.f.cat)}` : `A palavra (${esc(c.f.cat)})`}</small><b>${eu ? 'Você é o impostor' : esc(c.f.w)}</b></div>` }
const ditas = (c, ids) => ids.map((n) => ({ j: c.fases[n].j, t: c.st.resp[n]?.[c.fases[n].j]?.t })).filter((x) => x.t !== undefined)
const listaDicas = (c, ids) => `<ol class="g-dicas">${ditas(c, ids).map(({ j, t }) => `<li style="--j:${cor(j)}">${caraDe(c, j)}<b>${c.nome(j)}</b><span>${esc(t) || '<em>nada a tempo</em>'}</span></li>`).join('')}</ol>`
const semImpostor = (f, st) => sumiu(st, f.quem)
const papel = {
  dur: 15,
  chave: (c) => `|${+!!c.minha}`,
  html: (c) => `<section class="tela">${faixa('Só você está vendo', c.eu === c.f.quem ? 'Finja que sabe a palavra.' : 'Não entregue a palavra.')}${cartao(c)}<div class="pe"><button class="btn largo" data-acao="vi" ${c.minha ? 'disabled' : ''}>${c.minha ? 'Esperando a turma' : 'Entendi'}</button></div></section>`,
  toque(c, el) { if (el.dataset.acao === 'vi') { som('marca'); c.gravar({ ok: true }) } },
  completo: (c, j) => !!c.resp[j], pula: semImpostor,
}
const dica = {
  dur: 35, assiste: true, pausa: 1500,
  chave: (c) => (c.resp[c.f.j] ? 'ok' : ''),
  html(c) {
    const minha = c.eu === c.f.j, t = c.resp[c.f.j]?.t
    return `<section class="tela">${c.espectador ? '' : cartao(c)}${listaDicas(c, c.f.dicas)}
      <p class="faixa g-quem">${caraDe(c, c.f.j)}<b style="color:${cor(c.f.j)}">${minha ? 'Sua vez' : c.nome(c.f.j)}</b><span>${t != null ? '' : minha ? 'Dê uma pista curta.' : 'está pensando na pista'}</span></p>${t != null ? `<p class="g-falou" style="--j:${cor(c.f.j)}">${esc(t) || 'Passou.'}</p>` : ''}
      ${minha && t == null ? campo('pista', 'Sua pista', 'Falar', 'maxlength="30"') : ''}</section>`
  },
  digitou(c, inp) { c.rasc.t = inp.value },
  envio(c, t, form) {
    if (!t || c.eu !== c.f.j || c.minha) return
    if (c.eu !== c.f.quem && normalizar(t).includes(normalizar(c.f.w))) { som('erro'); c.mostra('Assim você entrega a palavra.'); return treme(form.querySelector('input')) }
    som('marca'); c.gravar({ t })
  },
  ultima(c) { if (c.eu === c.f.j && !c.minha) { const t = (c.rasc.t || '').trim(); c.gravar({ t: c.eu !== c.f.quem && normalizar(t).includes(normalizar(c.f.w)) ? '' : t }) } },
  completo: (c, j) => j === c.f.j && !!c.resp[j],
  acabou: (c) => !!c.resp[c.f.j] || (c.ausente(c.f.j) && c.passou > 4),
  vez: (c) => c.f.j,
  pula: (f, st) => semImpostor(f, st) || sumiu(st, f.j),
}
const acusa = {
  ...votou, dur: 50,
  html: (c) => `<section class="tela">${faixa('Quem é o impostor?', c.eu === c.f.quem ? 'Disfarce e vote em alguém.' : '')}${opcoesGente(c, [c.eu], (j) => `<small>${ditas(c, c.f.dicas).filter((x) => x.j === j).map((x) => esc(x.t) || '(nada a tempo)').join('<br>')}</small>`)}</section>`,
  pula: semImpostor,
}
// pego = o mais votado, sem empate
const pego = (f, st) => { const t = quem.tops(st.jog, st.resp[f.acusa] || {}); return t.length === 1 && t[0] === f.quem }
const ultima = {
  dur: 25, assiste: true, pausa: 300,
  html: (c) => (c.eu === c.f.quem
    ? `<section class="tela">${faixa('Pegaram você', 'Acerte a palavra e ainda leva ponto.')}<div class="g-segredo impostor"><small>Tema</small><b>${esc(c.f.cat)}</b></div>${listaDicas(c, c.fases[c.f.acusa].dicas)}${campo('palavra', 'Qual era a palavra?', 'Arriscar', 'maxlength="30"')}</section>`
    : `<section class="tela g-guardado"><p class="faixa g-quem">${caraDe(c, c.f.quem)}<b style="color:${cor(c.f.quem)}">${c.nome(c.f.quem)}</b></p><h1 class="pergunta">era o impostor!</h1><p class="contexto">Última chance: se acertar a palavra, ainda leva ponto.</p></section>`),
  envio(c, t) { if (!t || c.minha || c.eu !== c.f.quem) return; c.gravar({ t, ok: parecida(t, c.f.w) }) },
  completo: (c, j) => !!c.resp[j],
  acabou: (c) => !!c.resp[c.f.quem] || c.ausente(c.f.quem),
  pula: (f, st) => semImpostor(f, st) || !pego(f, st),
  pontos(f, i, st) {
    const p = zero(st), a = st.resp[f.acusa] || {}
    if (semImpostor(f, st)) return p
    const foi = pego(f, st), sabia = !!st.resp[i]?.[f.quem]?.ok
    for (const j of st.jog) if (j !== f.quem && a[j]?.v === f.quem) p[j] += foi && !sabia ? 2 : 1
    if (!foi) p[f.quem] += 4; else if (sabia) p[f.quem] += 2
    return p
  },
  revela(c) {
    const foi = pego(c.f, c.st), r = c.resp[c.f.quem], v = c.de(c.f.acusa), n = contar(v.jog, v.resp)
    if (semImpostor(c.f, c.st)) return `<h1 class="pergunta">O impostor saiu da sala.</h1><p class="contexto">A palavra era ${esc(c.f.w)}.</p>`
    return `<h1 class="pergunta"><em style="color:${cor(c.f.quem)}">${c.nome(c.f.quem)}</em> ${foi ? 'era o impostor.' : 'enganou a turma.'}</h1><p class="contexto">A palavra era <b>${esc(c.f.w)}</b>.${foi ? (r?.ok ? ' E o impostor acertou!' : r?.t ? ` O impostor chutou ${esc(r.t)}.` : '') : ''}</p>${urnas(v, n, (j) => j === c.f.quem)}${linhas(c, Object.entries(ultima.pontos(c.f, c.i, c.st)).map(([j, pts]) => ({ j: Number(j), pts })).sort((a, b) => b.pts - a.pts))}`
  },
}

export const festa = { desenho, emoji, adivinha, sintonia, quem, dilema, fatos, achafalso, papel, dica, acusa, ultima }
