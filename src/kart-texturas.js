// Texturas do Kart feitas por conta, sem baixar imagem nenhuma: ruído que emenda, e dele saem cor, relevo (mapa de
// normais) e brilho (mapa de rugosidade: gelo e poça brilham, borracha e neve solta não).
import * as T from 'three'
import { sorteio } from './subida-mapa.js'

const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a, b, t) => a + (b - a) * t
// ruído em várias escalas, de 0 a 1, que se repete sem emenda
export function ruido(n, celulas, semente, oitavas = 5) {
  const r = sorteio(semente), fora = new Float32Array(n * n); let forca = 0.5, soma = 0
  for (let o = 0, c = celulas; o < oitavas && c <= n; o++, c *= 2, forca *= 0.5) {
    const g = new Float32Array(c * c); for (let k = 0; k < g.length; k++) g[k] = r()
    const i0 = new Int32Array(n), i1 = new Int32Array(n), f = new Float32Array(n)
    for (let x = 0; x < n; x++) { const q = (x / n) * c, i = Math.floor(q), t = q - i; i0[x] = i; i1[x] = (i + 1) % c; f[x] = t * t * (3 - 2 * t) }
    for (let y = 0; y < n; y++) { const a = i0[y] * c, b = i1[y] * c, fy = f[y], l = y * n; for (let x = 0; x < n; x++) { const p = i0[x], q = i1[x], fx = f[x], s = g[a + p] + (g[a + q] - g[a + p]) * fx, d = g[b + p] + (g[b + q] - g[b + p]) * fx; fora[l + x] += (s + (d - s) * fy) * forca } }
    soma += forca
  }
  let a = 9, b = -9; for (const v of fora) { if (v < a) a = v; if (v > b) b = v } // estica pra usar a faixa toda
  for (let k = 0; k < fora.length; k++) fora[k] = (fora[k] - a) / (b - a)
  return fora
}
const textura = (dados, n, srgb) => { const t = new T.DataTexture(dados, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t }
// cada textura é calculada uma vez só; o mundo seguinte usa a mesma
const guardadas = {}, guarda = (nome, faz) => (...a) => (guardadas[nome + a] ||= faz(...a))
export const texturaDeRuido = guarda('ruido', (n, c, s, o) => { const r = ruido(n, c, s, o), r2 = ruido(n, c * 2, s + 1, o), d = new Uint8Array(n * n * 4); for (let k = 0; k < n * n; k++) { d[k * 4] = r[k] * 255; d[k * 4 + 1] = r2[k] * 255; d[k * 4 + 3] = 255 } return textura(d, n) })

// `ponto(u, v, k, s)` preenche s = { h, r, g, b, liso }: altura, cor e rugosidade daquele ponto
function mapas(n, forca, ponto) {
  const cor = new Uint8Array(n * n * 4), rel = new Uint8Array(n * n * 4), rug = new Uint8Array(n * n * 4), h = new Float32Array(n * n), s = {}
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) { ponto(x / n, y / n, k, s); h[k] = s.h; const i = k * 4; cor[i] = Math.max(0, Math.min(255, s.r)); cor[i + 1] = Math.max(0, Math.min(255, s.g)); cor[i + 2] = Math.max(0, Math.min(255, s.b)); rug[i + 1] = Math.max(8, Math.min(255, s.liso * 255)); cor[i + 3] = rug[i + 3] = rel[i + 3] = 255 }
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) {
    const l = y * n, dx = (h[l + ((x + 1) % n)] - h[l + ((x + n - 1) % n)]) * forca, dy = (h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x]) * forca, q = 127 / Math.sqrt(dx * dx + dy * dy + 1), i = k * 4
    rel[i] = 128 - dx * q; rel[i + 1] = 128 - dy * q; rel[i + 2] = 128 + q
  }
  return { map: textura(cor, n, true), normalMap: textura(rel, n), roughnessMap: textura(rug, n) }
}
const pinta = (s, a, b, t) => { s.r = mix(a[0], b[0], t); s.g = mix(a[1], b[1], t); s.b = mix(a[2], b[2], t) }
const sobre = (s, c, t) => { s.r = mix(s.r, c[0], t); s.g = mix(s.g, c[1], t); s.b = mix(s.b, c[2], t) }

