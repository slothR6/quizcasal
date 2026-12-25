// Jogos de disputa. Dois jeitos de funcionar:
// - de mesa (vez de um, vez do outro): cada jogador guarda só a lista das próprias jogadas, { m: [...] }, e os dois
//   celulares refazem a partida inteira a partir das duas listas. `partida()` faz isso.
// - ao mesmo tempo: cada um joga no próprio ritmo e guarda o placar, que aparece ao vivo no outro.
// A tela é montada uma vez e depois só atualizada (`pintar`), pra queda, virada e explosão animarem de verdade.
import { som, nota } from './som.js'
import { corrida, preparaKart, placarCorrida } from './corrida.js'
import { visuais, item, marcaSvg } from './visual.js'
import { criarRegras, montaZerou, pintaZerou, toqueZerou } from './zerou.js'
import { dardos, arco, cena, POR_VEZ, VISITAS, FLECHAS } from './mira.js'

export const TEMPO_DISPUTA = { zerou: 300, ligue: 240, arma: 60, batalha: 420, pontinhos: 360, velha: 100, pares: 300, cores: 30, genius: 75, puxa: 13, dardos: 330, arco: 330, subida: 215, kart: 144 }
export const REGRAS_DISPUTA = {
  linha: ['Na sua vez, toque numa coluna pra soltar uma peça.', 'Ganha quem juntar quatro seguidas: deitadas, em pé ou na diagonal.', 'São três partidas.'],
  batalha: ['Esconda os seus quatro navios.', 'Na sua vez, atire no mar do outro. Acertou, atira de novo.', 'Cada um tem uma bomba, que pega cinco casas de uma vez.', 'Ganha quem afundar mais navios.'],
  pontinhos: ['Na sua vez, ligue dois pontos vizinhos.', 'Quem fecha um quadrado fica com ele e joga de novo.', 'Ganha quem tiver mais quadrados no fim.'],
  velha: ['É jogo da velha, mas cada um só tem três peças na mesa.', 'Ao pôr a quarta, a sua mais antiga some. Ela fica clarinha pra avisar.', 'Junte três em linha. São cinco partidas.'],
  zerou: ['Jogue uma carta da mesma cor, do mesmo número ou do mesmo símbolo da que está na mesa. Não tem? Compre uma, e se ela servir pode jogar na hora.', 'Pula e Inverte tiram a vez do outro. O +2 faz comprar duas e perder a vez. O Coringa troca a cor.', 'O +4 só vale se você não tiver a cor da mesa. Dá pra blefar, mas quem recebe pode duvidar: se era blefe, você compra 4; se não era, quem duvidou compra 6.', 'Com duas cartas na mão, toque em "Última!" antes de jogar. Se esquecer, o outro pode te pegar e você compra duas.', 'Ganha quem zerar a mão. São três partidas.'],
  pares: ['Na sua vez, vire duas cartas.', 'Se forem iguais, o par é seu e você joga de novo.', 'Ganha quem achar mais pares.'],
  cores: ['Aparece o nome de uma cor pintado com outra tinta.', 'Primeira rodada: toque na cor da tinta. Segunda: toque na cor que está escrita.', 'Acerto vale 1, erro tira 1. São 30 segundos.'],
  genius: ['As cores piscam numa ordem. Repita igual.', 'A cada acerto entra mais uma. Errou, acabou pra você.', 'Vale 1 ponto por ordem completa.'],
  dardos: ['Segure o dardo e jogue com um movimento rápido pra cima, como se fosse de verdade.', 'A força decide a altura e a direção decide o lado. A régua mostra a força dos seus últimos dardos.', 'O anel de fora vale o dobro, o do meio vale o triplo, e a mosca vale 50.', 'São três vezes de três dardos. Ganha quem somar mais.'],
  arco: ['Segure pra abrir a mira e arraste até o alvo. Solte pra atirar.', 'A mão firma no começo e cansa depois. Quando o anel enche, a flecha sai sozinha.', 'O vento empurra a flecha: mire um pouco pro lado contrário.', 'São cinco flechas, e o alvo fica cada vez mais longe.'],
  subida: ['Cada toque é um pulo. Seu personagem sobe dentro de uma bolha colorida.', 'A bolha atravessa tudo que for da cor dela e estoura no resto. A estrela troca a cor.', 'Cuidado com as armadilhas de cara brava: nessas, só passando na hora certa.', 'Estourou, volta pra última bandeira. São três torres, e ganha quem chegar primeiro no topo.'],
  kart: ['O kart acelera sozinho. Arraste o dedo pra virar (no computador, use as setas).', 'Na curva, segure "Derrapar": o kart fecha mais e junta faísca azul, laranja e rosa. Solte pra sair com turbo.', 'Aperte "Derrapar" bem na hora do "Já!" pra largar na frente.', 'As caixas sorteiam poder ou azar. Placa laranja dá turbo, e a rampa faz voar.', 'São três voltas. Quem cruza a linha primeiro ganha.'],
  puxa: ['Espere o "Já!" e toque no botão o mais rápido que puder.', 'A corda anda pro lado de quem toca mais.', 'São três puxadas.'],
}
const contra = (j) => (j === 1 ? 2 : 1)
const PONTARIA = ['dardos', 'arco']
const CORRIDAS = ['subida', 'kart']
const MESAS = ['zerou', 'ligue', 'batalha', 'pontinhos', 'velha', 'pares', ...PONTARIA]
// na mesa, o lance que decide fica à vista antes do resultado
export const PAUSA_NO_FIM = { ...Object.fromEntries(MESAS.map((t) => [t, 2000])), batalha: 3400, dardos: 2600, arco: 2800, subida: 3000, kart: 3000 }

export function fasesDisputa(jogo, add, revela) {
  const c = jogo.conteudo
  const quem = (n) => (n % 2 ? contra(c.comeca) : c.comeca)
  const rodadas = (tipo, titulo, extra = () => ({}), dur = revela - 3) => {
    for (let n = 0; n < c.rodadas; n++) {
      const base = { titulo, ...(c.rodadas > 1 ? { n: n + 1, de: c.rodadas } : {}), comeca: quem(n), ...extra(n) }
      const e = add({ tipo, ...base })
      add({ tipo: 'revela', ref: e, ...base, dur })
    }
  }
  if (jogo.tipo === 'linha') rodadas('ligue', 'Partida')
  if (jogo.tipo === 'zerou') rodadas('zerou', 'Zerou', (n) => ({ semente: c.sementes[n] }))
  if (jogo.tipo === 'dardos') rodadas('dardos', 'Dardos', undefined, revela)
  if (jogo.tipo === 'arco') rodadas('arco', 'Arco', () => ({ ventos: c.ventos }), revela)
  if (jogo.tipo === 'subida') rodadas('subida', 'Subida', (n) => ({ fase: n, semente: c.sementes[n] }), revela - 5)
  if (jogo.tipo === 'kart') rodadas('kart', 'Kart', (n) => ({ fase: n, semente: c.sementes[n] }), revela - 5)
  if (jogo.tipo === 'pontinhos') rodadas('pontinhos', 'Pontinhos')
  if (jogo.tipo === 'velha') rodadas('velha', 'Velha', undefined, revela - 4)
  if (jogo.tipo === 'pares') rodadas('pares', 'Memória', () => ({ cartas: c.cartas }))
  if (jogo.tipo === 'cores') rodadas('cores', 'Cores', (n) => ({ serie: c.series[n], regra: n % 2 ? 'palavra' : 'tinta' }))
  if (jogo.tipo === 'genius') rodadas('genius', 'Sequência', (n) => ({ ordem: c.ordens[n] }))
  if (jogo.tipo === 'puxa') rodadas('puxa', 'Cabo', undefined, revela - 4)
  if (jogo.tipo === 'batalha') {
    const base = { titulo: 'Batalha', comeca: c.comeca }
    const r = add({ tipo: 'arma', ...base })
    const e = add({ tipo: 'batalha', ref: r, ...base })
    add({ tipo: 'revela', ref: e, ...base, dur: revela })
  }
}

