// O adversário do modo "Contra o robô". A sala existe só neste aparelho (veja `solo` em backend.js) e o robô é o
// jogador 2: ele olha a partida como qualquer um, espera um tempo de gente e grava a própria jogada.
import { ESTADO, sortearFrota, casasDoNavio, cruz, noMar, tracosDoQuadrado, MAR, FROTA, BOMBA, LADO, DEITADOS, COL, LIN, CASAS_VELHA } from './disputa.js'
import { PilotoSubida, PilotoKart } from './robo-pilotos.js'
import { LARGADA, placarCorrida } from './aovivo.js'
import { pensaZerou } from './zerou.js'
import { LOJA } from './visual.js'

// só entram os jogos em que dá pra disputar com uma máquina
export const JOGOS_ROBO = ['kart', 'subida', 'zerou', 'dardos', 'arco', 'linha', 'batalha', 'pontinhos', 'velha', 'pares', 'puxa', 'cores', 'genius', 'reflexo', 'anagrama']
export const NIVEIS = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' }
const CHAVE = 'quiz-casal:nivel'
let nivel = 'medio'
try { if (NIVEIS[localStorage.getItem(CHAVE)]) nivel = localStorage.getItem(CHAVE) } catch {}
export const nivelRobo = () => nivel
export function mudarNivel(n) { if (!NIVEIS[n]) return; nivel = n; try { localStorage.setItem(CHAVE, n) } catch {} }
export const escolhaDeNivel = () => `<div class="niveis" role="group" aria-label="Dificuldade">${Object.entries(NIVEIS).map(([n, t]) => `<button type="button" data-acao="nivel" data-nivel="${n}" aria-pressed="${n === nivel}">${t}</button>`).join('')}</div>`

const R = 2, H = 1 // o robô é sempre o jogador 2; o humano, o 1
const porNivel = (facil, medio, dificil) => ({ facil, medio, dificil })[nivel]
const entre = (a, b) => a + Math.random() * (b - a)
const algum = (l) => l[Math.floor(Math.random() * l.length)]
const chance = (p) => Math.random() < p
const normal = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(Math.random() * 6.2832)

// ------------------------------------------------------------ mesas: cada função devolve o próximo lance
// Quatro em linha: olha alguns lances na frente
const LINHAS4 = []
for (let c = 0; c < COL; c++) for (let y = 0; y < LIN; y++) for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const l = [0, 1, 2, 3].map((n) => [c + dx * n, y + dy * n])
  if (l.every(([a, b]) => a >= 0 && a < COL && b >= 0 && b < LIN)) LINHAS4.push(l)
}
const ganhou4 = (g, c) => {
  const y = g[c].length - 1, j = g[c][y]
  return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dx, dy]) => {
    let n = 1
    for (const s of [1, -1]) for (let k = 1; k < 4 && g[c + dx * k * s]?.[y + dy * k * s] === j; k++) n++
    return n >= 4
  })
}
function valor4(g) {
  let v = 0
  for (const l of LINHAS4) {
    let meus = 0, dele = 0
    for (const [c, y] of l) { const j = g[c][y]; if (j === R) meus++; else if (j === H) dele++ }
    if (meus && !dele) v += [0, 1, 5, 22][meus]
    if (dele && !meus) v -= [0, 1, 5, 24][dele]
  }
  return v
}
const ORDEM4 = [3, 2, 4, 1, 5, 0, 6]
function busca4(g, j, fundo, a, b) {
  const livres = ORDEM4.filter((c) => g[c].length < LIN)
  if (!livres.length) return 0
  if (!fundo) return valor4(g)
  for (const c of livres) {
    g[c].push(j)
    const v = ganhou4(g, c) ? (j === R ? 1 : -1) * (1000 + fundo) : busca4(g, 3 - j, fundo - 1, a, b)
    g[c].pop()
    if (j === R) a = Math.max(a, v); else b = Math.min(b, v)
    if (a >= b) break
  }
  return j === R ? a : b
}
function jogaLigue(t) {
  const g = t.g.map((c) => [...c]), livres = ORDEM4.filter((c) => g[c].length < LIN)
  if (chance(porNivel(0.22, 0.06, 0))) return algum(livres)
  const fundo = porNivel(1, 3, 5)
  const notas = livres.map((c) => { g[c].push(R); const v = ganhou4(g, c) ? 9999 : busca4(g, H, fundo, -1e6, 1e6); g[c].pop(); return [v + Math.random() * porNivel(8, 2, 0.5), c] })
  return notas.sort((p, q) => q[0] - p[0])[0][1]
}

