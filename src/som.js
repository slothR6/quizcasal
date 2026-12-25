// Música de fundo (uma por modo) e efeitos. Os efeitos são feitos na hora pelo navegador, com Web Audio.
const CHAVE = 'quiz-casal:som'
const PADRAO = { v: 2, musica: 0.35, efeitos: 0.7, musicaLigada: true, efeitosLigados: true }
let ajuste = { ...PADRAO }
try {
  const salvo = JSON.parse(localStorage.getItem(CHAVE)) || {}
  // a música vinha em 60% de fábrica: quem nunca mexeu nela passa pro volume novo
  if (!salvo.v && salvo.musica === 0.6) delete salvo.musica
  ajuste = { ...PADRAO, ...salvo, v: 2 }
} catch {}

const Contexto = window.AudioContext || window.webkitAudioContext
let ctx = null, volMusica = null, volEfeitos = null
let querModo = null // 'casal' | 'amigos' | null (sem música)
let tocando = null // { modo, fonte, vol }
const trechos = {}

const hz = (nota) => 440 * 2 ** ((nota - 69) / 12)

// ------------------------------------------------------------ música
// Compostas em ferramentas/compor.js. O arquivo traz 1 s a mais, igual ao começo: repetindo de INICIO até
// INICIO + dura, a emenda some mesmo com o silêncio que o mp3 põe nas pontas.
const INICIO = 0.4
const MUSICAS = { casal: 54.857142, amigos: 44.651162 }
async function baixar(modo) {
  const r = await fetch(`/musica-${modo}.mp3`)
  if (!r.ok) throw new Error('não achei a música')
  const dados = await r.arrayBuffer()
  return new Promise((ok, nao) => ctx.decodeAudioData(dados, ok, nao)) // o Safari antigo só aceita assim
}

async function acertarMusica() {
  const quer = ajuste.musicaLigada && ajuste.musica > 0 ? querModo : null
  if (!ctx || (tocando?.modo || null) === quer) return
  if (tocando) {
    const { fonte, vol } = tocando
    vol.gain.setTargetAtTime(0, ctx.currentTime, 0.4)
    fonte.stop(ctx.currentTime + 2)
    tocando = null
  }
  if (!quer) return
  let trecho
  try { trecho = await (trechos[quer] ||= baixar(quer)) } catch (e) { trechos[quer] = null; console.warn('música', e); return }
  const ainda = ajuste.musicaLigada && ajuste.musica > 0 ? querModo : null
  if (ainda !== quer || tocando) return
  const fonte = ctx.createBufferSource(), vol = ctx.createGain()
  fonte.buffer = trecho; fonte.loop = true
  fonte.loopStart = INICIO; fonte.loopEnd = INICIO + MUSICAS[quer]
  vol.gain.value = 0
  vol.gain.setTargetAtTime(1, ctx.currentTime, 2.5)
  fonte.connect(vol).connect(volMusica)
  fonte.start()
  tocando = { modo: quer, fonte, vol }
}
export function musica(modo) { if (querModo !== modo) { querModo = modo; acertarMusica() } }