// ------------------------------------------------------------ regras das mesas
// refaz a partida: joga(quem, lance) devolve { invalida, denovo, fim }
function partida(f, a, joga) {
  const m = { 1: a?.[1]?.m || [], 2: a?.[2]?.m || [] }, k = { 1: 0, 2: 0 }
  let vez = f.comeca, total = 0, fim = false
  while (!fim && k[vez] < m[vez].length) {
    const r = joga(vez, m[vez][k[vez]++]) || {}
    if (r.invalida) break
    total++
    fim = !!r.fim
    if (!r.denovo && !fim) vez = contra(vez)
  }
  return { vez, total, fim }
}
const maior = (p) => (p[1] === p[2] ? null : p[1] > p[2] ? 1 : 2)

export const COL = 7, LIN = 6
function ligue(f, a) {
  const g = Array.from({ length: COL }, () => []), pecas = []
  let linha = null
  const t = partida(f, a, (j, c) => {
    if (!g[c] || g[c].length >= LIN) return { invalida: true }
    const y = g[c].push(j) - 1
    pecas.push({ c, y, j })
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const l = [[c, y]]
      for (const s of [1, -1]) for (let n = 1; n < 4; n++) {
        if (g[c + dx * n * s]?.[y + dy * n * s] !== j) break
        l.push([c + dx * n * s, y + dy * n * s])
      }
      if (l.length >= 4) linha = l.sort((p, q) => p[0] - q[0] || p[1] - q[1])
    }
    return { fim: !!linha || pecas.length === COL * LIN }
  })
  const venceu = linha ? t.vez : null
  return { ...t, g, pecas, linha, venceu, pontos: { 1: +(venceu === 1), 2: +(venceu === 2) } }
}

export const CASAS_VELHA = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]
function velha(f, a) {
  const na = { 1: [], 2: [] } // casas de cada um, da mais antiga pra mais nova
  let linha = null
  const t = partida(f, a, (j, k) => {
    if (na[1].includes(k) || na[2].includes(k)) return { invalida: true }
    na[j].push(k)
    if (na[j].length > 3) na[j].shift()
    linha = CASAS_VELHA.find((l) => l.every((x) => na[j].includes(x))) || null
    return { fim: !!linha }
  })
  const venceu = linha ? t.vez : null
  return { ...t, na, linha, venceu, pontos: { 1: +(venceu === 1), 2: +(venceu === 2) } }
}

// pontinhos: LADO x LADO quadrados. Traços "h" (deitados) vêm primeiro, depois os "v" (em pé).
export const LADO = 4, DEITADOS = LADO * (LADO + 1)
export const tracosDoQuadrado = (q) => { const x = q % LADO, y = Math.floor(q / LADO); return [y * LADO + x, (y + 1) * LADO + x, DEITADOS + y * (LADO + 1) + x, DEITADOS + y * (LADO + 1) + x + 1] }
function pontinhos(f, a) {
  const tracos = {}, donos = {}, pontos = { 1: 0, 2: 0 }
  const t = partida(f, a, (j, k) => {
    if (!(k >= 0 && k < DEITADOS * 2) || tracos[k]) return { invalida: true }
    tracos[k] = j
    let fechou = false
    for (let q = 0; q < LADO * LADO; q++) if (!donos[q] && tracosDoQuadrado(q).every((x) => tracos[x])) { donos[q] = j; pontos[j]++; fechou = true }
    return { denovo: fechou, fim: pontos[1] + pontos[2] === LADO * LADO }
  })
  return { ...t, tracos, donos, pontos, venceu: maior(pontos) }
}

function pares(f, a) {
  const achados = {}, pontos = { 1: 0, 2: 0 }
  let primeira = null, errou = null
  const t = partida(f, a, (j, k) => {
    if (!(k in f.cartas) || k in achados || k === primeira) return { invalida: true }
    if (primeira === null) { primeira = k; errou = null; return { denovo: true } }
    const p = primeira
    primeira = null
    if (f.cartas[p] !== f.cartas[k]) { errou = [p, k]; return {} }
    achados[p] = achados[k] = j
    pontos[j]++
    return { denovo: true, fim: pontos[1] + pontos[2] === f.cartas.length / 2 }
  })
  return { ...t, achados, primeira, errou, pontos, venceu: maior(pontos) }
}

// batalha: cada navio é [x, y, deitado, tamanho]
export const MAR = 7, FROTA = [4, 3, 3, 2]
export const casasDoNavio = ([x, y, d, n]) => Array.from({ length: n }, (_, k) => (y + (d ? 0 : k)) * MAR + x + (d ? k : 0))
export const noMar = (x, y) => x >= 0 && x < MAR && y >= 0 && y < MAR
// a bomba pega a casa e as quatro vizinhas. O lance dela é guardado como BOMBA + casa.
export const BOMBA = 100
export const cruz = (k) => [[0, 0], [0, -1], [1, 0], [0, 1], [-1, 0]].map(([dx, dy]) => [(k % MAR) + dx, Math.floor(k / MAR) + dy]).filter(([x, y]) => noMar(x, y)).map(([x, y]) => y * MAR + x)
// cabe se está dentro do mar e não encosta em nenhum outro
function cabe(frota, n, s) {
  const [x, y, d, t] = s
  if (!noMar(x, y) || !noMar(x + (d ? t - 1 : 0), y + (d ? 0 : t - 1))) return false
  const dos = frota.filter((_, k) => k !== n).flatMap(casasDoNavio)
  return casasDoNavio(s).every((c) => dos.every((o) => Math.max(Math.abs((c % MAR) - (o % MAR)), Math.abs(Math.floor(c / MAR) - Math.floor(o / MAR))) > 1))
}
// o lugar livre mais perto de onde a pessoa largou o navio
function encaixar(frota, n, [x, y, d, t]) {
  let melhor = null, perto = 2.6
  for (let v = 0; v < MAR; v++) for (let u = 0; u < MAR; u++) {
    const longe = Math.hypot(u - x, v - y)
    if (longe < perto && cabe(frota, n, [u, v, d, t])) { perto = longe; melhor = [u, v, d, t] }
  }
  return melhor
}
export function sortearFrota() {
  for (;;) {
    const ocupadas = new Set(), frota = []
    for (const n of FROTA) for (let t = 0; t < 60; t++) {
      const d = Math.random() < 0.5, s = [Math.floor(Math.random() * (d ? MAR - n + 1 : MAR)), Math.floor(Math.random() * (d ? MAR : MAR - n + 1)), +d, n]
      const cs = casasDoNavio(s)
      if (cs.some((c) => ocupadas.has(c))) continue
      // sem navio encostado: conta também as casas em volta
      for (const c of cs) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const x = (c % MAR) + dx, y = Math.floor(c / MAR) + dy; if (noMar(x, y)) ocupadas.add(y * MAR + x) }
      frota.push(s)
      break
    }
    if (frota.length === FROTA.length) return frota
  }
}
function batalha(f, a) {
  const frota = { 1: a?.[1]?.n, 2: a?.[2]?.n }, pontos = { 1: 0, 2: 0 }
  const tiros = { 1: {}, 2: {} } // tiros[j][casa] = 'agua' | 'fogo', dados por j no mar do outro
  const afundados = { 1: [], 2: [] } // navios que j afundou
  const bombas = { 1: false, 2: false } // quem já usou a sua
  if (!frota[1] || !frota[2]) return { vez: f.comeca, total: -1, fim: false, tiros, afundados, bombas, frota, pontos, venceu: null }
  const t = partida(f, a, (j, k) => {
    const bomba = k >= BOMBA, onde = bomba ? k - BOMBA : k
    if (!(onde >= 0 && onde < MAR * MAR) || tiros[j][onde] || (bomba && bombas[j])) return { invalida: true }
    if (bomba) bombas[j] = true
    let acertou = false
    for (const c of bomba ? cruz(onde) : [onde]) {
      if (tiros[j][c]) continue
      const n = frota[contra(j)].findIndex((s) => casasDoNavio(s).includes(c))
      tiros[j][c] = n < 0 ? 'agua' : 'fogo'
      if (n < 0) continue
      acertou = true
      if (casasDoNavio(frota[contra(j)][n]).every((x) => tiros[j][x])) { afundados[j].push(n); pontos[j]++ }
    }
    return { denovo: acertou, fim: pontos[j] === FROTA.length }
  })
  return { ...t, frota, tiros, afundados, bombas, pontos, venceu: maior(pontos) }
}
const zerou = criarRegras(partida)
export const ESTADO = { zerou, ligue, velha, pontinhos, pares, batalha, dardos, arco }

