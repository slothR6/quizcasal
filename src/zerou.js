// Zerou: jogo de cartas de descarte, feito pra dois. Combine cor ou número, segure o outro com cartas especiais e
// fique sem nenhuma. Mesmas regras do jogo clássico de descarte, na versão pra dois (Inverte vale como Pula). Regras primeiro (iguais nos dois aparelhos, a partir da semente do baralho), depois a mesa.
// Lances guardados: [carta, cor escolhida ou -1, avisou "última" 0/1], COMPRA, PASSA, DUVIDA (do +4) ou PEGA (quem não avisou).
import { sorteio } from './subida-mapa.js'
import { som } from './som.js'

export const COMPRA = -1, PASSA = -2, DUVIDA = -3, PEGA = -4
const MAO = 7
const contra = (j) => (j === 1 ? 2 : 1)
export const NAIPES = [
  { id: 'sol', nome: 'Amarelo', cor: '#eeb02a', escuro: '#d3901a', tinta: '#2a1c08' },
  { id: 'onda', nome: 'Azul', cor: '#2f74bd', escuro: '#235a97', tinta: '#fff8ea' },
  { id: 'folha', nome: 'Verde', cor: '#2f9560', escuro: '#22774b', tinta: '#fff8ea' },
  { id: 'brasa', nome: 'Vermelho', cor: '#cf4040', escuro: '#a92e33', tinta: '#fff8ea' },
]
// cartas sem cor: quem joga escolhe a cor
const LIVRES = ['coringa', 'mais4']
export const livre = (c) => LIVRES.includes(c.q)
export const NOME = { pula: 'Pula', inverte: 'Inverte', mais2: 'Mais 2', coringa: 'Coringa', mais4: 'Coringa mais 4' }

const baralhos = new Map()
export function baralho(semente) {
  if (baralhos.has(semente)) return baralhos.get(semente)
  const r = sorteio(semente), l = []
  for (let n = 0; n < 4; n++) {
    l.push({ n, q: 'num', v: 0 })
    for (let v = 1; v <= 9; v++) l.push({ n, q: 'num', v }, { n, q: 'num', v })
    l.push({ n, q: 'pula' }, { n, q: 'pula' }, { n, q: 'inverte' }, { n, q: 'inverte' }, { n, q: 'mais2' }, { n, q: 'mais2' })
  }
  l.push(...['coringa', 'coringa', 'coringa', 'coringa', 'mais4', 'mais4', 'mais4', 'mais4'].map((q) => ({ n: -1, q })))
  mistura(l, r)
  baralhos.set(semente, l)
  return l
}
export function mistura(l, r) { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } return l }

