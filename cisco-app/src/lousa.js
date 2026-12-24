// Riscos em cima da tela transmitida. O mesmo código desenha para quem assiste (no palco)
// e para quem transmite (janela transparente por cima do Windows, risco.html).
// Um traço: { id, cor, fica, pts: [x, y, x, y...] }, com x e y de 0 a 1 dentro da imagem transmitida.
import { corOk, ler, gravar, svg } from './util.js'

const DURA = 5000 // traço solto: fica 5 s inteiro e some
const SOME = 700
const MAX_TRACOS = 300
const MAX_PONTOS = 4000

// caixa(): onde a imagem está dentro do canvas, { x, y, w, h } em pixels de CSS
export function criarLousa(canvas, caixa) {
  const tracos = new Map()
  const g = canvas.getContext('2d')
  let quadro = 0

  function pintar() {
    quadro = 0
    const e = devicePixelRatio
    const [L, A] = [Math.round(canvas.clientWidth * e), Math.round(canvas.clientHeight * e)]
    if (canvas.width !== L || canvas.height !== A) Object.assign(canvas, { width: L, height: A })
    g.setTransform(e, 0, 0, e, 0, 0)
    g.clearRect(0, 0, L, A)
    g.lineCap = g.lineJoin = 'round'
    const c = caixa()
    const agora = Date.now()
    let some = false
    for (const [id, t] of tracos) {
      const resta = t.fica ? 1 : 1 - (agora - t.em - DURA) / SOME
      if (resta <= 0) {
        tracos.delete(id)
        continue
      }
      some ||= !t.fica
      const p = new Path2D()
      const X = (i) => c.x + t.pts[i] * c.w
      const Y = (i) => c.y + t.pts[i + 1] * c.h
      p.moveTo(X(0), Y(0))
      for (let i = 2; i < t.pts.length - 2; i += 2) p.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 2)) / 2, (Y(i) + Y(i + 2)) / 2)
      p.lineTo(X(t.pts.length - 2), Y(t.pts.length - 2))
      const grossura = Math.max(3, c.w / 260)
      g.globalAlpha = Math.min(1, resta)
      g.strokeStyle = '#0009' // contorno: aparece em cima de qualquer cor
      g.lineWidth = grossura + 3
      g.stroke(p)
      g.strokeStyle = t.cor
      g.lineWidth = grossura
      g.stroke(p)
    }
    g.globalAlpha = 1
    if (some) agendar()
  }
  const agendar = () => (quadro ||= requestAnimationFrame(pintar))

  return {
    redesenhar: agendar,
    get vazia() {
      return !tracos.size
    },
    // Mensagem do outro lado ou daqui: { id, cor, fica, pts } soma pontos ao traço; { limpa } apaga tudo
    receber(m) {
      if (m?.limpa) {
        tracos.clear()
        return agendar()
      }
      if (typeof m?.id !== 'string' || m.id.length > 40 || !Array.isArray(m.pts) || m.pts.length % 2 || !m.pts.length || m.pts.length > 1000 || !m.pts.every((n) => Number.isFinite(n) && n >= -0.1 && n <= 1.1)) return
      const t = tracos.get(m.id) ?? { cor: corOk(m.cor, '#ff4655'), fica: !!m.fica, pts: [] }
      if (t.pts.length > MAX_PONTOS) return
      if (tracos.size >= MAX_TRACOS) tracos.delete(tracos.keys().next().value)
      t.pts.push(...m.pts)
      t.em = Date.now()
      tracos.set(m.id, t)
      agendar()
    },
  }
}

// Liga o mouse na lousa. enviar(m) recebe os pedaços do traço, no máximo 30 por segundo.
export function ligarCaneta(canvas, caixa, { estilo, enviar }) {
  let id = null
  let pts = []
  let ultimo = 0
  const soltar = () => {
    if (id && pts.length) enviar({ id, ...estilo(), pts })
    pts = []
    ultimo = Date.now()
  }
  const ponto = (e) => {
    const r = canvas.getBoundingClientRect()
    const c = caixa()
    const n = (v) => Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4
    pts.push(n((e.clientX - r.left - c.x) / c.w), n((e.clientY - r.top - c.y) / c.h))
  }
  canvas.onpointerdown = (e) => {
    if (e.button) return
    canvas.setPointerCapture(e.pointerId)
    id = crypto.randomUUID()
    ponto(e)
    soltar()
  }
  canvas.onpointermove = (e) => {
    if (!id) return
    for (const x of e.getCoalescedEvents?.() ?? [e]) ponto(x)
    if (Date.now() - ultimo > 33) soltar()
  }
  canvas.onpointerup = canvas.onpointercancel = () => {
    soltar()
    id = null
  }
}
export const CORES = ['#ff4655', '#ffd23f', '#5dd39e', '#4aa8ff', '#ffffff']

// A barrinha: cor, traço que some ou fica, apagar tudo, sair. Lembra a última escolha.
export function criarFerramentas(el, { aoLimpar, aoSair, aoMudar }) {
  const s = { cor: CORES[0], fica: false, ...ler('caneta', {}) }
  if (!CORES.includes(s.cor)) s.cor = CORES[0]
  el.className = 'ferramentas'
  const pintar = () => {
    el.innerHTML = `${CORES.map((c, i) => `<button class="tinta" data-cor="${c}" aria-label="Cor ${i + 1}" aria-pressed="${c === s.cor}" style="--c:${c}"><i></i></button>`).join('')}
      <button data-fica aria-pressed="${s.fica}" title="Sem marcar, o traço some sozinho depois de 5 segundos">${svg('fixar')}Deixar na tela</button>
      <button data-limpar>${svg('borracha')}Apagar</button><button data-sair aria-label="Parar de desenhar" title="Parar de desenhar (Esc)">${svg('fechar')}</button>`
    aoMudar?.(s)
  }
  el.onclick = (e) => {
    const d = e.target.closest('button')?.dataset
    if (!d) return
    if ('limpar' in d) return aoLimpar()
    if ('sair' in d) return aoSair()
    if (d.cor) s.cor = d.cor
    if ('fica' in d) s.fica = !s.fica
    gravar('caneta', s)
    pintar()
  }
  pintar()
  return { estilo: () => ({ cor: s.cor, fica: s.fica }) }
}