const saldo = (r) => Math.max(0, (r?.c || 0) - (r?.e || 0))
const FORCA = 24 // toques de vantagem pra puxar a corda toda
export function pontosDisputa(f, a) {
  if (ESTADO[f.tipo]) return ESTADO[f.tipo](f, a).pontos
  if (CORRIDAS.includes(f.tipo)) return placarCorrida(a).pontos
  if (f.tipo === 'cores') return { 1: saldo(a[1]), 2: saldo(a[2]) }
  if (f.tipo === 'genius') return { 1: a[1]?.n || 0, 2: a[2]?.n || 0 }
  if (f.tipo === 'puxa') { const v = maior({ 1: a[1]?.t || 0, 2: a[2]?.t || 0 }); return { 1: +(v === 1), 2: +(v === 2) } }
  return { 1: 0, 2: 0 }
}
export const completoDisputa = (f, a) => (f.tipo === 'arma' ? !!a : f.tipo === 'genius' ? !!a?.fim : false)
export function acabouDisputa(f, a) {
  if (ESTADO[f.tipo]) return ESTADO[f.tipo](f, a).fim
  if (CORRIDAS.includes(f.tipo)) return placarCorrida(a).fim
  if (f.tipo === 'puxa') return Math.abs((a[1]?.t || 0) - (a[2]?.t || 0)) >= FORCA
  return completoDisputa(f, a[1]) && completoDisputa(f, a[2])
}