// a pista: `u` atravessa os 14 m, `v` anda 14 m
export const texturaPista = guarda('pista', (fase, n = 512) => {
  const largo = ruido(n, 3, 21, 4), fino = ruido(n, 32, 22, 4), grao = ruido(n, 128, 23, 2), veio = ruido(n, 5, 24, 5), W = 14
  if (fase === 1) { // neve batida: sulcos de pneu com o desenho da borracha no fundo, e placas de gelo
    const sulcos = [[-4.9, 0.28, 0, 1], [-3.2, 0.28, 0, 1], [-1.35, 0.4, 2, 1], [0.35, 0.4, 2, 1], [2.3, 0.32, 4, 1], [4.0, 0.32, 4, 1], [-0.4, 1.2, 1, 1], [1.3, 1.2, 1, 1]]
    return mapas(n, 5.5, (u, v, k, s) => {
      const x = (u - 0.5) * W; let fundo = 0, borda = 0, dentro = 0
      for (const [c, a, f, p] of sulcos) { const d = x - c - a * Math.sin(v * 6.283 * p + f), m = Math.abs(d), q = 1 - suave(0.17, 0.27, m); if (q > fundo) { fundo = q; dentro = d } borda = Math.max(borda, Math.exp(-(((m - 0.34) / 0.09) ** 2))) }
      const frisos = 0.5 + 0.5 * Math.sin((v * 116 + Math.abs(dentro) * 3.2) * 6.283), gelo = suave(0.6, 0.74, largo[k]) * (1 - fundo * 0.5)
      s.h = (veio[k] * 0.5 + fino[k] * 0.34) * (1 - gelo * 0.85) - fundo * 0.55 + borda * 0.28 * (1 - fundo) + fundo * frisos * 0.2 + grao[k] * 0.07 * (1 - gelo)
      pinta(s, [186, 199, 219], [222, 231, 243], suave(0.2, 0.8, fino[k] * 0.5 + veio[k] * 0.5)); sobre(s, [128, 141, 164], fundo * (0.5 + 0.3 * frisos)); sobre(s, [236, 242, 250], borda * 0.5 * (1 - fundo)); sobre(s, [120, 156, 190], gelo * 0.7)
      if (grao[k] > 0.8 && veio[k] > 0.55) sobre(s, [96, 92, 92], 0.45) // cascalho aparecendo
      s.liso = mix(mix(0.86, 0.5, fundo), 0.13, gelo)
    })
  }
  if (fase === 0) return mapas(n, 3.2, (u, v, k, s) => { // asfalto gasto de beira-mar, com areia trazida pelo vento
    const x = (u - 0.5) * W, m = Math.abs(x), trilho = Math.exp(-(((m - 2.6) / 0.75) ** 2)), areia = suave(4.7, 7.2, m + (veio[k] - 0.5) * 3.4 + (fino[k] - 0.5) * 1), racha = 1 - suave(0, 0.014, Math.abs(veio[k] - 0.47)), mancha = suave(0.62, 0.8, largo[k])
    s.h = grao[k] * 0.32 + fino[k] * 0.14 - racha * 0.3 + areia * (0.2 + fino[k] * 0.3)
    pinta(s, [88, 87, 89], [122, 119, 117], grao[k] * 0.6 + veio[k] * 0.4); sobre(s, [58, 57, 61], trilho * 0.34 + mancha * 0.25); sobre(s, [40, 38, 40], racha * 0.7)
    const gasta = suave(0.25, 0.5, fino[k] * 0.6 + grao[k] * 0.4); if (Math.abs(m - 6.45) < 0.1 || (m < 0.08 && v < 0.43)) sobre(s, [232, 226, 212], 0.85 * gasta)
    sobre(s, [214, 186, 136], areia * (0.55 + grao[k] * 0.45)); s.liso = mix(0.72 - trilho * 0.16, 0.95, areia)
  })
  return mapas(n, 2.6, (u, v, k, s) => { // asfalto molhado de noite: as poças são espelho
    const x = (u - 0.5) * W, m = Math.abs(x), trilho = Math.exp(-(((m - 2.5) / 0.8) ** 2)), poca = suave(0.5, 0.62, largo[k] * 0.75 + trilho * 0.17 + veio[k] * 0.16), racha = 1 - suave(0, 0.012, Math.abs(veio[k] - 0.5))
    s.h = (grao[k] * 0.42 + fino[k] * 0.2 - racha * 0.25) * (1 - poca * 0.96)
    pinta(s, [62, 63, 72], [96, 96, 106], grao[k] * 0.7 + veio[k] * 0.3); sobre(s, [20, 21, 28], poca * 0.6 + racha * 0.4)
    const gasta = suave(0.2, 0.5, fino[k] * 0.6 + grao[k] * 0.4); if (Math.abs(m - 6.5) < 0.09 || Math.abs(m - 6.2) < 0.05) sobre(s, [226, 176, 70], 0.85 * gasta); if (m < 0.08 && v < 0.43) sobre(s, [216, 216, 220], 0.8 * gasta)
    s.liso = mix(0.46, 0.05, poca)
  })
})
// o chão em volta, 9 m por repetição
export const texturaChao = guarda('chao', (fase, n = 512) => {
  const largo = ruido(n, 4, 31, 5), fino = ruido(n, 24, 32, 4), grao = ruido(n, 128, 33, 2)
  if (fase === 1) return mapas(n, 7, (u, v, k, s) => { const vento = 0.5 + 0.5 * Math.sin((v * 5 + largo[k] * 1.6) * 6.283); s.h = largo[k] * 1.3 + fino[k] * 0.3 + vento * 0.1 + grao[k] * 0.06; pinta(s, [226, 233, 244], [251, 252, 254], largo[k] * 0.6 + fino[k] * 0.4); s.liso = 0.68 + grao[k] * 0.28 })
  if (fase === 0) return mapas(n, 5, (u, v, k, s) => { const onda = 0.5 + 0.5 * Math.sin((v * 22 + largo[k] * 3.2 + u * 3) * 6.283); s.h = largo[k] * 0.8 + onda * 0.16 + fino[k] * 0.16 + grao[k] * 0.1; pinta(s, [196, 163, 113], [233, 206, 156], largo[k] * 0.4 + onda * 0.22 + grao[k] * 0.38); if (grao[k] > 0.86 && fino[k] > 0.6) sobre(s, [246, 238, 220], 0.7); s.liso = 0.93 })
  return mapas(n, 3, (u, v, k, s) => { const j = (q, c) => { const f = (q * c) % 1; return Math.min(f, 1 - f) / c }, junta = 1 - suave(0.003, 0.007, Math.min(j(u, 6), j(v, 6))), poca = suave(0.55, 0.7, largo[k]); s.h = (grao[k] * 0.25 + fino[k] * 0.15) * (1 - poca) - junta * 0.5; pinta(s, [50, 49, 60], [78, 76, 88], fino[k] * 0.5 + grao[k] * 0.5); sobre(s, [22, 21, 28], junta * 0.8 + poca * 0.3); s.liso = mix(0.6, 0.12, poca) })
})
export const texturaPedra = guarda('pedra', (n = 256) => { const a = ruido(n, 5, 41, 6), b = ruido(n, 40, 42, 3); return mapas(n, 6, (u, v, k, s) => { s.h = Math.abs(a[k] - 0.5) * 1.5 + b[k] * 0.3; pinta(s, [170, 168, 166], [255, 252, 248], a[k] * 0.6 + b[k] * 0.4); s.liso = 0.85 }) })

