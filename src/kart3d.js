// O mundo do Kart em 3D: monta pista, chão, cenário e karts a partir de kart-pista.js e desenha um quadro quando pedem.
// Não sabe nada de regra nem de rede. Fica num pedaço separado do site, baixado só quando alguém vai correr.
import * as T from 'three'
import { sorteio } from './subida-mapa.js'
import { LARGO, MURO, ponto, lugarDe } from './kart-pista.js'
import { junta, fosco, desenho, modeloKart, mexeKart, modeloCoisa, ENFEITES } from './kart-modelos.js'
import { item, pedaco } from './visual.js'

const TEMAS = [
  { ceu: ['#2f8fdc', '#8fd3f2', '#fdf0c8'], nevoa: '#cfeaf2', perto: 90, longe: 330, chao: ['#e9cf92', '#dfc07c'], beira: ['#e2c583', '#d9ba74'], pista: '#6d717c', muro: ['#f4f1ea', '#2f8fc4'], zebra: ['#f4f1ea', '#e2504c'], sol: ['#fff2d6', 2.6], ceuLuz: ['#dff3ff', '#d8bd86', 1.7] },
  { ceu: ['#5b8fd0', '#b8d5ef', '#f7eef0'], nevoa: '#e4edf6', perto: 70, longe: 300, chao: ['#f4f8fd', '#e2ebf5'], beira: ['#e6eef7', '#d8e4f0'], pista: '#5d6880', muro: ['#ffffff', '#3f78c4'], zebra: ['#ffffff', '#3f78c4'], sol: ['#fff', 2.1], ceuLuz: ['#eef5ff', '#b9cbe2', 1.8] },
  { ceu: ['#0b0a24', '#2c1a55', '#a2377a'], nevoa: '#3a1f55', perto: 60, longe: 290, chao: ['#2b2653', '#241f48'], beira: ['#332d60', '#2c2756'], pista: '#3d3b5c', muro: ['#ff4f9a', '#26d5d0'], zebra: ['#ff4f9a', '#26d5d0'], sol: ['#c9b8ff', 1.7], ceuLuz: ['#a99bff', '#5b3f8c', 2.1] },
]
const CORES_FAISCA = ['#ffffff', '#58b8ff', '#ffa02e', '#ff5fd2']
const v3 = new T.Vector3(), m4 = new T.Matrix4(), q4 = new T.Quaternion(), eul = new T.Euler(), esc = new T.Vector3(), tinta = new T.Color()

// fita ao longo da pista: `cortes` são distâncias do meio (com altura extra); `cor(k, n)` pinta cada pedaço
function fita(p, cortes, { cor, uv, passo = 1 } = {}) {
  const pos = [], cores = [], uvs = [], ind = [], K = Math.floor(p.N / passo)
  const c = new T.Color()
  for (let k = 0; k < K; k++) { // cada pedaço tem os próprios pontos, pra cor não vazar pro vizinho
    const base = pos.length / 3
    for (const q of [k * passo, k === K - 1 ? p.N : (k + 1) * passo]) {
      const s = p.am[q % p.N], cx = -Math.cos(s.ang), cz = Math.sin(s.ang)
      cortes.forEach(([l, h], n) => { const x = s.x + cx * l, z = s.z + cz * l; pos.push(x, p.altura(x, z) + h, z); if (uv) uvs.push(n / (cortes.length - 1), (q / p.N) * uv); if (cor) { c.set(cor(k, n)); cores.push(c.r, c.g, c.b) } })
    }
    const n = cortes.length; for (let j = 0; j < n - 1; j++) { const a = base + j, b = a + 1, d = a + n, e = b + n; ind.push(a, b, d, b, e, d) }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); if (cor) g.setAttribute('color', new T.Float32BufferAttribute(cores, 3)); if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setIndex(ind); g.computeVertexNormals(); return g
}

