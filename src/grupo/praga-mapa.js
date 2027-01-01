// Praga na estufa: o mapa e as regras, sem tela. Tudo sai das linhas da partida, então todo aparelho chega ao mesmo resultado.
// Unidade = 1 passo de ladrilho. A pessoa tem uns 0,6 de largura.
export const LARG = 38, ALT = 30
export const SALAS = [
  { id: 'viveiro', nome: 'Viveiro', x: 1, y: 1, w: 10, h: 8, cor: '#8fb07a' },
  { id: 'bombas', nome: 'Bombas', x: 14, y: 1, w: 10, h: 6, cor: '#8aa9b5' },
  { id: 'lab', nome: 'Laboratório', x: 27, y: 1, w: 10, h: 8, cor: '#b9b3c9' },
  { id: 'jardim', nome: 'Jardim', x: 12, y: 10, w: 14, h: 9, cor: '#a9c48c' },
  { id: 'deposito', nome: 'Depósito', x: 1, y: 12, w: 8, h: 8, cor: '#c4a983' },
  { id: 'energia', nome: 'Energia', x: 29, y: 12, w: 8, h: 7, cor: '#c9b978' },
  { id: 'copa', nome: 'Copa', x: 1, y: 23, w: 11, h: 6, cor: '#d3b3a0' },
  { id: 'composto', nome: 'Compostagem', x: 15, y: 22, w: 8, h: 7, cor: '#a98f74' },
  { id: 'orquideas', nome: 'Orquidário', x: 26, y: 22, w: 11, h: 7, cor: '#c7a3bd' },
]
const CORREDORES = [[11, 3, 3, 2], [24, 3, 3, 2], [4, 9, 2, 3], [4, 20, 2, 3], [32, 9, 2, 3], [32, 19, 2, 3], [18, 7, 2, 3], [9, 15, 3, 2], [26, 15, 3, 2], [18, 19, 2, 3], [12, 25, 3, 2], [23, 25, 3, 2]]
// móveis: não dá pra atravessar, mas dá pra ver por cima
export const MOVEIS = [
  ['canteiro', 3, 3, 2, 4], ['canteiro', 7, 3, 2, 4], ['tanque', 16, 2, 2, 2], ['tanque', 20, 2, 2, 2], ['bancada', 29, 3, 5, 1], ['bancada', 30, 6, 4, 1],
  ['sino', 18, 13, 2, 2], ['arvore', 14, 12, 1, 1], ['arvore', 23, 12, 1, 1], ['arvore', 14, 16, 1, 1], ['arvore', 23, 16, 1, 1],
  ['caixa', 2, 13, 2, 1], ['caixa', 6, 17, 2, 2], ['gerador', 34, 14, 2, 3], ['mesa', 5, 25, 3, 2], ['monte', 16, 26, 2, 2], ['monte', 20, 23, 2, 1],
  ['flores', 28, 24, 2, 3], ['flores', 34, 24, 2, 3],
]
// 0 = parede, 1 = chão, 2 = móvel
const grade = new Uint8Array(LARG * ALT)
const pinta = (x, y, w, h, v) => { for (let b = y; b < y + h; b++) for (let a = x; a < x + w; a++) grade[b * LARG + a] = v }
for (const s of SALAS) pinta(s.x, s.y, s.w, s.h, 1)
for (const c of CORREDORES) pinta(...c, 1)
for (const [, x, y, w, h] of MOVEIS) pinta(x, y, w, h, 2)
export const lugar = (x, y) => (x < 0 || y < 0 || x >= LARG || y >= ALT ? 0 : grade[Math.floor(y) * LARG + Math.floor(x)])
export const salaDe = (x, y) => SALAS.find((s) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h)?.nome || 'Corredor'