// ------------------------------------------------------------ efeitos
// cada nota: [altura, quando, duração, volume, timbre]
const EFEITOS = {
  toque: [[76, 0, 0.05, 0.1, 'triangle']],
  marca: [[72, 0, 0.09, 0.16, 'triangle'], [79, 0.05, 0.14, 0.16, 'triangle']],
  desmarca: [[74, 0, 0.08, 0.12, 'triangle'], [67, 0.05, 0.12, 0.12, 'triangle']],
  passa: [[67, 0, 0.18, 0.1, 'sine'], [72, 0.08, 0.3, 0.12, 'sine']],
  pergunta: [[79, 0, 0.35, 0.13, 'sine'], [84, 0.09, 0.45, 0.1, 'sine']],
  virada: [[72, 0, 0.2, 0.12, 'sine'], [71, 0.12, 0.4, 0.12, 'sine']],
  certo: [[76, 0, 0.16, 0.18, 'triangle'], [79, 0.08, 0.16, 0.18, 'triangle'], [84, 0.16, 0.45, 0.2, 'triangle']],
  erro: [[58, 0, 0.12, 0.2, 'triangle'], [54, 0.09, 0.22, 0.2, 'triangle']],
  tique: [[88, 0, 0.04, 0.12, 'sine']],
  conta: [[69, 0, 0.16, 0.2, 'triangle']],
  vai: [[81, 0, 0.5, 0.22, 'triangle'], [69, 0, 0.5, 0.12, 'sine']],
  mensagem: [[84, 0, 0.09, 0.14, 'sine'], [88, 0.09, 0.22, 0.14, 'sine']],
  entrou: [[64, 0, 0.15, 0.16, 'triangle'], [69, 0.1, 0.15, 0.16, 'triangle'], [76, 0.2, 0.4, 0.16, 'triangle']],
  saiu: [[76, 0, 0.16, 0.16, 'triangle'], [69, 0.12, 0.16, 0.16, 'triangle'], [64, 0.24, 0.4, 0.16, 'triangle']],
  peca: [[52, 0, 0.1, 0.3, 'sine'], [64, 0, 0.05, 0.1, 'triangle']],
  agua: [[50, 0, 0.12, 0.2, 'sine'], [43, 0.05, 0.25, 0.22, 'sine'], [86, 0.02, 0.05, 0.05, 'triangle']],
  fogo: [[38, 0, 0.35, 0.4, 'triangle'], [31, 0.03, 0.5, 0.4, 'sine'], [45, 0, 0.12, 0.25, 'square']],
  cai: [[91, 0, 0.12, 0.05, 'sine'], [86, 0.09, 0.12, 0.05, 'sine'], [81, 0.18, 0.12, 0.05, 'sine'], [76, 0.27, 0.1, 0.05, 'sine']],
  afunda: [[45, 0, 0.3, 0.3, 'triangle'], [40, 0.16, 0.3, 0.3, 'triangle'], [33, 0.32, 0.8, 0.4, 'sine'], [76, 0.3, 0.12, 0.14, 'triangle'], [81, 0.42, 0.4, 0.14, 'triangle']],
  lanca: [[62, 0, 0.09, 0.07, 'sine'], [69, 0.05, 0.12, 0.06, 'sine']],
  crava: [[41, 0, 0.09, 0.42, 'triangle'], [33, 0.01, 0.16, 0.36, 'sine'], [70, 0, 0.03, 0.1, 'square']],
  estica: [[46, 0, 0.07, 0.1, 'triangle'], [51, 0.04, 0.06, 0.06, 'triangle']],
  flecha: [[57, 0, 0.07, 0.26, 'triangle'], [83, 0.02, 0.22, 0.05, 'sine'], [78, 0.12, 0.25, 0.04, 'sine']],
  stop: [[57, 0, 0.7, 0.24, 'triangle'], [64, 0, 0.7, 0.16, 'triangle'], [69, 0, 0.9, 0.16, 'sine']],
  vitoria: [[72, 0, 0.2, 0.2, 'triangle'], [76, 0.13, 0.2, 0.2, 'triangle'], [79, 0.26, 0.2, 0.2, 'triangle'], [84, 0.39, 0.9, 0.22, 'triangle'], [76, 0.39, 0.9, 0.12, 'sine']],
  derrota: [[72, 0, 0.25, 0.15, 'triangle'], [69, 0.18, 0.25, 0.15, 'triangle'], [65, 0.36, 0.7, 0.16, 'triangle']],
  empate: [[72, 0, 0.25, 0.16, 'triangle'], [77, 0.16, 0.25, 0.16, 'triangle'], [72, 0.32, 0.6, 0.16, 'triangle']],
}
const quando = {}
export function som(nome) {
  if (!ctx || ctx.state !== 'running' || !ajuste.efeitosLigados || !ajuste.efeitos) return
  // acertar toca na hora; o resultado que vem logo depois não repete
  if (nome === 'certo' && ctx.currentTime - (quando.certo ?? -9) < 3) return
  quando[nome] = ctx.currentTime
  soar(EFEITOS[nome])
  ultimos.push(nome)
  if (ultimos.length > 60) ultimos.shift()
}
// uma nota solta, com a altura e a duração pedidas
export function nota(altura, dur) {
  if (ctx?.state === 'running' && ajuste.efeitosLigados && ajuste.efeitos) soar([[altura, 0, dur, 0.22, 'triangle']])
}
function soar(notas) {
  for (const [n, em, dur, vol, tipo] of notas) {
    const t = ctx.currentTime + 0.005 + em, osc = ctx.createOscillator(), g = ctx.createGain()
    osc.type = tipo; osc.frequency.value = hz(n)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    osc.connect(g).connect(volEfeitos)
    osc.start(t); osc.stop(t + dur + 0.02)
  }
}
// ronco do motor do kart: `giro` de 0 a 1, null desliga
let ronco = null
export function motor(giro, turbo) {
  const cala = giro == null || !ctx || ctx.state !== 'running' || !ajuste.efeitosLigados || !ajuste.efeitos
  if (cala) { if (ronco) { const r = ronco; ronco = null; r.vol.gain.setTargetAtTime(0, ctx.currentTime, 0.08); r.osc.stop(ctx.currentTime + 0.5); r.osc2.stop(ctx.currentTime + 0.5) } return }
  if (!ronco) {
    const osc = ctx.createOscillator(), osc2 = ctx.createOscillator(), filtro = ctx.createBiquadFilter(), vol = ctx.createGain()
    osc.type = 'sawtooth'; osc2.type = 'square'; filtro.type = 'lowpass'; vol.gain.value = 0
    osc.connect(filtro); osc2.connect(filtro); filtro.connect(vol).connect(volEfeitos); osc.start(); osc2.start()
    ronco = { osc, osc2, filtro, vol }
  }
  const t = ctx.currentTime, f = 42 + giro * 74 + (turbo ? 26 : 0)
  ronco.osc.frequency.setTargetAtTime(f, t, 0.06); ronco.osc2.frequency.setTargetAtTime(f * 0.502, t, 0.06)
  ronco.filtro.frequency.setTargetAtTime(260 + giro * 520, t, 0.08); ronco.vol.gain.setTargetAtTime(turbo ? 0.085 : 0.055, t, 0.1)
}
const ultimos = []

