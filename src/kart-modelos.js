// Os karts, os personagens e as coisas da pista em 3D, montados com formas simples. Tudo olha pra +z.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { item } from './visual.js'

const PI = Math.PI
const caixa = (x, y, z) => new T.BoxGeometry(x, y, z), bola = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), cano = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n), rosca = (r, g, arco = PI * 2) => new T.TorusGeometry(r, g, 6, 18, arco)
// junta peças [forma, cor, posição, giro, escala] numa malha só, com a cor em cada ponto
export function junta(pecas) {
  const m = new T.Matrix4(), q = new T.Quaternion(), l = pecas.map(([geo, cor, p = [0, 0, 0], g = [0, 0, 0], e = [1, 1, 1]]) => {
    const x = geo.index ? geo.toNonIndexed() : geo.clone(), c = new T.Color(cor), n = x.attributes.position.count, cores = new Float32Array(n * 3)
    for (let k = 0; k < n; k++) c.toArray(cores, k * 3)
    x.setAttribute('color', new T.BufferAttribute(cores, 3)); x.applyMatrix4(m.compose(new T.Vector3(...p), q.setFromEuler(new T.Euler(...g)), new T.Vector3(...(Array.isArray(e) ? e : [e, e, e]))))
    return x
  })
  return mergeGeometries(l)
}
export const fosco = (extra) => new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...extra })
const FOSCO = fosco(), MACIO = fosco({ flatShading: false })
const tom = (cor, k) => { const c = new T.Color(cor); return k > 0 ? c.lerp(new T.Color('#fff'), k) : c.multiplyScalar(1 + k) }
export function desenho(w, h, pinta) { const o = document.createElement('canvas'); o.width = w; o.height = h; pinta(o.getContext('2d'), w, h); const t = new T.CanvasTexture(o); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t }

// ------------------------------------------------------------ pintura da lataria
const lisas = {}, estampas = {}
function tinta(visual, corAuto) {
  const p = item('pintura', visual), cor = p.cor || corAuto
  if (!['chamas', 'listras', 'xadrez', 'onca', 'galaxia'].includes(p.id)) return [(lisas[cor] ||= new T.MeshLambertMaterial({ color: cor, flatShading: true })), cor]
  estampas[p.id] ||= new T.MeshLambertMaterial({ flatShading: true, map: desenho(128, 128, (g) => {
    const disco = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
    g.fillStyle = cor; g.fillRect(0, 0, 128, 128)
    if (p.id === 'listras') { g.fillStyle = '#c8303f'; g.fillRect(38, 0, 18, 128); g.fillRect(72, 0, 18, 128) }
    if (p.id === 'xadrez') { g.fillStyle = '#1e1c25'; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if ((a + b) % 2) g.fillRect(a * 16, b * 16, 16, 16) }
    if (p.id === 'chamas') for (const [c, k] of [['#e8402a', 1], ['#ff9d2e', 0.68], ['#ffe066', 0.36]]) { g.fillStyle = c; g.beginPath(); g.moveTo(0, 128); for (let n = 0; n <= 8; n++) { const x = n * 16; g.quadraticCurveTo(x - 9, 100 - 14 * k, x, 104 - (n % 2 ? 86 : 54) * k); g.quadraticCurveTo(x + 3, 98 - 12 * k, x + 8, 106) } g.lineTo(128, 128); g.fill() }
    if (p.id === 'onca') for (let n = 0; n < 34; n++) { const x = (n * 47) % 128, y = (n * 29) % 128; g.strokeStyle = '#4a2c14'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 6, n, n + 4.4); g.stroke(); disco(x, y, 2.4, '#a8641f') }
    if (p.id === 'galaxia') { const c = g.createLinearGradient(0, 0, 128, 128); c.addColorStop(0, '#6b2fb5'); c.addColorStop(0.5, '#2b2262'); c.addColorStop(1, '#1f74b8'); g.fillStyle = c; g.fillRect(0, 0, 128, 128); for (let n = 0; n < 60; n++) disco((n * 41) % 128, (n * 71) % 128, n % 5 ? 1 : 2.2, '#fff') }
  }) })
  return [estampas[p.id], cor]
}

