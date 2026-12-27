// Luz e "câmera" do Kart: céu com sol de fim de tarde, névoa que acende perto do sol, brilho, raios de luz, borrão de
// velocidade e cor de filme. A cena é desenhada uma vez numa tela de fora, com luz de verdade (pode passar do branco), e o
// acabamento sai todo num passo só. O nível de capricho muda sem recompilar nada: ver `Filme.nivel`.
import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const vec = (c) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`, v3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`
const tom = (c, k = 1) => new T.Color(c).multiplyScalar(k)

// a névoa de todos os materiais puxa pra cor do sol quando se olha na direção dele
export function nevoaComSol(sol, cor) {
  const C = T.ShaderChunk
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vOlhar;\n#endif'
  C.fog_vertex = '#ifdef USE_FOG\n vFogDepth = - mvPosition.z; vOlhar = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif'
  C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor; varying float vFogDepth; varying vec3 vOlhar; uniform float fogNear; uniform float fogFar;\n#endif'
  C.fog_fragment = `#ifdef USE_FOG
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth ); fogFactor *= fogFactor * ( 2.0 - fogFactor );
    float aoSol = pow( max( 0.0, dot( normalize( vOlhar ), ${v3(sol)} ) ), 7.0 );
    gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor + ${vec(cor)} * aoSol, fogFactor );
  #endif`
}

