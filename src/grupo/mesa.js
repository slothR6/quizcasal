// Jogos de vez com várias pessoas: Zerou, Memória e Pontinhos.
// Os lances são uma fila só, em ordem (ver motor.js). Todos os aparelhos refazem a partida a partir dela e ignoram
// o que não vale. Se a pessoa da vez demora ou saiu, qualquer aparelho pode pular: o lance { pula: n } só vale se
// ainda estiver no lance n, então dois pulos ao mesmo tempo contam como um.
import { som } from '../som.js'
import { sorteio } from '../subida-mapa.js'
import { baralho, mistura, serve, livre, NAIPES, COMPRA, PASSA, DUVIDA, PEGA, frente, simbolo, nomeCarta, ordem as ordemCarta } from '../zerou.js'
import { montaPares, montaPontinhos, tracosDoQuadrado, LADO, DEITADOS } from '../disputa.js'
import { aviso, avisar } from '../hud.js'
import { porOrdem, cor, linhas, caraDe, plural, calmo } from './base.js'

// refaz a partida: joga(j, m, t) devolve null se não vale, ou { fica, fim, passos }
function refaz(c, ini, joga) {
  const t = { n: 0, quem: c.f.ordem, k: 0, sentido: 1, fim: false, desde: c.desde, pulos: {}, ...ini }
  for (const l of c.lances) {
    if (t.fim) break
    const m = l.m, vez = t.quem[t.k]
    let r
    if (m?.pula !== undefined) { if (m.pula !== t.n) continue; r = joga(vez, null, t); t.pulos[vez] = (t.pulos[vez] || 0) + 1 } else { r = joga(l.j, m, t, l.j === vez); if (r && l.j === vez) t.pulos[vez] = 0 }
    if (!r) continue
    t.n++; t.ultimo = l
    if (r.fim) { t.fim = true; break }
    if (r.parado) continue // não mexeu na vez nem no relógio
    t.desde = l.em
    if (!r.fica) t.k = (((t.k + t.sentido * (r.passos || 1)) % t.quem.length) + t.quem.length) % t.quem.length
  }
  t.vez = t.fim ? null : t.quem[t.k]
  return t
}
const memos = new Map() // a mesma fila é refeita muitas vezes por segundo
function guarda(c, faz) {
  const u = c.lances.at(-1), chave = `${c.st.inicio.id}.${c.i}`, sinal = `${c.lances.length}.${u?.em}.${u?.j}.${JSON.stringify(u?.m)}.${c.desde}`, m = memos.get(chave)
  if (m?.sinal === sinal) return m.t
  const t = faz(); memos.set(chave, { sinal, t }); if (memos.size > 6) memos.delete(memos.keys().next().value)
  return t
}
// contexto mínimo pra contar pontos depois, fora da fase
const deFora = (f, i, st) => ({ f, i, st, lances: st.lances[i] || [], desde: st.quando?.[i] || 0 })

// quanto falta pra vez acabar, e o pulo de quem demorou ou saiu
function vigiaVez(c, t, limite) {
  if (t.fim || t.vez == null) return
  const passou = (c.agora() - t.desde) / 1000, r = c.rasc, m = c.st.membros[t.vez], some = !m || m.saiu
  const ate = some ? 1 : c.ausente(t.vez) ? (t.pulos[t.vez] ? 1.5 : 4) : t.vez === c.eu ? limite : limite + 2
  const fila = t.vez === c.eu ? 0 : Math.max(0, c.quem.filter((j) => j !== t.vez).sort((a, b) => a - b).indexOf(c.eu)) * 0.5
  if (passou < ate + fila || r.pulei === t.n || c.espectador) return
  r.pulei = t.n
  setTimeout(() => { if (r.pulei === t.n) r.pulei = null }, 4000) // se o pulo não pegou, tenta de novo
  c.mover({ pula: t.n })
}
const relogioDaVez = (limite, estado) => (c) => { const t = estado(c); return { dur: limite, resta: t.fim ? limite : Math.max(0, limite - (c.agora() - t.desde) / 1000) } }
// avisa quando a vez muda
function avisaVez(c, t, dica) {
  const r = c.rasc, sinal = `${t.vez}.${t.fim}`
  if (r.avisei === sinal) return
  r.avisei = sinal
  const minha = t.vez === c.eu
  avisar(t.fim ? '' : minha ? `<b>Sua vez</b>${(r.vezes = (r.vezes || 0) + 1) <= 2 && dica ? `<span>${dica}</span>` : ''}` : `<b>Vez de ${c.nome(t.vez)}</b>`, minha ? 'meu' : 'dele')
  if (minha && !t.fim) { som('passa'); navigator.vibrate?.(25) }
}