// ------------------------------------------------------------ personagem: cabeça grande, com o centro em (0, 0, 0) e raio 1
export function cabeca(visual, corAuto) {
  const tipo = item('personagem', visual).id, chapeu = item('chapeu', visual).id, cor = item('corpo', visual).cor || corAuto
  const escuro = tom(cor, -0.35), claro = tom(cor, 0.5), l = [], lados = (f) => { for (const s of [-1, 1]) l.push(...f(s)) }
  // corpinho embaixo da cabeça
  l.push([cano(0.5, 0.72, 0.9, 10), escuro, [0, -1.15, 0]])
  if (tipo === 'robo') l.push([caixa(1.75, 1.6, 1.6), cor], [caixa(1.45, 0.95, 0.1), '#1d2433', [0, 0.05, 0.8]], [cano(0.05, 0.05, 0.5, 5), escuro, [0, 1, 0]], [bola(0.15, 8, 6), '#ff5964', [0, 1.3, 0]])
  else if (tipo === 'fantasma') l.push([bola(1, 14, 10), cor], [cano(1, 1.12, 0.9, 10), cor, [0, -0.5, 0]])
  else l.push([bola(1, 16, 12), cor])
  if (tipo === 'gato') lados((s) => [[cone(0.36, 0.75, 4), cor, [s * 0.6, 0.95, 0], [0, 0, -s * 0.3]], [cone(0.2, 0.5, 4), '#ffc2d1', [s * 0.58, 0.92, 0.13], [0, 0, -s * 0.3]]])
  if (tipo === 'coelho') { lados((s) => [[bola(0.26, 8, 8), cor, [s * 0.36, 1.45, 0], [0, 0, -s * 0.16], [1, 2.8, 0.7]], [bola(0.15, 8, 8), '#ffc2d1', [s * 0.36, 1.45, 0.12], [0, 0, -s * 0.16], [1, 3.2, 0.7]]]); l.push([bola(0.28, 8, 6), '#fff', [0, -0.9, -0.75]]) }
  if (tipo === 'urso') lados((s) => [[bola(0.34, 9, 7), cor, [s * 0.72, 0.75, 0]], [bola(0.2, 8, 6), claro, [s * 0.72, 0.77, 0.2]]])
  if (tipo === 'sapo') lados((s) => [[bola(0.38, 10, 8), cor, [s * 0.5, 0.78, 0.25]]])
  if (tipo === 'dino') { for (const [y, z, r] of [[0.95, 0.15, 0], [0.75, -0.62, -0.75], [0.1, -1, -1.5]]) l.push([cone(0.24, 0.55, 4), '#ffd166', [0, y + 0.12, z], [r, 0, 0]]); l.push([bola(0.6, 10, 7), cor, [0, -0.15, 0.72], [0, 0, 0], [1, 0.7, 0.9]]) }
  if (tipo === 'pinguim') { l.push([bola(0.92, 14, 10), '#fbf8f1', [0, -0.08, 0.16], [0, 0, 0], [0.86, 0.86, 1]], [cone(0.2, 0.45, 6), '#f59a23', [0, -0.05, 1.2], [PI / 2, 0, 0]]) }
  if (tipo === 'bolota' && chapeu === 'nada') l.push([cano(0.05, 0.07, 0.4, 5), '#3f8f4c', [0, 1.1, 0]], [bola(0.2, 7, 5), '#58b368', [0.2, 1.33, 0], [0, 0, 0.5], [1.3, 0.5, 0.8]], [bola(0.2, 7, 5), '#7cd07f', [-0.2, 1.3, 0], [0, 0, -0.5], [1.3, 0.5, 0.8]])
  if (tipo === 'gato' || tipo === 'coelho') l.push([bola(0.09, 6, 5), '#e8607e', [0, -0.05, 0.99]])
  if (tipo === 'urso') l.push([bola(0.36, 9, 7), claro, [0, -0.2, 0.78]], [bola(0.12, 7, 5), '#231c26', [0, -0.08, 1.12]])
  // olhos
  const [ox, oy, oz] = tipo === 'sapo' ? [0.5, 0.85, 0.52] : tipo === 'robo' ? [0.36, 0.08, 0.86] : [0.36, 0.17, 0.84]
  if (tipo === 'robo') lados((s) => [[caixa(0.26, 0.4, 0.06), '#7df0ff', [s * ox, oy, oz]]])
  else lados((s) => [[bola(0.23, 9, 7), '#fff', [s * ox, oy, oz], [0, 0, 0], [1, 1.15, 0.6]], [bola(0.14, 8, 6), '#231c26', [s * ox * 0.95, oy, oz + 0.09], [0, 0, 0], [1, 1.2, 0.6]]])
  // chapéu
  const topo = tipo === 'robo' ? 0.8 : 0.82, c = (geo, k, p, g, e) => l.push([geo, k, [p[0], p[1] + topo, p[2]], g, e])
  if (chapeu === 'bone') { c(new T.SphereGeometry(0.86, 12, 6, 0, PI * 2, 0, PI / 2), '#d8414f', [0, -0.28, 0]); c(cano(0.62, 0.62, 0.1, 12), '#a92c3b', [0, -0.22, 0.72], [0.12, 0, 0]); c(bola(0.09, 6, 5), '#fff', [0, 0.6, 0]) }
  if (chapeu === 'coroa') { c(cano(0.62, 0.55, 0.34, 10), '#f3c02f', [0, 0.12, 0]); for (let k = 0; k < 6; k++) { const a = (k / 6) * 6.283; c(cone(0.17, 0.42, 4), '#f3c02f', [Math.sin(a) * 0.52, 0.46, Math.cos(a) * 0.52]); c(bola(0.08, 6, 5), k % 2 ? '#ff5964' : '#4fb3ff', [Math.sin(a) * 0.54, 0.7, Math.cos(a) * 0.54]) } }
  if (chapeu === 'laco') { for (const s of [-1, 1]) c(cone(0.32, 0.55, 5), '#ff5f8d', [0.4 + s * 0.3, 0.1, 0], [0, 0, s * PI / 2]); c(bola(0.15, 7, 6), '#d93a6b', [0.4, 0.1, 0]) }
  if (chapeu === 'cartola') { c(cano(0.95, 0.95, 0.08, 14), '#1f1c26', [0, 0.02, 0]); c(cano(0.6, 0.54, 0.95, 14), '#2b2734', [0, 0.5, 0]); c(cano(0.57, 0.57, 0.18, 14), '#c23b50', [0, 0.16, 0]) }
  if (chapeu === 'festa') { c(cone(0.5, 1.1, 10), '#5b7fe0', [0, 0.45, 0]); c(cano(0.33, 0.42, 0.18, 10), '#ffd166', [0, 0.28, 0]); c(bola(0.17, 7, 6), '#ff5f8d', [0, 1.02, 0]) }
  if (chapeu === 'fone') { c(rosca(1.04, 0.09, PI), '#23212b', [0, -0.78, 0]); for (const s of [-1, 1]) { c(cano(0.32, 0.32, 0.24, 10), '#23212b', [s * 1.04, -0.78, 0], [0, 0, PI / 2]); c(cano(0.16, 0.16, 0.28, 8), '#5fe0a0', [s * 1.05, -0.78, 0], [0, 0, PI / 2]) } }
  if (chapeu === 'flor') { for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; c(bola(0.2, 7, 5), '#ff8fbc', [0.45 + Math.cos(a) * 0.24, 0.14 + Math.sin(a) * 0.24, 0.25]) } c(bola(0.14, 7, 5), '#ffd23c', [0.45, 0.14, 0.34]) }
  if (chapeu === 'aureola') c(rosca(0.6, 0.08), '#ffdf6b', [0, 0.55, 0], [PI / 2, 0, 0])
  if (chapeu === 'gorro') { c(cone(0.72, 1, 10), '#d0333f', [0.1, 0.4, 0], [0, 0, -0.25]); c(rosca(0.68, 0.16), '#fff', [0, 0, 0], [PI / 2, 0, 0]); c(bola(0.19, 8, 6), '#fff', [0.28, 0.92, 0]) }
  if (chapeu === 'viking') { c(new T.SphereGeometry(0.88, 12, 6, 0, PI * 2, 0, PI / 2), '#98a2b3', [0, -0.26, 0]); c(rosca(0.84, 0.08), '#c98d12', [0, -0.2, 0], [PI / 2, 0, 0]); for (const s of [-1, 1]) c(cone(0.18, 0.8, 7), '#f3ead2', [s * 0.98, 0.28, 0], [0, 0, -s * 0.35]) }
  if (chapeu === 'chef') { c(cano(0.55, 0.52, 0.5, 12), '#f1ede4', [0, 0.18, 0]); for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; c(bola(0.36, 8, 6), '#fff', [Math.sin(a) * 0.34, 0.58, Math.cos(a) * 0.34]) } c(bola(0.42, 8, 6), '#fff', [0, 0.72, 0]) }
  return new T.Mesh(junta(l), MACIO)
}

