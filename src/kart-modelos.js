// Os karts, os personagens e as coisas da pista em 3D, montados com formas simples. Tudo olha pra +z.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { texturaPinho, texturaPalma, texturaPedra } from './kart-texturas.js'
import { sorteio } from './subida-mapa.js'
import { item } from './visual.js'

const PI = Math.PI
const quina = (x, y, z) => new T.BoxGeometry(x, y, z), caixa = (x, y, z) => new RoundedBoxGeometry(x, y, z, 2, Math.min(x, y, z) * 0.28), bola = (r, a = 12, b = 9) => new T.SphereGeometry(r, a, b), cone = (r, h, n = 8) => new T.ConeGeometry(r, h, n), cano = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n), rosca = (r, g, arco = PI * 2) => new T.TorusGeometry(r, g, 6, 18, arco)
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
export const fosco = (extra) => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, ...extra })
const FOSCO = fosco(), MACIO = fosco({ roughness: 0.6 }), METAL = fosco({ roughness: 0.28, metalness: 0.85 }), BORRACHA = fosco({ roughness: 0.95 })
const tom = (cor, k) => { const c = new T.Color(cor); return k > 0 ? c.lerp(new T.Color('#fff'), k) : c.multiplyScalar(1 + k) }
export function desenho(w, h, pinta) { const o = document.createElement('canvas'); o.width = w; o.height = h; pinta(o.getContext('2d'), w, h); const t = new T.CanvasTexture(o); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t }