// ------------------------------------------------------------ Zerou
function regrasZerou(c) {
  const { f } = c, N = f.ordem.length, cartas = baralho(f.semente), monte = cartas.map((_, k) => k), mao = Object.fromEntries(f.ordem.map((j) => [j, []]))
  for (let n = 0; n < 7; n++) for (const j of f.ordem) mao[j].push(monte.shift())
  const descarte = monte.splice(monte.findIndex((k) => cartas[k].q !== 'mais4'), 1), abre = cartas[descarte[0]]
  let voltas = 0
  const tira = (j, n) => { let q = 0; for (let k = 0; k < n; k++) { if (!monte.length) monte.push(...mistura(descarte.splice(0, descarte.length - 1), sorteio(f.semente + ++voltas))); if (monte.length) { mao[j].push(monte.shift()); q++ } } return q }
  const ini = { mao, monte, descarte, cartas, topo: abre, cor: abre.n, pena: 0, blefe: false, de: null, falha: null, comprou: null, ult: null }
  // a carta que abre a mesa também vale
  if (abre.q === 'mais2') { tira(f.ordem[0], 2); ini.k = 1 } else if (abre.q === 'pula') ini.k = 1
  else if (abre.q === 'inverte') { ini.sentido = -1; ini.k = N > 2 ? 0 : 1 }
  const t = refaz(c, ini, (j, m, t, naVez) => {
    const seguinte = t.quem[(((t.k + t.sentido) % N) + N) % N]
    const compra = (pulou) => {
      t.falha = null
      if (t.pena) { const n = tira(j, t.pena); t.ult = { j, q: 'levou', n, pulou }; t.pena = 0; return {} }
      if (pulou && t.comprou != null) { t.comprou = null; t.ult = { j, q: 'pulou' }; return {} }
      t.ult = { j, q: pulou ? 'pulou' : 'comprou' }
      if (!tira(j, 1) || pulou) return {}
      const k = mao[j].at(-1)
      if (!serve(cartas[k], t, k)) return {}
      t.comprou = k
      return { fica: true }
    }
    if (m === null) return compra(true)
    if (m === PEGA) { if (t.falha == null || t.falha === j || !mao[j]) return null; const ele = t.falha; t.falha = null; tira(ele, 2); t.ult = { j, q: 'pegou', ele }; return { parado: true } }
    if (!naVez) return null
    if (m === DUVIDA) {
      if (!t.pena) return null
      t.pena = 0; t.falha = null
      if (t.blefe) { tira(t.de, 4); t.ult = { j, q: 'duvidou', certo: true, ele: t.de }; return { fica: true } }
      tira(j, 6); t.ult = { j, q: 'duvidou', certo: false }
      return {}
    }
    if (m === COMPRA) return t.comprou != null ? null : compra(false)
    if (m === PASSA) { if (t.comprou == null) return null; t.comprou = null; t.ult = { j, q: 'passou' }; return {} }
    const [k, corNova, avisou] = Array.isArray(m) ? m : [], i = mao[j].indexOf(k), x = cartas[k]
    if (i < 0 || !serve(x, t, k) || (livre(x) && !(corNova >= 0 && corNova < 4))) return null
    mao[j].splice(i, 1); descarte.push(k)
    t.blefe = x.q === 'mais4' && mao[j].some((y) => cartas[y].n >= 0 && cartas[y].n === t.cor); t.de = j
    t.topo = x; t.cor = livre(x) ? corNova : x.n; t.comprou = null; t.falha = null; t.ult = { j, q: x.q, k, ele: seguinte }
    if (!mao[j].length) return { fim: true }
    if (mao[j].length === 1) { if (avisou) t.ult.avisou = true; else t.falha = j }
    if (x.q === 'mais4') { t.pena = 4; return {} }
    if (x.q === 'mais2') { tira(seguinte, 2); return { passos: 2 } }
    if (x.q === 'pula') return { passos: 2 }
    if (x.q === 'inverte') { if (N === 2) return { passos: 2 }; t.sentido = -t.sentido; return {} }
    return {}
  })
  const falta = (j) => mao[j].reduce((s, k) => s + (cartas[k].q === 'num' ? cartas[k].v : livre(cartas[k]) ? 50 : 20), 0)
  t.falta = Object.fromEntries(f.ordem.map((j) => [j, falta(j)]))
  // quem ficou com menos cartas vem na frente; empatou, vale a soma delas
  t.nota = (j) => mao[j].length * 1000 + t.falta[j]
  t.lugar = [...f.ordem].sort((a, b) => t.nota(a) - t.nota(b))
  return t
}
const zerado = (c) => guarda(c, () => regrasZerou(c))
const VEZ_Z = 25
const zerou = {
  dur: 900, cheio: 'cena', semTique: false, assiste: true, pausa: 2200,
  html: (c) => `<section class="tela mesa m-zerou g-zerou"><div class="folha"><div class="tampo zerou"><div class="z-rivais"></div><div class="z-cartas"></div><button class="z-monte" data-acao="z" data-z="compra" aria-label="Comprar carta"></button><p class="z-pena" hidden></p><div class="z-botoes"></div><div class="z-cores" hidden><p>Qual cor?</p>${NAIPES.map((n, k) => `<button data-acao="z" data-z="cor" data-cor="${k}" style="--c:${n.cor};--z:${n.tinta}">${simbolo(k)}<b>${n.nome}</b></button>`).join('')}</div><p class="grito-mar z-grito"></p></div></div>${aviso}</section>`,
  pinta(c, main) { const t = zerado(c); vigiaVez(c, t, VEZ_Z); pintaZerou(c, main.querySelector('.zerou'), t) },
  relogio: relogioDaVez(VEZ_Z, zerado),
  vez: (c) => zerado(c).vez,
  acabou: (c) => zerado(c).fim,
  vale(c, j, m) { const t = zerado(c); return m?.pula === undefined && (m === PEGA ? t.falha != null && t.falha !== j : t.vez === j) },
  toque(c, el) {
    const t = zerado(c), z = el.dataset.z, r = c.rasc, caixa = el.closest('.zerou')
    const joga = (m) => { r.escolhe = null; r.avisou = false; navigator.vibrate?.(12); c.mover(m) }
    if (t.fim) return
    if (z === 'pega') return t.falha != null && t.falha !== c.eu && joga(PEGA)
    if (t.vez !== c.eu) return
    if (z === 'compra') return t.comprou == null && joga(COMPRA)
    if (z === 'passa') return joga(PASSA)
    if (z === 'duvida') return joga(DUVIDA)
    if (z === 'ultima') { r.avisou = !r.avisou; som(r.avisou ? 'certo' : 'desmarca'); return botoesZ(c, caixa, t) }
    if (z === 'cor' && r.escolhe != null) return joga([r.escolhe, Number(el.dataset.cor), +!!r.avisou])
    if (z !== 'carta') return
    const k = Number(el.dataset.c)
    if (!t.mao[c.eu].includes(k) || !serve(t.cartas[k], t, k)) return
    if (!livre(t.cartas[k])) return joga([k, -1, +!!r.avisou])
    if (t.mao[c.eu].length === 1) return joga([k, 0, 0])
    const fecha = r.escolhe === k; r.escolhe = fecha ? null : k; caixa.querySelector('.z-cores').hidden = fecha; som('toque')
  },
  pontos(f, i, st) { const t = zerado(deFora(f, i, st)); return porOrdem(t.lugar, t.nota) },
  revela(c) {
    const t = zerado(c), p = porOrdem(t.lugar, t.nota)
    return `<h1 class="pergunta menor">${t.fim ? `<em style="color:${cor(t.lugar[0])}">${c.nome(t.lugar[0])}</em> zerou.` : 'O tempo acabou.'}</h1>${linhas(c, t.lugar.map((j) => ({ j, pts: p[j], texto: t.mao[j].length ? plural(t.mao[j].length, 'carta', 'cartas') : 'sem cartas' })))}`
  },
}
function botoesZ(c, el, t) {
  const minha = t.vez === c.eu, r = c.rasc, mao = t.mao[c.eu] || []
  const h = `${minha && mao.length === 2 && mao.some((k) => serve(t.cartas[k], t, k)) ? `<button class="z-ultima" data-acao="z" data-z="ultima" aria-pressed="${!!r.avisou}">${r.avisou ? 'Avisou!' : 'Última!'}</button>` : ''}${minha && t.comprou != null ? '<button data-acao="z" data-z="passa">Passar a vez</button>' : ''}${minha && t.pena ? '<button data-acao="z" data-z="duvida">Duvidar do +4</button>' : ''}${!t.fim && !c.espectador && t.falha != null && t.falha !== c.eu ? `<button class="z-pega" data-acao="z" data-z="pega">${c.nome(t.falha)} não avisou!</button>` : ''}`
  const b = el.querySelector('.z-botoes'); if (b.dataset.h !== h) { b.dataset.h = h; b.innerHTML = h }
}
const mesasZ = new WeakMap()
function pintaZerou(c, el, t) {
  const W = el.clientWidth, H = el.clientHeight
  if (!W || !H) return
  let m = mesasZ.get(el); if (!m) mesasZ.set(el, (m = { cartas: new Map(), n: -1, graca: 0 }))
  const sinal = `${t.n}.${t.fim}.${W}x${H}.${c.quem.join()}`
  avisaVez(c, t, t.pena ? 'Compre 4 ou duvide' : 'Jogue uma carta ou compre')
  // dá um instante pra pessoa avisar antes de alguém pegar
  if (m.sinal === sinal) return
  const estreia = m.n < 0, mudou = m.n !== t.n
  if (mudou && !estreia) { c.rasc.escolhe = null; if (t.vez !== c.eu || t.mao[c.eu]?.length !== 2) c.rasc.avisou = false }
  m.sinal = sinal; m.n = t.n
  const eu = c.eu, minha = t.vez === eu, baixo = H < 330, minhas = t.mao[eu] || []

  // os outros, em volta da mesa, na ordem em que jogam depois de mim
  const meu = t.quem.indexOf(eu), resto = meu < 0 ? t.quem : t.quem.map((_, n) => t.quem[(meu + n + 1) % t.quem.length]).slice(0, -1), caixaR = el.querySelector('.z-rivais')
  caixaR.innerHTML = resto.map((j) => `<div class="z-rival ${t.vez === j ? 'vez' : ''} ${c.ausente(j) ? 'fora' : ''}" data-j="${j}" style="--j:${cor(j)}">${caraDe(c, j)}<b>${t.mao[j].length}</b><small>${c.nome(j)}</small><i class="z-leque">${'<u></u>'.repeat(Math.min(6, t.mao[j].length))}</i></div>`).join('')
  caixaR.classList.toggle('volta', t.sentido < 0)
  const altoR = caixaR.offsetHeight
  const w = Math.min(W / 4.6, (H - altoR) / (baixo ? 3.3 : 3.9), 128), h = w * 1.46, meioY = altoR + (H - altoR) * (baixo ? 0.28 : 0.34), onde = new Map()
  const larg = W - 8, passoMin = Math.min(38, larg / 9), cabe = Math.max(1, Math.floor((larg - w) / passoMin) + 1), mao = [...minhas].sort((a, b) => ordemCarta(t.cartas[a]) - ordemCarta(t.cartas[b])), filas = mao.length > cabe ? 2 : 1
  const y0 = H - h * (baixo ? 0.5 : 0.58)
  for (let r = 0; r < filas; r++) {
    const l = filas === 1 ? mao : r ? mao.slice(Math.ceil(mao.length / 2)) : mao.slice(0, Math.ceil(mao.length / 2)), n = l.length, passo = Math.min(w * 0.82, n > 1 ? (larg - w) / (n - 1) : 0), x0 = (W - passo * (n - 1)) / 2
    l.forEach((k, q) => { const f = n > 1 ? (q - (n - 1) / 2) / (n - 1) : 0, pode = minha && serve(t.cartas[k], t, k); onde.set(k, { x: x0 + passo * q, y: y0 + (filas === 2 ? (r - 1) * h * 0.52 : 0) + Math.abs(f) ** 2 * h * (filas === 2 ? 0.08 : 0.2) - (pode ? h * 0.13 : 0), gira: f * 9 * Math.min(1, n / 5), z: 100 + r * 40 + q, k: 1, pode, minha: true }) })
  }
  const mx = W / 2 - w * 0.72, dx = W / 2 + w * 0.72
  t.descarte.slice(-5).forEach((k, n, l) => onde.set(k, { x: dx, y: meioY, gira: n === l.length - 1 ? 4 : ((k * 37) % 26) - 13, z: 20 + n, k: 1, topo: n === l.length - 1 }))
  for (let n = 0; n < Math.min(3, t.monte.length); n++) onde.set(t.monte[n], { x: mx - n * 1.5, y: meioY - n * 2, gira: 0, z: 10 - n, k: 1, virada: true })

  el.style.setProperty('--cw', w + 'px'); el.style.setProperty('--km', 1); el.style.setProperty('--meio', meioY + 'px'); el.style.setProperty('--cor', NAIPES[t.cor]?.cor || '#fff8ea')
  const caixa = el.querySelector('.z-cartas'), rivalDe = (j) => { const r = caixaR.querySelector(`[data-j="${j}"]`), a = el.getBoundingClientRect(), b = r?.getBoundingClientRect(); return b ? { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2 } : { x: W / 2, y: H } }
  for (const [k, e] of m.cartas) if (!onde.has(k)) { e.remove(); m.cartas.delete(k) }
  let n = 0
  for (const [k, p] of onde) {
    let e = m.cartas.get(k); const x = t.cartas[k]
    if (!e) {
      e = document.createElement('button'); e.className = 'z-carta'; e.dataset.acao = 'z'; e.dataset.z = 'carta'; e.dataset.c = k; e.toggleAttribute('data-mudo', true)
      e.innerHTML = `<span><i class="z-frente">${frente(x)}</i><i class="costas"></i></span>`
      caixa.append(e); m.cartas.set(k, e)
      // carta de outra pessoa sai do lugar dela; carta comprada sai do monte
      const de = p.topo && !estreia && t.ult?.k === k ? { ...rivalDe(t.ult.j), k: 0.3 } : { x: mx, y: meioY, k: 1 }
      e.style.transform = `translate(${de.x - w / 2}px, ${de.y - h / 2}px) scale(${de.k})`; void e.offsetWidth
    }
    if (p.topo && livre(x) && e.dataset.cor !== String(t.cor)) { e.dataset.cor = t.cor; e.querySelector('.z-frente').innerHTML = frente(x, t.cor) } else if (!p.topo && e.dataset.cor && p.z >= 100) { delete e.dataset.cor; e.querySelector('.z-frente').innerHTML = frente(x) }
    e.style.transitionDelay = estreia && !calmo() && p.z >= 100 ? `${n++ * 45}ms` : ''
    e.style.transform = `translate(${p.x - w / 2}px, ${p.y - h / 2}px) rotate(${p.gira}deg) scale(${p.k})`; e.style.zIndex = p.z
    for (const [classe, sim] of [['aberta', !p.virada], ['pode', p.pode], ['minha', p.minha], ['nao', p.minha && minha && !p.pode], ['topo', p.topo]]) e.classList.toggle(classe, !!sim)
    e.disabled = !p.minha || !p.pode; e.tabIndex = e.disabled ? -1 : 0; e.setAttribute('aria-label', p.virada ? 'Carta virada' : nomeCarta(x))
  }
  if (estreia) setTimeout(() => m.cartas.forEach((e) => { e.style.transitionDelay = '' }), 900)

  const monte = el.querySelector('.z-monte'), nada = minha && !minhas.some((k) => serve(t.cartas[k], t, k))
  monte.style.cssText = `left:${mx - w / 2}px;top:${meioY - h / 2}px;width:${w}px;height:${h}px`
  monte.disabled = !minha || t.comprou != null; monte.classList.toggle('chama', nada && t.comprou == null); monte.innerHTML = minha && t.comprou == null ? `<b>${t.pena ? `Comprar ${t.pena}` : 'Comprar'}</b>` : ''
  const pena = el.querySelector('.z-pena'); pena.hidden = !t.pena; pena.textContent = `+${t.pena}`; pena.style.cssText = `left:${W / 2}px;top:${meioY}px`
  if (mudou) el.querySelector('.z-cores').hidden = true
  const bt = el.querySelector('.z-botoes'), lado = W > H, alto = Math.min(...minhas.map((k) => onde.get(k).y), H) - h / 2
  bt.classList.toggle('lado', lado); bt.style.cssText = lado ? `left:${dx + w * 0.62}px;top:${meioY}px` : `left:0;right:0;top:${alto - 50}px`
  botoesZ(c, el, t)
  if (!mudou || estreia || !t.ult) return

  const u = t.ult, sou = u.j === eu, comigo = u.ele === eu, N = c.nome, Q = sou ? 'Você' : N(u.j)
  som(t.fim ? 'peca' : { pula: 'passa', inverte: 'virada', mais2: 'fogo', mais4: 'fogo', coringa: 'virada', levou: 'cai', pegou: 'erro', duvidou: u.certo ? 'certo' : 'erro', comprou: 'toque', passou: 'toque', pulou: 'passa' }[u.q] || 'peca')
  if (comigo) navigator.vibrate?.([30, 40, 60])
  const frase = t.fim ? `${Q} zerou!` : u.avisou ? (sou ? 'Última!' : `${Q}: última!`) : {
    pula: comigo ? 'Pulou você!' : `Pulou ${N(u.ele)}`, inverte: t.quem.length > 2 ? 'Inverteu!' : comigo ? 'Pulou você!' : 'Joga de novo', mais2: comigo ? '+2 pra você!' : `+2 pra ${N(u.ele)}`, mais4: comigo ? '+4 pra você!' : `+4 pra ${N(u.ele)}`, coringa: `${NAIPES[t.cor]?.nome}!`,
    levou: `${Q} levou ${u.n}`, pegou: u.ele === eu ? 'Não avisou! +2 pra você' : `${Q} pegou ${N(u.ele)}! +2`, pulou: sou ? 'O tempo acabou' : '',
    duvidou: u.certo ? (comigo ? 'Pego no blefe! +4 pra você' : `Era blefe! ${N(u.ele)} levou 4`) : sou ? 'Não era blefe. Você levou 6' : `${Q} duvidou e levou 6`,
  }[u.q]
  if (!frase) return
  const g = el.querySelector('.z-grito'); g.innerHTML = frase; g.classList.toggle('longo', frase.length > 13)
  g.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.1)', offset: 0.18 }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-80%)' }], { duration: t.fim || u.avisou || ['pegou', 'duvidou'].includes(u.q) ? 1700 : 1050, easing: 'ease-out' })
}