// ------------------------------------------------------------ kart: rodas soltas, pra girar e virar
const PNEU = junta([[cano(0.42, 0.42, 0.42, 14), '#1d1a24', [0, 0, 0], [0, 0, PI / 2]], [cano(0.23, 0.23, 0.46, 8), '#c9ced8', [0, 0, 0], [0, 0, PI / 2]], [caixa(0.47, 0.34, 0.08), '#5b5f6e']])
const FOGO = new T.MeshBasicMaterial({ color: '#ffb02e' }), MIOLO = new T.MeshBasicMaterial({ color: '#fff3b0' })
export function modeloKart(visual, corAuto) {
  const q = item('carro', visual).id, [mat, cor] = tinta(visual, corAuto), escuro = tom(cor, -0.45), claro = tom(cor, 0.35), grupo = new T.Group(), caro = new T.Group()
  const lata = [], resto = [], casco = (geo, p, g, e) => lata.push([geo, '#fff', p, g, e]), peca = (geo, c, p, g, e) => resto.push([geo, c, p, g, e])
  let eixos = [[0.86, 0.42, 1.02, 0.86], [0.92, 0.46, -0.9, 1]], canos = [[-0.42, 0.52, -1.42], [0.42, 0.52, -1.42]], alto = 1.42, atras = -0.28, chama = 1
  if (q === 'formula') {
    casco(caixa(0.8, 0.42, 2.5), [0, 0.5, 0]); casco(cone(0.42, 1.4, 4), [0, 0.46, 1.7], [PI / 2, PI / 4, 0], [1, 1, 0.55]); casco(caixa(2.1, 0.08, 0.5), [0, 0.3, 2.15]); casco(caixa(1.9, 0.1, 0.55), [0, 1.35, -1.45])
    peca(caixa(0.1, 0.75, 0.5), escuro, [-0.9, 1.05, -1.45]); peca(caixa(0.1, 0.75, 0.5), escuro, [0.9, 1.05, -1.45]); peca(caixa(1.6, 0.34, 1), escuro, [0, 0.48, -0.35]); peca(caixa(2.1, 0.09, 0.09), '#6f7484', [0, 0.45, 1.15]); peca(caixa(2.1, 0.09, 0.09), '#6f7484', [0, 0.45, -0.95])
    eixos = [[1.02, 0.44, 1.15, 1], [1.05, 0.5, -0.95, 1.16]]
  } else if (q === 'fusca') {
    casco(bola(0.95, 14, 9), [0, 0.72, -0.72], [0, 0, 0], [0.86, 0.72, 1]); casco(bola(0.9, 14, 9), [0, 0.62, 0.95], [0, 0, 0], [0.86, 0.58, 1]); casco(caixa(1.62, 0.42, 1.9), [0, 0.55, 0.05])
    for (const s of [-1, 1]) for (const z of [1, -0.92]) peca(bola(0.54, 10, 6), escuro, [s * 0.86, 0.5, z], [0, 0, 0], [0.6, 0.95, 1.1])
    for (const s of [-1, 1]) { peca(bola(0.2, 9, 7), '#fff6d8', [s * 0.52, 0.78, 1.68]); peca(bola(0.15, 8, 6), '#ff4d4d', [s * 0.62, 0.72, -1.48]) }
    peca(caixa(1.9, 0.14, 0.14), '#dfe3e9', [0, 0.38, -1.66]); peca(caixa(1.9, 0.14, 0.14), '#dfe3e9', [0, 0.38, 1.86]); peca(caixa(0.6, 0.22, 0.05), '#f4f1ea', [0, 0.62, -1.68]); peca(caixa(1, 0.55, 0.06), '#26303f', [0, 1.28, 0.42], [-0.4, 0, 0])
    alto = 1.6; atras = -0.12; canos = [[-0.3, 0.3, -1.66], [0.3, 0.3, -1.66]]
  } else if (q === 'foguete') {
    casco(cano(0.58, 0.72, 2.5, 12), [0, 0.72, -0.1], [PI / 2, 0, 0]); casco(cone(0.58, 1.2, 12), [0, 0.72, 1.75], [PI / 2, 0, 0])
    for (const a of [0, 2.2, -2.2]) peca(caixa(0.12, 0.85, 0.9), claro, [Math.sin(a) * 0.85, 0.72 + Math.cos(a) * 0.85, -1.05], [0.35, 0, 0].map((v, k) => (k === 2 ? -a : v)))
    peca(cano(0.62, 0.5, 0.35, 12), '#6f7484', [0, 0.72, -1.5], [PI / 2, 0, 0]); peca(cano(0.4, 0.4, 0.38, 10), '#2a2733', [0, 0.72, -1.54], [PI / 2, 0, 0])
    canos = [[0, 0.72, -1.75]]; alto = 1.72; atras = -0.1; chama = 2.1; eixos = [[0.86, 0.38, 0.95, 0.8], [0.92, 0.4, -0.8, 0.86]]
  } else {
    casco(caixa(1.3, 0.34, 2.6), [0, 0.46, 0.05]); casco(caixa(0.95, 0.3, 0.9), [0, 0.68, 1.02], [0.24, 0, 0]); casco(caixa(1.75, 0.12, 0.5), [0, 1.06, -1.38]); for (const s of [-1, 1]) casco(caixa(0.32, 0.36, 1.15), [s * 0.78, 0.48, 0.05])
    peca(caixa(1.6, 0.2, 0.28), escuro, [0, 0.36, 1.45]); peca(caixa(0.9, 0.42, 0.5), '#33303d', [0, 0.72, -1.02]); for (const s of [-1, 1]) peca(caixa(0.09, 0.45, 0.36), escuro, [s * 0.78, 0.86, -1.38])
    peca(caixa(0.8, 0.75, 0.16), '#26232c', [0, 0.95, -0.72], [-0.16, 0, 0])
  }
  for (const [x, y, z] of canos) if (q !== 'foguete') peca(cano(0.13, 0.13, 0.4, 8), '#8d93a3', [x, y, z], [PI / 2, 0, 0])
  if (q !== 'foguete') peca(rosca(0.24, 0.045), '#1d1a24', [0, alto - 0.42, 0.42], [-0.6, 0, 0])
  caro.add(new T.Mesh(junta(lata), mat), new T.Mesh(junta(resto), FOSCO))
  const rosto = cabeca(visual, corAuto); rosto.scale.setScalar(0.56); rosto.position.set(0, alto + 0.1, atras); caro.add(rosto)
  const rodas = []
  eixos.forEach(([x, y, z, e], k) => { for (const s of [-1, 1]) { const vira = new T.Group(), r = new T.Mesh(PNEU, FOSCO); vira.position.set(s * x, y * 0.98, z); r.scale.setScalar(e); vira.add(r); grupo.add(vira); rodas.push({ vira, r, frente: k === 0 }) } })
  const chamas = canos.map(([x, y, z]) => { const f = new T.Group(), a = new T.Mesh(cone(0.2, 1, 7), FOGO), b = new T.Mesh(cone(0.11, 0.6, 6), MIOLO); a.rotation.x = b.rotation.x = -PI / 2; a.position.z = -0.5; b.position.z = -0.32; f.add(a, b); f.position.set(x, y, z - 0.1); f.visible = false; caro.add(f); return f })
  const bolha = new T.Mesh(bola(1.8, 20, 14), new T.MeshLambertMaterial({ color: '#7fd6ff', transparent: true, opacity: 0.17, depthWrite: false, emissive: '#2fa8d8', emissiveIntensity: 0.4 })); bolha.position.y = 0.9; bolha.visible = false
  grupo.add(caro, bolha)
  return { grupo, caro, rosto, rodas, chamas, bolha, chama }
}
// põe o kart na posição do momento. s = { v, vira, desvio, turbo, roda, escudo, t, dt }
export function mexeKart(m, s) {
  m.giro = (m.giro || 0) + s.v * s.dt * 2.2
  for (const { vira, r, frente } of m.rodas) { r.rotation.x = m.giro; if (frente) vira.rotation.y = -s.vira * 0.45 - s.desvio * 0.5 }
  m.caro.rotation.z = s.vira * 0.05 + s.desvio * 0.1; m.caro.position.y = Math.sin(s.t / 38) * 0.018 * Math.min(1, s.v / 10)
  m.rosto.rotation.z = -s.vira * 0.2; m.rosto.rotation.y = -s.vira * 0.35
  for (const f of m.chamas) { f.visible = !!s.turbo; f.scale.set(m.chama, m.chama, m.chama * (0.8 + Math.random() * 0.7)) }
  m.bolha.visible = !!s.escudo; if (s.escudo) m.bolha.scale.setScalar(1 + Math.sin(s.t / 160) * 0.03)
}

