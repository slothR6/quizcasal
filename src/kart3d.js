// O mundo do Kart em 3D: monta pista, chão, cenário e karts a partir de kart-pista.js e desenha um quadro quando pedem.
// Não sabe nada de regra nem de rede. Fica num pedaço separado do site, baixado só quando alguém vai correr.
// As texturas saem de kart-texturas.js e a luz, o céu e o acabamento de kart-luz.js.
import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { sorteio } from './subida-mapa.js'
import { LARGO, MURO, ponto, lugarDe } from './kart-pista.js'
import { junta, fosco, desenho, modeloKart, mexeKart, modeloCoisa, ENFEITES } from './kart-modelos.js'
import { texturaPista, texturaChao, texturaPredio, texturaPedra, texturaDeRuido } from './kart-texturas.js'
import { nevoaComSol, fazCeu, Filme, Graos, flocos, facho } from './kart-luz.js'
import { item, pedaco } from './visual.js'
export { adianta } from './kart-texturas.js'

const hdr = (c, k = 1) => new T.Color(c).multiplyScalar(k)
// `sol`: [direção, cor, força]. `filme`: exposição, saturação, cor das sombras e das luzes, e a partir de quanto brilha
const TEMAS = [
  { sol: [[0.62, 0.36, 0.7], '#ffbe7d', 4.6], luz: ['#a9c8ee', '#c79f6b', 0.75], amb: 0.5, nevoa: '#d9b795', brilhoSol: hdr('#ff9a4a', 0.55), perto: 70, longe: 520, poeira: '#d8b98a',
    ceu: { alto: hdr('#2b62a8', 0.7), meio: hdr('#7fb0d8', 0.85), baixo: hdr('#f3c79c', 0.95), halo: hdr('#ff9f55', 1), disco: hdr('#ffe2b0', 26), raio: 0.99955, nuvens: 0.47, nuvemLuz: hdr('#ffe0c0', 1.15), nuvemSombra: hdr('#8f8fa8', 0.75) },
    filme: { exposicao: 0.86, satura: 1.1, sombra: '#02060c', luz: [1.04, 1, 0.94], brilho: 0.5, brilhoDe: 1.5 } },
  { sol: [[0.66, 0.27, 0.7], '#ffb273', 4.4], luz: ['#9dbdf0', '#8ea6cc', 0.85], amb: 0.55, nevoa: '#b9bfd6', brilhoSol: hdr('#ff9b58', 0.6), perto: 50, longe: 460, poeira: '#e9eefa',
    ceu: { alto: hdr('#2c5391', 0.62), meio: hdr('#86a6d2', 0.8), baixo: hdr('#eebfa6', 0.9), halo: hdr('#ff9552', 1.05), disco: hdr('#ffdcae', 26), raio: 0.99955, nuvens: 0.52, nuvemLuz: hdr('#ffd3b4', 1.1), nuvemSombra: hdr('#7682a6', 0.7) },
    filme: { exposicao: 0.78, satura: 1.12, sombra: '#02070f', luz: [1.03, 1, 0.95], brilho: 0.45, brilhoDe: 1.6 } },
  { sol: [[-0.5, 0.62, 0.6], '#a9bcff', 1.5], luz: ['#6a70b8', '#6a4a78', 1.05], amb: 0.75, nevoa: '#2a1c3c', brilhoSol: hdr('#8a4a8a', 0.12), perto: 40, longe: 380, poeira: '#8d93b8', noite: true,
    ceu: { alto: hdr('#070a1c', 1), meio: hdr('#1a1738', 0.9), baixo: hdr('#6b2f5c', 0.75), halo: hdr('#8f9be0', 0.16), disco: hdr('#e8ecff', 2.6), raio: 0.9988, nuvens: 0.5, nuvemLuz: hdr('#5a3a66', 0.6), nuvemSombra: hdr('#1c1630', 0.8), estrelas: true },
    filme: { exposicao: 1.12, satura: 1.12, sombra: '#04030c', luz: [1.02, 1, 1.03], brilho: 0.75, brilhoDe: 0.95 } },
]
const CORES_FAISCA = ['#ffffff', '#58b8ff', '#ffa02e', '#ff5fd2']
const v3 = new T.Vector3(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), eul = new T.Euler(), esc = new T.Vector3(), tinta = new T.Color(), foco = new T.Vector3(), CIMA = new T.Vector3(0, 1, 0)
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
let NIVEL = null // capricho que este aparelho aguenta; vale pra próxima pista também

// fita ao longo da pista: `cortes(s, k)` dá [distância do meio, altura] de cada ponto do perfil; `uv` = [vezes na largura, voltas da textura]
function fita(p, cortes, { cor, uv = [1, 1], mundo = 0, passo = 1 } = {}) {
  const pos = [], cores = [], uvs = [], ind = [], K = Math.floor(p.N / passo), c = new T.Color(); let n = 0
  for (let k = 0; k <= K; k++) {
    const q = k === K ? p.N : k * passo, s = p.am[q % p.N], cx = -Math.cos(s.ang), cz = Math.sin(s.ang), l = typeof cortes === 'function' ? cortes(q % p.N, s) : cortes; n = l.length
    l.forEach(([d, h], j) => { const x = s.x + cx * d, z = s.z + cz * d; pos.push(x, p.altura(x, z) + h, z); if (mundo) uvs.push(x / mundo, z / mundo); else uvs.push((j / (n - 1)) * uv[0], (q / p.N) * uv[1]); if (cor) { c.set(cor(q % p.N, j)); cores.push(c.r, c.g, c.b) } })
    if (k < K) for (let j = 0; j < n - 1; j++) { const a = k * n + j, b = a + 1, d = a + n, e = b + n; ind.push(a, b, d, b, e, d) }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2)); if (cor) g.setAttribute('color', new T.Float32BufferAttribute(cores, 3))
  g.setIndex(ind); g.computeVertexNormals()
  const N = g.attributes.normal; for (let j = 0; j < n; j++) { const a = j, b = K * n + j; v3.fromBufferAttribute(N, a).add(foco.fromBufferAttribute(N, b)).normalize(); N.setXYZ(a, v3.x, v3.y, v3.z); N.setXYZ(b, v3.x, v3.y, v3.z) } // sem risco na emenda da volta
  return g
}