// Velha que some: a peça mais antiga sai quando entra a quarta
function buscaVelha(na, j, fundo) {
  if (!fundo) return 0
  let melhor = -99
  for (let k = 0; k < 9; k++) {
    if (na[1].includes(k) || na[2].includes(k)) continue
    const meu = [...na[j], k].slice(-3)
    const v = CASAS_VELHA.some((l) => l.every((x) => meu.includes(x))) ? 10 + fundo : -buscaVelha({ ...na, [j]: meu }, 3 - j, fundo - 1)
    if (v > melhor) melhor = v
    if (melhor > 9) break
  }
  return melhor
}
function jogaVelha(t) {
  const livres = [...Array(9).keys()].filter((k) => !t.na[1].includes(k) && !t.na[2].includes(k))
  if (chance(porNivel(0.4, 0.14, 0.02))) return algum(livres)
  const fundo = porNivel(1, 3, 6)
  return livres.map((k) => {
    const meu = [...t.na[R], k].slice(-3)
    const v = CASAS_VELHA.some((l) => l.every((x) => meu.includes(x))) ? 99 : -buscaVelha({ ...t.na, [R]: meu }, H, fundo)
    return [v + Math.random() * 0.5 + (k === 4 ? 0.2 : 0), k]
  }).sort((p, q) => q[0] - p[0])[0][1]
}

// Pontinhos: fecha o que der, evita dar o terceiro lado e, se não tiver jeito, entrega o menor pedaço
function jogaPontinhos(t) {
  const livres = [...Array(DEITADOS * 2).keys()].filter((k) => !t.tracos[k])
  const lados = (q, tr) => tracosDoQuadrado(q).filter((k) => tr[k]).length
  const quais = Array.from({ length: LADO * LADO }, (_, q) => q)
  const doTraco = (k) => quais.filter((q) => tracosDoQuadrado(q).includes(k))
  const fecha = livres.filter((k) => doTraco(k).some((q) => lados(q, t.tracos) === 3))
  if (fecha.length && !chance(porNivel(0.25, 0.04, 0))) return algum(fecha)
  const calmos = livres.filter((k) => doTraco(k).every((q) => lados(q, t.tracos) < 2))
  if (calmos.length && !chance(porNivel(0.3, 0.05, 0))) return algum(calmos)
  if (nivel === 'facil') return algum(livres)
  const entrega = (k) => { // quantos quadrados o outro leva em seguida
    const tr = { ...t.tracos, [k]: 1 }
    let n = 0
    for (;;) { const q = quais.find((x) => lados(x, tr) === 3); if (q == null) return n; tr[tracosDoQuadrado(q).find((x) => !tr[x])] = 1; n++ }
  }
  return livres.map((k) => [entrega(k) + Math.random() * 0.5, k]).sort((p, q) => p[0] - q[0])[0][1]
}

// Memória: só sabe o que já foi virado, e às vezes esquece
function jogaPares(t, f, mem) {
  const { lembra } = mem, fechadas = f.cartas.map((_, k) => k).filter((k) => !(k in t.achados) && k !== t.primeira)
  const sei = fechadas.filter((k) => lembra.get(k))
  if (t.primeira !== null) {
    const par = sei.find((k) => f.cartas[k] === f.cartas[t.primeira])
    if (par != null) return par
    const novas = fechadas.filter((k) => !lembra.has(k))
    return algum(novas.length ? novas : fechadas)
  }
  for (const k of sei) if (sei.some((o) => o !== k && f.cartas[o] === f.cartas[k])) return k
  const novas = fechadas.filter((k) => !lembra.has(k))
  return algum(novas.length ? novas : fechadas)
}
// cada vez que uma carta aparece é uma chance de guardar
function decora(t, mem) {
  mem.lembra ||= new Map()
  if (mem.decorou === t.total) return
  mem.decorou = t.total
  for (const k of [t.primeira, ...(t.errou || [])]) if (k != null && !mem.lembra.get(k)) mem.lembra.set(k, chance(porNivel(0.3, 0.6, 0.93)))
}