// adianta as texturas aos poucos enquanto a pessoa lê as regras, pra pista abrir na hora
let adiantou = false
export function adianta() {
  if (adiantou) return; adiantou = true
  const l = [() => texturaDeRuido(256, 4, 91, 5), ...[0, 1, 2].flatMap((f) => [() => texturaPista(f), () => texturaChao(f)]), () => texturaPedra()], vai = () => { l.shift()?.(); if (l.length) setTimeout(vai, 120) }; setTimeout(vai, 300)
}

// ------------------------------------------------------------ folhas recortadas, pintadas uma vez
const tela = (w, h, f) => { const o = document.createElement('canvas'); o.width = w; o.height = h; f(o.getContext('2d')); const t = new T.CanvasTexture(o); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t }
// saia de galhos do pinheiro: cheia em cima, desfiada embaixo, com neve nas pontas
export const texturaPinho = () => tela(512, 256, (g) => {
  const r = sorteio(51); g.fillStyle = '#16301f'; g.fillRect(0, 0, 512, 128)
  for (let c = 0; c < 3; c++) for (let k = 0; k < 120; k++) {
    const y0 = c * 38 + r() * 60 - 24, x0 = r() * 512, comp = 72 + r() * 58, vira = (r() - 0.5) * 26, tom = 26 + r() * 34
    for (const dx of [-512, 0, 512]) { // o que passa da borda volta do outro lado
      g.strokeStyle = `rgb(${tom * 0.62} ${tom * 1.75} ${tom * 0.95})`
      for (let q = 0; q < 16; q++) { const f = q / 16, x = x0 + dx + vira * f, y = y0 + comp * f, l = (1 - f * 0.75) * 15; g.lineWidth = 2; g.beginPath(); g.moveTo(x - l, y + l * 0.75); g.lineTo(x, y); g.lineTo(x + l, y + l * 0.75); g.stroke() }
      if (r() < 0.62) { g.strokeStyle = `rgb(${226 + r() * 28} ${234 + r() * 20} 252 / 0.92)`; g.lineCap = 'round'; g.lineWidth = 5 + r() * 7; g.beginPath(); g.moveTo(x0 + dx, y0 + 6); g.quadraticCurveTo(x0 + dx + vira * 0.2, y0 + comp * 0.3, x0 + dx + vira * 0.6, y0 + comp * 0.62); g.stroke() }
    }
  }
})
export const texturaPalma = () => tela(128, 512, (g) => {
  const r = sorteio(61)
  for (let k = 0; k < 92; k++) for (const s of [-1, 1]) { const y = 6 + k * 5.2, f = k / 92, l = 60 * Math.sin(Math.min(1, f * 1.5 + 0.12) * 1.57) * (1 - Math.max(0, f - 0.86) * 3), tom = 0.75 + r() * 0.5; g.fillStyle = `rgb(${62 * tom} ${108 * tom} ${40 * tom})`; g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * l * 0.6, y - 8, 64 + s * l, y - 20 - r() * 14); g.quadraticCurveTo(64 + s * l * 0.5, y + 2, 64, y + 5); g.fill() }
  g.fillStyle = '#a99a55'; g.fillRect(61, 4, 6, 506)
})
// fachada: { cor, luz } — a luz é só das janelas acesas
export function texturaPredio(c, n = 256) {
  const r = sorteio(c + 71), corVidro = ['#0f1420', '#141a2a', '#10131d'][c], parede = ['#3a3947', '#2c3040', '#453d42'][c], luz = document.createElement('canvas'); luz.width = luz.height = n; const l = luz.getContext('2d'); l.fillStyle = '#000'; l.fillRect(0, 0, n, n)
  const cor = tela(n, n, (g) => {
    g.fillStyle = parede; g.fillRect(0, 0, n, n); const col = [8, 6, 10][c], lin = 8, w = n / col, h = n / lin
    for (let a = 0; a < col; a++) for (let b = 0; b < lin; b++) { const x = a * w + w * 0.14, y = b * h + h * 0.2, lw = w * 0.72, lh = h * 0.58; g.fillStyle = corVidro; g.fillRect(x, y, lw, lh); const s = r(); if (s < 0.27) { l.fillStyle = s < 0.17 ? `rgb(255 ${186 + r() * 34} ${104 + r() * 50} / ${0.35 + r() * 0.65})` : s < 0.255 ? `rgb(196 216 255 / ${0.25 + r() * 0.5})` : ['#ff4f9a', '#26d5d0', '#ffd166'][c]; l.fillRect(x, y, lw, lh); l.fillStyle = 'rgb(0 0 0 / 0.55)'; if (r() < 0.4) l.fillRect(x, y, lw, lh * (0.2 + r() * 0.4)); l.fillRect(x + lw * 0.48, y, lw * 0.05, lh) } }
  })
  const e = new T.CanvasTexture(luz); e.colorSpace = T.SRGBColorSpace; for (const t of [cor, e]) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4 }
  return { map: cor, emissiveMap: e }
}