export class Mundo {
  constructor(tela, pista, visuais, cores) {
    this.r = new T.WebGLRenderer({ canvas: tela, antialias: false, powerPreference: 'high-performance' }); this.r.info.autoReset = false
    this.p = pista; this.tema = TEMAS[pista.fase % 3]; this.cena = new T.Scene(); this.cam = new T.PerspectiveCamera(70, 1, 0.3, 900); this.angCam = null; this.abre = 0; this.lento = 0; this.conta = 0
    const { cena, tema, r } = this, [dir, corSol, forcaSol] = tema.sol
    this.dirSol = new T.Vector3(...dir).normalize(); nevoaComSol(this.dirSol, tema.brilhoSol)
    cena.fog = new T.Fog(tema.nevoa, tema.perto, tema.longe)
    cena.add(new T.HemisphereLight(...tema.luz))
    // sol com sombra macia, que acompanha o kart
    const sol = this.sol = new T.DirectionalLight(corSol, forcaSol); sol.castShadow = true; sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05; sol.shadow.radius = 2.2; Object.assign(sol.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 1, far: 190 }); cena.add(sol, sol.target)
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.shadowMap.autoUpdate = false
    this.ruido = texturaDeRuido(256, 4, 91, 5); this.semReflexo = []
    this.domo = fazCeu(tema.ceu, this.dirSol, this.ruido); cena.add(this.domo)
    this.achaLago(); this.chao(); this.pista(); this.cenario()
    this.refletir()
    this.coisas = pista.coisas.map((o) => { const m = modeloCoisa(o.que, pista.fase); cena.add(m); return { o, m } })
    this.poeCoisas()
    this.manchas = new Map()
    this.karts = {}
    for (const j of [1, 2]) { const k = modeloKart(visuais?.[j], cores[j]); k.sombra = this.sombra(); k.rastro = item('rastro', visuais?.[j]).id; k.fino = new T.Group(); k.fino.add(k.grupo); cena.add(k.fino, k.sombra); this.karts[j] = k; this.acende(k) }
    this.pocas(); this.fiapos(); this.filme = new Filme(r, tema.filme)
    NIVEL ??= document.documentElement.classList.contains('cel') ? 1 : 2; this.capricho(NIVEL)
    // os materiais são preparados sem travar a página; a tela só aparece quando está tudo pronto
    this.pronto = false; const abre = () => { this.pronto = true }; r.setRenderTarget(this.filme.cena); r.compileAsync(cena, this.cam).then(abre, abre); r.setRenderTarget(null); setTimeout(abre, 6000)
  }
  // 2: computador bom. 1: celular. 0: aparelho fraco, sem relevo, sem sombra do sol e sem lago espelhado. Só a descida pro 0
  // refaz os materiais (um engasgo só, quase sempre ainda na contagem da largada)
  capricho(n) {
    this.n = NIVEL = n; this.filme.nivel(n); const s = this.sol.shadow, lado = [512, 1024, 2048][n]; if (s.mapSize.x !== lado) { s.mapSize.set(lado, lado); s.map?.dispose(); s.map = null }
    if (!n && !this.leve) {
      this.leve = true; this.sol.castShadow = false; const feitos = new Set()
      this.cena.traverse((o) => { const m = o.material; if (!m?.isMeshStandardMaterial || feitos.has(m)) return; feitos.add(m); m.normalMap = null; if (!m.metalness) m.roughnessMap = null; if (m.roughness === 1) m.roughness = 0.8; if (m.map && m.map.anisotropy > 2) { m.map.anisotropy = 2; m.map.needsUpdate = true } m.defines = { ...m.defines, LEVE: '' }; m.needsUpdate = true })
    }
    if (this.lago) this.lago.espelho.getRenderTarget().setSize(...[[128, 96], [320, 240], [768, 512]][n])
  }
  sombra() { const m = new T.Mesh(new T.PlaneGeometry(3.4, 4.4).rotateX(-Math.PI / 2), (this.matSombra ||= this.manchaEscura(0.55))); this.semReflexo.push(m); return m }
  // sombra de contato: onde a luz do céu não chega (embaixo do kart, ao pé da árvore)
  manchaEscura(forca) { return new T.MeshBasicMaterial({ color: this.p.fase % 3 === 1 ? '#0c1626' : '#0a0810', transparent: true, opacity: forca, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: (this.redonda ||= desenho(64, 64, (g) => { const c = g.createRadialGradient(32, 32, 3, 32, 32, 31); c.addColorStop(0, 'rgb(255 255 255 / 1)'); c.addColorStop(0.55, 'rgb(255 255 255 / 0.55)'); c.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = c; g.fillRect(0, 0, 64, 64) })) }) }
  // o que brilha reflete este lugar: uma foto borrada do céu, do chão e, na cidade, dos prédios acesos
  refletir() {
    const g = new T.PMREMGenerator(this.r), f = this.p.fase % 3, foto = new T.Scene(), ceu = this.domo.clone(), usados = [], poe = (geo, mat) => { const m = new T.Mesh(geo, mat); usados.push(geo, mat); foto.add(m); return m }; ceu.position.set(0, 0, 0); foto.add(ceu)
    poe(new T.CircleGeometry(700, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: hdr(['#8a6c48', '#a9b4cc', '#15131f'][f], f === 2 ? 1 : 0.8) })).position.y = -3
    if (f === 2) { const r = sorteio(5); for (let k = 0; k < 46; k++) { const a = (k / 46) * 6.283, d = 34 + r() * 60, m = poe(new T.BoxGeometry(9, 14 + r() * 44, 9), new T.MeshBasicMaterial({ map: this.janelas[k % 3], color: hdr(['#fff', '#ffd0ee', '#c8fffb'][k % 3], 1.6) })); m.position.set(Math.cos(a) * d, 8, Math.sin(a) * d) } }
    this.amb = g.fromScene(foto, 0.01, 0.5, 900, { size: 128 }); g.dispose(); for (const u of usados) u.dispose()
    this.cena.environment = this.amb.texture; this.cena.environmentIntensity = this.tema.amb
  }
  // faróis: facho no ar sempre que está escuro ou nevando, e luz de verdade no chão pra quem dirige à noite
  acende(k) {
    const f = this.p.fase % 3; if (!f) return
    for (const [x, y, z] of k.farois) { const m = facho(f === 2 ? '#ffe9c4' : '#ffe2b8', f === 2 ? 0.16 : 0.07); m.position.set(x, y, z + 0.05); m.rotation.x = 0.05; k.grupo.add(m); this.semReflexo.push(m) }
    if (f === 2) { const l = new T.SpotLight('#ffe6bd', 850, 60, 0.56, 0.8, 1.6); l.position.set(0, 1.7, 1.2); l.target.position.set(0, -0.2, 13); k.grupo.add(l, l.target) }
  }
  longeDaPista(x, z) { let m = 1e9; for (let k = 0; k < this.p.N; k += 2) { const s = this.p.am[k], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < m) m = d } return Math.sqrt(m) }
  // o lago da serra: um lugar plano ao lado da pista, de preferência do lado do sol e logo na primeira volta
  achaLago() {
    if (this.p.fase % 3 !== 1) return
    const { p } = this, l = []
    for (const R of [34, 28, 22, 17]) { for (let k = 0; k < p.N; k += 4) for (const lado of [-1, 1]) {
      const c = ponto(p, k * p.passo, lado * (MURO + 6 + R)); if (this.longeDaPista(c.x, c.z) < MURO + 4 + R || Math.hypot(c.x, c.z) > 260) continue
      let nota = 0, y = 1e9; for (let q = 0; q < p.N; q += 4) { const a = p.am[q], d = Math.hypot(c.x - a.x, c.z - a.z); if (d < R + MURO + 14) y = Math.min(y, a.h); if (d < 130 && ((c.x - a.x) * Math.sin(a.ang) + (c.z - a.z) * Math.cos(a.ang)) / d > 0.72) nota++ }
      l.push({ x: c.x, z: c.z, R, y: y - 0.7, nota: nota * R })
    } if (l.length > 9) break }
    // dos melhores, fica o que mais aparece de verdade pra quem dirige, sem barranco nem ladeira na frente
    for (const c of l.sort((a, b) => b.nota - a.nota).slice(0, 26)) {
      c.vale = 0; for (let q = 0; q < p.N; q += 5) {
        const a = p.am[q], dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz), f = (dx * Math.sin(a.ang) + dz * Math.cos(a.ang)) / d; if (d > 130 || f < 0.72) continue
        const olho = a.h + 3.1; let livre = true; for (let t = 9; t < d && livre; t += 7) { const x = a.x + (dx / d) * t, z = a.z + (dz / d) * t; if (Math.hypot(x - c.x, z - c.z) < c.R * 1.1) break; const longe = this.longeDaPista(x, z), chao = p.altura(x, z) + (longe > 9.5 && longe < 13.5 ? 0.8 : -0.4) + Math.max(0, longe - 34) * 0.3; if (chao > olho + ((c.y - olho) * t) / d) livre = false }
        if (livre) c.vale += f * f * (d < 80 ? 1.5 : 1) * (1 + Math.max(0, Math.sin(a.ang) * this.dirSol.x + Math.cos(a.ang) * this.dirSol.z)) * c.R
      }
    }
    const melhor = l.filter((c) => c.vale > 0).sort((a, b) => b.vale - a.vale)[0]; if (melhor) this.lago = melhor
  }
  noLago(x, z) { const l = this.lago; return l ? Math.hypot(x - l.x, z - l.z) / l.R : 9 }
  altoEm(x, z, d) { // o chão fora da pista
    const h = this.p.altura(x, z), f = this.p.fase % 3, sai = Math.max(0, d - 34); let y
    if (d < MURO + 5) return h - 0.5
    if (f === 0) return h - 0.4 - Math.min(26, sai * 0.38)
    if (f === 2) return h - 0.4
    const q = this.noLago(x, z), manso = 0.22 + 0.78 * suave(1.6, 5, q); y = h - 0.5 + manso * Math.min(95, sai * 0.42 * (1 + 0.75 * Math.sin(x / 21 + z / 34) * Math.cos(z / 25 - x / 40))) + Math.min(1, sai / 30) * 3 * (Math.sin(x / 7.3 + z / 11) + Math.sin(z / 6.1 - x / 13))
    if (q < 1.9) y = q < 1.05 ? this.lago.y - 1.6 * (1 - suave(0.75, 1.05, q)) - 0.1 : this.lago.y - 0.1 + (y - this.lago.y + 0.1) * suave(1.05, 1.9, q)
    return y
  }
  // chão com textura, manchas grandes por cima (pra repetição não aparecer) e, na neve, luz que atravessa e cristais
  materialChao(rochoso = this.p.fase % 3 === 1) {
    const f = this.p.fase % 3, m = new T.MeshStandardMaterial({ ...texturaChao(f), roughness: 1, normalScale: new T.Vector2(1.1, 1.1), side: T.DoubleSide }); this.passaRuido(m, f === 1 ? 'neve' : '', rochoso); return m
  }
  passaRuido(m, tipo, pedra) {
    const ruido = { value: this.ruido }, rocha = pedra ? { value: (this.rocha = texturaPedra()).map } : null
    m.onBeforeCompile = (s) => {
      s.uniforms.ruidoM = ruido; if (rocha) s.uniforms.rochaM = rocha
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying float vSobe;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvM = (modelMatrix * vec4(transformed, 1.0)).xyz; vSobe = normalize(mat3(modelMatrix) * objectNormal).y;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; varying float vSobe; uniform sampler2D ruidoM; uniform sampler2D rochaM; float rochoso = 0.0;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 gr = texture2D(ruidoM, vM.xz / 71.0).rg; diffuseColor.rgb *= mix(0.8, 1.12, gr.r);
          #ifndef LEVE
          diffuseColor.rgb *= mix(0.9, 1.08, texture2D(ruidoM, vM.xz / 23.0).g);
          #endif
          ${pedra ? 'rochoso = smoothstep(0.26, 0.42, abs(1.0 - abs(vSobe)) + (gr.g - 0.5) * 0.22 + (texture2D(ruidoM, vM.xz / 13.0).r - 0.5) * 0.12); vec2 dx = dFdx(vM.xy), dy = dFdy(vM.xy); if (rochoso > 0.01) { vec3 ro = textureGrad(rochaM, vM.xy / 11.0, dx / 11.0, dy / 11.0).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, ro * ro * vec3(0.36, 0.355, 0.38), rochoso); }' : ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          ${tipo === 'neve' ? `{ vec3 L = directionalLights[0].direction; float w = dot(geometryNormal, L), solta = clamp((w + 0.55) / 1.55, 0.0, 1.0) - clamp(w, 0.0, 1.0);
          reflectedLight.indirectDiffuse += directionalLights[0].color * vec3(0.24, 0.34, 0.6) * diffuseColor.rgb * solta * 0.11 * (1.0 - rochoso);
          reflectedLight.directDiffuse += directionalLights[0].color * diffuseColor.rgb * pow(max(0.0, dot(-geometryViewDir, L)), 5.0) * 0.07 * (1.0 - rochoso);
          
          #ifndef LEVE
          float longe = length(vViewPosition); if (longe < 26.0) { vec2 g = floor(vM.xz * 34.0); float a = fract(sin(dot(g, vec2(12.9898, 78.233))) * 43758.5453); float b = sin(a * 900.0 + dot(geometryViewDir, vec3(31.0, 47.0, 23.0)) * 3.0); totalEmissiveRadiance += directionalLights[0].color * step(0.988, a) * smoothstep(0.86, 1.0, b) * (1.0 - longe / 26.0) * 0.55; }
          #endif
          }` : tipo === 'neon' ? `{ vec2 q = vMapUv; float molha = 1.0 - material.roughness, m = (q.x - 0.5) * 14.0 + normal.x * 3.0, fr = fract(q.y * ${(this.p.volta / Math.round(this.p.volta / 14) / this.p.passo / 32).toFixed(5)}), trecho = smoothstep(0.44, 0.56, fr) * (1.0 - smoothstep(0.94, 1.0, fr)) + (1.0 - smoothstep(0.0, 0.06, fr)) * 0.5;
          totalEmissiveRadiance += mix(vec3(1.0, 0.03, 0.24), vec3(0.01, 0.62, 0.63), trecho) * exp(-(8.4 - abs(m)) * 0.72) * (0.1 + molha * molha * 0.62); }` : ''}`)
    }
    m.customProgramCacheKey = () => 'chao' + tipo + pedra
  }
  chao() {
    const { p, cena } = this, f = p.fase % 3, lado = 640, n = 136, geo = new T.PlaneGeometry(lado, lado, n, n).rotateX(-Math.PI / 2), a = geo.attributes.position, uv = geo.attributes.uv
    for (let k = 0; k < a.count; k++) { const x = a.getX(k), z = a.getZ(k); a.setY(k, this.altoEm(x, z, this.longeDaPista(x, z))); uv.setXY(k, x / 9, z / 9) }
    geo.computeVertexNormals(); const terra = new T.Mesh(geo, (this.matChao = this.materialChao())); terra.receiveShadow = true; terra.renderOrder = 1; cena.add(terra) // depois da pista: o que ela tapa nem é calculado
    if (f === 0) { // mar: ondinhas no relevo, que pegam o caminho dourado do sol
      const t = this.ruido, ondas = new T.MeshStandardMaterial({ color: '#0f4a5e', roughness: 0.16, metalness: 0.05, envMapIntensity: 1.5 }); this.tempo = { value: 0 }
      ondas.onBeforeCompile = (s) => { s.uniforms.ruidoM = { value: t }; s.uniforms.tempo = this.tempo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vM;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvM = (modelMatrix * vec4(transformed, 1.0)).xyz;')
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vM; uniform sampler2D ruidoM; uniform float tempo; float onda(vec2 p) { return texture2D(ruidoM, p / 31.0 + tempo * 0.008).r + texture2D(ruidoM, p / 13.0 - tempo * 0.013).g * 0.5; }').replace('#include <normal_fragment_maps>', 'float o0 = onda(vM.xz), ox = onda(vM.xz + vec2(0.7, 0.0)), oz = onda(vM.xz + vec2(0.0, 0.7)); normal = normalize((viewMatrix * vec4(normalize(vec3((o0 - ox) * 1.1, 1.0, (o0 - oz) * 1.1)), 0.0)).xyz);') }
      const mar = new T.Mesh(new T.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), ondas); mar.position.y = -11; cena.add(mar)
    } else { const longe = new T.Mesh(new T.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: f === 1 ? '#dfe7f4' : '#17151f', roughness: 0.9 })); longe.position.y = f === 1 ? -14 : -9; cena.add(longe) }
    if (this.lago) this.espelhaLago()
  }
  // reflexo de verdade: a cena desenhada de cabeça pra baixo, só quando o lago aparece
  espelhaLago() {
    const { lago: l, cena } = this, e = new Reflector(new T.CircleGeometry(l.R * 1.35, 48), { textureWidth: 512, textureHeight: 384, clipBias: 0.05, multisample: 0, shader: {
      name: 'Lago', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, ruidoM: { value: null }, nevoa: { value: new T.Color(this.tema.nevoa) }, faixa: { value: new T.Vector2(this.tema.perto, this.tema.longe) } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 q; varying vec3 m; void main() { q = textureMatrix * vec4(position, 1.0); vec4 w = modelMatrix * vec4(position, 1.0); m = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `uniform sampler2D tDiffuse, ruidoM; uniform vec3 nevoa; uniform vec2 faixa; varying vec4 q; varying vec3 m;
        void main() { vec3 v = cameraPosition - m; float longe = length(v); v /= longe; vec2 a = texture2D(ruidoM, m.xz / 9.0).rg - 0.5, b = texture2D(ruidoM, m.xz / 37.0).rg;
          vec2 u = q.xy / q.w + a * 0.018; vec3 r = texture2D(tDiffuse, u).rgb; float f = 0.1 + 0.78 * pow(1.0 - max(0.0, v.y), 4.5), risco = 1.0 - smoothstep(0.0, 0.016, abs(b.x - 0.5)), neve = smoothstep(0.74, 0.86, b.y);
          vec3 c = mix(vec3(0.02, 0.085, 0.12), r * vec3(0.62, 0.8, 0.9), f * (1.0 - neve * 0.85)) + vec3(0.3, 0.36, 0.44) * (risco * 0.35 + neve * 0.8) * (1.0 - f * 0.4);
          float n = smoothstep(faixa.x, faixa.y, longe); gl_FragColor = vec4(mix(c, nevoa, n * n * (2.0 - n)), 1.0); }` } })
    e.material.uniforms.ruidoM.value = this.ruido; e.rotation.x = -Math.PI / 2; e.position.set(l.x, l.y, l.z); l.espelho = e; cena.add(e)
    const faz = e.onBeforeRender; e.onBeforeRender = (r, c, cam) => { if (l.pronto && (this.n < 2 && this.conta % 2 || this.n < 1)) return; l.pronto = true; const some = this.semReflexo.filter((o) => o.visible); for (const o of some) o.visible = false; faz.call(e, r, c, cam); for (const o of some) o.visible = true }
  }
  pista() {
    const { p, tema, cena } = this, f = p.fase % 3, r = sorteio(77), faz = (geo, mat, sombra) => { const m = new T.Mesh(geo, mat); m.receiveShadow = true; if (sombra) { m.castShadow = true; (this.sombreia ||= []).push(m) } cena.add(m); return m }
    const chao = new T.MeshStandardMaterial({ ...texturaPista(f), roughness: 1, normalScale: new T.Vector2(1, 1).multiplyScalar([0.42, 1, 0.5][f]), envMapIntensity: f === 2 ? 2.6 : 1 }); this.passaRuido(chao, ['', 'neve', 'neon'][f], false)
    faz(fita(p, [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((l) => [l * LARGO, 0]), { uv: [1, Math.round(p.volta / (f === 1 ? 28 : 14))] }), chao)
    const lombo = []; for (let k = 0; k < p.N; k++) lombo.push(r()) // monte de neve irregular
    for (let q = 0; q < 2; q++) for (let k = 0; k < p.N; k++) lombo[k] = (lombo[k] + lombo[(k + 1) % p.N] + lombo[(k + p.N - 1) % p.N]) / 3
    for (const s of [-1, 1]) {
      const vira = (l) => (s < 0 ? [...l].reverse() : l)
      if (f === 1) { // neve jogada pra fora pela máquina, crescendo até virar barranco
        faz(fita(p, (k) => { const a = p.am[k], perto = this.noLago(a.x - Math.cos(a.ang) * s * 11, a.z + Math.sin(a.ang) * s * 11), e = (0.55 + lombo[(k + (s > 0 ? 0 : 37)) % p.N] * 0.95) * (0.4 + 0.6 * suave(1.3, 2.2, perto)), o = lombo[(k * 3) % p.N] * 0.12; return vira([[LARGO, 0], [LARGO + 0.35, 0.1 + o], [LARGO + 1, 0.05], [9.6, 0.03], [10.2, 0.32 * e], [10.7, 0.95 * e], [11.3, 1.32 * e], [12.2, 1.15 * e], [13.6, 0.4 * e], [15, 0], [18.5, -0.62]].map(([d, h]) => [s * d, h])) }, { mundo: 9 }), (this.matNeve ||= this.materialChao(false)), true)
      } else faz(fita(p, vira([[LARGO, 0], [LARGO + 0.9, 0.02], [MURO - 0.4, 0], [MURO + 3, 0], [MURO + 8, -0.52]].map(([d, h]) => [s * d, h])), { mundo: 9 }), this.matChao)
      if (f !== 1) { // zebra pintada só nas curvas
        const cores = f === 0 ? ['#c33a34', '#e9e4d8'] : ['#b8326e', '#c9ccd6'], curva = (k) => Math.min(1, Math.max(0, (Math.abs(p.am[k].c) - 0.009) / 0.005))
        faz(fita(p, (k) => { const h = curva(k); return vira([[s * LARGO, 0.005 * h - 0.05 * (1 - h)], [s * (LARGO + 0.3), 0.07 * h - 0.05 * (1 - h)], [s * (LARGO + 0.9), 0.09 * h - 0.05 * (1 - h)], [s * (LARGO + 1), -0.06]]) }, { cor: (k) => cores[(k >> 1) % 2] }), new T.MeshStandardMaterial({ vertexColors: true, roughness: f === 2 ? 0.35 : 0.7, side: T.DoubleSide }))
      }
      if (f === 0) { // guard-rail de aço
        const W = [[0.12, 0.42], [0, 0.48], [0, 0.56], [0.1, 0.64], [0.1, 0.68], [0, 0.76], [0, 0.84], [0.12, 0.9]].map(([a, h]) => [s * (MURO + a), h])
        faz(fita(p, W), new T.MeshStandardMaterial({ color: '#c3c8cd', metalness: 0.75, roughness: 0.38, side: T.DoubleSide }), true)
      }
      if (f === 2) { // mureta de concreto com um fio de luz em cima
        const c = new T.MeshStandardMaterial({ color: '#8b8893', map: (this.concreto ||= texturaPedra()).map, normalMap: this.concreto.normalMap, roughness: 0.75, side: T.DoubleSide, normalScale: new T.Vector2(0.4, 0.4) })
        faz(fita(p, vira([[MURO, -0.02], [MURO + 0.04, 0.14], [MURO + 0.26, 0.42], [MURO + 0.34, 1.02], [MURO + 0.6, 1.02], [MURO + 0.68, 0.4], [MURO + 0.95, -0.4]].map(([d, h]) => [s * d, h])), { uv: [1, Math.round(p.volta / 3)] }), c, true)
        const fio = faz(fita(p, vira([[s * (MURO + 0.38), 1.05], [s * (MURO + 0.46), 1.09], [s * (MURO + 0.54), 1.05]]), { cor: (k) => ['#ff2f86', '#16cfd0'][(k >> 4) % 2] }), new T.MeshBasicMaterial({ vertexColors: true, color: new T.Color(2.6, 2.6, 2.6), side: T.DoubleSide })); fio.receiveShadow = false
      }
    }
    if (f < 2) { // postes do guard-rail, ou balizas de rali fincadas na neve
      const l = [], ant = this.p.passo, a = f === 0 ? 2 : 7; for (let k = 0; k < p.N; k += a) for (const s of [-1, 1]) { const q = ponto(p, k * ant, s * (f === 0 ? MURO + 0.2 : MURO + 0.35)); l.push(m4.compose(v3.set(q.x, p.altura(q.x, q.z), q.z), q4.setFromEuler(eul.set(0, q.ang, 0)), esc.set(1, 1, 1)).clone()) }
      const geo = f === 0 ? junta([[new T.BoxGeometry(0.12, 1.1, 0.16), '#8d9196', [0, 0.35, 0]]]) : junta([[new T.CylinderGeometry(0.045, 0.045, 2.3, 7), '#1e1c22', [0, 1.1, 0]], [new T.CylinderGeometry(0.05, 0.05, 0.5, 7), '#ff5a1f', [0, 2, 0]]]), m = new T.InstancedMesh(geo, fosco({ roughness: 0.5 }), l.length); l.forEach((q, k) => m.setMatrixAt(k, q)); m.castShadow = m.receiveShadow = true; (this.sombreia ||= []).push(m); m.frustumCulled = false; cena.add(m)
    }
    // largada: xadrez no chão e portal
    const x = new T.Mesh(new T.PlaneGeometry(LARGO * 2, 3.4).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: desenho(256, 64, (g) => { for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) { g.fillStyle = (a + b) % 2 ? '#dcd8cf' : '#1d1a24'; g.fillRect(a * 16, b * 16, 16, 16) } }) })); x.receiveShadow = true; this.assenta(x, 0, 0, 0.04); cena.add(x)
    const portal = new T.Group(), pecas = []; for (const s of [-1, 1]) for (const [a, b] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) pecas.push([new T.CylinderGeometry(0.06, 0.06, 9, 8), '#c9ced6', [s * (LARGO + 5.2) + a, 4, b]])
    for (const s of [-1, 1]) for (let k = 0; k < 9; k++) for (const b of [-0.35, 0.35]) pecas.push([new T.CylinderGeometry(0.035, 0.035, 1.2, 6), '#b4b9c2', [s * (LARGO + 5.2), k + 0.2, b], [0, 0, k % 2 ? 0.78 : -0.78]])
    pecas.push([new T.CylinderGeometry(0.07, 0.07, (LARGO + 5.2) * 2, 8), '#c9ced6', [0, 8.4, 0.3], [0, 0, Math.PI / 2]], [new T.CylinderGeometry(0.07, 0.07, (LARGO + 5.2) * 2, 8), '#c9ced6', [0, 8.4, -0.3], [0, 0, Math.PI / 2]])
    const ferro = new T.Mesh(junta(pecas), fosco({ metalness: 0.8, roughness: 0.35 })); ferro.castShadow = true; portal.add(ferro)
    const placa = new T.MeshStandardMaterial({ roughness: 0.55, emissive: '#fff', emissiveIntensity: f === 2 ? 1.4 : 0.25, map: desenho(1024, 128, (g) => { g.fillStyle = '#241f2b'; g.fillRect(0, 0, 1024, 128); for (let a = 0; a < 64; a++) for (const y of [0, 112]) { g.fillStyle = (a + (y ? 1 : 0)) % 2 ? '#dcd8cf' : '#241f2b'; g.fillRect(a * 16, y, 16, 16) } g.fillStyle = '#ffd166'; g.font = 'italic 700 82px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Valendo', 512, 66) }) })
    placa.emissiveMap = placa.map
    for (const s of [0, Math.PI]) { const q = new T.Mesh(new T.PlaneGeometry(LARGO * 2 + 2.4, 2.1), placa); q.rotation.y = s; q.position.set(0, 7.4, s ? -0.36 : 0.36); q.castShadow = true; portal.add(q) }
    this.assenta(portal, 0, 0, 0); cena.add(portal)
    // setas na parte de fora das curvas fechadas
    const seta = (d) => desenho(128, 64, (g) => { g.fillStyle = '#c42f3a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#fff'; g.lineWidth = 13; for (const q of [30, 74]) { g.beginPath(); const x0 = d > 0 ? q : 128 - q; g.moveTo(x0, 10); g.lineTo(x0 + d * 24, 32); g.lineTo(x0, 54); g.stroke() } })
    const feita = (d) => { const map = seta(d); return new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#fff', emissiveIntensity: f === 2 ? 0.9 : 0.3, roughness: 0.4, side: T.DoubleSide }) }, mats = { 1: feita(1), '-1': feita(-1) }, chapa = new T.PlaneGeometry(3.4, 1.7)
    for (let k = 0, ultimo = -99; k < p.N; k++) { const c = p.am[k].c; if (Math.abs(c) < 0.036 || k - ultimo < 4) continue; ultimo = k; const d = Math.sign(c), m = new T.Mesh(chapa, mats[d]); this.assenta(m, k * p.passo, -d * (MURO + 1.3), 2.3); m.rotation.y = p.am[k].ang + Math.PI + d * 0.75; m.castShadow = true; cena.add(m) }
  }
  assenta(m, s, lado, alto) { const q = ponto(this.p, s, lado); m.position.set(q.x, this.p.altura(q.x, q.z) + alto, q.z); m.rotation.y = q.ang; return m }
  // cópias da mesma peça, separadas por região: o que está fora da vista nem é enviado pra placa de vídeo
  semeia(geo, mat, l, sombra = true) {
    const regiao = new Map(); for (const q of l) { const c = `${Math.floor(q.elements[12] / 90)},${Math.floor(q.elements[14] / 90)}`; regiao.has(c) ? regiao.get(c).push(q) : regiao.set(c, [q]) }
    for (const v of regiao.values()) { const m = new T.InstancedMesh(geo, mat, v.length); v.forEach((q, k) => m.setMatrixAt(k, q)); m.computeBoundingSphere(); m.receiveShadow = sombra; if (sombra) { m.castShadow = true; (this.sombreia ||= []).push(m) } this.cena.add(m) }
  }
  cenario() {
    const { p, cena } = this, f = p.fase % 3, r = sorteio(p.N * 31 + f), tipos = ENFEITES[f].map((faz) => ({ partes: faz(), l: [] })), predios = [], pes = []
    const pos = (x, z, d, t, e, gira) => {
      const agua = this.noLago(x, z); if (agua < 1.15 || (agua < 1.9 && r() < 0.75)) return
      const y = this.altoEm(x, z, d), nx = this.altoEm(x - 2, z, d) - this.altoEm(x + 2, z, d), nz = this.altoEm(x, z - 2, d) - this.altoEm(x, z + 2, d), s = 1.9 * e
      eul.set(0, gira, 0); t.push(new T.Matrix4().compose(new T.Vector3(x, y - 0.12, z), q4.setFromEuler(eul), new T.Vector3(e, e * (0.85 + r() * 0.35), e))); if (d < 60 && f < 2) pes.push(new T.Matrix4().compose(new T.Vector3(x, y + 0.07, z), q4.setFromUnitVectors(CIMA, v3.set(nx, 4, nz).normalize()), new T.Vector3(s, 1, s)))
    }
    for (let s = 0; s < p.volta; s += f === 2 ? 11 : 6.5) for (const lado of [-1, 1]) { // fileira junto da pista
      const l = lado * (MURO + 5 + r() * (f === 2 ? 0.5 : 9)), q = ponto(p, s + r() * 4, l), d = this.longeDaPista(q.x, q.z); if (d < MURO + 3 || r() < 0.4) continue
      const n = f === 2 ? (r() < 0.6 ? 0 : 1 + Math.floor(r() * 2)) : r() < 0.72 ? 0 : r() < 0.22 ? 1 : 2
      pos(q.x, q.z, d, tipos[n].l, f === 2 ? 1 : 0.8 + r() * 0.5, f === 2 ? q.ang - lado * -Math.PI / 2 : r() * 6.28)
    }
    for (let k = 0; k < (f === 2 ? 520 : f === 1 ? 620 : 380); k++) { // e espalhados mais longe
      const x = (r() - 0.5) * 540, z = (r() - 0.5) * 540, d = this.longeDaPista(x, z); if (d < MURO + 13) continue
      if (f === 2) { if (d < MURO + 15 || predios.some((q) => Math.abs(q.x - x) < 17 && Math.abs(q.z - z) < 17)) continue; predios.push({ x, z, w: 9 + r() * 6, h: 14 + r() * (d > 60 ? 62 : 34), c: Math.floor(r() * 3) }) }
      else if ((f === 0 && this.altoEm(x, z, d) > -8) || (f === 1 && this.altoEm(x, z, d) < 42)) pos(x, z, d, tipos[r() < 0.86 ? 0 : 2].l, 0.8 + r() * 0.8, r() * 6.28)
    }
    for (const { partes, l } of tipos) if (l.length) for (const [geo, mat] of partes) this.semeia(geo, mat, l)
    if (pes.length) this.semeia(new T.PlaneGeometry(3, 3).rotateX(-Math.PI / 2), this.manchaEscura(0.5), pes, false)
    if (f === 2) {
      for (const c of [0, 1, 2]) { // prédios: a fachada se repete pelo tamanho de cada um, com janelas do mesmo tamanho em todos
        const l = predios.filter((q) => q.c === c).map((q) => new T.Matrix4().makeScale(q.w, q.h, q.w).setPosition(q.x, p.altura(q.x, q.z) + q.h / 2 - 2, q.z)); if (!l.length) continue
        const fachada = texturaPredio(c); (this.janelas ||= [])[c] = fachada.emissiveMap; const m = new T.MeshStandardMaterial({ ...fachada, emissive: '#fff', emissiveIntensity: 1.5, roughness: 0.38, metalness: 0.2 })
        m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvec2 e = abs(normal.y) > 0.5 ? vec2(0.0) : vec2(max(1.0, floor(length(instanceMatrix[0].xyz) / 5.0 + 0.5)) * 0.5, max(1.0, floor(length(instanceMatrix[1].xyz) / 13.0 + 0.5))); vec2 o = floor(instanceMatrix[3].xz) * 0.125; vMapUv = uv * e + o; vEmissiveMapUv = vMapUv;') }
        this.semeia(new T.BoxGeometry(1, 1, 1), m, l, false)
      }
      const letreiro = predios.filter((q) => q.h > 24).filter((_, k) => k % 2 === 0), neon = [[], [], []]; for (const q of letreiro) { const k = Math.floor(r() * 3), y = p.altura(q.x, q.z) + q.h - 2, a = this.maisPerto(q.x, q.z), eixo = Math.abs(a.x - q.x) > Math.abs(a.z - q.z), s = Math.sign(eixo ? a.x - q.x : a.z - q.z); neon[k].push(new T.Matrix4().compose(new T.Vector3(q.x + (eixo ? s * (q.w / 2 + 0.3) : 0), y - 6, q.z + (eixo ? 0 : s * (q.w / 2 + 0.3))), q4.identity(), new T.Vector3(eixo ? 0.3 : 1.6, 9, eixo ? 1.6 : 0.3))) }
      neon.forEach((l, k) => { if (l.length) this.semeia(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: hdr(['#ff2f86', '#16cfd0', '#ffae3c'][k], 2.4) }), l, false) })
      // cada poste joga uma poça de luz na pista e um cone no ar
      const poste = tipos[0].l, lampada = [], poca = [], cone = []; for (const q of poste) { const luz = v3.set(0, 6.2, 5.4).applyMatrix4(q).clone(), y = p.altura(luz.x, luz.z), a = Math.atan2(p.altura(luz.x + 1, luz.z) - p.altura(luz.x - 1, luz.z), 2), b = Math.atan2(p.altura(luz.x, luz.z + 1) - p.altura(luz.x, luz.z - 1), 2); lampada.push(new T.Matrix4().compose(luz, q4.setFromRotationMatrix(m4.extractRotation(q)), new T.Vector3(1, 1, 1))); poca.push(new T.Matrix4().compose(new T.Vector3(luz.x, y + 0.1, luz.z), q4.setFromEuler(eul.set(-b, 0, a)), new T.Vector3(1, 1, 1))); cone.push(new T.Matrix4().makeTranslation(luz.x, luz.y, luz.z)) }
      this.semeia(new T.BoxGeometry(0.3, 0.06, 0.75).translate(0, -0.02, 0), new T.MeshBasicMaterial({ color: hdr('#ffc27a', 7) }), lampada, false)
      const chaoLuz = this.manchaEscura(0.19); chaoLuz.color = hdr('#ffab5c', 1); chaoLuz.blending = T.AdditiveBlending; this.semeia(new T.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), chaoLuz, poca, false)
    }
    if (f === 0) { // barquinhos no mar
      const l = []; for (let k = 0; k < 9; k++) { const a = r() * 6.283, d = 250 + r() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d; l.push([new T.SphereGeometry(1, 12, 8), k % 2 ? '#8e2f3e' : '#e9e4da', [x, -10.4, z], [0, a, 0], [5.2, 1.5, 1.7]], [new T.ConeGeometry(4, 12, 3), '#f6f1e6', [x, -3, z], [0, a, 0], [1, 1, 0.12]]) } cena.add(new T.Mesh(junta(l), fosco()))
    }
    if (f === 1) { this.neve = flocos(); this.semReflexo.push(this.neve); cena.add(this.neve) }
  }
  maisPerto(x, z) { let b, m = 1e9; for (const s of this.p.am) { const d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < m) { m = d; b = s } } return b }
  poeCoisas() { for (const { o, m } of this.coisas) { const alto = { caixa: 1.15, ruim: 1.15, turbo: 0.05, oleo: 0.05, gelo: 0.05 }[o.que] || 0; m.position.set(o.base.x, this.p.altura(o.base.x, o.base.z) + alto, o.base.z); this.inclina(m, o.s, o.lado, o.base.ang); if (!o.amp) { const l = lugarDe(o, 0); m.position.set(l.x, this.p.altura(l.x, l.z) + alto, l.z) } } }
  // deita a peça na ladeira
  inclina(m, s, lado, ang) { const a = ponto(this.p, s - 1.5, lado), b = ponto(this.p, s + 1.5, lado), incl = Math.atan2(this.p.altura(b.x, b.z) - this.p.altura(a.x, a.z), 3); m.rotation.set(-incl, ang, 0, 'YXZ') }

  // ---------- faíscas, poeira e rastro
  pocas() {
    this.graos = new Graos(); this.semReflexo.push(this.graos.o); this.cena.add(this.graos.o); const f = this.p.fase % 3
    // marca de pneu: na neve é um sulco que fica pra trás o tempo todo, no asfalto só a borracha da derrapagem
    this.NM = 420; this.marcas = new T.InstancedMesh(new T.PlaneGeometry(0.4, 1.5).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: f === 1 ? '#5f7396' : '#0b0a0e', roughness: f === 1 ? 0.35 : 0.5, transparent: true, opacity: f === 1 ? 0.62 : 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, alphaMap: desenho(32, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 32, 128); for (let y = 0; y < 128; y += 12) { g.fillStyle = '#9a9a9a'; g.fillRect(4, y, 24, 12); g.fillStyle = '#fff'; g.save(); g.translate(16, y + 6); for (const s of [-1, 1]) { g.save(); g.rotate(s * 0.5); g.fillRect(s > 0 ? 0 : -11, -2.5, 11, 5); g.restore() } g.restore() } }) }), this.NM); this.marcas.receiveShadow = true; this.marcas.frustumCulled = false; for (let k = 0; k < this.NM; k++) this.marcas.setMatrixAt(k, m4.makeScale(0, 0, 0)); this.qm = 0; this.semReflexo.push(this.marcas); this.cena.add(this.marcas)
  }
  marca(k, l, x, y, z, ang, v, dt) { const c = l < 0 ? 'andaE' : 'andaD'; k[c] = (k[c] || 0) + v * dt; if (k[c] < 1.3) return; k[c] = 0; this.marcas.setMatrixAt(this.qm, m4.compose(v3.set(x, y, z), q4.setFromEuler(eul.set(-k.incl, ang, 0, 'YXZ')), esc.set(1, 1, 1))); this.qm = (this.qm + 1) % this.NM; this.marcas.instanceMatrix.needsUpdate = true }
  // `po` (0 a 1) é nuvem que espalha e some; sem ele é faísca, que brilha
  solta(x, y, z, cor, { n = 1, f = 3, dura = 0.45, tam = 0.13, sobe = 2, vx = 0, vz = 0, pesa = 9, po = 0, brilho = 3.2 } = {}) {
    for (let k = 0; k < n; k++) { const a = Math.random() * 6.283, v = f * (0.3 + Math.random() * 0.7), t = dura * (0.6 + Math.random() * 0.6); this.graos.poe({ x, y, z, vx: vx + Math.cos(a) * v, vz: vz + Math.sin(a) * v, vy: sobe * (0.4 + Math.random()), t, dura, tam: tam * (0.7 + Math.random() * 0.6) * (po ? 1 : 1.5), pesa, po, brilho, cor: new T.Color(cor) }) }
  }
  fiapos() { // rastro da loja: os mesmos desenhos da Subida
    this.fios = []; const feitos = {}
    for (const j of [1, 2]) { const q = this.karts[j].rastro; if (q === 'nada') continue; feitos[q] ||= [0, 1, 2, 3, 4, 5].map((n) => new T.SpriteMaterial({ depthWrite: false, map: desenho(64, 64, (g) => pedaco(g, q, n, 32, 32, 14, 0.12)) })); for (let k = 0; k < 16; k++) { const s = new T.Sprite(feitos[q][k % 6]); s.visible = false; this.cena.add(s); this.semReflexo.push(s); this.fios.push({ s, j, t: 0 }) } }
  }

  // ---------- um quadro. `karts` = { 1: {...}, 2: {...} } com x, z, ang, y, v, vira, desvio, nivel, turbo, roda, escudo, fora
  tamanho(W, H, z) { this.W = W; this.H = H; this.z = z; this.r.setPixelRatio(z); this.r.setSize(W, H, false); this.filme.tamanho(Math.round(W * z), Math.round(H * z)); this.graos.o.material.uniforms.alto.value = (H * z) / 2; if (this.neve) this.neve.material.uniforms.alto.value = H * z * 0.5; this.cam.aspect = W / H; this.cam.updateProjectionMatrix() }
  quadro({ eu, karts, t, dt, r, pegou, manchas, orbita }) {
    const { p, cam } = this
    for (const j of [1, 2]) {
      const s = karts[j], k = this.karts[j], fx = Math.sin(s.ang), fz = Math.cos(s.ang), h = p.altura(s.x, s.z), hf = p.altura(s.x + fx * 1.3, s.z + fz * 1.3), ht = p.altura(s.x - fx * 1.3, s.z - fz * 1.3), hd = p.altura(s.x - fz, s.z + fx), he = p.altura(s.x + fz, s.z - fx)
      k.incl = (k.incl ?? 0) + (Math.atan2(hf - ht, 2.6) + (s.y > 0.3 ? 0.1 : 0) - (k.incl ?? 0)) * Math.min(1, dt * 14)
      k.gira = s.roda ? (k.gira || 0) + dt * 13 : 0
      k.fino.position.set(s.x, h + s.y, s.z); k.fino.rotation.set(-k.incl, s.ang - s.desvio, Math.atan2(he - hd, 2) * -1, 'YXZ'); k.grupo.rotation.y = k.gira
      k.sombra.position.set(s.x, h + 0.06, s.z); k.sombra.rotation.set(-Math.atan2(hf - ht, 2.6), s.ang - s.desvio, 0, 'YXZ'); k.sombra.scale.setScalar(1 / (1 + s.y * 0.25))
      mexeKart(k, { ...s, t, dt })
      // de cada roda de trás sai o que está acontecendo
      const cx = s.x - fx * 1.1, cz = s.z - fz * 1.1, a = s.ang - s.desvio, lx = -Math.cos(a), lz = Math.sin(a)
      for (const l of [-0.95, 0.95]) {
        const x = cx + lx * l, z = cz + lz * l, y = h + 0.2 + s.y; if (s.y > 0.2) continue
        if (s.nivel && Math.random() < dt * 48) this.solta(x, y, z, CORES_FAISCA[Math.random() < 0.25 ? 0 : s.nivel], { f: 3.2, sobe: 3.4, dura: 0.32, tam: 0.1 + s.nivel * 0.025 })
        const f = p.fase % 3, escorrega = Math.abs(s.desvio) > 0.25 && s.v > 8
        if (escorrega || (f === 1 && s.v > 3)) this.marca(k, l, x, h + 0.03, z, s.ang, s.v, dt)
        const jorra = (s.fora ? 34 : escorrega ? 30 : f === 0 ? 3 : 9) * Math.min(1, s.v / 22) * [1, 1.5, 0.8][f]
        if (s.v > 6 && Math.random() < dt * jorra) this.solta(x, y - 0.1, z, tinta.set(this.tema.poeira).multiplyScalar(f === 2 ? 0.5 : 0.95), { f: 0.9 + s.v * 0.03, sobe: s.fora || escorrega ? 2.6 : 1.3, dura: f === 1 ? 0.75 : 0.6, tam: s.fora || escorrega ? 0.55 : 0.34, pesa: f === 1 ? 3.4 : 1, po: s.fora || escorrega ? 0.42 : 0.24, vx: fx * s.v * 0.35, vz: fz * s.v * 0.35 })
        if (f === 1 && (s.fora || escorrega) && Math.random() < dt * 40) this.solta(x, y, z, '#f4f7ff', { f: 2.4, sobe: 4.4, dura: 0.7, tam: 0.07, pesa: 11, po: 0.95, vx: fx * s.v * 0.4, vz: fz * s.v * 0.4 }) // torrões
      }
      if (k.rastro !== 'nada' && s.v > 8) { k.solta = (k.solta || 0) + dt * 15; if (k.solta > 1) { k.solta = 0; const f = this.fios.filter((q) => q.j === j).sort((q, w) => q.t - w.t)[0]; if (f) { f.t = 1; f.s.position.set(cx - fx * 0.8 + (Math.random() - 0.5) * 1.6, h + 0.5 + Math.random() * 0.5, cz - fz * 0.8 + (Math.random() - 0.5) * 1.6) } } }
    }
    for (const f of this.fios) { f.t = Math.max(0, f.t - dt); f.s.visible = f.t > 0.05; f.s.scale.setScalar(0.35 + f.t * 0.75); f.s.position.y += dt * 0.7 }
    this.graos.anda(dt)

    for (const { o, m } of this.coisas) {
      if (o.que === 'caixa' || o.que === 'ruim') { const some = (pegou[o.id] || -9) - r; m.visible = some <= 0; const e = some > -0.3 ? Math.max(0.01, -some / 0.3) : 1; m.scale.setScalar(e); m.rotation.set(0.35, t / 700 + o.id, 0.35); m.position.y = p.altura(m.position.x, m.position.z) + 1.25 + Math.sin(t / 420 + o.id) * 0.13 }
      else if (o.amp) { const l = lugarDe(o, Math.max(0, r)), vai = Math.sign(Math.cos(o.fase + r * o.w)) || 1; m.position.set(l.x, p.altura(l.x, l.z), l.z); if (p.fase % 3 === 1) m.rotation.z = -l.lado * 0.8; else if (p.fase % 3 === 2) m.rotation.y = o.base.ang + (vai > 0 ? Math.PI : 0); else m.position.y += Math.abs(Math.sin(t / 90)) * 0.12 }
      else if (o.que === 'cone') { const caiu = (pegou[o.id] || -9) > r; m.rotation.x += ((caiu ? 1.45 : 0) - m.rotation.x) * Math.min(1, dt * 10) }
    }
    for (const q of manchas) { let m = this.manchas.get(q); if (!m) { m = modeloCoisa('oleo'); m.position.set(q.x, p.altura(q.x, q.z) + 0.06, q.z); this.cena.add(m); this.manchas.set(q, m) } m.visible = !q.usada }

    // câmera atrás do kart, com um pouco de atraso pra curva aparecer
    const e = karts[eu], em = this.H > this.W, alvoAng = orbita ? this.angCam + dt * 0.7 : e.ang - (e.desvio || 0) * 0.28
    if (this.angCam == null) this.angCam = e.ang
    let dif = alvoAng - this.angCam; while (dif > Math.PI) dif -= Math.PI * 2; while (dif < -Math.PI) dif += Math.PI * 2
    this.angCam += orbita ? dif : dif * (1 - Math.exp(-dt * 7.5))
    this.abre += ((e.turbo ? 1 : 0) - this.abre) * (1 - Math.exp(-dt * 4))
    const h = p.altura(e.x, e.z); this.hCam = this.hCam == null ? h : this.hCam + (h - this.hCam) * (1 - Math.exp(-dt * 9))
    const a = this.angCam, longe = (em ? 7.4 : 6.6) + this.abre * 0.7, alto = em ? 3.9 : 3.1, treme = this.bateu ? Math.max(0, 1 - (t - this.bateu) / 260) * 0.25 : 0
    const px = e.x - Math.sin(a) * longe, pz = e.z - Math.cos(a) * longe
    cam.position.set(px + (Math.random() - 0.5) * treme, Math.max(this.hCam + alto + e.y * 0.55, p.altura(px, pz) + 1.4) + (Math.random() - 0.5) * treme, pz)
    cam.lookAt(e.x + Math.sin(a) * 5, this.hCam + (em ? 0.9 : 1.15) + e.y * 0.6 + (p.altura(e.x + Math.sin(a) * 9, e.z + Math.cos(a) * 9) - h) * 0.45, e.z + Math.cos(a) * 5)
    for (const j of [1, 2]) { const k = this.karts[j].fino; k.visible = k.position.distanceToSquared(cam.position) > 19 } // colado na câmera só tapa a visão
    const fov = (em ? 74 : 60) + this.abre * 11; if (Math.abs(cam.fov - fov) > 0.05) { cam.fov = fov; cam.updateProjectionMatrix() }
    this.domo.position.copy(cam.position); this.domo.material.uniforms.t.value = t / 1000; if (this.tempo) this.tempo.value = t / 1000
    if (this.neve) { const u = this.neve.material.uniforms; u.t.value = t / 1000; u.olho.value.copy(cam.position) }
    this.conta++; this.iluminaPerto(a); this.r.info.reset()
    // borrão: some perto do kart e cresce pra beirada, conforme a velocidade
    cam.updateMatrixWorld(); const eixo = v3.set(e.x, h + 1.1 + e.y, e.z).project(cam), kart = foco.set(eixo.x * 0.5 + 0.5, eixo.y * 0.5 + 0.5, (1.55 / longe) * (1 / Math.tan((cam.fov * Math.PI) / 360)) * 0.62), s = this.dirSol
    v3.copy(cam.position).addScaledVector(s, 500).project(cam); const nafrente = v3.z < 1 && !this.tema.noite ? Math.max(0, 1 - Math.max(Math.abs(v3.x), Math.abs(v3.y)) * 0.6) : 0
    this.filme.mostra(this.cena, cam, { forca: orbita ? 0 : 0.004 + Math.min(1.4, Math.max(0, (e.v - 10) / 22)) * 0.034 + this.abre * 0.03, kart, sol: esc.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, nafrente), tempo: t / 1000 })

    // aparelho que não dá conta: primeiro perde capricho, depois desenha com menos pontos
    if (this.fixo) return
    this.lento += ((dt > 0.026 ? 1 : 0) - this.lento) * 0.03
    if (this.lento > 0.6) { if (this.n > 0) { this.lento = 0; this.capricho(this.n - 1) } else if (this.z > 0.7) { this.lento = 0; this.tamanho(this.W, this.H, Math.max(0.65, this.z * 0.78)) } }
  }
  // a sombra só é feita em volta de quem joga, e anda em passos inteiros pra não tremer
  iluminaPerto(a) {
    const { sol, cam, dirSol: d } = this, passo = 72 / sol.shadow.mapSize.x, L = foco.set(cam.position.x + Math.sin(a) * 27, 0, cam.position.z + Math.cos(a) * 27); L.y = this.p.altura(L.x, L.z)
    const lado = v3.crossVectors(CIMA, d).normalize(), alto = esc.crossVectors(d, lado), u = L.dot(lado), w = L.dot(alto); L.addScaledVector(lado, Math.round(u / passo) * passo - u).addScaledVector(alto, Math.round(w / passo) * passo - w)
    sol.target.position.copy(L); sol.position.copy(L).addScaledVector(d, 95); if (this.n > 1 || this.conta % 2) this.r.shadowMap.needsUpdate = true
  }
  // onde um ponto do mundo cai na tela (null se está atrás da câmera)
  naTela(x, y, z) { v3.set(x, y, z).project(this.cam); return v3.z > 1 ? null : { x: (v3.x * 0.5 + 0.5) * this.W, y: (0.5 - v3.y * 0.5) * this.H } }
  fim() {
    const tex = new Set(), junto = (m) => { for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) if (m?.[k]) tex.add(m[k]) }
    this.cena.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose(); junto(o.material) }); for (const t of tex) t.dispose(); this.ruido.dispose(); this.rocha && Object.values(this.rocha).forEach((t) => t.dispose())
    this.lago?.espelho.dispose(); this.sol.dispose(); this.amb.dispose(); this.filme.fim(); this.r.dispose()
  }
}

// ------------------------------------------------------------ foto do kart, pra loja
let estudio
export function fotoKart(g, x, y, w, visual, cor, { ang = 2.6, t = 0, dt = 0.016, turbo = false, vira = 0 } = {}) {
  if (!estudio) { const r = new T.WebGLRenderer({ antialias: true, alpha: true }); r.setSize(512, 512, false); const cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 50); cena.add(new T.HemisphereLight('#fff', '#a79a8c', 1.2)); const s = new T.DirectionalLight('#fff2e2', 2.6), sala = new T.Scene(), luz = (x, y, z, w, h, k) => { const m = new T.Mesh(new T.BoxGeometry(w, h, w), new T.MeshBasicMaterial({ color: new T.Color(k, k, k) })); m.position.set(x, y, z); sala.add(m) }; sala.background = new T.Color('#8d949e'); luz(0, 9, 0, 9, 0.5, 4); luz(8, 3, 3, 1, 6, 3); luz(-8, 3, 3, 1, 6, 2); luz(0, -6, 0, 30, 1, 0.25); const pm = new T.PMREMGenerator(r); cena.environment = pm.fromScene(sala, 0.03).texture; pm.dispose(); cena.environmentIntensity = 0.6; s.position.set(3, 6, 4); cena.add(s); cam.position.set(0, 3.3, 9); cam.lookAt(0, 1.05, 0); estudio = { r, cena, cam } }
  const chave = ['personagem', 'corpo', 'chapeu', 'carro', 'pintura'].map((c) => visual?.[c]).join() + cor
  if (estudio.chave !== chave) { if (estudio.kart) estudio.cena.remove(estudio.kart.grupo); estudio.kart = modeloKart(visual, cor); estudio.cena.add(estudio.kart.grupo); estudio.chave = chave }
  estudio.kart.grupo.rotation.y = ang; mexeKart(estudio.kart, { v: 14, vira, desvio: 0, turbo, t, dt })
  estudio.r.render(estudio.cena, estudio.cam); g.drawImage(estudio.r.domElement, x - w / 2, y - w / 2, w, w)
}