// Batalha: não olha os navios do outro. Procura onde os que faltam ainda cabem e persegue o que já acertou
function jogaBatalha(t) {
  const tiros = t.tiros[R], livres = [...Array(MAR * MAR).keys()].filter((k) => !tiros[k])
  const mortas = new Set(), vivos = [...FROTA]
  for (const n of t.afundados[R]) { const s = t.frota[H][n]; vivos.splice(vivos.indexOf(s[3]), 1); for (const c of casasDoNavio(s)) mortas.add(c) }
  const encosta = (k) => [...mortas].some((m) => Math.max(Math.abs((m % MAR) - (k % MAR)), Math.abs(Math.floor(m / MAR) - Math.floor(k / MAR))) <= 1)
  const feridas = Object.keys(tiros).map(Number).filter((k) => tiros[k] === 'fogo' && !mortas.has(k))
  const peso = {}
  for (const n of vivos) for (let y = 0; y < MAR; y++) for (let x = 0; x < MAR; x++) for (const d of [0, 1]) {
    if (!noMar(x + (d ? n - 1 : 0), y + (d ? 0 : n - 1))) continue
    const cs = casasDoNavio([x, y, d, n])
    if (cs.some((c) => tiros[c] === 'agua' || mortas.has(c) || encosta(c))) continue
    const toca = cs.filter((c) => feridas.includes(c)).length
    for (const c of cs) if (!tiros[c]) peso[c] = (peso[c] || 0) + (toca ? 40 ** toca : 1)
  }
  const bomba = !t.bombas[R] && !feridas.length && Object.keys(tiros).length >= 4
  if (chance(porNivel(0.45, 0.12, 0)) && !(feridas.length && chance(0.6))) return algum(livres)
  if (bomba) return BOMBA + livres.map((k) => [cruz(k).reduce((s, c) => s + (peso[c] || 0), 0) + Math.random(), k]).sort((p, q) => q[0] - p[0])[0][1]
  return livres.map((k) => [(peso[k] || 0) * (1 + Math.random() * 0.15) + Math.random() * 0.1, k]).sort((p, q) => q[0] - p[0])[0][1]
}

const mira = (x, y, erro) => [x + normal() * erro, y + normal() * erro].map((v) => Math.round(Math.max(-1600, Math.min(1600, v))))
const jogaDardos = () => (nivel === 'facil' ? mira(0, 0, 480) : mira(0, -600, porNivel(0, 230, 105)))
const jogaArco = (t) => mira(0, 0, porNivel(330, 170, 75) * (1 + t.feitos[R] * 0.13))

const jogaZerou = (t) => pensaZerou(t, R, { distrai: porNivel(0.2, 0.05, 0), esquece: porNivel(0.45, 0.15, 0), esperto: nivel !== 'facil' })

const LANCE = { zerou: jogaZerou, ligue: jogaLigue, velha: jogaVelha, pontinhos: jogaPontinhos, pares: jogaPares, batalha: jogaBatalha, dardos: jogaDardos, arco: jogaArco }
// tempo de pensar, em ms: o bastante pra ver a jogada anterior terminar
const DEMORA = { zerou: () => entre(1300, 2300), ligue: () => entre(1000, 1700), velha: () => entre(900, 1500), pontinhos: () => entre(650, 1100), batalha: () => entre(1900, 2500), arco: () => entre(3600, 4400),
  pares: (t) => (t.errou && t.primeira === null ? entre(1700, 2200) : entre(850, 1300)), dardos: (t) => (t.lances.at(-1)?.j === R ? entre(1500, 2000) : entre(2500, 3000)) }

