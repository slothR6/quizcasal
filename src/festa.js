// Comemoração no fim da partida, nas cores de quem ganhou e com o que a pessoa escolheu na loja.
import { item, visuais, forma, FORMA_DA_FESTA } from './visual.js'

export function festejar(venceu, eu) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  document.querySelector('.festa')?.remove()
  const cv = document.createElement('canvas'), css = getComputedStyle(document.documentElement)
  const cor = (v) => css.getPropertyValue(v).trim()
  const cores = venceu === eu ? [cor('--azul'), '#7fa6c9', '#d99a1c'] : venceu ? [cor('--vinho'), '#d99a1c', cor('--linha')] : [cor('--azul'), cor('--vinho'), '#d99a1c']
  const q = FORMA_DA_FESTA[item('festa', visuais(eu)[venceu || eu]).id]
  cv.className = 'festa'
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight), g = cv.getContext('2d')
  document.body.append(cv)
  // dois jatos saindo dos cantos de baixo
  const ps = Array.from({ length: 110 }, (_, n) => {
    const lado = n % 2, ang = (lado ? Math.PI * 1.32 : Math.PI * 1.68) + (Math.random() - 0.5) * 0.7, v = (0.55 + Math.random() * 0.5) * Math.sqrt(2 * 0.0011 * H * 0.85)
    return { x: lado ? W : 0, y: H * 0.78, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, c: cores[n % 3], l: 5 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.016, f: Math.random() * 6 }
  })
  const t0 = performance.now()
  let antes = t0
  requestAnimationFrame(function quadro(t) {
    const d = Math.min(40, t - antes), idade = t - t0
    antes = t
    g.clearRect(0, 0, W, H)
    g.globalAlpha = Math.max(0, Math.min(1, (3200 - idade) / 700))
    for (const p of ps) {
      p.vy += 0.0011 * d; p.vx *= 0.995; p.vy = Math.min(p.vy, 0.32)
      p.x += p.vx * d; p.y += p.vy * d; p.a += p.va * d
      if (q) { forma(g, q, p.x, p.y, p.l * 2.6, p.c, p.a); continue }
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(idade * 0.008 + p.f)); g.fillStyle = p.c; g.fillRect(-p.l / 2, -p.l / 3, p.l, p.l / 1.5); g.restore()
    }
    idade < 3200 && cv.isConnected ? requestAnimationFrame(quadro) : cv.remove()
  })
}