// ------------------------------------------------------------ pintura da lataria
const lisas = {}, estampas = {}, VERNIZ = { roughness: 0.24, metalness: 0.12, envMapIntensity: 1.25 }
function tinta(visual, corAuto) {
  const p = item('pintura', visual), cor = p.cor || corAuto
  if (!['chamas', 'listras', 'xadrez', 'onca', 'galaxia'].includes(p.id)) return [(lisas[cor] ||= new T.MeshStandardMaterial({ color: cor, ...VERNIZ })), cor]
  estampas[p.id] ||= new T.MeshStandardMaterial({ ...VERNIZ, map: desenho(128, 128, (g) => {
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
const PNEU = junta([[new T.CylinderGeometry(0.42, 0.42, 0.34, 22), '#17161b', [0, 0, 0], [0, 0, PI / 2]], [new T.CylinderGeometry(0.36, 0.36, 0.44, 22), '#1b1a20', [0, 0, 0], [0, 0, PI / 2]],
  ...Array.from({ length: 32 }, (_, k) => { const a = (Math.floor(k / 2) / 16 + (k % 2) / 32) * PI * 2; return [quina(0.2, 0.07, 0.085), '#1e1d23', [k % 2 ? 0.1 : -0.1, Math.cos(a) * 0.425, Math.sin(a) * 0.425], [a, 0, 0]] })]) // cravos de borracha
const ARO = junta([[new T.CylinderGeometry(0.25, 0.25, 0.46, 16), '#4b4e59', [0, 0, 0], [0, 0, PI / 2]], ...[0, 1, 2, 3, 4].map((k) => [quina(0.475, 0.42, 0.075), '#d7dbe4', [0, 0, 0], [(k / 5) * PI, 0, 0]]), [new T.CylinderGeometry(0.07, 0.07, 0.5, 10), '#eceff5', [0, 0, 0], [0, 0, PI / 2]]])
const FAROL = new T.MeshBasicMaterial({ color: new T.Color(5, 4.4, 3.4) }), LANTERNA = new T.MeshBasicMaterial({ color: new T.Color(3.6, 0.18, 0.12) }), LENTE = bola(0.13, 12, 8), FREIO = caixa(0.26, 0.09, 0.06)
// onde ficam faróis e lanternas em cada modelo
const LUZES = { classico: [[0.42, 0.62, 1.5], [0.62, 0.62, -1.34]], formula: [[0.36, 0.44, 1.98], [0.5, 1.35, -1.74]], fusca: [[0.52, 0.78, 1.74], [0.62, 0.72, -1.62]], foguete: [[0.4, 0.42, 1.42], [0.5, 0.3, -1.42]] }
const FOGO = new T.MeshBasicMaterial({ color: new T.Color(4, 1.1, 0.12), transparent: true, opacity: 0.85 }), MIOLO = new T.MeshBasicMaterial({ color: new T.Color(6, 4.6, 2) })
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
  for (const [x, y, z] of canos) if (q !== 'foguete') peca(cano(0.12, 0.12, 0.4, 14), '#4a4c56', [x, y, z], [PI / 2, 0, 0]), peca(cano(0.085, 0.085, 0.41, 12), '#0c0b0f', [x, y, z], [PI / 2, 0, 0])
  if (q !== 'foguete') peca(rosca(0.24, 0.045), '#1d1a24', [0, alto - 0.42, 0.42], [-0.6, 0, 0])
  caro.add(new T.Mesh(junta(lata), mat), new T.Mesh(junta(resto), FOSCO))
  const rosto = cabeca(visual, corAuto); rosto.scale.setScalar(0.56); rosto.position.set(0, alto + 0.1, atras); caro.add(rosto)
  const rodas = []
  eixos.forEach(([x, y, z, e], k) => { for (const s of [-1, 1]) { const vira = new T.Group(), r = new T.Group(); r.add(new T.Mesh(PNEU, BORRACHA), new T.Mesh(ARO, METAL)); vira.position.set(s * x, y * 0.98, z); r.scale.setScalar(e); vira.add(r); grupo.add(vira); rodas.push({ vira, r, frente: k === 0 }) } })
  const chamas = canos.map(([x, y, z]) => { const f = new T.Group(), a = new T.Mesh(cone(0.2, 1, 7), FOGO), b = new T.Mesh(cone(0.11, 0.6, 6), MIOLO); a.rotation.x = b.rotation.x = -PI / 2; a.position.z = -0.5; b.position.z = -0.32; f.add(a, b); f.position.set(x, y, z - 0.1); f.visible = false; caro.add(f); return f })
  const luz = LUZES[q] || LUZES.classico, farois = []
  for (const s of [-1, 1]) { const [[a, b, c], [d, e, f]] = luz, lente = new T.Mesh(LENTE, FAROL), freio = new T.Mesh(FREIO, LANTERNA); lente.position.set(s * a, b, c); lente.scale.z = 0.5; freio.position.set(s * d, e, f); caro.add(lente, freio); farois.push([s * a, b, c]) }
  const bolha = new T.Mesh(bola(1.8, 20, 14), new T.MeshStandardMaterial({ color: '#7fd6ff', roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, emissive: '#2fa8d8', emissiveIntensity: 0.4 })); bolha.position.y = 0.9; bolha.visible = false
  grupo.add(caro, bolha)
  grupo.traverse((o) => { if (o.isMesh) o.castShadow = o !== bolha && !o.material.isMeshBasicMaterial; if (o.isMesh && o !== bolha) o.receiveShadow = true })
  return { grupo, caro, rosto, rodas, chamas, bolha, chama, farois }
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
const interroga = (cor, fundo, vira) => new T.MeshStandardMaterial({ roughness: 0.18, map: desenho(96, 96, (g) => { g.fillStyle = fundo; g.fillRect(0, 0, 96, 96); g.strokeStyle = cor; g.lineWidth = 8; g.strokeRect(6, 6, 84, 84); g.translate(48, 50); if (vira) g.rotate(PI); g.fillStyle = cor; g.font = '700 70px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 0, 2) }), emissive: cor === '#fff8e0' && !vira ? '#7a4a00' : '#6a1400', emissiveIntensity: 0.35 })
export const setas = (fundo, cor) => desenho(128, 128, (g) => { g.fillStyle = fundo; g.fillRect(0, 0, 128, 128); g.strokeStyle = cor; g.lineWidth = 17; g.lineJoin = 'miter'; for (const y of [-22, 42, 106]) { g.beginPath(); g.moveTo(14, y + 46); g.lineTo(64, y); g.lineTo(114, y + 46); g.stroke() } })
// rampa de tábuas pintadas, já bem gastas de tanto pneu
const rampada = () => desenho(256, 256, (g) => {
  const r = sorteio(81); for (let k = 0; k < 8; k++) { g.fillStyle = `rgb(${[150, 112, 76].map((v) => v * (0.8 + r() * 0.35)).join(' ')})`; g.fillRect(0, k * 32, 256, 32); for (let q = 0; q < 14; q++) { g.fillStyle = 'rgb(50 30 16 / 0.16)'; g.fillRect(r() * 200, k * 32 + r() * 30, 40 + r() * 90, 1.5) } g.fillStyle = 'rgb(20 12 8 / 0.75)'; g.fillRect(0, k * 32, 256, 2) }
  g.strokeStyle = '#e2572a'; g.lineWidth = 30; g.globalAlpha = 0.9; for (const y of [30, 120, 210]) { g.beginPath(); g.moveTo(24, y + 62); g.lineTo(128, y - 14); g.lineTo(232, y + 62); g.stroke() }
  g.globalAlpha = 1; for (const x of [78, 178]) for (let q = 0; q < 60; q++) { g.fillStyle = `rgb(24 20 20 / ${0.04 + r() * 0.1})`; g.fillRect(x - 22 + r() * 30, r() * 256, 5 + r() * 14, 30 + r() * 60) }
})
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
    caixa: [new RoundedBoxGeometry(1.5, 1.5, 1.5, 3, 0.14), interroga('#fff8e0', '#e8a21c')], ruim: [new RoundedBoxGeometry(1.5, 1.5, 1.5, 3, 0.14), interroga('#fff8e0', '#d3543a', true)],
    turbo: [deita(new T.PlaneGeometry(3.4, 4.2)), new T.MeshBasicMaterial({ map: seta, color: new T.Color(1.7, 1.5, 1.4), side: T.DoubleSide, ...plano })], rampa: [rampa, new T.MeshStandardMaterial({ map: rampada(), roughness: 0.6, side: T.DoubleSide })],
    cone: [junta([[caixa(0.95, 0.12, 0.95), '#26232c', [0, 0.06, 0]], [cone(0.4, 1.2, 18), '#ff7a2c', [0, 0.7, 0]], [cano(0.2, 0.28, 0.26, 18), '#fff', [0, 0.66, 0]]]), FOSCO],
    oleo: [mancha(1.9), new T.MeshStandardMaterial({ color: '#0d0b12', roughness: 0.06, metalness: 0.4, ...plano })], gelo: [mancha(2.8), new T.MeshStandardMaterial({ color: '#8fc4e6', roughness: 0.04, transparent: true, opacity: 0.82, envMapIntensity: 1.4, ...plano })],
  })
}
const BICHOS = [
  () => [[bola(0.8, 12, 8), '#e8543f', [0, 0.75, 0], [0, 0, 0], [1.25, 0.7, 0.9]], ...[-1, 1].flatMap((s) => [[bola(0.16, 8, 6), '#fff', [s * 0.3, 1.5, 0.3]], [bola(0.09, 7, 5), '#1d1a24', [s * 0.3, 1.52, 0.43]], [cano(0.05, 0.05, 0.4, 5), '#c9402f', [s * 0.3, 1.25, 0.25]], [bola(0.38, 8, 6), '#e8543f', [s * 1.25, 1.35, 0.4], [0, 0, s * 0.5], [0.8, 1.1, 0.6]], [cano(0.09, 0.09, 0.8, 5), '#c9402f', [s * 1.05, 0.95, 0.2], [0, 0, -s * 0.5]], ...[-0.4, 0, 0.4].map((z) => [cano(0.07, 0.05, 0.9, 5), '#c9402f', [s * 1.1, 0.4, z], [0, 0, s * 0.8]])])],
  () => [[new T.IcosahedronGeometry(1.15, 3), '#f4f9ff', [0, 1.1, 0]], [new T.IcosahedronGeometry(0.3, 0), '#a9c3e2', [0.8, 1.5, 0.4]], [new T.IcosahedronGeometry(0.26, 0), '#a9c3e2', [-0.6, 0.5, 0.8]]],
  () => [[caixa(2.9, 0.62, 1.3), '#ffc52e', [0, 0.68, 0]], [caixa(1.6, 0.58, 1.12), '#26355c', [-0.1, 1.22, 0]], [caixa(1.5, 0.1, 1.14), '#ffc52e', [-0.1, 1.54, 0]], [caixa(0.55, 0.22, 0.3), '#fff3c4', [-0.1, 1.7, 0]], ...[-1, 1].flatMap((s) => [[caixa(2.92, 0.14, 0.02), '#1d1a24', [0, 0.72, s * 0.66]], ...[-0.9, 0.9].map((x) => [cano(0.34, 0.34, 0.24, 10), '#17151d', [x, 0.36, s * 0.6], [PI / 2, 0, 0]])]), [caixa(0.06, 0.2, 1), '#fffbe0', [1.46, 0.75, 0]]],
]
export function modeloCoisa(que, fase) {
  const [geo, mat] = que === 'bicho' ? [junta(BICHOS[fase % 3]()), FOSCO] : pecas()[que], m = new T.Mesh(geo, mat)
  m.castShadow = !['turbo', 'oleo', 'gelo'].includes(que); m.receiveShadow = true; return m
}

// ------------------------------------------------------------ enfeites da beira da pista: cada um é uma lista de [forma, material]
let materiais
const mats = () => (materiais ||= (() => {
  // folha contra o sol fica acesa por dentro
  const folha = (map, k) => { const m = new T.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.4, alphaToCoverage: true, side: T.DoubleSide, roughness: 0.85, envMapIntensity: 0.7 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * pow(max(0.0, dot(-geometryViewDir, directionalLights[0].direction)), 3.0) * ${k};`) }; return m }
  return { pinho: folha(texturaPinho(), '0.16'), palma: folha(texturaPalma(), '0.3'), pedra: fosco({ ...texturaPedra(), roughness: 1 }), tronco: fosco({ roughness: 0.95 }), liso: FOSCO, neve: fosco({ roughness: 0.8 }), metal: METAL }
})())
function pedra(semente, corA, corB) { // bola amassada com ruído; o lado de cima pega a segunda cor (neve ou areia)
  const r = sorteio(semente), g = new T.IcosahedronGeometry(1.3, 4), p = g.attributes.position, f = Array.from({ length: 9 }, () => [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1, r() * 6.28]), v = new T.Vector3(), a = new T.Color(corA), b = new T.Color(corB), c = new T.Color(), cores = []
  for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k); let e = 1; f.forEach(([x, y, z, o], n) => { const q = 1.6 + n * 0.75; e += Math.abs(Math.sin((v.x * x + v.y * y + v.z * z) * q + o)) * (0.42 / (1 + n * 0.55)) }); v.multiplyScalar(e * 0.72); p.setXYZ(k, v.x * 1.25, v.y * 0.86 + 0.35, v.z) }
  g.computeVertexNormals(); const n = g.attributes.normal
  for (let k = 0; k < p.count; k++) { c.copy(a).multiplyScalar(0.55 + 0.45 * Math.min(1, Math.max(0, p.getY(k) + 0.1))).lerp(b, Math.min(1, Math.max(0, (n.getY(k) - 0.45) * 3))); cores.push(c.r, c.g, c.b) }
  g.setAttribute('color', new T.Float32BufferAttribute(cores, 3)); return g
}
function pinheiro(semente) { // andares de galhos em saias recortadas, mais escuros por dentro e embaixo
  const r = sorteio(semente), l = [], alto = 7.6, n = 8
  for (let k = 0; k < n; k++) { const f = k / (n - 1), raio = 2.25 * (1 - f) ** 0.85 + 0.42, h = 2.1 - f * 0.5; const g = new T.CylinderGeometry(0.03, raio, h, 11, 1, true); const p = g.attributes.position, uv = g.attributes.uv; for (let q = 0; q < p.count; q++) { if (p.getY(q) < 0) { const a = Math.atan2(p.getZ(q), p.getX(q)), e = 1 + 0.16 * Math.sin(a * 3 + k * 2) + 0.1 * Math.sin(a * 5 + k); p.setX(q, p.getX(q) * e); p.setZ(q, p.getZ(q) * e); p.setY(q, p.getY(q) - 0.18 * Math.sin(a * 4 + k)) } uv.setX(q, uv.getX(q) * (f < 0.6 ? 2 : 1) + k * 0.37) } g.computeVertexNormals(); l.push([g, new T.Color().setScalar(0.72 + f * 0.36), [(r() - 0.5) * 0.12, 1.15 + f * (alto - 2) + h / 2 - 0.35, (r() - 0.5) * 0.12], [0, r() * 6.28, 0]]) }
  return junta(l)
}
function palmeira(semente) {
  const r = sorteio(semente), cai = 1 + r() * 0.9, tronco = [], folhas = [], alto = 7
  for (let k = 0; k < 9; k++) { const f = k / 8, x = f * f * cai; tronco.push([cano(0.17 + (1 - f) * 0.1, 0.2 + (1 - f) * 0.13, alto / 8.6, 9), k % 2 ? '#8b7358' : '#7a644b', [x, 0.35 + f * alto * 0.94, 0], [0, 0, -f * 0.26 * cai]]) }
  for (let k = 0; k < 13; k++) { const a = (k / 13) * 6.283 + r() * 0.3, sobe = 0.75 - (k % 3) * 0.42 + r() * 0.2, comp = 3.1 + r() * 0.7, g = new T.PlaneGeometry(1.5, comp, 2, 7), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const v = 0.5 + p.getY(q) / comp, l = p.getX(q); p.setXYZ(q, l * (1 - v * 0.1), v * comp * sobe - v * v * (1.5 + sobe * 1.4) - Math.abs(l) * 0.32, v * comp * (1 - v * 0.22)) } g.computeVertexNormals(); folhas.push([g, new T.Color().setScalar(0.85 + r() * 0.4), [cai, alto + 0.25, 0], [0, a, 0]]) }
  for (let k = 0; k < 4; k++) tronco.push([bola(0.19, 9, 7), '#5e4a2a', [cai + Math.cos(k * 1.7) * 0.3, alto - 0.05, Math.sin(k * 1.7) * 0.3]])
  return [[junta(tronco), 'tronco'], [junta(folhas), 'palma']]
}
const TRONCO = () => junta([[cano(0.13, 0.27, 3, 8), '#4a3526', [0, 1.4, 0]]])
const monta = (l) => l.map(([g, m]) => [g, mats()[m]])
export const ENFEITES = [
  [ // praia
    () => monta(palmeira(3)),
    () => monta([[junta([[cano(0.045, 0.045, 3.3, 8), '#e9e4d8', [0, 1.65, 0]], ...Array.from({ length: 8 }, (_, k) => [new T.ConeGeometry(1.9, 0.8, 3, 1, true, (k / 8) * 6.283, 6.283 / 8), k % 2 ? '#efe8da' : '#c4463f', [0, 3.05, 0]]), ...Array.from({ length: 8 }, (_, k) => [new T.ConeGeometry(1.88, 0.78, 3, 1, true, (k / 8) * 6.283, 6.283 / 8), '#8d5a4c', [0, 3.03, 0], [0, 0, 0], [-1, 1, 1]]), [caixa(0.85, 0.1, 1.9), '#3f8ea8', [1.6, 0.4, 0]], [caixa(0.85, 0.1, 0.8), '#3f8ea8', [1.6, 0.7, -1.2], [0.7, 0, 0]], ...[-0.8, 0.8].map((z) => [quina(0.7, 0.35, 0.05), '#d9d3c4', [1.6, 0.2, z]])]), 'liso']]),
    () => monta([[pedra(5, '#8d7a63', '#d9bd8c'), 'pedra']]),
  ], [ // serra nevada
    () => monta([[TRONCO(), 'tronco'], [pinheiro(4), 'pinho']]),
    () => monta([[junta([[bola(1.15, 20, 14), '#f4f8fd', [0, 0.9, 0]], [bola(0.82, 18, 13), '#f8fafd', [0, 2.35, 0]], [bola(0.58, 18, 12), '#fbfcfe', [0, 3.4, 0]], [rosca(0.56, 0.15), '#a92c3b', [0, 2.95, 0], [PI / 2, 0, 0]], [cano(0.72, 0.72, 0.07, 18), '#1d1b22', [0, 3.8, 0]], [cano(0.42, 0.42, 0.7, 18), '#1d1b22', [0, 4.15, 0]], [cone(0.1, 0.7, 9), '#e07a2c', [0, 3.4, 0.8], [PI / 2, 0, 0]], ...[0.2, -0.2].map((x) => [bola(0.07, 8, 6), '#17151a', [x, 3.6, 0.53]]), ...[2.1, 2.5].map((y) => [bola(0.07, 8, 6), '#17151a', [0, y, 0.8]])]), 'neve']]),
    () => monta([[pedra(9, '#6c7078', '#f4f8fd'), 'pedra']]),
  ], [ // cidade à noite: o prédio é feito à parte, com janelas
    () => monta([[junta([[cano(0.07, 0.12, 6.2, 10), '#3a3d48', [0, 3.1, 0]], [cano(0.05, 0.05, 5.4, 8), '#3a3d48', [0, 6.1, 2.6], [PI / 2 - 0.08, 0, 0]], [caixa(0.36, 0.13, 0.9), '#2d303a', [0, 6.27, 5.4]]]), 'metal']]),
    () => monta([[junta([[cano(0.55, 0.45, 0.8, 14), '#6a6772', [0, 0.4, 0]], ...[[0, 1.5, 0, 0.85], [0.45, 1.25, 0.2, 0.6], [-0.4, 1.3, -0.25, 0.62], [0.1, 1.2, -0.5, 0.55], [0, 1.25, 0.5, 0.55]].map(([x, y, z, q], k) => [new T.IcosahedronGeometry(q, 1), k % 2 ? '#1f4a3a' : '#28573f', [x, y, z]])]), 'liso']]),
    () => monta([[junta([[caixa(1.5, 2.7, 1.2), '#26262f', [0, 1.35, 0]]]), 'metal']]),
  ],
]