// ------------------------------------------------------------ o robô na partida
// gravar(passo, valor): grava como o robô. entrega(m): mensagem ao vivo da corrida pra tela do humano.
export function criarRobo({ gravar, entrega, agora }) {
  let chave = '', mem = {}, corrida = null
  const limpar = () => { chave = ''; mem = {}; corrida = null }

  function mesa(f, i, a) {
    if (f.tipo === 'batalha' && !a[R]?.n) return gravar(i, { n: mem.frota || sortearFrota(), m: [] })
    const t = ESTADO[f.tipo](f, a)
    if (f.tipo === 'pares') decora(t, mem)
    if (t.fim || t.total < 0 || t.vez !== R) { mem.quando = null; return }
    if (mem.total !== t.total || mem.quando == null) { mem.total = t.total; mem.quando = Date.now() + DEMORA[f.tipo](t); return }
    if (Date.now() < mem.quando) return
    mem.quando = null
    const { _v, _em, ...antes } = a[R] || {}
    gravar(i, { ...antes, m: [...(antes.m || []), LANCE[f.tipo](t, f, mem)] })
  }
  const RAPIDOS = {
    arma(f, i, a, passou) { if (!a[R] && passou > (mem.t ??= entre(1.5, 3.5))) gravar(i, { n: sortearFrota() }) },
    cores(f, i, a, passou, resta) {
      if (passou < (mem.t ??= entre(1.1, 1.8)) || resta < 0.3) return
      mem.c ??= a[R]?.c || 0; mem.e ??= a[R]?.e || 0
      const erra = chance(porNivel(0.16, 0.08, 0.03)); erra ? mem.e++ : mem.c++
      mem.t = passou + porNivel(1.75, 1.15, 0.8) * entre(0.7, 1.35) + (erra ? 0.45 : 0)
      gravar(i, { c: mem.c, e: mem.e })
    },
    genius(f, i, a, passou) {
      if (a[R]?.fim) return
      mem.n ??= a[R]?.n || 0; mem.alvo ??= Math.max(1, Math.round(porNivel(4, 7, 11) + normal() * porNivel(1.3, 1.8, 2.2)))
      const leva = () => 1.6 + (mem.n + 1) * porNivel(1.15, 1, 0.85)
      if (passou < (mem.t ??= passou + leva())) return
      if (mem.n >= mem.alvo) return gravar(i, { n: mem.n, fim: true })
      gravar(i, { n: ++mem.n }); mem.t = passou + leva()
    },
    puxa(f, i, a, passou, resta) {
      const p = passou / f.dur; if (p < 0.235 || resta < 0.3) return
      mem.ritmo ??= porNivel(4.2, 5.8, 7.4) * entre(0.88, 1.12)
      const t = Math.floor((passou - f.dur * 0.235 - 0.2) * mem.ritmo * (1 + 0.12 * Math.sin(passou * 1.7)))
      if (t > (mem.puxou ?? a[R]?.t ?? 0)) { mem.puxou = t; gravar(i, { t }) }
    },
    reflexo(f, i, a, passou) {
      if (a[R]) return
      mem.ms ??= Math.round(entre(...porNivel([400, 680], [310, 460], [235, 330])))
      mem.cai ??= f.isca != null && chance(porNivel(0.22, 0.1, 0.03))
      if (mem.cai && passou * 1000 > f.isca + 300) return gravar(i, { queimou: true })
      if (passou * 1000 > f.espera + mem.ms) gravar(i, { ms: mem.ms })
    },
    anagrama(f, i, a, passou) {
      if (a[R]?.ok) return
      const letras = f.w.e.length
      mem.t ??= chance(porNivel(0.45, 0.2, 0.05)) ? 1e9 : (3 + letras * porNivel(2.6, 1.7, 0.95)) * entre(0.7, 1.4)
      if (passou > mem.t) gravar(i, { ok: true })
    },
  }

  // ---------- corridas: um relógio próprio, mais rápido que o da partida
  setInterval(() => {
    const c = corrida
    if (!c || document.visibilityState === 'hidden' || Date.now() - c.visto > 900) return
    const r = (agora() - c.desde) / 1000 - LARGADA
    if (!c.acabou) for (const q of c.piloto.anda(r, c.humano)) {
      if (q.at) entrega({ i: c.i, j: R, ...q })
      else gravar(c.i, q)
    }
    if (r > -1 && Date.now() - (c.mandou || 0) > 90) { c.mandou = Date.now(); entrega({ i: c.i, j: R, ...c.piloto.onde(r) }) }
  }, 40)

  return {
    limpar,
    // chamado a cada tique da partida
    pensa(f, ev, a, frota) {
      const k = `${ev.i}:${ev.desde}`
      if (k !== chave) { chave = k; mem = { frota }; corrida = null }
      const passou = (agora() - ev.desde) / 1000
      if (f.tipo === 'subida' || f.tipo === 'kart') {
        corrida ||= { i: ev.i, desde: ev.desde, piloto: new (f.tipo === 'kart' ? PilotoKart : PilotoSubida)(f, nivel, a[R]?.p || 0) }
        corrida.visto = Date.now(); corrida.acabou = placarCorrida(a).fim
        return
      }
      if (ESTADO[f.tipo]) return mesa(f, ev.i, a)
      RAPIDOS[f.tipo]?.(f, ev.i, a, passou, f.dur - passou)
    },
    // o que o humano transmitiu ao vivo
    ouviu(evento, m) {
      if (evento !== 'corrida' || !corrida || m.i !== corrida.i) return
      if (m.at) corrida.piloto.leva(m.at, m)
      else if (m.d != null) corrida.humano = { d: m.d, x: m.x, v: m.v, t: m.t }
    },
    // roupa nova a cada sala
    visual: () => ({ ...Object.fromEntries(Object.entries(LOJA).map(([c, l]) => [c, algum(l.itens).id])), personagem: 'robo' }),
  }
}