export function serve(c, t, k) {
  if (t.pena || (t.comprou != null && k !== t.comprou)) return false // depois de comprar, só a carta comprada pode sair
  return livre(c) || t.cor < 0 || c.n === t.cor || (c.q === 'num' ? t.topo.q === 'num' && c.v === t.topo.v : c.q === t.topo.q)
}
// `partida` vem de disputa.js: refaz o jogo a partir dos lances dos dois
export const criarRegras = (partida) => (f, a) => {
  const cartas = baralho(f.semente), monte = cartas.map((_, k) => k), mao = { 1: [], 2: [] }
  for (let n = 0; n < MAO; n++) for (const j of [f.comeca, contra(f.comeca)]) mao[j].push(monte.shift())
  const descarte = monte.splice(monte.findIndex((k) => cartas[k].q !== 'mais4'), 1), abre = cartas[descarte[0]]
  // cor -1: abriu com Coringa, qualquer carta serve
  const t = { mao, descarte, cartas, topo: abre, cor: abre.n, pena: 0, blefe: false, falha: null, comprou: null, ult: null, monte }
  let voltas = 0
  const tira = (j, n) => { // acabou o monte: o descarte volta embaralhado, menos a carta de cima
    let quantas = 0
    for (let k = 0; k < n; k++) {
      if (!monte.length) monte.push(...mistura(descarte.splice(0, descarte.length - 1), sorteio(f.semente + ++voltas)))
      if (monte.length) { mao[j].push(monte.shift()); quantas++ }
    }
    return quantas
  }
  // a carta que abre a mesa também vale: pula quem ia começar, e o +2 ainda faz comprar
  const perde = ['pula', 'inverte', 'mais2'].includes(abre.q)
  if (abre.q === 'mais2') tira(f.comeca, 2)
  const p = partida(perde ? { ...f, comeca: contra(f.comeca) } : f, a, (j, l) => {
    const ele = contra(j)
    if (l === PEGA) {
      if (t.falha !== ele) return { invalida: true }
      t.falha = null; tira(ele, 2); t.ult = { j, q: 'pegou' }
      return { denovo: true }
    }
    if (l === DUVIDA) {
      if (!t.pena) return { invalida: true }
      t.pena = 0; t.falha = null
      if (t.blefe) { tira(ele, 4); t.ult = { j, q: 'duvidou', certo: true }; return { denovo: true } }
      tira(j, 6); t.ult = { j, q: 'duvidou', certo: false }
      return {}
    }
    if (l === COMPRA) {
      if (t.comprou != null) return { invalida: true }
      t.falha = null
      if (t.pena) { tira(j, t.pena); t.ult = { j, q: 'levou', n: t.pena }; t.pena = 0; return {} }
      t.ult = { j, q: 'comprou' }
      if (!tira(j, 1)) return {}
      const k = mao[j].at(-1)
      if (!serve(cartas[k], t, k)) return {} // não serviu: a vez passa sozinha
      t.comprou = k
      return { denovo: true }
    }
    if (l === PASSA) { if (t.comprou == null) return { invalida: true }; t.comprou = null; t.ult = { j, q: 'passou' }; return {} }
    const [k, cor, avisou] = Array.isArray(l) ? l : [], i = mao[j].indexOf(k), c = cartas[k]
    if (i < 0 || !serve(c, t, k) || (livre(c) && !(cor >= 0 && cor < 4))) return { invalida: true }
    mao[j].splice(i, 1); descarte.push(k)
    t.blefe = c.q === 'mais4' && mao[j].some((x) => cartas[x].n >= 0 && cartas[x].n === t.cor)
    t.topo = c; t.cor = livre(c) ? cor : c.n; t.comprou = null; t.falha = null; t.ult = { j, q: c.q, k }
    if (!mao[j].length) return { fim: true }
    if (mao[j].length === 1) { if (avisou) t.ult.avisou = true; else t.falha = j }
    if (c.q === 'mais4') { t.pena = 4; return {} }
    if (c.q === 'mais2') tira(ele, 2)
    return { denovo: ['mais2', 'pula', 'inverte'].includes(c.q) }
  })
  // se o tempo acabar, ganha quem tem menos cartas
  const [um, dois] = [mao[1].length, mao[2].length], venceu = p.fim ? p.vez : um === dois ? null : um < dois ? 1 : 2
  return { ...t, ...p, venceu, pontos: { 1: +(venceu === 1), 2: +(venceu === 2) } }
}

// o lance do robô. `n` = { distrai, esquece, esperto }. Ele não olha a mão do outro: duvida do +4 no palpite
export function pensaZerou(t, eu, n) {
  if (t.falha === contra(eu) && Math.random() > n.esquece) return PEGA
  if (t.pena) return Math.random() < (n.esperto ? 0.3 : 0.12) ? DUVIDA : COMPRA
  const mao = t.mao[eu], servem = mao.filter((k) => serve(t.cartas[k], t, k)), ele = t.mao[contra(eu)].length
  if (!servem.length || (Math.random() < n.distrai && t.comprou == null)) return t.comprou != null ? PASSA : COMPRA
  const quantas = [0, 0, 0, 0]; for (const k of mao) if (t.cartas[k].n >= 0) quantas[t.cartas[k].n]++
  const temCor = t.cor >= 0 && quantas[t.cor] > 0
  const nota = (k) => {
    const c = t.cartas[k]
    if (!n.esperto) return Math.random() + (livre(c) ? -0.5 : 0)
    if (c.q === 'coringa') return mao.length <= 2 ? 6 : -2
    if (c.q === 'mais4') return temCor ? -6 : ele <= 3 ? 8 : -1
    return ({ mais2: ele <= 3 ? 8 : 3.5, pula: 3, inverte: 3, num: 2 })[c.q] + quantas[c.n] * 0.4 + Math.random() * 0.3
  }
  const k = servem.map((x) => [nota(x), x]).sort((a, b) => b[0] - a[0])[0][1], c = t.cartas[k]
  const cor = !livre(c) ? -1 : n.esperto ? quantas.indexOf(Math.max(...quantas)) : Math.floor(Math.random() * 4)
  return [k, cor, mao.length === 2 && Math.random() > n.esquece ? 1 : 0]
}