export const CORPO = 0.3
const livre = (x, y) => lugar(x - CORPO, y - CORPO) === 1 && lugar(x + CORPO, y - CORPO) === 1 && lugar(x - CORPO, y + CORPO) === 1 && lugar(x + CORPO, y + CORPO) === 1
// anda escorregando pela parede. Fantasma atravessa tudo
export function andar(p, dx, dy, fantasma) {
  if (fantasma) { p.x = Math.max(0.5, Math.min(LARG - 0.5, p.x + dx)); p.y = Math.max(0.5, Math.min(ALT - 0.5, p.y + dy)); return p }
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.12))
  for (let k = 0; k < n; k++) { if (livre(p.x + dx / n, p.y)) p.x += dx / n; if (livre(p.x, p.y + dy / n)) p.y += dy / n }
  return p
}
export function ve(ax, ay, bx, by) { // parede no caminho?
  const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.15)
  for (let k = 1; k < n; k++) if (!lugar(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n)) return false
  return true
}
// contorno do que se enxerga, em volta de (x, y)
export function visao(x, y, raio, n = 220) {
  const pts = []
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a)
    let d = 0
    while (d < raio && lugar(x + c * d, y + s * d)) d += 0.1
    if (d < raio) { let a0 = Math.max(0, d - 0.1); for (let t = 0; t < 5; t++) { const q = (a0 + d) / 2; if (lugar(x + c * q, y + s * q)) a0 = q; else d = q } } // acerta a beirada da parede
    // acima da pessoa aparece a face inteira da parede; dos lados, só um fio
    const mais = Math.min(raio, d + (s < 0 && lugar(x + c * d, y + s * d + 0.2) ? Math.min(0.8, 0.66 / -s) : 0.12))
    pts.push(x + c * mais, y + s * mais)
  }
  return pts
}

export const SINO = { x: 19, y: 14 }
export const nasce = (n, total) => { const a = (n / total) * Math.PI * 2 - Math.PI / 2; return { x: SINO.x + Math.cos(a) * 2.3, y: SINO.y + Math.sin(a) * 2.1 } }
// onde se faz cada tarefa. `ate`: tem segunda parte em outro lugar
export const TAREFAS = [
  { tipo: 'regar', nome: 'Regar as mudas', x: 6, y: 5 },
  { tipo: 'semear', nome: 'Semear', x: 9.9, y: 1.7 },
  { tipo: 'canos', nome: 'Ligar os canos', x: 19, y: 2.7 },
  { tipo: 'temperatura', nome: 'Acertar a temperatura', x: 23.3, y: 6.3 },
  { tipo: 'mistura', nome: 'Misturar o adubo', x: 31.5, y: 4.7 },
  { tipo: 'luzes', nome: 'Repetir o sinal', x: 36.3, y: 8.2 },
  { tipo: 'podar', nome: 'Tirar folhas secas', x: 12.7, y: 18.2 },
  { tipo: 'pulgoes', nome: 'Espantar pulgões', x: 25.2, y: 10.8 },
  { tipo: 'saco', nome: 'Levar o saco de terra', x: 1.8, y: 19.1, ate: { x: 22.2, y: 28.2 } },
  { tipo: 'fios', nome: 'Ligar os fios', x: 36.3, y: 12.8 },
  { tipo: 'lavar', nome: 'Lavar os vasos', x: 1.8, y: 28.2 },
  { tipo: 'regar', nome: 'Regar as orquídeas', x: 31.5, y: 28.2 },
  { tipo: 'podar', nome: 'Podar as orquídeas', x: 36.3, y: 22.8 },
  { tipo: 'mexer', nome: 'Mexer a composteira', x: 18.7, y: 27.3 },
  { tipo: 'mistura', nome: 'Separar os sacos', x: 8.3, y: 12.8 },
]
export const QUADRO = { x: 29.8, y: 18.1, nome: 'Acender as luzes' }
export const VALVULAS = [{ x: 14.8, y: 6.2, nome: 'Fechar a válvula' }, { x: 11.2, y: 23.8, nome: 'Fechar a válvula' }]
export const TOCAS = [[{ x: 1.8, y: 8.2 }, { x: 2, y: 15.5 }, { x: 13, y: 10.9 }], [{ x: 27.8, y: 8.2 }, { x: 30, y: 13 }, { x: 26.8, y: 28.1 }]]

// ------------------------------------------------------------ regras
const rapido = typeof location !== 'undefined' && new URLSearchParams(location.search).has('teste-rapido')
export const RODADAS = 9, PRIMEIRA = 3 // regras, contagem, papel; depois, por rodada: solta, reunião, resultado
export const RECARGA = rapido ? 5 : 24, RECARGA_SABOTAGEM = rapido ? 4 : 26, GAS = rapido ? 12 : 45
export const quantasPragas = (n) => (n >= 7 ? 2 : 1)