// ------------------------------------------------------------ Memória
const pares_ = (c) => guarda(c, () => refaz(c, { achados: {}, pontos: Object.fromEntries(c.f.ordem.map((j) => [j, 0])), primeira: null, errou: null }, (j, k, t, naVez) => {
  if (k === null) { t.primeira = null; t.errou = null; return {} }
  if (!naVez || !(k in c.f.cartas) || k in t.achados || k === t.primeira) return null
  if (t.primeira === null) { t.primeira = k; t.errou = null; return { fica: true } }
  const p = t.primeira; t.primeira = null
  if (c.f.cartas[p] !== c.f.cartas[k]) { t.errou = [p, k]; t.errouEm = c.lances.length; return {} }
  t.achados[p] = t.achados[k] = j; t.pontos[j]++
  return { fica: true, fim: Object.keys(t.achados).length === c.f.cartas.length }
}))
const VEZ_P = 15
const pontosAoVivo = (estado) => (c) => { const p = estado(c).pontos; return Object.fromEntries(c.jog.map((j) => [j, (c.st.pts[j] || 0) + (p[j] || 0)])) }
const daVez = (estado, limite) => ({
  dur: 900, cheio: 'mesa', assiste: true, pausa: 2000,
  relogio: relogioDaVez(limite, estado), vez: (c) => estado(c).vez, acabou: (c) => estado(c).fim, aoVivo: pontosAoVivo(estado),
  vale: (c, j, m) => m?.pula === undefined && estado(c).vez === j,
  pontos: (f, i, st) => estado(deFora(f, i, st)).pontos,
})
const pares = {
  ...daVez(pares_, VEZ_P),
  html: (c) => `<section class="tela mesa m-pares"><div class="folha">${montaPares(c.f)}</div>${aviso}</section>`,
  pinta(c, main) {
    const t = pares_(c), r = c.rasc, viu = r.total !== undefined
    vigiaVez(c, t, VEZ_P); avisaVez(c, t, 'Vire uma carta')
    if (r.total !== t.n) { r.total = t.n; r.em = performance.now() }
    const mostra = t.errou && performance.now() - r.em < 1300
    main.querySelectorAll('.cartas button').forEach((b, k) => {
      const dono = t.achados[k], achou = dono !== undefined, errada = !!(mostra && t.errou.includes(k)), aberta = achou || t.primeira === k || errada
      if (viu && aberta && !b.classList.contains('aberta')) som('toque')
      if (viu && achou && !b.classList.contains('achada')) som('marca')
      b.classList.toggle('aberta', aberta); b.classList.toggle('achada', achou); b.classList.toggle('errada', errada)
      if (achou) b.style.setProperty('--peca', cor(dono))
      b.disabled = t.fim || t.vez !== c.eu || aberta
    })
  },
  toque(c, el) { const t = pares_(c), k = Number(el.dataset.k); if (el.dataset.acao !== 'lance' || t.vez !== c.eu || k in t.achados || k === t.primeira) return; c.mover(k); navigator.vibrate?.(12) },
}