export class Mundo {
  constructor(tela, pista, visuais, cores) {
    this.r = new T.WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' })
    this.p = pista; this.tema = TEMAS[pista.fase % 3]; this.cena = new T.Scene(); this.cam = new T.PerspectiveCamera(70, 1, 0.3, 900); this.angCam = null; this.abre = 0; this.lento = 0
    const { cena, tema } = this
    cena.fog = new T.Fog(tema.nevoa, tema.perto, tema.longe)
    cena.add(new T.HemisphereLight(...tema.ceuLuz)); const sol = new T.DirectionalLight(...tema.sol); sol.position.set(60, 110, 40); cena.add(sol)
    this.ceu(); this.chao(); this.pista(); this.cenario()
    this.coisas = pista.coisas.map((o) => { const m = modeloCoisa(o.que, pista.fase); cena.add(m); return { o, m } })
    this.poeCoisas()
    this.manchas = new Map()
    this.karts = {}
    for (const j of [1, 2]) { const k = modeloKart(visuais?.[j], cores[j]); k.sombra = this.sombra(); k.rastro = item('rastro', visuais?.[j]).id; k.fino = new T.Group(); k.fino.add(k.grupo); cena.add(k.fino, k.sombra); this.karts[j] = k }
    this.pocas(); this.fiapos()
  }
  sombra() { const m = new T.Mesh(new T.PlaneGeometry(3.4, 4.4).rotateX(-Math.PI / 2), (this.matSombra ||= new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, map: desenho(64, 64, (g) => { const c = g.createRadialGradient(32, 32, 6, 32, 32, 31); c.addColorStop(0, 'rgb(8 6 20 / 0.62)'); c.addColorStop(0.6, 'rgb(8 6 20 / 0.42)'); c.addColorStop(1, 'rgb(8 6 20 / 0)'); g.fillStyle = c; g.fillRect(0, 0, 64, 64) }) }))); return m }
  ceu() {
    const { tema, cena } = this, f = this.p.fase % 3, r = sorteio(7)
    const geo = new T.SphereGeometry(760, 24, 16), y = geo.attributes.position, c = [], [a, b, d] = tema.ceu.map((k) => new T.Color(k))
    for (let k = 0; k < y.count; k++) { const h = Math.max(0, y.getY(k) / 760); tinta.copy(d).lerp(b, Math.min(1, h * 4)); if (h > 0.25) tinta.lerp(a, Math.min(1, (h - 0.25) * 1.8)); c.push(tinta.r, tinta.g, tinta.b) }
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); this.domo = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); this.domo.renderOrder = -2; cena.add(this.domo)
    const astro = new T.Mesh(new T.CircleGeometry(f === 2 ? 40 : 46, 28), new T.MeshBasicMaterial({ color: f === 2 ? '#ffd9ec' : '#fffbe6', fog: false })); astro.position.set(300, f === 2 ? 210 : 260, 520); astro.lookAt(0, 0, 0); this.domo.add(astro)
    if (f === 2) { const pts = []; for (let k = 0; k < 260; k++) { const an = r() * 6.283, h = 0.15 + r() * 0.8, q = Math.sqrt(1 - h * h); pts.push(Math.cos(an) * q * 700, h * 700, Math.sin(an) * q * 700) } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); this.domo.add(new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 2.2, sizeAttenuation: false, fog: false }))) }
    else { // nuvens gordinhas
      const l = []; for (let k = 0; k < 16; k++) { const an = (k / 16) * 6.283 + r(), d2 = 430 + r() * 120, y0 = 110 + r() * 110; for (let n = 0; n < 4; n++) l.push([new T.IcosahedronGeometry(20 + r() * 16, 1), '#ffffff', [Math.cos(an) * d2 + (n - 1.5) * 26 * Math.sin(an), y0 + r() * 8, Math.sin(an) * d2 - (n - 1.5) * 26 * Math.cos(an)], [0, 0, 0], [1, 0.55, 1]]) }
      this.domo.add(new T.Mesh(junta(l), new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false, emissive: '#fff', emissiveIntensity: 0.25 })))
    }
  }
  longeDaPista(x, z) { let m = 1e9; for (let k = 0; k < this.p.N; k += 2) { const s = this.p.am[k], d = (s.x - x) ** 2 + (s.z - z) ** 2; if (d < m) m = d } return Math.sqrt(m) }
  altoEm(x, z, d) { // o chão fora da pista
    const h = this.p.altura(x, z), f = this.p.fase % 3, sai = Math.max(0, d - 34)
    if (d < MURO + 5) return h - 0.5
    if (f === 0) return h - 0.4 - Math.min(26, sai * 0.38)
    if (f === 1) return h + Math.min(95, sai * 0.42 * (1 + 0.75 * Math.sin(x / 21 + z / 34) * Math.cos(z / 25 - x / 40)))
    return h - 0.4
  }
  chao() {
    const { tema, p, cena } = this, f = p.fase % 3, lado = 620, n = 96, geo = new T.PlaneGeometry(lado, lado, n, n).rotateX(-Math.PI / 2), a = geo.attributes.position, c = [], [c1, c2] = tema.chao.map((k) => new T.Color(k)), r = sorteio(11), pedra = new T.Color('#8ea2bd'), areia = new T.Color('#c9b27a')
    for (let k = 0; k < a.count; k++) {
      const x = a.getX(k), z = a.getZ(k), y = this.altoEm(x, z, this.longeDaPista(x, z)); a.setY(k, y); tinta.copy(c1).lerp(c2, r())
      if (f === 1 && y > 16) tinta.lerp(pedra, r() * 0.75 * (y < 60 ? 1 : 0.2)); if (f === 0 && y < -9) tinta.lerp(areia, 0.6)
      c.push(tinta.r, tinta.g, tinta.b)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(c, 3)); cena.add(new T.Mesh(geo, fosco()))
    if (f === 0) { const mar = new T.Mesh(new T.PlaneGeometry(1600, 1600, 1, 1).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: '#2fa3cf', emissive: '#12708f', emissiveIntensity: 0.35, transparent: true, opacity: 0.9 })); mar.position.y = -11; cena.add(mar) }
    else { const longe = new T.Mesh(new T.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ color: tema.chao[1] })); longe.position.y = f === 1 ? -14 : -9; cena.add(longe) }
  }
  pista() {
    const { p, tema, cena } = this, f = p.fase % 3, faz = (geo, mat) => { const m = new T.Mesh(geo, mat); cena.add(m); return m }
    const asfalto = desenho(256, 256, (g) => {
      g.fillStyle = tema.pista; g.fillRect(0, 0, 256, 256); const r = sorteio(3)
      for (let k = 0; k < 26; k++) { g.fillStyle = r() < 0.5 ? 'rgb(0 0 0 / 0.03)' : 'rgb(255 255 255 / 0.025)'; g.fillRect(r() * 256, r() * 256, 30 + r() * 60, 40 + r() * 80) } // manchas largas e leves
      g.fillStyle = f === 2 ? '#ffd166' : '#f4f1ea'; g.fillRect(6, 0, 5, 256); g.fillRect(245, 0, 5, 256); g.globalAlpha = 0.7; g.fillRect(125, 0, 5, 110)
    }); asfalto.wrapS = asfalto.wrapT = T.RepeatWrapping; asfalto.anisotropy = 8
    faz(fita(p, [-1, -0.5, 0, 0.5, 1].map((l) => [l * LARGO, 0]), { uv: Math.round(p.volta / 12) }), new T.MeshLambertMaterial({ map: asfalto }))
    for (const s of [-1, 1]) {
      const a = [[s * LARGO, 0], [s * (LARGO + 0.85), 0.07]], b = [[s * (LARGO + 0.85), 0], [s * (MURO + 1), -0.02], [s * (MURO + 7), -0.45]], alto = f === 2 ? 1.15 : 0.95
      const m = [[s * MURO, 0], [s * MURO, alto], [s * (MURO + 0.7), alto], [s * (MURO + 0.7), -0.5]], ordem = (l) => (s < 0 ? [...l].reverse() : l)
      faz(fita(p, ordem(a), { cor: (k) => tema.zebra[Math.abs(p.am[k % p.N].c) > 0.014 ? k % 2 : 0] }), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
      faz(fita(p, ordem(b), { cor: (k) => tema.beira[(k >> 1) % 2], passo: 2 }), new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
      faz(fita(p, ordem(m), { cor: (k) => tema.muro[(k >> 3) % 2] }), fosco({ side: T.DoubleSide, ...(f === 2 ? { emissive: '#ffffff', emissiveIntensity: 0.12 } : {}) }))
    }
    // largada: xadrez no chão e portal
    const x = new T.Mesh(new T.PlaneGeometry(LARGO * 2, 3.4).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: desenho(256, 64, (g) => { for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) { g.fillStyle = (a + b) % 2 ? '#f4f1ea' : '#1d1a24'; g.fillRect(a * 16, b * 16, 16, 16) } }) })); this.assenta(x, 0, 0, 0.04); cena.add(x)
    const portal = new T.Group(), cor = tema.muro[1]
    portal.add(new T.Mesh(junta([-1, 1].flatMap((s) => [[new T.BoxGeometry(0.9, 9, 0.9), cor, [s * (LARGO + 1.6), 4, 0]], [new T.BoxGeometry(1.3, 0.6, 1.3), '#f4f1ea', [s * (LARGO + 1.6), 8.7, 0]]])), fosco()))
    const placa = new T.MeshLambertMaterial({ emissive: '#fff', emissiveIntensity: f === 2 ? 0.35 : 0.1, map: desenho(1024, 128, (g) => { g.fillStyle = '#241f2b'; g.fillRect(0, 0, 1024, 128); for (let a = 0; a < 64; a++) for (const y of [0, 112]) { g.fillStyle = (a + (y ? 1 : 0)) % 2 ? '#f4f1ea' : '#241f2b'; g.fillRect(a * 16, y, 16, 16) } g.fillStyle = '#ffd166'; g.font = 'italic 700 82px Fraunces, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Valendo', 512, 66) }) })
    placa.emissiveMap = placa.map
    for (const s of [0, Math.PI]) { const q = new T.Mesh(new T.PlaneGeometry(LARGO * 2 + 2.4, 2.1), placa); q.rotation.y = s; q.position.set(0, 7.4, s ? -0.2 : 0.2); portal.add(q) }
    this.assenta(portal, 0, 0, 0); cena.add(portal)
    // setas na parte de fora das curvas fechadas
    const seta = (d) => desenho(128, 64, (g) => { g.fillStyle = '#e2404c'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#fff'; g.lineWidth = 13; for (const q of [30, 74]) { g.beginPath(); const x0 = d > 0 ? q : 128 - q; g.moveTo(x0, 10); g.lineTo(x0 + d * 24, 32); g.lineTo(x0, 54); g.stroke() } })
    const mats = { 1: new T.MeshBasicMaterial({ map: seta(1) }), '-1': new T.MeshBasicMaterial({ map: seta(-1) }) }, chapa = new T.PlaneGeometry(3.4, 1.7)
    for (let k = 0, ultimo = -99; k < p.N; k++) { const c = p.am[k].c; if (Math.abs(c) < 0.036 || k - ultimo < 4) continue; ultimo = k; const d = Math.sign(c), m = new T.Mesh(chapa, mats[d]); this.assenta(m, k * p.passo, -d * (MURO + 1.3), 2.1); m.rotation.y = p.am[k].ang + Math.PI + d * 0.75; cena.add(m) }
  }
  assenta(m, s, lado, alto) { const q = ponto(this.p, s, lado); m.position.set(q.x, this.p.altura(q.x, q.z) + alto, q.z); m.rotation.y = q.ang; return m }
  cenario() {
    const { p, cena, tema } = this, f = p.fase % 3, r = sorteio(p.N * 31 + f), tipos = ENFEITES[f].map((faz) => ({ geo: faz(), l: [] })), predios = []
    const pos = (x, z, d, t, e, gira) => { eul.set(0, gira, 0); t.push(new T.Matrix4().compose(new T.Vector3(x, this.altoEm(x, z, d) - 0.1, z), q4.setFromEuler(eul), new T.Vector3(e, e * (0.85 + r() * 0.35), e)).clone()) }
    for (let s = 0; s < p.volta; s += f === 2 ? 11 : 6.5) for (const lado of [-1, 1]) { // fileira junto da pista
      const l = lado * (MURO + 4 + r() * (f === 2 ? 1 : 9)), q = ponto(p, s + r() * 4, l), d = this.longeDaPista(q.x, q.z); if (d < MURO + 3 || r() < 0.42) continue
      const n = f === 2 ? (r() < 0.55 ? 0 : 1 + Math.floor(r() * 2)) : r() < 0.68 ? 0 : 1 + Math.floor(r() * 2)
      pos(q.x, q.z, d, tipos[n].l, f === 2 ? 1 : 0.8 + r() * 0.5, f === 2 ? q.ang - lado * -Math.PI / 2 : r() * 6.28)
    }
    for (let k = 0; k < (f === 2 ? 520 : 340); k++) { // e espalhados mais longe
      const x = (r() - 0.5) * 520, z = (r() - 0.5) * 520, d = this.longeDaPista(x, z); if (d < MURO + 13) continue
      if (f === 2) { if (d < MURO + 15 || predios.some((q) => Math.abs(q.x - x) < 17 && Math.abs(q.z - z) < 17)) continue; predios.push({ x, z, w: 9 + r() * 6, h: 14 + r() * (d > 60 ? 62 : 34), c: Math.floor(r() * 3) }) }
      else if ((f === 0 && this.altoEm(x, z, d) > -9) || (f === 1 && this.altoEm(x, z, d) < 34)) pos(x, z, d, tipos[r() < 0.8 ? 0 : 2].l, 0.8 + r() * 0.7, r() * 6.28)
    }
    const mat = fosco({ side: f === 0 ? T.DoubleSide : T.FrontSide, ...(f === 2 ? { emissive: '#ffffff', emissiveIntensity: 0.06 } : {}) })
    for (const { geo, l } of tipos) if (l.length) { const m = new T.InstancedMesh(geo, mat, l.length); l.forEach((q, k) => m.setMatrixAt(k, q)); m.frustumCulled = false; cena.add(m) }
    if (f === 2) for (const c of [0, 1, 2]) { // prédios com janela acesa
      const l = predios.filter((q) => q.c === c); if (!l.length) continue
      const cor = ['#ff4f9a', '#26d5d0', '#ffd166'][c], jan = desenho(64, 128, (g) => { const s = sorteio(c + 5); g.fillStyle = ['#2a2550', '#322a5e', '#231f47'][c]; g.fillRect(0, 0, 64, 128); for (let a = 0; a < 5; a++) for (let b = 0; b < 10; b++) if (s() < 0.62) { g.fillStyle = s() < 0.7 ? '#ffd98a' : cor; g.fillRect(5 + a * 12, 6 + b * 12, 7, 7) } })
      const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), [0, 1, 2, 3, 4, 5].map((k) => (k === 2 || k === 3 ? new T.MeshBasicMaterial({ color: cor }) : new T.MeshBasicMaterial({ map: jan }))), l.length)
      l.forEach((q, k) => m.setMatrixAt(k, m4.makeScale(q.w, q.h, q.w).setPosition(q.x, p.altura(q.x, q.z) + q.h / 2 - 2, q.z))); m.frustumCulled = false; cena.add(m)
    }
    if (f === 0) { // barquinhos no mar
      const l = []; for (let k = 0; k < 9; k++) { const a = r() * 6.283, d = 250 + r() * 70, x = Math.cos(a) * d, z = Math.sin(a) * d; l.push([new T.BoxGeometry(9, 2, 3.4), k % 2 ? '#c23b50' : '#f4f1ea', [x, -10, z], [0, a, 0]], [new T.ConeGeometry(4, 11, 3), '#fff', [x, -3, z], [0, a, 0], [1, 1, 0.25]]) } cena.add(new T.Mesh(junta(l), fosco()))
    }
    if (f === 1) { const g = new T.BufferGeometry(), l = []; for (let k = 0; k < 260; k++) l.push((r() - 0.5) * 60, r() * 26, (r() - 0.5) * 60); g.setAttribute('position', new T.Float32BufferAttribute(l, 3)); this.neve = new T.Points(g, new T.PointsMaterial({ color: '#fff', size: 0.1, transparent: true, opacity: 0.9 })); this.neve.frustumCulled = false; cena.add(this.neve) }
  }
  poeCoisas() { for (const { o, m } of this.coisas) { const alto = { caixa: 1.15, ruim: 1.15, turbo: 0.05, oleo: 0.05, gelo: 0.05 }[o.que] || 0; m.position.set(o.base.x, this.p.altura(o.base.x, o.base.z) + alto, o.base.z); this.inclina(m, o.s, o.lado, o.base.ang); if (!o.amp) { const l = lugarDe(o, 0); m.position.set(l.x, this.p.altura(l.x, l.z) + alto, l.z) } } }
  // deita a peça na ladeira
  inclina(m, s, lado, ang) { const a = ponto(this.p, s - 1.5, lado), b = ponto(this.p, s + 1.5, lado), incl = Math.atan2(this.p.altura(b.x, b.z) - this.p.altura(a.x, a.z), 3); m.rotation.set(-incl, ang, 0, 'YXZ') }

  // ---------- faíscas, poeira e rastro
  pocas() { this.N = 150; this.po = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), this.N); this.po.frustumCulled = false; this.pos = Array.from({ length: this.N }, () => ({ t: 0 })); this.qual = 0; for (let k = 0; k < this.N; k++) { this.po.setColorAt(k, tinta.set('#fff')); this.po.setMatrixAt(k, m4.makeScale(0, 0, 0)) } this.cena.add(this.po)
    this.NM = 260; this.marcas = new T.InstancedMesh(new T.PlaneGeometry(0.34, 1.1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#15121c', transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), this.NM); this.marcas.frustumCulled = false; for (let k = 0; k < this.NM; k++) this.marcas.setMatrixAt(k, m4.makeScale(0, 0, 0)); this.qm = 0; this.cena.add(this.marcas) }
  solta(x, y, z, cor, { n = 1, f = 3, dura = 0.45, tam = 0.13, sobe = 2, vx = 0, vz = 0, pesa = 9 } = {}) {
    for (let k = 0; k < n; k++) { const q = this.pos[this.qual], a = Math.random() * 6.283, v = f * (0.3 + Math.random() * 0.7); Object.assign(q, { x, y, z, vx: vx + Math.cos(a) * v, vz: vz + Math.sin(a) * v, vy: sobe * (0.4 + Math.random()), t: dura * (0.6 + Math.random() * 0.6), dura, tam: tam * (0.7 + Math.random() * 0.6), pesa }); this.po.setColorAt(this.qual, tinta.set(cor)); this.po.instanceColor.needsUpdate = true; this.qual = (this.qual + 1) % this.N }
  }
  fiapos() { // rastro da loja: os mesmos desenhos da Subida
    this.fios = []; const feitos = {}
    for (const j of [1, 2]) { const q = this.karts[j].rastro; if (q === 'nada') continue; feitos[q] ||= [0, 1, 2, 3, 4, 5].map((n) => new T.SpriteMaterial({ depthWrite: false, map: desenho(64, 64, (g) => pedaco(g, q, n, 32, 32, 14, 0.12)) })); for (let k = 0; k < 16; k++) { const s = new T.Sprite(feitos[q][k % 6]); s.visible = false; this.cena.add(s); this.fios.push({ s, j, t: 0 }) } }
  }

  // ---------- um quadro. `karts` = { 1: {...}, 2: {...} } com x, z, ang, y, v, vira, desvio, nivel, turbo, roda, escudo, fora
  tamanho(W, H, z) { this.W = W; this.H = H; this.z = z; this.r.setPixelRatio(z); this.r.setSize(W, H, false); this.cam.aspect = W / H; this.cam.updateProjectionMatrix() }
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
        if (Math.abs(s.desvio) > 0.25 && s.v > 8) { if (Math.random() < dt * 16) this.solta(x, y, z, p.fase % 3 === 2 ? '#8f87c4' : '#f2efe8', { f: 1, sobe: 1.1, dura: 0.5, tam: 0.3, pesa: -1 }); k.andou = (k.andou || 0) + s.v * dt * 0.5; if (k.andou > 0.95) { k.andou = l < 0 ? 0.95 : 0; this.marcas.setMatrixAt(this.qm, m4.compose(v3.set(x, h + 0.03, z), q4.setFromEuler(eul.set(-k.incl, s.ang, 0, 'YXZ')), esc.set(1, 1, 1))); this.qm = (this.qm + 1) % this.NM; this.marcas.instanceMatrix.needsUpdate = true } }
        if (s.fora && s.v > 5 && Math.random() < dt * 30) this.solta(x, y, z, this.tema.chao[1], { f: 2, sobe: 2.6, dura: 0.5, tam: 0.24 })
      }
      if (k.rastro !== 'nada' && s.v > 8) { k.solta = (k.solta || 0) + dt * 15; if (k.solta > 1) { k.solta = 0; const f = this.fios.filter((q) => q.j === j).sort((q, w) => q.t - w.t)[0]; if (f) { f.t = 1; f.s.position.set(cx - fx * 0.8 + (Math.random() - 0.5) * 1.6, h + 0.5 + Math.random() * 0.5, cz - fz * 0.8 + (Math.random() - 0.5) * 1.6) } } }
    }
    for (const f of this.fios) { f.t = Math.max(0, f.t - dt); f.s.visible = f.t > 0.05; f.s.scale.setScalar(0.35 + f.t * 0.75); f.s.position.y += dt * 0.7 }
    this.pos.forEach((q, k) => { if (q.t <= 0) return; q.t -= dt; q.vy -= q.pesa * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const e = q.t <= 0 ? 0 : q.tam * Math.min(1, (q.t / q.dura) * 1.6); this.po.setMatrixAt(k, m4.makeScale(e, e, e).setPosition(q.x, q.y, q.z)) }); this.po.instanceMatrix.needsUpdate = true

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
    this.domo.position.copy(cam.position); if (this.neve) { this.neve.position.set(cam.position.x, cam.position.y - 9 - ((t / 420) % 5), cam.position.z) }
    this.r.render(this.cena, cam)

    // aparelho que não dá conta desenha com menos pontos
    this.lento += ((dt > 0.026 ? 1 : 0) - this.lento) * 0.03; if (this.lento > 0.6 && this.z > 0.8) { this.lento = 0; this.tamanho(this.W, this.H, Math.max(0.75, this.z * 0.78)) }
  }
  // onde um ponto do mundo cai na tela (null se está atrás da câmera)
  naTela(x, y, z) { v3.set(x, y, z).project(this.cam); return v3.z > 1 ? null : { x: (v3.x * 0.5 + 0.5) * this.W, y: (0.5 - v3.y * 0.5) * this.H } }
  fim() { this.cena.traverse((o) => { if (o.isInstancedMesh) o.dispose(); o.geometry?.dispose() }); this.r.dispose() }
}