// vale este lance agora? `m` é o mundo naquele ponto
export function vale(m, j, x, em) {
  if (m.fim || m.chamada || !x) return false
  const vivo = m.vivos.has(j), praga = m.pragas.includes(j)
  switch (x.k) {
    case 'murcha': return vivo && praga && m.vivos.has(x.alvo) && !m.pragas.includes(x.alvo)
    case 'avisa': return vivo && m.corpos.some((c) => c.j === x.corpo)
    case 'sino': return vivo && !m.sinos[j] && m.sab?.t !== 'gas'
    case 'sabota': return praga && !m.sab && em - m.livreEm > (RECARGA_SABOTAGEM - 2) * 1000
    case 'arruma': return vivo && !!m.sab && !m.sab.ok.includes(x.p)
    case 'gas': return m.sab?.t === 'gas' && em - m.sab.em > GAS * 1000 - 700
    case 'caiu': return m.todos.includes(x.alvo) && !m.fora.has(x.alvo)
  }
  return false
}
function lance(m, { j, m: x, em }) {
  if (!vale(m, j, x, em)) return
  if (x.k === 'murcha') { m.vivos.delete(x.alvo); m.corpos.push({ j: x.alvo, x: x.x, y: x.y, em }); m.por[x.alvo] = j; m.murchou[j] = (m.murchou[j] || 0) + 1 }
  if (x.k === 'avisa') m.chamada = { j, corpo: x.corpo }
  if (x.k === 'sino') { m.chamada = { j }; m.sinos[j] = true }
  if (x.k === 'sabota') m.sab = { t: x.t, em, ok: [] }
  if (x.k === 'arruma') { m.sab.ok.push(x.p); if (m.sab.t === 'luz' || m.sab.ok.length > 1) { m.sab = null; m.livreEm = em } }
  if (x.k === 'gas') m.fim = { lado: 'pragas', como: 'gas' }
  if (x.k === 'caiu') { m.vivos.delete(x.alvo); m.fora.add(x.alvo) }
  conta(m)
}
function conta(m) { // alguém já venceu?
  if (m.fim) return
  const p = [...m.vivos].filter((j) => m.pragas.includes(j)).length, n = m.vivos.size - p
  if (!p) m.fim = { lado: 'mudas', como: m.pragas.every((j) => m.fora.has(j)) ? 'fugiu' : 'expulsa' }
  else if (p >= n) m.fim = { lado: 'pragas', como: 'murcharam' }
}
const tarefas = (m) => {
  let feitas = 0, total = 0
  for (const j of m.todos) if (!m.pragas.includes(j) && !m.fora.has(j)) { total += m.lista[j].length; feitas += m.feitas[j].size }
  m.total = total; m.prontas = feitas
  if (!m.fim && total && feitas >= total) m.fim = { lado: 'mudas', como: 'tarefas' }
}
// quem a reunião expulsou: o mais votado, sem empate e com mais votos que "pular"
export function apurar(m, a) {
  const n = {}
  for (const j of m.vivos) { const v = a?.[j]?.v; if (v != null) n[v] = (n[v] || 0) + 1 }
  const l = Object.keys(n).map(Number).sort((x, y) => n[y] - n[x]), um = l[0]
  return { n, sai: um == null || um < 0 || (l[1] != null && n[l[1]] === n[um]) ? null : um }
}
const guardados = new WeakMap()
export function mundo(st) {
  if (guardados.has(st)) return guardados.get(st)
  const { pragas, lista } = st.inicio.jogo.conteudo, todos = st.inicio.slots
  const m = { todos, pragas, lista, vivos: new Set(todos), fora: new Set(), feitas: Object.fromEntries(todos.map((j) => [j, new Set()])), corpos: [], chamada: null, sab: null, livreEm: 0, por: {}, murchou: {}, sinos: {}, certos: {}, fim: null, saiu: null, rodada: 0, total: 0, prontas: 0 }
  for (let r = 0; r < RODADAS && !m.fim; r++) {
    const i = PRIMEIRA + 3 * r
    if (i > st.ev.i) break
    Object.assign(m, { rodada: r, corpos: [], chamada: null, sab: null, saiu: null, livreEm: st.quando?.[i] ?? 0 })
    for (const l of st.lances[i] || []) lance(m, l)
    for (const j of todos) for (const t of st.resp[i]?.[j]?.f || []) if (lista[j].includes(t)) m.feitas[j].add(t)
    tarefas(m)
    if (m.fim || st.ev.i < i + 2) continue
    const a = st.resp[i + 1] || {}, { sai } = apurar(m, a)
    for (const j of m.vivos) if (!pragas.includes(j) && pragas.includes(a[j]?.v)) m.certos[j] = (m.certos[j] || 0) + 1
    m.saiu = { j: sai, vivosAntes: [...m.vivos] }
    if (sai != null) { m.vivos.delete(sai); m.por[sai] = -1 }
    conta(m); tarefas(m)
  }
  if (!m.fim && st.ev.i >= PRIMEIRA + 3 * RODADAS) m.fim = { lado: 'pragas', como: 'tempo' }
  guardados.set(st, m)
  return m
}
export const venceram = (m) => (m.fim ? m.todos.filter((j) => m.pragas.includes(j) === (m.fim.lado === 'pragas')) : [])
