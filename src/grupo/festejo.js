// Papel picado no fim da partida em grupo, nas cores de quem ganhou.
import { item, forma, FORMA_DA_FESTA } from '../visual.js'

export function festejarGrupo(cores, visual) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !cores.length) return
  document.querySelector('.festa')?.remove()
  const cv = document.createElement('canvas'), q = FORMA_DA_FESTA[item('festa', visual).id], tintas = [...cores, '#d99a1c', '#f4f1ea']
  cv.className = 'festa'
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight), g = cv.getContext('2d'), t0 = performance.now()
  document.body.append(cv)
  const ps = Array.from({ length: 130 }, (_, n) => {
    const lado = n % 2, ang = (lado ? Math.PI * 1.32 : Math.PI * 1.68) + (Math.random() - 0.5) * 0.7, v = (0.55 + Math.random() * 0.5) * Math.sqrt(0.0022 * H * 0.85)
    return { x: lado ? W : 0, y: H * 0.78, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, c: tintas[n % tintas.length], l: 5 + Math.random() * 6, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.016 }
  })
  let antes = t0
  requestAnimationFrame(function quadro(t) {
    const d = Math.min(40, t - antes), idade = t - t0
    antes = t; g.clearRect(0, 0, W, H); g.globalAlpha = Math.max(0, Math.min(1, (3200 - idade) / 700))
    for (const p of ps) {
      p.vy = Math.min(p.vy + 0.0011 * d, 0.32); p.vx *= 0.995; p.x += p.vx * d; p.y += p.vy * d; p.a += p.va * d
      if (q) { forma(g, q, p.x, p.y, p.l * 2.6, p.c, p.a); continue }
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(idade * 0.008 + p.a * 3)); g.fillStyle = p.c; g.fillRect(-p.l / 2, -p.l / 3, p.l, p.l / 1.5); g.restore()
    }
    idade < 3200 && cv.isConnected ? requestAnimationFrame(quadro) : cv.remove()
  })
}