// ------------------------------------------------------------ foto do kart, pra loja
let estudio
export function fotoKart(g, x, y, w, visual, cor, { ang = 2.6, t = 0, dt = 0.016, turbo = false, vira = 0 } = {}) {
  if (!estudio) { const r = new T.WebGLRenderer({ antialias: true, alpha: true }); r.setSize(512, 512, false); const cena = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 50); cena.add(new T.HemisphereLight('#fff', '#a79a8c', 2)); const s = new T.DirectionalLight('#fff', 2.4); s.position.set(3, 6, 4); cena.add(s); cam.position.set(0, 3.3, 9); cam.lookAt(0, 1.05, 0); estudio = { r, cena, cam } }
  const chave = ['personagem', 'corpo', 'chapeu', 'carro', 'pintura'].map((c) => visual?.[c]).join() + cor
  if (estudio.chave !== chave) { if (estudio.kart) estudio.cena.remove(estudio.kart.grupo); estudio.kart = modeloKart(visual, cor); estudio.cena.add(estudio.kart.grupo); estudio.chave = chave }
  estudio.kart.grupo.rotation.y = ang; mexeKart(estudio.kart, { v: 14, vira, desvio: 0, turbo, t, dt })
  estudio.r.render(estudio.cena, estudio.cam); g.drawImage(estudio.r.domElement, x - w / 2, y - w / 2, w, w)
}