// ------------------------------------------------------------ desenhos
export const FIGURAS = {
  sol: '<circle cx="32" cy="32" r="12" class="a"/><path class="t" d="M32 6v8M32 50v8M6 32h8M50 32h8M14 14l6 6M44 44l6 6M50 14l-6 6M20 44l-6 6"/>',
  lua: '<path class="b" d="M42 8a25 25 0 1 0 14 34A21 21 0 0 1 42 8z"/><circle cx="50" cy="16" r="3" class="a"/>',
  coracao: '<path class="v" d="M32 55C10 40 6 28 10 19c5-10 17-9 22 1 5-10 17-11 22-1 4 9 0 21-22 36z"/>',
  peixe: '<path class="b" d="M6 32c10-16 28-16 38 0-10 16-28 16-38 0z"/><path class="v" d="M42 32l15-12v24z"/><circle cx="17" cy="29" r="3" fill="#fff"/>',
  folha: '<path class="g" d="M10 54C6 24 26 8 56 8c0 30-16 48-46 46z"/><path class="t" d="M10 54L40 24" stroke="#fff"/>',
  barco: '<path class="v" d="M6 40h52l-9 15H15z"/><path class="a" d="M34 6v30h20z"/><path class="b" d="M29 14v22H13z"/>',
  chave: '<circle cx="20" cy="22" r="13" class="a"/><circle cx="20" cy="22" r="5" fill="#fff"/><path d="M28 32l26 24M44 47l7-7M37 40l6-6" class="t gr"/>',
  chuva: '<path class="v" d="M5 32a27 25 0 0 1 54 0z"/><path class="t" d="M32 32v19a6 6 0 0 1-12 0M32 7V3"/>',
  xicara: '<path class="g" d="M8 22h38v18a16 16 0 0 1-16 16h-6A16 16 0 0 1 8 40z"/><path class="t" d="M46 27h5a7 7 0 0 1 0 15h-6M20 6c-4 5 4 6 0 11M33 6c-4 5 4 6 0 11"/>',
  estrela: '<path class="a" d="M32 5l8 18 19 2-14 13 4 20-17-10-17 10 4-20L5 25l19-2z"/>',
}
// navios vistos de cima, com a proa pra direita (ou pra baixo, em pé). Cada casa tem 100 de lado.
const torre = (x, l = 1) => `<path class="cano" d="M${x} 44h${34 * l}M${x} 56h${34 * l}"/><circle class="torre" cx="${x}" cy="50" r="14"/>`
const ponte = (x, w) => `<rect class="ponte" x="${x}" y="34" width="${w}" height="32" rx="6"/><path class="vidro" d="M${x + w - 8} 40v20"/>`
const CONVES = {
  4: `${torre(78, -1)}${ponte(122, 104)}<circle class="torre" cx="146" cy="50" r="9"/><circle class="torre" cx="174" cy="50" r="9"/>${torre(272)}`,
  3: `${ponte(58, 84)}<circle class="torre" cx="82" cy="50" r="9"/>${torre(190)}`,
  2: `${ponte(44, 48)}${torre(118)}`,
}
const casco = (n) => { const L = n * 100; return `M10 36Q12 20 32 20H${L - 84}Q${L - 30} 22 ${L - 6} 50Q${L - 30} 78 ${L - 84} 80H32Q12 80 10 64Z` }
export const desenhoNavio = (n, d) => { const L = n * 100; return `<svg viewBox="0 0 ${d ? L : 100} ${d ? 100 : L}"><g${d ? '' : ' transform="translate(100 0) rotate(90)"'}><path class="casco" d="${casco(n)}"/><path class="conves" d="M22 40Q24 30 38 30H${L - 86}Q${L - 48} 33 ${L - 28} 50Q${L - 48} 67 ${L - 86} 70H38Q24 70 22 60Z"/>${CONVES[n]}</g></svg>` }
const TINTAS = [['vermelho', '#c0392b'], ['azul', '#2f6fb0'], ['verde', '#2f8f5b'], ['amarelo', '#d99a1c']]
const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function criarDisputa({ app, esc, nome, eu, outro, gravar, transmitir, faixa, rascunho, meu, umaVez }) {
  const O = () => esc(nome(outro()))
  const classe = (j) => (j === eu() ? 'meu' : 'dele')
  const inicial = (j) => esc([...nome(j)][0]?.toUpperCase() || '')

  // ---------- montagem de cada mesa (vazia) e o que muda a cada lance
  const montar = {
    ligue: () => `<div class="tampo quatro" style="--r:1.12"><div class="pecas"></div><div class="furos"></div><div class="colunas-mesa">${Array.from({ length: COL }, (_, x) => `<button data-mudo data-acao="lance" data-k="${x}" aria-label="Coluna ${x + 1}"></button>`).join('')}</div></div>`,
    zerou: montaZerou,
    velha: () => `<div class="tampo velha" style="--r:1"><svg class="grade" viewBox="0 0 300 300"><path d="M100 12v276M200 12v276M12 100h276M12 200h276"/><path class="risco" d=""/></svg>${Array.from({ length: 9 }, (_, k) => `<button data-mudo data-acao="lance" data-k="${k}" aria-label="Casa ${k + 1}"></button>`).join('')}</div>`,
    pontinhos: () => {
      const p = (n) => 30 + n * 100, L = 60 + LADO * 100
      let quadrados = '', tracos = '', pontos = ''
      for (let q = 0; q < LADO * LADO; q++) { const x = p(q % LADO), y = p(Math.floor(q / LADO)); quadrados += `<g data-q="${q}"><rect x="${x + 7}" y="${y + 7}" width="86" height="86"/><text x="${x + 50}" y="${y + 66}"></text></g>` }
      for (let k = 0; k < DEITADOS * 2; k++) {
        const h = k < DEITADOS, n = h ? k : k - DEITADOS, w = h ? LADO : LADO + 1, x = p(n % w), y = p(Math.floor(n / w))
        const m = h ? `${x},${y} ${x + 50},${y - 46} ${x + 100},${y} ${x + 50},${y + 46}` : `${x},${y} ${x + 46},${y + 50} ${x},${y + 100} ${x - 46},${y + 50}`
        tracos += `<g data-t="${k}"><line x1="${x}" y1="${y}" x2="${h ? x + 100 : x}" y2="${h ? y : y + 100}"/><polygon points="${m}" role="button" aria-label="Traço ${k + 1}" data-acao="lance" data-k="${k}"/></g>`
      }
      for (let y = 0; y <= LADO; y++) for (let x = 0; x <= LADO; x++) pontos += `<circle cx="${p(x)}" cy="${p(y)}" r="9"/>`
      return `<div class="tampo pontinhos" style="--r:1"><svg viewBox="0 0 ${L} ${L}">${quadrados}${tracos}<g class="pontos">${pontos}</g></svg></div>`
    },
    pares: (f) => `<div class="tampo cartas" style="--r:.8">${f.cartas.map((s, k) => `<button data-mudo data-acao="lance" data-k="${k}" aria-label="Carta ${k + 1}"><span class="vira"><i class="costas"></i><i class="cara"><svg viewBox="0 0 64 64">${FIGURAS[s]}</svg></i></span></button>`).join('')}</div>`,
    batalha: () => `<div class="mares">${ladoMar(false)}${ladoMar(true)}</div>`,
  }
  const mar = (toca) => `<div class="navios"></div>${Array.from({ length: MAR * MAR }, (_, k) => (toca ? `<button data-mudo data-acao="lance" data-k="${k}" data-casa="${k}" aria-label="Casa ${k + 1}"></button>` : `<span data-casa="${k}"></span>`)).join('')}`
  for (const t of PONTARIA) montar[t] = () => '<div class="cena"><canvas></canvas></div>'
  const ladoMar = (seu) => `<div class="lado-mar ${seu ? 'mar-seu' : 'mar-alvo'}"><p class="frota ${seu ? 'meu' : 'dele'}"><b>${seu ? 'Seu mar' : `Mar de ${O()}`}</b><span data-frota>${FROTA.map((n, k) => `<svg data-n="${k}" viewBox="0 0 ${n * 100} 100" style="--n:${n}"><path d="${casco(n)}"/></svg>`).join('')}</span></p><div class="tampo mar" style="--r:1">${mar(!seu)}<p class="grito-mar" aria-live="polite"></p></div></div>`
  const navio = ([x, y, d, n], c = '', extra = '') => `<i class="navio ${c}" ${extra} style="left:${(x / MAR) * 100}%;top:${(y / MAR) * 100}%;width:${((d ? n : 1) / MAR) * 100}%;height:${((d ? 1 : n) / MAR) * 100}%">${desenhoNavio(n, d)}</i>`

  const pintar = {
    ligue(el, t, viu) {
      const caixa = el.querySelector('.pecas')
      while (caixa.children.length > t.pecas.length) caixa.lastChild.remove()
      t.pecas.slice(caixa.children.length).forEach((p) => {
        const i = document.createElement('i')
        i.className = classe(p.j)
        const marca = item('marca', visuais(eu())[p.j]).id
        if (marca !== 'auto') i.innerHTML = `<svg viewBox="0 0 100 100">${marcaSvg(marca)}</svg>`
        i.style.cssText = `left:${(p.c / COL) * 100}%;bottom:${(p.y / LIN) * 100}%`
        caixa.append(i)
        if (!viu || calmo()) return
        // queda com peso: acelera, bate, quica duas vezes e assenta
        const casas = LIN - p.y + 0.4, y = (n) => `translateY(${-n * 100}%)`, q = Math.min(0.55, casas * 0.11)
        const dur = 170 * Math.sqrt(casas) + 260, bate = (170 * Math.sqrt(casas)) / dur, r = 1 - bate
        i.animate([
          { transform: y(casas), easing: 'cubic-bezier(.45,0,.9,.55)' },
          { transform: y(0), offset: bate, easing: 'cubic-bezier(.1,.6,.4,1)' },
          { transform: y(q), offset: bate + r * 0.32, easing: 'cubic-bezier(.6,0,.9,.4)' },
          { transform: y(0), offset: bate + r * 0.62, easing: 'cubic-bezier(.1,.6,.4,1)' },
          { transform: y(q * 0.22), offset: bate + r * 0.8, easing: 'cubic-bezier(.6,0,.9,.4)' },
          { transform: y(0) },
        ], { duration: dur })
        setTimeout(() => som('peca'), dur * bate)
      })
      el.classList.toggle('decidido', !!t.linha)
      ;(t.linha || []).forEach(([c, y], n) => {
        const i = caixa.children[t.pecas.findIndex((p) => p.c === c && p.y === y)]
        i.classList.add('vence'); i.style.setProperty('--n', n)
      })
      el.querySelectorAll('button').forEach((b, c) => (b.disabled = t.fim || t.vez !== eu() || t.g[c].length >= LIN))
    },
    zerou(el, t, viu) { pintaZerou(el, t, viu, { eu: eu(), nomeDele: nome(outro()), calmo: calmo() }) },
    velha(el, t, viu) {
      el.querySelectorAll('button').forEach((b, k) => {
        const j = t.na[1].includes(k) ? 1 : t.na[2].includes(k) ? 2 : 0
        if (b.dataset.j !== String(j)) {
          b.dataset.j = j
          const q = j && item('marca', visuais(eu())[j]).id
          b.innerHTML = !j ? '' : `<svg viewBox="0 0 100 100" class="${classe(j)} ${viu ? 'nova' : ''}">${q && q !== 'auto' ? marcaSvg(q) : j === 1 ? '<path d="M24 24L76 76"/><path d="M76 24L24 76"/>' : '<circle cx="50" cy="50" r="28"/>'}</svg>`
          if (j && viu) som('peca')
        }
        // a próxima a sumir de quem está com três na mesa
        b.classList.toggle('sumindo', !!j && !t.fim && t.na[j].length === 3 && t.na[j][0] === k && t.vez === j)
        b.classList.toggle('vence', !!t.linha?.includes(k))
        b.disabled = !!j || t.fim || t.vez !== eu()
      })
      if (t.linha) {
        const c = (k) => [50 + (k % 3) * 100, 50 + Math.floor(k / 3) * 100], [a, , b] = t.linha
        const r = el.querySelector('.risco')
        r.setAttribute('d', `M${c(a)}L${c(b)}`); r.classList.add(classe(t.venceu))
      }
    },
    pontinhos(el, t, viu) {
      el.querySelectorAll('[data-t]').forEach((g) => {
        const j = t.tracos[g.dataset.t]
        if (j && !g.dataset.j) { g.dataset.j = j; g.classList.add('feito', classe(j)); if (viu) { g.classList.add('novo'); som('peca') } }
      })
      el.querySelectorAll('[data-q]').forEach((g) => {
        const j = t.donos[g.dataset.q]
        if (j && !g.dataset.j) { g.dataset.j = j; g.classList.add('feito', classe(j)); g.querySelector('text').innerHTML = inicial(j); if (viu) { g.classList.add('novo'); som('marca') } }
      })
      el.classList.toggle('trava', t.fim || t.vez !== eu())
    },
    pares(el, t, viu, agora) {
      const mostraErro = t.errou && agora - agora0(el, t.total) < 1300
      el.querySelectorAll('button').forEach((b, k) => {
        const dono = t.achados[k], aberta = !!dono || t.primeira === k || !!(mostraErro && t.errou.includes(k))
        if (viu && aberta && !b.classList.contains('aberta')) som('toque')
        if (viu && dono && !b.classList.contains('achada')) som('marca')
        b.classList.toggle('aberta', aberta)
        b.classList.toggle('achada', !!dono)
        b.classList.toggle('meu', dono === eu()); b.classList.toggle('dele', dono === outro())
        b.classList.toggle('errada', !!(mostraErro && t.errou.includes(k)))
        b.disabled = t.fim || t.vez !== eu() || aberta
      })
    },
    batalha(el, t, viu) {
      pintarMar(el.querySelector('.mar-alvo'), t, eu(), viu)
      pintarMar(el.querySelector('.mar-seu'), t, outro(), viu)
      el.querySelectorAll('.mar button').forEach((b, k) => (b.disabled = t.total < 0 || t.fim || t.vez !== eu() || !!t.tiros[eu()][k]))
    },
  }
  let lancar = () => false // o arremesso da vez; atualizarMesa deixa pronto
  for (const tipo of PONTARIA) pintar[tipo] = (el, t, viu, agora, f) => cena(el, tipo).recebe(f, t, viu, { eu: eu(), visuais: visuais(eu()), jogar: (p) => lancar(p) })
  // placar com cada arremesso: dardos somados por vez, flechas uma a uma
  function placarPontaria(f, t) {
    const casas = f.tipo === 'dardos' ? VISITAS : FLECHAS, junta = f.tipo === 'dardos' ? POR_VEZ : 1
    const atual = !t.fim && junta > 1 ? t.lances.filter((l) => l.j === t.vez && Math.floor(l.n / junta) === Math.floor(t.feitos[t.vez] / junta)) : []
    return `<div class="tabela-tiros">${[eu(), outro()].map((j) => {
      const meus = t.lances.filter((l) => l.j === j)
      return `<p class="${classe(j)} ${!t.fim && t.vez === j ? 'vez' : ''}"><span>${j === eu() ? 'Você' : O()}</span>${Array.from({ length: casas }, (_, k) => { const g = meus.slice(k * junta, (k + 1) * junta); return `<i class="${g.length ? '' : 'vazia'}">${g.length ? g.reduce((s, l) => s + l.v, 0) : ''}</i>` }).join('')}<b>${t.pontos[j]}</b></p>`
    }).join('')}${junta > 1 && !t.fim ? `<p class="restam" aria-label="Dardos que faltam">${Array.from({ length: junta }, (_, k) => `<i class="${k < atual.length ? 'foi' : ''}"></i>`).join('')}</p>` : ''}</div>`
  }
  // mar em que `de` atira. O próprio mar mostra os navios; o do outro, só os afundados (ou tudo no fim).
  // O tiro leva QUEDA ms pra cair: até lá nada na tela pode contar o resultado.
  const QUEDA = 420
  let seguraAte = 0, mira = false
  function pintarMar(lado, t, de, viu) {
    const el = lado.querySelector('.mar'), dono = contra(de), frota = t.frota[dono] || []
    const novos = Object.keys(t.tiros[de]).filter((k) => !el.querySelector(`[data-casa="${k}"]`).dataset.r)
    const anima = viu && novos.length > 0 && !calmo(), afundou = t.afundados[de].length > Number(lado.dataset.afundados || 0)
    lado.dataset.afundados = t.afundados[de].length
    const chave = `${t.afundados[de].length}${t.fim}${frota.length}`
    if (lado.dataset.navios !== chave) {
      lado.dataset.navios = chave
      const mostrar = () => {
        el.querySelector('.navios').innerHTML = frota.map((s, n) => {
          const foi = t.afundados[de].includes(n)
          return foi || dono === eu() || t.fim || el.closest('.revela') ? navio(s, foi ? `afundado ${anima && afundou && n === t.afundados[de].at(-1) ? 'recem' : ''}` : '') : ''
        }).join('')
        lado.querySelectorAll('[data-n]').forEach((s, n) => s.classList.toggle('foi', t.afundados[de].includes(n)))
      }
      if (anima) setTimeout(mostrar, QUEDA + novos.length * 70)
      else mostrar()
    }
    if (!novos.length) return
    const acertou = novos.some((k) => t.tiros[de][k] === 'fogo')
    novos.forEach((k, n) => {
      const c = el.querySelector(`[data-casa="${k}"]`), r = t.tiros[de][k]
      c.dataset.r = r
      if (!anima) { c.classList.add(r); return }
      const bala = document.createElement('i')
      bala.className = 'bala'
      bala.style.animationDelay = `${n * 70}ms`
      c.append(bala)
      setTimeout(() => {
        bala.remove()
        c.classList.add(r, 'novo')
        if (n && r === 'agua') return
        som(r)
      }, QUEDA + n * 70)
    })
    if (!viu) return
    if (!anima) return som(acertou ? 'fogo' : 'agua')
    som('cai')
    // a vez só passa depois de dar tempo de ver onde caiu
    seguraAte = performance.now() + QUEDA + novos.length * 70 + (acertou && !t.fim ? 250 : 1000)
    setTimeout(() => {
      const g = lado.querySelector('.grito-mar')
      g.textContent = afundou ? 'Afundou!' : acertou ? 'Fogo!' : 'Água'
      g.className = `grito-mar ${afundou ? 'afundou' : acertou ? 'acertou-tiro' : ''}`
      g.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.12)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-50%)', offset: 0.75 }, { opacity: 0, transform: 'translate(-50%,-80%)' }], { duration: afundou ? 1300 : 750, easing: 'ease-out' })
      if (afundou) som('afunda')
      if (!acertou) return
      navigator.vibrate?.(de === eu() ? 40 : [30, 40, 60])
      const f = afundou ? 2 : 1
      el.animate([{ transform: 'none' }, { transform: `translate(${4 * f}px,${-3 * f}px)` }, { transform: `translate(${-4 * f}px,${2 * f}px)` }, { transform: `translate(${2 * f}px,${2 * f}px)` }, { transform: 'none' }], 200 + 120 * f)
    }, QUEDA + 30)
  }
  const agora0 = (el, total) => { if (el.dataset.lance !== String(total)) { el.dataset.lance = total; el.dataset.em = performance.now() } return Number(el.dataset.em) }

  const quemJoga = (t) => (t.fim ? faixa('neutro', '&nbsp;', 'Fim da partida') : t.total < 0 ? faixa('neutro', 'Preparando o mar', 'Quase') : null)
  const instrucao = {
    ligue: () => 'Toque numa coluna', velha: (t) => (t.na[eu()].length === 3 ? 'Ponha uma, a clarinha sai' : 'Escolha uma casa'), pontinhos: () => 'Ligue dois pontos',
    zerou: (t) => (t.comprou != null ? 'Serviu: jogue ou passe' : t.pena ? 'Compre 4 ou duvide' : t.mao[eu()].length === 2 ? 'Avise "Última!" e jogue' : 'Jogue uma carta ou compre'),
    pares: (t) => (t.primeira === null ? 'Vire uma carta' : 'Agora ache o par'), batalha: () => 'Escolha onde atirar',
    dardos: () => 'Jogue o dardo pra cima', arco: () => 'Segure, mire e solte',
  }
  const COM_PLACAR = { pontinhos: 'quadrados', pares: 'pares', batalha: 'navios' }
  const placarMesa = (f, t) => (COM_PLACAR[f.tipo] ? `<p class="placar-mesa"><span class="meu">Você <b>${t.pontos[eu()]}</b></span><small>${COM_PLACAR[f.tipo]}</small><span class="dele"><b>${t.pontos[outro()]}</b> ${O()}</span></p>` : `<p class="legenda"><span><i class="meu"></i>Você</span><span><i class="dele"></i>${O()}</span></p>`)

  function atualizarMesa(f, i, st) {
    const el = app.querySelector(`[data-mesa="${i}"]`)
    if (!el) return
    const t = ESTADO[f.tipo](f, st.resp[i])
    const viu = el.dataset.pronta === '1'
    if (PONTARIA.includes(f.tipo)) lancar = (p) => {
      const a = st.resp[i] || {}, { _v, _em, ...antes } = a[eu()] || {}
      if (t.fim || t.vez !== eu()) return false
      gravar(i, { ...antes, m: [...(antes.m || []), p] })
    }
    pintar[f.tipo](el.firstElementChild, t, viu, performance.now(), f)
    el.dataset.pronta = '1'
    if (f.tipo === 'batalha' && performance.now() < seguraAte) return
    if (PONTARIA.includes(f.tipo) && performance.now() < cena(el.firstElementChild, f.tipo).ate) return
    const minha = t.vez === eu()
    const sinal = `${t.total}/${t.vez}/${t.fim}/${JSON.stringify(t.pontos)}`
    if (el.dataset.sinal === sinal) return
    el.dataset.sinal = sinal
    app.querySelector('.faixa').outerHTML = quemJoga(t) || faixa(minha ? 'eu' : 'outro', minha ? instrucao[f.tipo](t) : 'Espere a jogada', minha ? 'Sua vez' : `Vez de ${O()}`)
    app.querySelector('[data-placar]').innerHTML = f.tipo === 'batalha' ? arsenal(t, minha) : PONTARIA.includes(f.tipo) ? placarPontaria(f, t) : placarMesa(f, t)
    if (f.tipo === 'batalha') { mirar(false); if (!t.fim) el.firstElementChild.classList.toggle('foco-seu', !minha) }
  }
  const arsenal = (t, minha) => `<button class="btn fantasma largo bomba" data-acao="bomba" aria-pressed="false" ${t.bombas[eu()] || !minha || t.fim || t.total < 0 ? 'disabled' : ''}><b>${t.bombas[eu()] ? 'Bomba já usada' : 'Usar a bomba'}</b><small>Pega cinco casas, em cruz</small></button>`
  function mirar(sim) {
    mira = sim
    app.querySelector('.mares')?.classList.toggle('mirando', sim)
    app.querySelector('.bomba')?.setAttribute('aria-pressed', sim)
  }
  const telaMesa = (f, i) => `<section class="tela mesa m-${f.tipo}">${faixa('neutro', '&nbsp;', '&nbsp;')}<div class="folha" data-mesa="${i}">${montar[f.tipo](f)}</div><div data-placar></div></section>`

  // ---------- jogos ao mesmo tempo
  const ritmo = (r) => { // barras dos dois, ao vivo
    const teto = Math.max(12, r[1], r[2])
    return [eu(), outro()].map((j) => `<p class="corrida ${classe(j)}"><span>${j === eu() ? 'Você' : O()}</span><i><b style="width:${(r[j] / teto) * 100}%"></b></i><em>${r[j]}</em></p>`).join('')
  }
  function pintarRitmo(r) {
    const el = app.querySelector('[data-ritmo]')
    if (!el) return
    if (!el.children.length) el.innerHTML = ritmo({ 1: 0, 2: 0 })
    const teto = Math.max(12, r[1], r[2])
    ;[eu(), outro()].forEach((j, n) => { const p = el.children[n]; p.querySelector('b').style.width = `${(r[j] / teto) * 100}%`; const e = p.querySelector('em'); if (e.textContent !== String(r[j])) e.textContent = r[j] })
  }
  const meuJogo = (i, st, ini) => rascunho(i, { ...ini, ...structuredClone(st.resp[i]?.[eu()] || {}) })

  function mostrarPalavra(f, e) {
    const el = app.querySelector('.palavra-cor')
    const [p, t] = f.serie[(e.c + e.e) % f.serie.length]
    el.textContent = TINTAS[p][0]; el.style.color = TINTAS[t][1]
    if (!calmo()) el.animate([{ transform: 'scale(.8)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 130, easing: 'ease-out' })
  }

  const acender = (k, ms) => {
    const b = app.querySelector(`[data-pad="${k}"]`)
    if (!b) return
    b.classList.add('aceso'); nota([60, 64, 67, 72][k], ms / 1000)
    setTimeout(() => b.classList.remove('aceso'), ms * 0.8)
  }
  function tocarOrdem(f, i, e) {
    e.fase = 'mostra'; e.pos = 0
    const aviso = (t) => { const el = app.querySelector('[data-aviso]'); if (el) el.textContent = t }
    aviso('Olhe a ordem')
    app.querySelector('.pads')?.classList.add('trava')
    const passo = Math.max(230, 520 - e.n * 28)
    const vivo = () => meu(i) === e && app.querySelector(`[data-genius="${i}"]`)
    for (let k = 0; k <= e.n; k++) setTimeout(() => { if (vivo()) acender(f.ordem[k], passo) }, 550 + k * passo * 1.15)
    setTimeout(() => { if (!vivo()) return; e.fase = 'repete'; aviso('Agora repita'); app.querySelector('.pads').classList.remove('trava') }, 550 + (e.n + 1) * passo * 1.15)
  }

  const boneco = (c, x, d) => `<g class="${c}" transform="translate(${x} 0) scale(${d} 1)"><circle cx="0" cy="26" r="9"/><path d="M0 36L-9 62M-9 62L6 86M-9 62L-20 86M-1 42L22 47M-1 44L18 53"/></g>`
  const corda = (i, extra = '') => `<div class="arena" data-corda="${i}">${extra}<svg viewBox="0 0 360 120"><path class="chao" d="M0 88h360"/><path class="meio" d="M180 70v26"/><g class="corda-anda"><path class="fio" d="M66 50H294"/><path class="lenco" d="M174 44h12v24l-6-6-6 6z"/>${boneco('meu', 88, 1)}${boneco('meu', 60, 1)}${boneco('dele', 272, -1)}${boneco('dele', 300, -1)}</g></svg></div>`

  const telas = {
    ...Object.fromEntries(MESAS.map((t) => [t, telaMesa])),
    ...Object.fromEntries(CORRIDAS.map((t) => [t, (f) => `<section class="tela mesa m-${t}">${faixa('neutro', t === 'subida' ? 'Primeiro no topo ganha' : 'Três voltas', { subida: ['Jardim', 'Nuvens', 'Espaço'], kart: ['Praia', 'Serra nevada', 'Cidade à noite'] }[t][f.fase])}<div class="folha"><div class="cena" data-corrida><canvas></canvas></div></div></section>`])),
    arma(f, i) {
      const e = rascunho(i, { n: sortearFrota() })
      return `<section class="tela mesa m-batalha">${faixa('eu', 'Arraste pra mover, toque pra girar', 'Seus navios')}
        <div class="folha"><div class="tampo mar" style="--r:1"><div class="navios mexe" data-i="${i}">${e.n.map((s, n) => navio(s, 'chega', `data-navio="${n}"`)).join('')}</div>${'<span></span>'.repeat(MAR * MAR)}</div></div>
        <div class="pe"><div class="par"><button class="btn fantasma" data-acao="misturar" data-i="${i}">Mudar de lugar</button><button class="btn" data-acao="zarpar" data-i="${i}">Pronto</button></div></div></section>`
    },
    cores(f, i, st) {
      meuJogo(i, st, { c: 0, e: 0 })
      return `<section class="tela cores">${faixa('neutro', f.regra === 'tinta' ? 'Ignore o que está escrito' : 'Ignore a tinta', f.regra === 'tinta' ? 'Toque na cor da tinta' : 'Toque na cor escrita')}
        <div data-ritmo></div><p class="palavra-cor"></p>
        <div class="botoes-cor">${TINTAS.map(([n, c], k) => `<button data-mudo data-tinta="${k}" data-i="${i}" style="--c:${c}" aria-label="${n}"></button>`).join('')}</div></section>`
    },
    genius(f, i, st) {
      const e = meuJogo(i, st, { n: 0 })
      e.fase = ''
      return `<section class="tela genius" data-genius="${i}">${faixa('neutro', '<span data-aviso>Olhe a ordem</span>', 'Repita a sequência')}
        <div data-ritmo></div><div class="folha"><div class="tampo pads trava" style="--r:1">${TINTAS.map(([n, c], k) => `<button data-mudo data-pad="${k}" data-i="${i}" style="--c:${c}" aria-label="${n}"></button>`).join('')}</div></div></section>`
    },
    puxa(f, i, st) {
      const e = meuJogo(i, st, { t: 0 })
      e.salvo = e.t
      return `<section class="tela puxa">${faixa('neutro', `Você está na esquerda, ${O()} na direita`, 'Puxe a corda')}
        ${corda(i)}<p class="grito" data-grito>Prepara</p>
        <button class="puxador" data-mudo data-puxa data-i="${i}" disabled><span>Espera</span></button><p class="dica-teclado">Clique ou use a barra de espaço</p></section>`
    },
  }

  const titulo = (v, frase, nada) => `<h1 class="pergunta menor">${v ? `<em class="${classe(v)}">${esc(nome(v))}</em> ${frase}` : nada}</h1>`
  const revelaMesa = (frase, nada) => (f, i, st) => {
    const t = ESTADO[f.tipo](f, st.resp[i])
    return `${titulo(t.venceu, frase, nada)}${COM_PLACAR[f.tipo] ? placarMesa(f, t) : ''}<div class="folha" data-mesa="fim" data-ref="${i}">${montar[f.tipo](f)}</div>`
  }
  const duas = (f, a, texto) => `<div class="lado-a-lado sempre">${[1, 2].map((j) => `<div><p class="quem">${esc(nome(j))}</p><p class="numero-grande ${classe(j)}">${texto(a[j])}</p></div>`).join('')}</div>`
  const revelaPontaria = (f, i, st) => { const t = ESTADO[f.tipo](f, st.resp[i]); return `${titulo(t.venceu, 'tem a melhor mira.', 'Empate na pontaria.')}${duas(f, t.pontos, (p) => `${p}<small>pontos</small>`)}${placarPontaria(f, { ...t, fim: true })}` }
  const seg = (ms) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`
  const revelaCorrida = (frase) => (f, i, st) => { const a = st.resp[i] || {}; return `${titulo(placarCorrida(a).venceu, frase, 'Ninguém chegou. Empate.')}${duas(f, a, (r) => (r?.t != null ? `${seg(r.t)}<small>tempo de chegada</small>` : `${Math.round((r?.p || 0) / 10)}%<small>do caminho</small>`))}` }
  const revelas = {
    subida: revelaCorrida('chegou primeiro no topo.'), kart: revelaCorrida('cruzou a linha primeiro.'),
    dardos: revelaPontaria, arco: revelaPontaria,
    ligue: revelaMesa('fechou quatro.', 'Ninguém fechou quatro.'),
    zerou: revelaMesa('ficou sem cartas primeiro.', 'O tempo acabou empatado.'),
    velha: revelaMesa('fez três em linha.', 'O tempo acabou sem vencedor.'),
    pontinhos: revelaMesa('fechou mais quadrados.', 'Deu empate.'),
    pares: revelaMesa('achou mais pares.', 'Empate nos pares.'),
    batalha: revelaMesa('mandou no mar.', 'Ninguém ganhou essa batalha.'),
    cores(f, i, st) {
      const a = st.resp[i] || {}
      return `${titulo(maior({ 1: saldo(a[1]), 2: saldo(a[2]) }), 'não caiu no truque.', 'Empate.')}${duas(f, a, (r) => `${saldo(r)}<small>${r?.c || 0} certas, ${r?.e || 0} erradas</small>`)}`
    },
    genius(f, i, st) {
      const a = st.resp[i] || {}
      return `${titulo(maior({ 1: a[1]?.n || 0, 2: a[2]?.n || 0 }), 'foi mais longe.', 'Pararam no mesmo ponto.')}${duas(f, a, (r) => `${r?.n || 0}<small>${r?.n === 1 ? 'ordem completa' : 'ordens completas'}</small>`)}`
    },
    puxa(f, i, st) {
      const a = st.resp[i] || {}
      return `${titulo(maior({ 1: a[1]?.t || 0, 2: a[2]?.t || 0 }), 'levou a corda.', 'Ninguém cedeu.')}${corda('fim')}${duas(f, a, (r) => `${r?.t || 0}<small>toques</small>`)}`
    },
  }
  const andar = (el, a) => { const d = Math.max(-1, Math.min(1, ((a[outro()]?.t || 0) - (a[eu()]?.t || 0)) / FORCA)); el?.style.setProperty('--anda', `${d * 38}px`) }

  // com a bomba na mão, mostra as cinco casas que ela pega
  app.addEventListener('pointerover', (ev) => {
    if (!mira) return
    const c = ev.target.closest('.mar-alvo [data-casa]'), pega = c && !c.disabled ? cruz(Number(c.dataset.casa)) : []
    app.querySelectorAll('.mar-alvo [data-casa]').forEach((x, k) => x.classList.toggle('mira', pega.includes(k)))
  })
  // arrumar os navios: arrasta pra mover, toque sem arrastar gira
  app.addEventListener('pointerdown', (ev) => {
    const el = ev.target.closest('[data-navio]'), caixa = el?.closest('.mexe'), e = caixa && meu(Number(caixa.dataset.i))
    if (!e || ev.button) return
    ev.preventDefault()
    const n = Number(el.dataset.navio), casa = caixa.getBoundingClientRect().width / MAR, x0 = ev.clientX, y0 = ev.clientY
    let dx = 0, dy = 0, andou = false
    el.classList.remove('chega'); el.classList.add('na-mao')
    const mover = (m) => {
      if (m.pointerId !== ev.pointerId) return
      dx = m.clientX - x0; dy = m.clientY - y0
      andou ||= Math.hypot(dx, dy) > 8
      if (andou) el.style.transform = `translate(${dx}px,${dy}px) scale(1.06)`
    }
    const largar = (m) => {
      if (m.pointerId !== ev.pointerId) return
      for (const [t, fn] of [['pointermove', mover], ['pointerup', largar], ['pointercancel', largar]]) removeEventListener(t, fn)
      if (!app.contains(el)) return
      const [x, y, d, t] = e.n[n]
      const novo = m.type === 'pointercancel' ? null : andou ? encaixar(e.n, n, [x + dx / casa, y + dy / casa, d, t]) : encaixar(e.n, n, [d ? x + 1 : x - 1, d ? y - 1 : y + 1, d ? 0 : 1, t])
      if (novo) { e.n[n] = novo; som('peca') } else if (m.type !== 'pointercancel') som('erro')
      el.outerHTML = navio(e.n[n], novo ? 'pousa' : 'treme', `data-navio="${n}"`)
    }
    for (const [t, fn] of [['pointermove', mover], ['pointerup', largar], ['pointercancel', largar]]) addEventListener(t, fn)
  })
  // no computador a barra de espaço também puxa a corda
  addEventListener('keydown', (ev) => {
    const b = ev.code === 'Space' && !ev.target.closest?.('input, textarea') && app.querySelector('[data-puxa]')
    if (!b) return
    ev.preventDefault()
    if (!ev.repeat) puxar(b)
  })
  function puxar(b) {
    const e = meu(Number(b.dataset.i))
    if (!e?.ja || b.disabled) return
    e.t++
    som('toque')
    if (!calmo()) b.animate([{ transform: 'scale(.93)' }, { transform: 'none' }], 110)
  }
  // toques rápidos: pointerdown responde antes do click
  app.addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('[data-tinta], [data-pad], [data-puxa]')
    if (!b || b.disabled) return
    ev.preventDefault()
    const i = Number(b.dataset.i), e = meu(i)
    if (!e) return
    if ('puxa' in b.dataset) {
      puxar(b)
      return
    }
    if ('tinta' in b.dataset) {
      if (e.preso) return
      const f = e.f, [p, t] = f.serie[(e.c + e.e) % f.serie.length]
      const certo = Number(b.dataset.tinta) === (f.regra === 'tinta' ? t : p)
      certo ? e.c++ : e.e++
      gravar(i, { c: e.c, e: e.e })
      if (certo) { som('marca'); mostrarPalavra(f, e) }
      else {
        som('erro'); navigator.vibrate?.(60)
        e.preso = true
        const w = app.querySelector('.palavra-cor'); w.classList.remove('treme'); void w.offsetWidth; w.classList.add('treme')
        setTimeout(() => { e.preso = false; if (app.contains(w)) mostrarPalavra(f, e) }, 450)
      }
      return
    }
    if (e.fase !== 'repete' || e.fim) return
    const k = Number(b.dataset.pad)
    if (e.f.ordem[e.pos] !== k) { e.fim = true; som('erro'); navigator.vibrate?.(80); gravar(i, { n: e.n, fim: true }); return }
    acender(k, 220)
    if (++e.pos <= e.n) return
    e.n++
    e.fase = 'mostra'
    gravar(i, { n: e.n })
    setTimeout(() => { if (meu(i) === e && !e.fim) tocarOrdem(e.f, i, e) }, 350)
  })

  return {
    telas, revelas,
    // a tela é uma só do começo ao fim da fase: quem muda é o pintar
    chave: (f, i, a) => (f.tipo === 'arma' || f.tipo === 'genius' ? (completoDisputa(f, a[eu()]) ? [`a${i}`, undefined] : [`f${i}`, undefined]) : [`f${i}`, undefined]),
    auto(f, i, st, resta) {
      const a = st.resp[i] || {}, minha = a[eu()], e = meu(i)
      if (f.tipo === 'arma') { if (!minha && resta < 1.2) umaVez(i, { n: e?.n || sortearFrota() }); return }
      if (f.tipo === 'batalha' && !minha?.n) {
        const n = st.resp[f.ref]?.[eu()]?.n
        umaVez(i, { n: n || sortearFrota(), m: minha?.m || [] })
      }
      if (ESTADO[f.tipo]) return atualizarMesa(f, i, st)
      if (CORRIDAS.includes(f.tipo)) {
        const el = app.querySelector('[data-corrida]')
        if (el) corrida(el, f.tipo).recebe(f, i, a, { eu: eu(), outro: outro(), nomes: [nome(eu()), nome(outro())], visuais: visuais(eu()), passou: f.dur - resta, parado: !!document.querySelector('#presenca .link'), enviar: (m) => transmitir('corrida', m), gravar: (v) => gravar(i, v) })
        return
      }
      if (!e) return
      e.f = f
      if (f.tipo === 'cores') { const w = app.querySelector('.palavra-cor'); if (w && !w.textContent) mostrarPalavra(f, e); pintarRitmo({ [eu()]: saldo(e), [outro()]: saldo(a[outro()]) }) }
      if (f.tipo === 'genius') { if (!e.fase && !e.fim) tocarOrdem(f, i, e); pintarRitmo({ [eu()]: e.n, [outro()]: a[outro()]?.n || 0 }) }
      if (f.tipo === 'puxa') {
        const passou = 1 - resta / f.dur, ja = passou > 0.23 && resta > 0.25
        const b = app.querySelector('[data-puxa]'), g = app.querySelector('[data-grito]')
        if (b && ja !== !!e.ja) {
          e.ja = ja; b.disabled = !ja; b.firstElementChild.textContent = ja ? 'Puxa!' : 'Solta'; g.textContent = ja ? 'Já!' : 'Acabou'
          if (ja) { som('vai'); navigator.vibrate?.(50) }
        }
        if (e.t !== e.salvo) { e.salvo = e.t; gravar(i, { t: e.t }) }
        andar(app.querySelector('.arena'), { [eu()]: { t: e.t }, [outro()]: a[outro()] })
      }
    },
    depois(f, st, base) {
      const el = app.querySelector('[data-mesa=fim]')
      if (el) pintar[base.tipo](el.firstElementChild, ESTADO[base.tipo](base, st.resp[f.ref]), false, Infinity)
      const c = app.querySelector('[data-corda=fim]')
      if (c) andar(c, st.resp[f.ref] || {})
    },
    clique(acao, el, st) {
      if (acao === 'misturar') { const e = meu(Number(el.dataset.i)); e.n = sortearFrota(); app.querySelector('.navios').innerHTML = e.n.map((s, n) => navio(s, 'chega', `data-navio="${n}"`)).join(''); return true }
      if (acao === 'zarpar') { umaVez(Number(el.dataset.i), { n: meu(Number(el.dataset.i)).n }); return true }
      if (acao === 'bomba') { mirar(!mira); return true }
      if (acao === 'zerou') {
        const f = st.f, i = st.ev?.i, a = st.resp[i] || {}
        if (f?.tipo !== 'zerou') return true
        const l = toqueZerou(el, zerou(f, a), eu())
        if (l != null) { const { _v, _em, ...antes } = a[eu()] || {}; gravar(i, { ...antes, m: [...(antes.m || []), l] }); navigator.vibrate?.(12) }
        return true
      }
      if (acao !== 'lance') return false
      const f = st.f, i = st.ev?.i, a = st.resp[i] || {}
      if (!f || !ESTADO[f.tipo]) return true
      const t = ESTADO[f.tipo](f, a), m = [...(a[eu()]?.m || []), Number(el.dataset.k) + (f.tipo === 'batalha' && mira ? BOMBA : 0)]
      if (t.fim || t.total < 0 || t.vez !== eu()) return true
      // só vale se a partida refeita aceitar o lance
      if (ESTADO[f.tipo](f, { ...a, [eu()]: { ...a[eu()], m } }).total === t.total) return true
      const { _v, _em, ...antes } = a[eu()] || {}
      gravar(i, { ...antes, m })
      if (mira) { mirar(false); app.querySelectorAll('.mira').forEach((x) => x.classList.remove('mira')) }
      navigator.vibrate?.(12)
      return true
    },
  }
}