// ------------------------------------------------------------ Pontinhos
const pontos_ = (c) => guarda(c, () => refaz(c, { tracos: {}, donos: {}, pontos: Object.fromEntries(c.f.ordem.map((j) => [j, 0])) }, (j, k, t, naVez) => {
  if (k === null) return {}
  if (!naVez || !(k >= 0 && k < DEITADOS * 2) || k in t.tracos) return null
  t.tracos[k] = j
  let fechou = false
  for (let q = 0; q < LADO * LADO; q++) if (!(q in t.donos) && tracosDoQuadrado(q).every((x) => x in t.tracos)) { t.donos[q] = j; t.pontos[j]++; fechou = true }
  return { fica: fechou, fim: Object.keys(t.donos).length === LADO * LADO }
}))
const VEZ_T = 20
const pontinhos = {
  ...daVez(pontos_, VEZ_T),
  html: () => `<section class="tela mesa m-pontinhos"><div class="folha">${montaPontinhos()}</div>${aviso}</section>`,
  pinta(c, main) {
    const t = pontos_(c), r = c.rasc, viu = r.viu, el = main.querySelector('.pontinhos')
    r.viu = true
    vigiaVez(c, t, VEZ_T); avisaVez(c, t, 'Ligue dois pontos')
    const marca = (l, dados, atr, barulho) => el.querySelectorAll(`[${l}]`).forEach((g) => {
      const j = dados[g.dataset[atr]]
      if (j === undefined) { if (g.dataset.j) { delete g.dataset.j; g.classList.remove('feito', 'novo') } return }
      if (g.dataset.j === String(j)) return
      g.dataset.j = j; g.style.setProperty('--peca', cor(j)); g.classList.add('feito')
      if (atr === 'q') g.querySelector('text').textContent = [...(c.st.membros[j]?.nome || '')][0]?.toUpperCase() || ''
      if (viu) { g.classList.add('novo'); som(barulho) }
    })
    marca('data-t', t.tracos, 't', 'peca'); marca('data-q', t.donos, 'q', 'marca')
    el.classList.toggle('trava', t.vez !== c.eu)
  },
  toque(c, el) { const t = pontos_(c), k = Number(el.dataset.k); if (el.dataset.acao !== 'lance' || t.vez !== c.eu || k in t.tracos) return; c.mover(k); navigator.vibrate?.(12) },
}

export const mesas = { zerou, pares, pontinhos }
export const _teste = { zerado, pares_, pontos_ }