// ------------------------------------------------------------ coisas da pista
const interroga = (cor, fundo, vira) => new T.MeshLambertMaterial({ transparent: true, opacity: 0.93, map: desenho(96, 96, (g) => { g.fillStyle = fundo; g.fillRect(0, 0, 96, 96); g.strokeStyle = cor; g.lineWidth = 8; g.strokeRect(6, 6, 84, 84); g.translate(48, 50); if (vira) g.rotate(PI); g.fillStyle = cor; g.font = '700 70px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2) }), emissive: '#fff', emissiveIntensity: 0.12 })
export const setas = (fundo, cor) => desenho(128, 128, (g) => { g.fillStyle = fundo; g.fillRect(0, 0, 128, 128); g.strokeStyle = cor; g.lineWidth = 17; g.lineJoin = 'miter'; for (const y of [-22, 42, 106]) { g.beginPath(); g.moveTo(14, y + 46); g.lineTo(64, y); g.lineTo(114, y + 46); g.stroke() } })
let formas
function pecas() {
  if (formas) return formas
  const deita = (geo) => geo.rotateX(-PI / 2), seta = setas('#e8662a', '#ffe9a8')
  const rampa = new T.BufferGeometry(), a = 2.3, b = 1.9, h = 1.15 // cunha: sobe pra +z
  const P = [[-a, 0, -b], [a, 0, -b], [a, h, b], [-a, h, b], [-a, 0, b], [a, 0, b]], F = [[0, 3, 2], [0, 2, 1], [3, 4, 5], [3, 5, 2], [0, 4, 3], [1, 2, 5]], U = [[0, 0], [1, 0], [1, 1], [0, 1], [0, 0], [1, 0]]
  rampa.setAttribute('position', new T.Float32BufferAttribute(F.flat().flatMap((k) => P[k]), 3)); rampa.setAttribute('uv', new T.Float32BufferAttribute(F.flat().flatMap((k) => U[k]), 2)); rampa.computeVertexNormals()
  const mancha = (r) => { const s = new T.Shape(); for (let k = 0; k <= 26; k++) { const an = (k / 26) * 6.283, q = r * (0.85 + 0.13 * Math.sin(an * 4) + 0.07 * Math.sin(an * 7)); k ? s.lineTo(Math.cos(an) * q, Math.sin(an) * q) : s.moveTo(Math.cos(an) * q, Math.sin(an) * q) } return deita(new T.ShapeGeometry(s)) }
  const plano = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
  return (formas = {
    caixa: [caixa(1.5, 1.5, 1.5), interroga('#fff8e0', '#e8a21c')], ruim: [caixa(1.5, 1.5, 1.5), interroga('#fff8e0', '#d3543a', true)],
    turbo: [deita(new T.PlaneGeometry(3.4, 4.2)), new T.MeshBasicMaterial({ map: seta, side: T.DoubleSide, ...plano })], rampa: [rampa, new T.MeshLambertMaterial({ map: setas('#3b56a8', '#ffd166'), side: T.DoubleSide })],
    cone: [junta([[caixa(0.95, 0.12, 0.95), '#26232c', [0, 0.06, 0]], [cone(0.4, 1.2, 10), '#ff7a2c', [0, 0.7, 0]], [cano(0.2, 0.28, 0.26, 10), '#fff', [0, 0.66, 0]]]), FOSCO],
    oleo: [mancha(1.9), new T.MeshPhongMaterial({ color: '#17121f', shininess: 120, specular: '#8a7fd0', ...plano })], gelo: [mancha(2.8), new T.MeshPhongMaterial({ color: '#a9e2ff', shininess: 140, specular: '#fff', transparent: true, opacity: 0.85, ...plano })],
  })
}
const BICHOS = [
  () => [[bola(0.8, 12, 8), '#e8543f', [0, 0.75, 0], [0, 0, 0], [1.25, 0.7, 0.9]], ...[-1, 1].flatMap((s) => [[bola(0.16, 8, 6), '#fff', [s * 0.3, 1.5, 0.3]], [bola(0.09, 7, 5), '#1d1a24', [s * 0.3, 1.52, 0.43]], [cano(0.05, 0.05, 0.4, 5), '#c9402f', [s * 0.3, 1.25, 0.25]], [bola(0.38, 8, 6), '#e8543f', [s * 1.25, 1.35, 0.4], [0, 0, s * 0.5], [0.8, 1.1, 0.6]], [cano(0.09, 0.09, 0.8, 5), '#c9402f', [s * 1.05, 0.95, 0.2], [0, 0, -s * 0.5]], ...[-0.4, 0, 0.4].map((z) => [cano(0.07, 0.05, 0.9, 5), '#c9402f', [s * 1.1, 0.4, z], [0, 0, s * 0.8]])])],
  () => [[new T.IcosahedronGeometry(1.15, 1), '#f4f9ff', [0, 1.1, 0]], [new T.IcosahedronGeometry(0.3, 0), '#a9c3e2', [0.8, 1.5, 0.4]], [new T.IcosahedronGeometry(0.26, 0), '#a9c3e2', [-0.6, 0.5, 0.8]]],
  () => [[caixa(2.9, 0.62, 1.3), '#ffc52e', [0, 0.68, 0]], [caixa(1.6, 0.58, 1.12), '#26355c', [-0.1, 1.22, 0]], [caixa(1.5, 0.1, 1.14), '#ffc52e', [-0.1, 1.54, 0]], [caixa(0.55, 0.22, 0.3), '#fff3c4', [-0.1, 1.7, 0]], ...[-1, 1].flatMap((s) => [[caixa(2.92, 0.14, 0.02), '#1d1a24', [0, 0.72, s * 0.66]], ...[-0.9, 0.9].map((x) => [cano(0.34, 0.34, 0.24, 10), '#17151d', [x, 0.36, s * 0.6], [PI / 2, 0, 0]])]), [caixa(0.06, 0.2, 1), '#fffbe0', [1.46, 0.75, 0]]],
]
export function modeloCoisa(que, fase) {
  if (que === 'bicho') return new T.Mesh(junta(BICHOS[fase % 3]()), FOSCO)
  const [geo, mat] = pecas()[que]; return new T.Mesh(geo, mat)
}

// ------------------------------------------------------------ enfeites da beira da pista: [forma, altura de referência]
export const ENFEITES = [
  [ // praia
    () => junta([...[0, 1, 2, 3, 4].map((k) => [cano(0.26 - k * 0.025, 0.32 - k * 0.025, 1.7, 6), k % 2 ? '#a97444' : '#8f5f38', [k * k * 0.07, 0.8 + k * 1.55, 0], [0, 0, -k * 0.05]]), ...Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * 6.283; return [cone(0.55, 3.6, 4), k % 2 ? '#2f9458' : '#46b870', [1.12 + Math.cos(a) * 1.55, 7.25, Math.sin(a) * 1.55], [Math.sin(a) * 1.95, 0, -Math.cos(a) * 1.95], [1, 1, 0.35]] }), [bola(0.28, 6, 5), '#6b4023', [1, 6.95, 0.3]], [bola(0.28, 6, 5), '#6b4023', [1.3, 6.9, -0.2]]]),
    () => junta([[cano(0.07, 0.07, 3.4, 5), '#f4f1ea', [0, 1.7, 0]], ...Array.from({ length: 8 }, (_, k) => [new T.ConeGeometry(2, 0.95, 2, 1, true, (k / 8) * 6.283, 6.283 / 8), k % 2 ? '#f4f1ea' : '#e2504c', [0, 3.2, 0]]), [caixa(0.9, 0.2, 2.2), '#4fb3d8', [1.6, 0.35, 0]]]),
    () => junta([[new T.IcosahedronGeometry(1.3, 0), '#b9a78c', [0, 0.5, 0], [0.3, 0.5, 0], [1.3, 0.9, 1]], [new T.IcosahedronGeometry(0.8, 0), '#cbb99c', [1.4, 0.3, 0.5]]]),
  ], [ // serra nevada
    () => junta([[cano(0.28, 0.36, 1.6, 6), '#6b4a30', [0, 0.8, 0]], ...[[2.3, 2.1, 2.6], [1.75, 3.7, 2.3], [1.15, 5.2, 2]].flatMap(([r, y, h]) => [[cone(r, h, 7), '#2d6a5a', [0, y, 0]], [cone(r * 0.66, h * 0.6, 7), '#f6fbff', [0, y + h * 0.24, 0]]])]),
    () => junta([[bola(1.15, 9, 7), '#f8fbff', [0, 0.9, 0]], [bola(0.82, 9, 7), '#fff', [0, 2.35, 0]], [bola(0.58, 9, 7), '#fff', [0, 3.4, 0]], [cano(0.66, 0.66, 0.24, 9), '#c23b50', [0, 2.95, 0]], [cano(0.72, 0.72, 0.1, 9), '#26232c', [0, 3.8, 0]], [cano(0.42, 0.42, 0.7, 9), '#26232c', [0, 4.15, 0]], [cone(0.12, 0.7, 5), '#f08a3c', [0, 3.4, 0.8], [PI / 2, 0, 0]], [bola(0.08, 5, 4), '#26232c', [0.2, 3.6, 0.53]], [bola(0.08, 5, 4), '#26232c', [-0.2, 3.6, 0.53]]]),
    () => junta([[new T.IcosahedronGeometry(1.4, 0), '#8296ad', [0, 0.5, 0], [0.3, 0.5, 0], [1.3, 0.9, 1]], [new T.IcosahedronGeometry(1.1, 0), '#f6fbff', [0, 1.15, 0], [0.3, 0.5, 0], [1.3, 0.5, 1]]]),
  ], [ // cidade à noite: o prédio é feito à parte, com janelas
    () => junta([[cano(0.09, 0.13, 6, 6), '#8f8bc0', [0, 3, 0]], [caixa(0.12, 0.12, 1.8), '#8f8bc0', [0, 6, 0.8]], [caixa(0.4, 0.14, 0.8), '#fff3c4', [0, 5.9, 1.6]]]),
    () => junta([[cano(0.35, 0.45, 1.1, 8), '#4d487e', [0, 0.55, 0]], [bola(1.15, 8, 6), '#2f9d78', [0, 1.9, 0]], [bola(0.75, 7, 5), '#45c294', [0.35, 2.7, 0.1]]]),
    () => junta([[caixa(1.7, 2.8, 1.4), '#e2404c', [0, 1.4, 0]], [caixa(1.4, 1.7, 0.06), '#8ff0ff', [0, 1.65, 0.72]], [caixa(1.5, 0.35, 0.08), '#ffd166', [0, 2.62, 0.72]]]),
  ],
]