// céu: degradê, sol com halo e nuvens de ruído iluminadas pelo lado do sol
export function fazCeu(ceu, sol, nuvens) {
  const m = new T.Mesh(new T.SphereGeometry(760, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { nuvens: { value: nuvens }, t: { value: 0 } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 d; uniform sampler2D nuvens; uniform float t;
      const vec3 S = ${v3(sol)};
      void main() {
        vec3 n = normalize(d); float h = max(n.y, 0.0), s = max(dot(n, S), 0.0);
        vec3 c = mix(${vec(ceu.baixo)}, ${vec(ceu.meio)}, smoothstep(0.0, 0.2, h)); c = mix(c, ${vec(ceu.alto)}, smoothstep(0.1, 0.75, h));
        c += ${vec(ceu.halo)} * (pow(s, 7.0) * 0.55 * (1.0 - h * 0.6) + pow(s, 60.0) * 0.8);
        ${ceu.estrelas ? 'vec2 g = floor(n.xz / (n.y + 0.4) * 130.0); float e = fract(sin(dot(g, vec2(12.98, 78.23))) * 43758.5); c += step(0.9975, e) * smoothstep(0.12, 0.5, h) * 1.3;' : ''}
        vec2 p = n.xz / (n.y + 0.16) * 0.12 + vec2(t * 0.0016, 0.0); vec2 l = S.xz * 0.018;
        float a = texture2D(nuvens, p).r * 0.62 + texture2D(nuvens, p * 3.1).g * 0.38, b = texture2D(nuvens, p + l).r * 0.62 + texture2D(nuvens, p * 3.1 + l * 3.0).g * 0.38;
        float q = smoothstep(${(1 - ceu.nuvens).toFixed(3)}, ${(1 - ceu.nuvens + 0.3).toFixed(3)}, a) * smoothstep(0.015, 0.16, n.y);
        float luz = clamp(0.62 + (a - b) * 5.0, 0.0, 1.25);
        c = mix(c, mix(${vec(ceu.nuvemSombra)}, ${vec(ceu.nuvemLuz)}, luz) + ${vec(ceu.halo)} * pow(s, 5.0) * 0.6, q * 0.88);
        c += ${vec(ceu.disco)} * smoothstep(${ceu.raio.toFixed(5)}, ${(ceu.raio + 0.0006).toFixed(5)}, dot(n, S)) * (1.0 - q * 0.6);
        gl_FragColor = vec4(c, 1.0);
      }` }))
  m.renderOrder = 2; m.frustumCulled = false; return m
}

const VERT = 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }'
const passo = (uniforms, fragmentShader) => new FullScreenQuad(new T.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])), vertexShader: VERT, fragmentShader: 'varying vec2 u;\n' + fragmentShader, depthTest: false, depthWrite: false }))

export class Filme {
  constructor(r, cor) {
    this.r = r; this.n = 2
    const alvo = (o) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false, ...o })
    this.cena = alvo({ depthBuffer: true, samples: 4 }); this.a = alvo(); this.b = alvo()
    // só o que é claro demais passa adiante
    this.claro = passo({ m: null, px: new T.Vector2() }, 'uniform sampler2D m; uniform vec2 px; void main() { vec3 c = vec3(0.0); for (float x = -1.0; x < 2.0; x += 2.0) for (float y = -1.0; y < 2.0; y += 2.0) c += min(texture2D(m, u + px * vec2(x, y)).rgb, vec3(12.0)); c *= 0.25; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(' + (cor.brilhoDe) + ', ' + (cor.brilhoDe + 1.6) + ', l), 1.0); }')
    this.borra = passo({ m: null, px: new T.Vector2() }, 'uniform sampler2D m; uniform vec2 px; void main() { vec3 c = texture2D(m, u).rgb * 0.16; for (float k = 1.0; k < 7.0; k++) { float w = 0.16 * exp(-k * k / 11.0); c += (texture2D(m, u + px * k * 1.5).rgb + texture2D(m, u - px * k * 1.5).rgb) * w; } gl_FragColor = vec4(c, 1.0); }')
    const acaba = (T_) => passo({ m: null, brilho: null, forca: 0, centro: new T.Vector2(0.5, 0.6), kart: new T.Vector3(0.5, 0.3, 0.2), sol: new T.Vector3(), tempo: 0, prop: 1 }, `
      uniform sampler2D m, brilho; uniform float forca, tempo, prop; uniform vec2 centro; uniform vec3 kart, sol;
      float sorte(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      vec3 filme(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
      void main() {
        float s = sorte(gl_FragCoord.xy + tempo * 5.0); vec3 c;
        ${T_ ? `vec2 d = u - centro; float r = length(d * vec2(prop, 1.0)), nitido = smoothstep(0.75, 1.5, length((u - kart.xy) * vec2(prop, 1.0)) / kart.z);
        vec2 v = d * forca * smoothstep(0.12, 0.75, r) * nitido; c = vec3(0.0); for (float k = 0.0; k < ${T_}.0; k++) c += texture2D(m, u - v * (k + s) / ${T_}.0).rgb; c /= ${T_}.0;` : 'c = texture2D(m, u).rgb;'}
        ${T_ ? `c += texture2D(brilho, u).rgb * ${cor.brilho.toFixed(2)};
        if (sol.z > 0.01) { vec2 q = (sol.xy - u) / 9.0; vec3 g = vec3(0.0); float w = 1.0; for (float k = 0.0; k < 9.0; k++) { g += texture2D(brilho, u + q * (k + s) * 0.92).rgb * w; w *= 0.86; } c += g * sol.z * 0.05; }` : ''}
        c = filme(c * ${cor.exposicao.toFixed(3)});
        float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(vec3(l), c, ${cor.satura.toFixed(2)});
        c += ${vec(tom(cor.sombra))} * (1.0 - smoothstep(0.0, 0.45, l)); c *= mix(vec3(1.0), ${v3(new T.Vector3(...cor.luz))}, smoothstep(0.35, 1.0, l));
        vec2 e = (u - 0.5) * vec2(0.9, 1.0); c *= 1.0 - dot(e, e) * 0.62;
        c = mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)) + (s - 0.5) * 0.014;
        gl_FragColor = vec4(c, 1.0);
      }`)
    this.fins = [acaba(0), acaba(4), acaba(9)]
  }
  tamanho(w, h) { this.w = w; this.h = h; this.cena.setSize(w, h); const k = 5; this.a.setSize(Math.ceil(w / k), Math.ceil(h / k)); this.b.setSize(Math.ceil(w / k), Math.ceil(h / k)) }
  // 0: só a cor; 1 (celular): brilho e borrão curto; 2: tudo
  nivel(n) { if (n === this.n) return; this.n = n; const s = n > 0 ? 4 : 0; if (this.cena.samples !== s) { this.cena.samples = s; this.cena.dispose() } }
  mostra(cena, cam, { forca, kart, sol, tempo }) {
    const { r, a, b } = this, passa = (q, de, para, px) => { q.material.uniforms.m.value = de.texture; if (px) q.material.uniforms.px.value.set(...px); r.setRenderTarget(para); q.render(r) }
    r.setRenderTarget(this.cena); r.render(cena, cam)
    if (this.n) { passa(this.claro, this.cena, a, [1.3 / this.w, 1.3 / this.h]); passa(this.borra, a, b, [1 / a.width, 0]); passa(this.borra, b, a, [0, 1 / a.height]) }
    const f = this.fins[this.n], U = f.material.uniforms; U.brilho.value = a.texture; U.forca.value = forca; U.kart.value.copy(kart); U.sol.value.copy(sol); U.tempo.value = tempo % 60; U.prop.value = this.w / this.h
    passa(f, this.cena, null)
  }
  fim() { for (const q of [this.cena, this.a, this.b]) q.dispose(); for (const q of [this.claro, this.borra, ...this.fins]) { q.material.dispose(); q.dispose() } }
}

// ------------------------------------------------------------ poeira, neve e faísca: pontos macios, uma chamada só
export class Graos {
  constructor(N = 420) {
    this.N = N; this.l = Array.from({ length: N }, () => ({ t: 0 })); this.k = 0
    const g = new T.BufferGeometry(); this.pos = new T.Float32BufferAttribute(new Float32Array(N * 3), 3); this.cor = new T.Float32BufferAttribute(new Float32Array(N * 4), 4); this.tam = new T.Float32BufferAttribute(new Float32Array(N), 1)
    g.setAttribute('position', this.pos); g.setAttribute('cor', this.cor); g.setAttribute('tam', this.tam)
    // cor já multiplicada pela opacidade: com opacidade zero vira luz somada (faísca), com opacidade vira poeira
    this.o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { alto: { value: 600 } },
      vertexShader: 'attribute vec4 cor; attribute float tam; uniform float alto; varying vec4 c; void main() { c = cor; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = min(tam * alto * projectionMatrix[1][1] / max(0.4, -p.z), alto * 0.5); }',
      fragmentShader: 'varying vec4 c; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; float k = 1.0 - r; k = mix(k * k * k * 1.8, k * k * (3.0 - 2.0 * k), c.a > 0.0 ? 1.0 : 0.0); gl_FragColor = c * k; }' }))
    this.o.frustumCulled = false; this.o.renderOrder = 5
  }
  poe(o) { Object.assign(this.l[this.k], o); this.k = (this.k + 1) % this.N }
  anda(dt) {
    const { pos, cor, tam } = this
    this.l.forEach((q, k) => {
      if (q.t <= 0) { if (tam.array[k]) tam.array[k] = 0; return }
      q.t -= dt; q.vy -= q.pesa * dt; const f = q.po ? 1 - Math.min(0.9, dt * 2.2) : 1; q.vx *= f; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt
      const v = Math.max(0, q.t / q.dura), a = q.po ? q.po * Math.min(1, v * 1.4) : 0, c = q.po ? a : q.brilho * Math.min(1, v * 1.6)
      pos.setXYZ(k, q.x, q.y, q.z); cor.setXYZW(k, q.cor.r * c, q.cor.g * c, q.cor.b * c, a); tam.array[k] = q.t <= 0 ? 0 : q.po ? q.tam * (1 + (1 - v) * 2.4) : q.tam
    })
    pos.needsUpdate = cor.needsUpdate = tam.needsUpdate = true
  }
}
// neve caindo: uma caixa de flocos que anda junto com a câmera sem ninguém perceber
export function flocos(N = 900) {
  const l = new Float32Array(N * 3); for (let k = 0; k < l.length; k++) l[k] = Math.random(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(l, 3))
  const m = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { alto: { value: 600 }, t: { value: 0 }, olho: { value: new T.Vector3() } },
    vertexShader: 'uniform float alto, t; uniform vec3 olho; varying float a; void main() { vec3 B = vec3(44.0, 22.0, 44.0), p = position * B; p += vec3(sin(t * 0.7 + position.x * 40.0) * 0.6 + t * 1.6, -t * (1.6 + position.x * 1.4), cos(t * 0.6 + position.z * 40.0) * 0.6); p = mod(p - olho, B) - B * 0.5 + olho; vec4 q = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * q; a = smoothstep(22.0, 8.0, -q.z) * smoothstep(0.8, 3.0, -q.z); gl_PointSize = clamp((0.035 + position.y * 0.045) * alto * projectionMatrix[1][1] / max(0.5, -q.z), 1.5, 26.0); }',
    fragmentShader: 'varying float a; void main() { float k = max(0.0, 1.0 - length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(vec3(1.25, 1.2, 1.2), k * a * 0.95); }' }))
  m.frustumCulled = false; m.renderOrder = 6; return m
}
// facho do farol: cone de luz que some na beirada e com a distância
export function facho(cor, forca, comp = 11) {
  const g = new T.CylinderGeometry(2.1, 0.12, comp, 18, 1, true).rotateX(Math.PI / 2).translate(0, 0, comp / 2)
  return new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: 'varying vec3 n, p; varying float z; void main() { z = position.z; vec4 q = modelViewMatrix * vec4(position, 1.0); p = q.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * q; }',
    fragmentShader: `varying vec3 n, p; varying float z; void main() { float f = 1.0 - z / ${comp.toFixed(1)}, b = abs(dot(normalize(n), normalize(p))); gl_FragColor = vec4(${vec(tom(cor))} * ${forca.toFixed(3)} * f * f * smoothstep(0.0, 0.7, b) * smoothstep(0.0, 0.6, z), 1.0); }` }))
}