// ------------------------------------------------------------ desenho das cartas (100 x 146)
const SIMBOLO = { // caixa de 40 x 40, no centro
  sol: '<circle r="9"/><path d="M0-19v5M0 14v5M-19 0h5M14 0h5M-13.4-13.4l3.5 3.5M9.900 9.900l3.500 3.500M13.400-13.400l-3.500 3.500M-9.900 9.900l-3.500 3.500" class="z-traco"/>',
  onda: '<path d="M-18-6q4.500-8 9 0t9 0 9 0 9 0M-18 6q4.500-8 9 0t9 0 9 0 9 0" class="z-traco"/>',
  folha: '<path d="M-14 15C-20-8-4-19 16-17 18 4 6 18-14 15Z"/><path d="M-15 17L5-6" class="z-fio"/>',
  brasa: '<path d="M1-20C4-9 14-7 13 5A13 13 0 0 1-13 5C-13-3-7-5-6-12-1-10 0-6 0-3 3-8 3-13 1-20Z"/>',
}
const FIGURA = { // caixa de 60 x 60, no centro
  pula: '<path d="M-26 16C-16-22 14-22 22 8M22 8l-15-3M22 8l7-14" class="z-grosso"/><circle cx="-2" cy="16" r="6"/>',
  mais2: '<rect x="-24" y="-20" width="26" height="38" rx="4" transform="rotate(-10)" class="z-grosso" /><rect x="0" y="-18" width="26" height="38" rx="4" transform="rotate(9)"/>',
  inverte: '<path d="M-22 6V-2a12 12 0 0 1 12-12H20M20-14L9-25M20-14L9-3M22-2V6A12 12 0 0 1 10 18H-20M-20 18L-9 29M-20 18L-9 7" class="z-grosso"/>',
  coringa: '<path d="M-28 20L-24-14-9 4 0-24 9 4 24-14 28 20Z"/>',
  mais4: '<rect x="-29" y="-20" width="20" height="32" rx="3" transform="rotate(-16)"/><rect x="-16" y="-24" width="20" height="32" rx="3" transform="rotate(-5)" class="z-vazada"/><rect x="-3" y="-24" width="20" height="32" rx="3" transform="rotate(6)"/><rect x="10" y="-20" width="20" height="32" rx="3" transform="rotate(17)" class="z-vazada"/>',
}
export const simbolo = (n) => `<svg viewBox="-21 -21 42 42" aria-hidden="true">${SIMBOLO[NAIPES[n].id]}</svg>`
export function frente(c, cor = -1) {
  const n = NAIPES[c.n], tinta = n?.tinta || '#fff8ea', canto = c.q === 'num' ? c.v : { mais2: '+2', mais4: '+4' }[c.q] || ''
  const fundo = n
    ? `<rect width="100" height="146" fill="${n.cor}"/><path d="M0 0H26L74 146H46Z" fill="${n.escuro}" opacity=".55"/>`
    : `<rect width="100" height="146" fill="#241f2b"/>${NAIPES.map((x, k) => `<path d="M${k * 25} 0h25l-14 146h-25z" transform="translate(7 0)" fill="${x.cor}" opacity="${cor < 0 || cor === k ? 0.92 : 0.12}"/>`).join('')}<circle cx="50" cy="73" r="38" fill="#241f2b"/>`
  const meio = c.q === 'num' ? `<text x="50" y="99" class="z-num">${c.v}</text>${c.v === 6 || c.v === 9 ? '<path d="M36 112h28" class="z-traco"/>' : ''}` : `<g transform="translate(50 73) scale(${n ? 1.05 : 0.92})">${FIGURA[c.q]}</g>`
  const lado = `${canto ? `<text x="9" y="27" class="z-canto">${canto}</text>` : ''}${n ? `<g transform="translate(${canto ? 17 : 19} ${canto ? 43 : 21}) scale(.46)">${SIMBOLO[n.id]}</g>` : ''}`
  return `<svg viewBox="0 0 100 146" style="--z:${tinta}">${fundo}${meio}${lado}<g transform="rotate(180 50 73)">${lado}</g></svg>`
}