// ------------------------------------------------------------ ligar e ajustar
// o navegador só deixa tocar depois do primeiro toque na tela
function acordar() {
  if (!Contexto) return
  if (!ctx) {
    ctx = new Contexto()
    volMusica = ctx.createGain(); volEfeitos = ctx.createGain()
    const teto = ctx.createDynamicsCompressor()
    volMusica.connect(teto); volEfeitos.connect(teto); teto.connect(ctx.destination)
    volumes()
    acertarMusica()
  }
  if (ctx.state !== 'running' && document.visibilityState === 'visible') ctx.resume().catch(() => {})
}
for (const ev of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, acordar, { capture: true, passive: true })
// fora da tela não toca nada
document.addEventListener('visibilitychange', () => { if (ctx) document.visibilityState === 'visible' ? ctx.resume().catch(() => {}) : ctx.suspend() })

function volumes() {
  if (!ctx) return
  // o ouvido não é linear: ao quadrado o meio do controle soa como metade
  volMusica.gain.setTargetAtTime(0.7 * ajuste.musica ** 2, ctx.currentTime, 0.05)
  volEfeitos.gain.setTargetAtTime(1.6 * ajuste.efeitos ** 2, ctx.currentTime, 0.02)
}
function ajustar(novo) {
  ajuste = { ...ajuste, ...novo }
  try { localStorage.setItem(CHAVE, JSON.stringify(ajuste)) } catch {}
  volumes()
  acertarMusica()
}

const LINHAS = { musica: ['Música', 'musicaLigada', 'Ligada', 'Desligada'], efeitos: ['Sons do jogo', 'efeitosLigados', 'Ligados', 'Desligados'] }
export const controlesDeSom = () => `<div class="som">${Object.entries(LINHAS).map(([k, [nome, liga, sim, nao]]) => `
  <div class="som-linha ${ajuste[liga] ? '' : 'mudo'}" data-som="${k}">
    <b>${nome}</b><button type="button" class="som-liga" aria-pressed="${ajuste[liga]}" aria-label="${nome}">${ajuste[liga] ? sim : nao}</button>
    <input type="range" min="0" max="100" step="5" value="${Math.round(ajuste[k] * 100)}" aria-label="Volume: ${nome}">
  </div>`).join('')}</div>`

// os controles aparecem dentro de uma janela; o elemento pai cuida dos eventos
export function ligarControles(janela) {
  const pintar = (l) => {
    const [, liga, sim, nao] = LINHAS[l.dataset.som], b = l.querySelector('.som-liga')
    l.classList.toggle('mudo', !ajuste[liga])
    b.setAttribute('aria-pressed', ajuste[liga]); b.textContent = ajuste[liga] ? sim : nao
  }
  janela.addEventListener('click', (ev) => {
    const l = ev.target.closest('.som-liga')?.closest('.som-linha')
    if (!l) return
    const liga = LINHAS[l.dataset.som][1]
    ajustar({ [liga]: !ajuste[liga] })
    pintar(l)
  })
  janela.addEventListener('input', (ev) => {
    const l = ev.target.closest('.som-linha')
    if (!l) return
    ajustar({ [l.dataset.som]: ev.target.value / 100, [LINHAS[l.dataset.som][1]]: ev.target.value > 0 })
    pintar(l)
  })
  janela.addEventListener('change', (ev) => { if (ev.target.closest('[data-som=efeitos]')) som('certo') })
}

// todo botão responde ao toque
document.addEventListener('click', (ev) => {
  const b = ev.target.closest?.('button, a')
  if (!b || b.disabled || 'mudo' in b.dataset) return
  if (b.classList.contains('card') && b.dataset.jogo) return som(b.getAttribute('aria-pressed') === 'true' ? 'desmarca' : 'marca')
  som(b.classList.contains('opcao') ? 'marca' : 'toque')
}, true)

export const estadoDoSom = () => ({ estado: ctx?.state, tocando: tocando?.modo || null, ajuste, ultimos })