// ------------------------------------------------------------ a mesa
export const montaZerou = () => `<div class="tampo zerou"><div class="z-cartas"></div><button class="z-monte" data-acao="zerou" data-i="0" data-z="compra" aria-label="Comprar carta"></button><p class="z-pena" hidden></p><p class="z-conta" aria-hidden="true"></p><div class="z-botoes"></div><div class="z-cores" hidden><p>Qual cor?</p>${NAIPES.map((n, k) => `<button data-acao="zerou" data-i="0" data-z="cor" data-cor="${k}" style="--c:${n.cor};--z:${n.tinta}">${simbolo(k)}<b>${n.nome}</b></button>`).join('')}</div><p class="grito-mar z-grito"></p></div>`

const mesas = new WeakMap()
const novaMesa = () => ({ cartas: new Map(), avisou: false, escolhe: null, total: -1 })
const mesaDe = (el) => { let m = mesas.get(el); if (!m) mesas.set(el, (m = novaMesa())); return m }

export function pintaZerou(el, t, viu, { eu, nomeDele, calmo }) {
  const m = mesaDe(el), ele = contra(eu), W = el.clientWidth, H = el.clientHeight, caixa = el.querySelector('.z-cartas')
  if (!W || !H) return
  const mudou = m.total !== t.total || m.fim !== t.fim, medida = `${W}x${H}`
  if (!mudou && m.medida === medida) return
  const estreia = m.total < 0
  if (mudou) { m.escolhe = null; if (t.vez !== eu || t.mao[eu].length !== 2) m.avisou = false }
  m.total = t.total; m.fim = t.fim; m.medida = medida
  const minha = !t.fim && t.vez === eu, baixo = H < 330
  const w = Math.min(W / 4.6, H / (baixo ? 4.35 : 5.1), 128), h = w * 1.46, meioY = baixo ? H * 0.39 : H * 0.44, km = H > 480 ? Math.min(1.25, (H * 0.27) / h) : 1
  const onde = new Map() // carta -> { x, y, gira, z, aberta, w }
  const leque = (mao, y, dele) => {
    const k = dele ? 0.72 : 1, cw = w * k, larg = W - 8, passoMin = dele ? 7 : Math.min(38, larg / 9)
    // muita carta: duas fileiras, pra cada uma continuar fácil de tocar
    const cabe = Math.max(1, Math.floor((larg - cw) / passoMin) + 1), filas = !dele && mao.length > cabe ? 2 : 1
    for (let r = 0; r < filas; r++) {
      const l = filas === 1 ? mao : r ? mao.slice(Math.ceil(mao.length / 2)) : mao.slice(0, Math.ceil(mao.length / 2)), n = l.length
      const passo = Math.min(cw * (dele ? 0.42 : 0.82), n > 1 ? (larg - cw) / (n - 1) : 0), x0 = (W - passo * (n - 1)) / 2
      l.forEach((c, q) => {
        const f = n > 1 ? (q - (n - 1) / 2) / (n - 1) : 0, pode = !dele && minha && serve(t.cartas[c], t, c)
        onde.set(c, { x: x0 + passo * q, y: y + (filas === 2 ? (r - 1) * h * 0.52 : 0) + (dele ? -1 : 1) * Math.abs(f) ** 2 * h * (filas === 2 ? 0.08 : 0.2) - (pode ? h * 0.13 : 0), gira: f * (dele ? -9 : 9) * Math.min(1, n / 5), z: 100 + r * 40 + q, aberta: dele ? t.fim : true, k, pode, minha: !dele })
      })
    }
  }
  leque([...t.mao[eu]].sort((a, b) => ordem(t.cartas[a]) - ordem(t.cartas[b])), H - h * (baixo ? 0.5 : 0.56), false)
  leque(t.mao[ele], h * 0.72 * (baixo ? 0.3 : 0.46), true)
  const cx = W / 2, mx = cx - w * 0.72 * km, dx = cx + w * 0.72 * km
  t.descarte.slice(-5).forEach((c, n, l) => onde.set(c, { x: dx, y: meioY, gira: n === l.length - 1 ? 4 : ((c * 37) % 26) - 13, z: 20 + n, aberta: true, k: km, topo: n === l.length - 1 }))
  for (let n = 0; n < Math.min(3, t.monte.length); n++) onde.set(t.monte[n], { x: mx - n * 1.5, y: meioY - n * 2, gira: 0, z: 10 - n, aberta: false, k: km })

  el.style.setProperty('--km', km); el.style.setProperty('--cw', w + 'px'); el.style.setProperty('--cor', NAIPES[t.cor]?.cor || '#fff8ea')
  for (const [c, e] of m.cartas) if (!onde.has(c)) { e.remove(); m.cartas.delete(c) }
  let n = 0
  for (const [c, p] of onde) {
    let e = m.cartas.get(c)
    if (!e) {
      e = document.createElement('button'); e.className = 'z-carta'; e.dataset.acao = 'zerou'; e.dataset.i = '0'; e.dataset.z = 'carta'; e.dataset.c = c
      e.innerHTML = `<span><i class="z-frente">${frente(t.cartas[c])}</i><i class="costas"></i></span>`
      caixa.append(e); m.cartas.set(c, e)
      if (viu || estreia) { e.style.transform = `translate(${mx - w / 2}px, ${meioY - h / 2}px)`; void e.offsetWidth }
    }
    const carta = t.cartas[c]
    if (p.topo && livre(carta) && e.dataset.cor !== String(t.cor)) { e.dataset.cor = t.cor; e.querySelector('.z-frente').innerHTML = frente(carta, t.cor) }
    else if (!p.topo && e.dataset.cor && p.z >= 100) { delete e.dataset.cor; e.querySelector('.z-frente').innerHTML = frente(carta) }
    e.style.transitionDelay = estreia && !calmo && p.z >= 100 ? `${n++ * 45}ms` : ''
    e.style.transform = `translate(${p.x - w / 2}px, ${p.y - h / 2}px) rotate(${p.gira}deg) scale(${p.k})`
    e.style.zIndex = p.z
    e.classList.toggle('aberta', p.aberta); e.classList.toggle('pode', !!p.pode); e.classList.toggle('minha', !!p.minha); e.classList.toggle('nao', !!p.minha && minha && !p.pode); e.classList.toggle('topo', !!p.topo)
    e.disabled = !p.minha || !minha || !p.pode
    e.tabIndex = e.disabled ? -1 : 0
    e.setAttribute('aria-label', p.aberta ? nomeCarta(carta) : 'Carta virada'); e.toggleAttribute('data-mudo', true)
  }
  if (estreia) setTimeout(() => m.cartas.forEach((e) => { e.style.transitionDelay = '' }), 900)

  const monte = el.querySelector('.z-monte'), nada = minha && !t.mao[eu].some((c) => serve(t.cartas[c], t, c))
  monte.style.cssText = `left:${mx - (w * km) / 2}px;top:${meioY - (h * km) / 2}px;width:${w * km}px;height:${h * km}px`
  monte.disabled = !minha || t.comprou != null; monte.classList.toggle('chama', nada && t.comprou == null); monte.innerHTML = minha && t.comprou == null ? `<b>${t.pena ? `Comprar ${t.pena}` : 'Comprar'}</b>` : ''
  const pena = el.querySelector('.z-pena'); pena.hidden = !t.pena; pena.textContent = `+${t.pena}`; pena.style.cssText = `left:${cx}px;top:${meioY}px`
  const conta = el.querySelector('.z-conta'); conta.textContent = t.mao[ele].length; conta.style.cssText = `left:${Math.min(W - 34, Math.max(0, ...t.mao[ele].map((c) => onde.get(c).x)) + w * 0.36 + 10)}px;top:${Math.max(4, h * 0.72 * (baixo ? 0.3 : 0.46) - 14)}px`; conta.hidden = t.fim
  el.querySelector('.z-cores').hidden = true
  // em pé, os botões ficam entre a mesa e a mão; deitado ou no computador, ao lado do descarte
  const bt = el.querySelector('.z-botoes'), lado = W > H, alto = Math.min(...t.mao[eu].map((c) => onde.get(c).y), H) - h / 2
  bt.classList.toggle('lado', lado)
  bt.style.cssText = lado ? `left:${dx + (w * km) / 2 + w * 0.12}px;top:${meioY}px` : `left:0;right:0;top:${alto - 50}px`
  pintaBotoes(el, t, eu)
  if (!mudou || !viu || !t.ult) return

  // o que aconteceu, em som e em palavra
  const u = t.ult, meu = u.j === eu
  som(t.fim ? 'peca' : { pula: 'passa', inverte: 'virada', mais2: 'fogo', mais4: 'fogo', coringa: 'virada', levou: 'cai', pegou: 'erro', duvidou: u.certo ? 'certo' : 'erro', comprou: 'toque', passou: 'toque' }[u.q] || 'peca')
  if (!meu) navigator.vibrate?.(['mais2', 'mais4', 'pegou'].includes(u.q) ? [30, 40, 60] : 12)
  const frase = t.fim ? 'Zerou!' : u.avisou ? 'Última!' : {
    pula: meu ? 'Joga de novo' : 'Pulou você!', inverte: meu ? 'Voltou pra você' : 'Inverteu!', mais2: '+2!', mais4: '+4!', coringa: `${NAIPES[t.cor]?.nome}!`,
    levou: meu ? `Você levou ${u.n}` : `${nomeDele} levou ${u.n}`, pegou: meu ? `Pegou ${nomeDele}! +2` : 'Não avisou! +2 pra você',
    duvidou: u.certo ? (meu ? `Era blefe! ${nomeDele} levou 4` : 'Pego no blefe! +4 pra você') : (meu ? 'Não era blefe. Você levou 6' : `${nomeDele} duvidou e levou 6`),
  }[u.q]
  if (frase) grito(el, frase, t.fim || u.avisou || ['pegou', 'duvidou'].includes(u.q) ? 1700 : 1050)
  if (u.k != null && !calmo) el.querySelector('.z-cartas').animate([{ transform: 'none' }, { transform: 'translateY(3px)' }, { transform: 'none' }], { duration: 130, delay: 260 })
}
export const ordem = (c) => (c.n < 0 ? 900 : c.n * 100) + (c.q === 'num' ? c.v : { pula: 20, inverte: 21, mais2: 22 }[c.q] || 0)
export const nomeCarta = (c) => (c.q === 'num' ? `${c.v} de ${NAIPES[c.n].nome}` : NOME[c.q] + (c.n >= 0 ? ` de ${NAIPES[c.n].nome}` : ''))
function grito(el, texto, dura) {
  const g = el.querySelector('.z-grito'); g.textContent = texto; g.classList.toggle('longo', texto.length > 13)
  g.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.1)', offset: 0.18 }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-80%)' }], { duration: dura, easing: 'ease-out' })
}
function pintaBotoes(el, t, eu) {
  const m = mesaDe(el), minha = !t.fim && t.vez === eu
  el.querySelector('.z-botoes').innerHTML = !minha ? '' : `${t.mao[eu].length === 2 && t.mao[eu].some((c) => serve(t.cartas[c], t, c)) ? `<button class="z-ultima" data-acao="zerou" data-i="0" data-z="ultima" aria-pressed="${m.avisou}">${m.avisou ? 'Avisou!' : 'Última!'}</button>` : ''}${t.comprou != null ? '<button data-acao="zerou" data-i="0" data-z="passa">Passar a vez</button>' : ''}${t.pena ? '<button data-acao="zerou" data-i="0" data-z="duvida">Duvidar do +4</button>' : ''}${t.falha === contra(eu) ? '<button class="z-pega" data-acao="zerou" data-i="0" data-z="pega">Não avisou!</button>' : ''}`
}
// toque numa carta, no monte, num botão ou numa cor. Devolve o lance pronto, ou null se ainda falta escolher algo
export function toqueZerou(alvo, t, eu) {
  const el = alvo.closest('.zerou'), m = mesaDe(el), z = alvo.dataset.z, cores = el.querySelector('.z-cores')
  if (t.fim || t.vez !== eu) return null
  if (z === 'compra') return COMPRA
  if (z === 'passa') return PASSA
  if (z === 'duvida') return DUVIDA
  if (z === 'pega') return PEGA
  if (z === 'ultima') { m.avisou = !m.avisou; som(m.avisou ? 'certo' : 'desmarca'); pintaBotoes(el, t, eu); return null }
  if (z === 'carta') {
    const c = Number(alvo.dataset.c)
    if (!livre(t.cartas[c])) return [c, -1, +m.avisou]
    if (t.mao[eu].length === 1) return [c, 0, 0]
    const fecha = m.escolhe === c; m.escolhe = fecha ? null : c; cores.hidden = fecha; el.querySelector('.z-grito').getAnimations().forEach((x) => x.cancel()); som('toque')
    return null
  }
  if (z === 'cor' && m.escolhe != null) return [m.escolhe, Number(alvo.dataset.cor), +m.avisou]
  return null
}
