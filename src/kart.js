// O Kart na tela: dedo e teclado, corrida ao vivo, sorteio das caixas e o painel. As regras ficam em kart-pista.js e o
// mundo em kart3d.js, que só é baixado aqui. A tela de cima (2D) é a da AoVivo; a de baixo é a do 3D.
import { som, motor } from './som.js'
import { AoVivo, limita, AZUL, corDele, caminho, disco, pilula } from './aovivo.js'
import { montarPista, novoKart, passoKart, sofre, curvaDe, volta360, recado, atrasDe, VOLTAS, VMAX, CARGAS } from './kart-pista.js'

let pedaco3d = null
export const buscar3d = () => (pedaco3d ||= import('./kart3d.js').catch((e) => { pedaco3d = null; throw e }))

const ITENS = { turbo: 'Turbo', oleo: 'Óleo', raio: 'Raio', tinta: 'Tinta', escudo: 'Escudo' }
const COR_ITEM = { turbo: '#ff8a2b', oleo: '#2b2150', raio: '#e6b800', tinta: '#6a3fb5', escudo: '#2fa8d8', azar: '#c23b50' }
const AZAR = { furado: 'Pneu furado!', troca: 'Direção trocada!', tinta: 'Tinta em você!' }
const BICHO = ['Caranguejo!', 'Bola de neve!', 'Táxi!']
const COR_CARGA = ['#58b8ff', '#ffa02e', '#ff5fd2'], NOME_CARGA = ['Turbinho!', 'Turbo!', 'Super turbo!']
const VIDRO = 'rgb(20 18 40 / 0.6)', LETRA = '"Instrument Sans", sans-serif'

export class Kart extends AoVivo {
  constructor(el) {
    super(el)
    this.cv.addEventListener('pointermove', (ev) => { const u = this.dedos.get(ev.pointerId); if (!u) return; const r = this.cv.getBoundingClientRect(); u.x = ((ev.clientX - r.left) / r.width) * this.W; u.y = ((ev.clientY - r.top) / r.height) * this.H })
  }
  comeca(p) {
    const lado = this.eu === 1 ? -2.6 : 2.6
    this.p = montarPista(this.f.semente, this.f.fase)
    this.e = novoKart(this.p, (p / 1000) * this.p.total, lado); this.rival = { ...novoKart(this.p, ((this.a?.[this.outro]?.p || 0) / 1000) * this.p.total, -lado), s: 0, desvio: 0 }
    Object.assign(this, { salvo: p, mira: 0, sobra: 0, dele: null, manchas: [], teclas: {}, acabou: false, volta: Math.floor(this.e.d / this.p.volta), sorteio: null, tinta: 0, clarao: 0, forca: 0, derivou: false, largou: false })
    this.traco = null; this.desmonta(); this.erro3d = false
    const f = this.f
    buscar3d().then(({ Mundo }) => {
      if (this.f !== f || !this.cv.isConnected) return
      const tela = document.createElement('canvas'); tela.className = 'mundo'; this.cv.before(tela)
      this.mundo = new Mundo(tela, this.p, this.visuais, { [this.eu]: AZUL, [this.outro]: corDele() }); this.tela3d = tela; this.medida3d = ''
    }).catch((e) => { console.warn('kart 3d', e); this.erro3d = true })
  }
  desmonta() { this.mundo?.fim(); this.mundo = null; this.tela3d?.remove(); this.tela3d = null }
  fechou() { motor(null); this.desmonta() }

  // ---------- comandos
  get botoes() {
    const r = limita(Math.min(this.W, this.H) * 0.125, 38, 58), x = this.W - r - 16, y = this.H - r - 18, i = r * 0.76, deitado = this.W > this.H
    return { deriva: { x, y, r }, item: deitado ? { x: x - r - i - 16, y: this.H - i - 18, r: i } : { x, y: y - r - i - 18, r: i } }
  }
  aperta(q, id) {
    if (!this.e) return
    const { deriva: d, item: i } = this.botoes, u = this.dedos.get(id), em = (b, k) => Math.hypot(q.x - b.x, q.y - b.y) < b.r * k
    if (em(i, 1.2)) { this.dedos.delete(id); this.usa() }
    else if (em(d, 1.35)) { u.deriva = true; this.sentiuLargada() }
    else { u.x0 = q.x; u.guia = true }
  }
  tecla(c, desce, repete) {
    const k = { ArrowLeft: 'e', KeyA: 'e', ArrowRight: 'd', KeyD: 'd', ArrowDown: 'f', KeyS: 'f', Space: 'deriva', ShiftLeft: 'deriva', ShiftRight: 'deriva' }[c]
    if (k) { if (k === 'deriva' && desce && !repete) this.sentiuLargada(); this.teclas[k] = desce; return true }
    if (['KeyE', 'ArrowUp', 'KeyW', 'Enter'].includes(c)) { if (desce && !repete) this.usa(); return true }
    return false
  }
  // apertou derrapar bem na hora do "Já!": sai com turbo
  sentiuLargada() { const r = this.relogio; if (r > -0.35 && r < 0.25 && !this.largou && !this.e.d) this.largou = 'boa'; else if (r > -1.6 && r <= -0.35) this.largou ||= 'cedo' }
  comandos() {
    const T = this.teclas; let dirige = (T.d ? 1 : 0) - (T.e ? 1 : 0), deriva = !!T.deriva
    for (const u of this.dedos.values()) {
      if (u.deriva) deriva = true
      // o volante nasce onde o dedo encosta; se o dedo passa do limite, o centro vem junto
      if (u.guia) { const A = limita(this.W * 0.16, 46, 78), d = u.x - u.x0; if (Math.abs(d) > A) u.x0 = u.x - Math.sign(d) * A; const v = limita((u.x - u.x0) / A, -1, 1); dirige = Math.sign(v) * Math.max(0, Math.abs(v) - 0.07) / 0.93 }
    }
    return { dirige, deriva, freia: !!T.f }
  }

  // ---------- itens
  usa() {
    const e = this.e; if (!e?.item || this.relogio < 0 || this.meuFim != null || this.acabou) return
    const it = e.item, vai = (at, m) => this.enviar({ i: this.i, j: this.eu, at, ...m }); e.item = null; navigator.vibrate?.(20)
    if (it === 'escudo') { e.escudo = true; som('passa'); this.grita('Escudo ligado', true, 800) }
    if (it === 'tinta') { vai('tinta'); som('agua'); this.grita(`Tinta em ${this.nomes[1]}!`, true) }
    if (it === 'turbo') { e.turbo = 1.6; som('lanca'); this.grita('Turbo!', true, 700) }
    if (it === 'oleo') { const m = atrasDe(e); this.manchas.push({ ...m, t: this.relogio + 0.8 }); vai('oleo', m); som('agua') }
    if (it === 'raio') { vai('raio'); som('fogo'); this.grita(`Raio em ${this.nomes[1]}!`, true); this.raioNele = performance.now() }
  }
  chegou(m) {
    if (!this.e) return
    if (m.at === 'oleo') { this.manchas.push({ x: m.x, z: m.z, t: 0 }); return }
    if (m.at) { if (this.meuFim == null && !this.acabou) this.fato(sofre(this.e, m.at)[0], performance.now()); return }
    if (m.d != null) this.dele = m
  }
  // o que sai da caixa: quem está na frente tem mais azar
  sorteia() {
    const atras = this.rival.d - this.e.d, s = Math.random(), azar = atras > 12 ? 0.06 : atras < -12 ? 0.2 : 0.13
    if (s < azar) return Object.keys(AZAR)[Math.floor(Math.random() * 3)]
    const l = atras > 12 ? ['turbo', 'turbo', 'raio', 'tinta', 'escudo'] : atras < -12 ? ['oleo', 'oleo', 'escudo', 'tinta', 'turbo'] : ['turbo', 'oleo', 'raio', 'tinta', 'escudo']
    return l[Math.floor(Math.random() * l.length)]
  }
  fato(f, t) {
    const e = this.e, M = this.mundo, aqui = (cor, o) => M?.solta(e.x, this.p.altura(e.x, e.z) + 0.9 + e.y, e.z, cor, { n: 14, f: 6, sobe: 6, dura: 0.7, tam: 0.2, vx: Math.sin(e.ang) * e.v * 0.7, vz: Math.cos(e.ang) * e.v * 0.7, ...o })
    const ruim = (frase) => { som('erro'); navigator.vibrate?.(60); if (frase) this.grita(frase, false, 900) }, bateu = () => { if (M) M.bateu = t }
    if (f === 'turbo') { som('lanca'); this.grita('Turbo!', true, 600); navigator.vibrate?.(15) }
    if (f === 'saltinho') som('toque')
    if (f?.startsWith('faisca')) { som(f === 'faisca3' ? 'certo' : 'marca'); navigator.vibrate?.(12) }
    if (f?.startsWith('solta')) { const n = +f.at(-1); som('lanca'); this.grita(NOME_CARGA[n - 1], true, 700); aqui(COR_CARGA[n - 1], { n: 10 }) }
    if (f === 'rampa') { som('passa'); this.grita('Voou!', true, 600) }
    if (f === 'pousa') { som('peca'); navigator.vibrate?.(25); aqui('#f2efe8', { n: 10, sobe: 2, tam: 0.3 }) }
    if (f === 'caixa' && !e.item && !this.sorteio) { this.sorteio = { t, sai: this.sorteia(), n: -1 }; aqui('#ffd166') } else if (f === 'caixa') aqui('#ffd166', { n: 6 })
    if (f === 'ruim') { aqui('#d3543a'); const k = Object.keys(AZAR); return this.fato(sofre(e, k[Math.floor(Math.random() * k.length)])[0], t) }
    if (f === 'furado' || f === 'troca') ruim(AZAR[f])
    if (f === 'tinta') this.suja(AZAR.tinta)
    if (f === 'escudo') { som('peca'); this.grita('O escudo segurou', true, 800); aqui('#7fd6ff') }
    if (f === 'cone') { ruim(); aqui('#ff8a3c'); bateu() }
    if (f === 'oleo') ruim('Escorregou!')
    if (f === 'gelo') { som('agua'); this.grita('Gelo!', false, 700) }
    if (f === 'bicho') { ruim(BICHO[this.f.fase % 3]); aqui('#fff'); bateu() }
    if (f === 'raio') { this.clarao = t; ruim('Tomou um raio!'); som('fogo') }
    if (f === 'muro') { som('crava'); navigator.vibrate?.(70); aqui('#ffd166', { n: 18 }); bateu() }
    if (f === 'raspa') aqui('#ffe08a', { n: 3, f: 3, sobe: 3, tam: 0.11 })
    if (f === 'encosta') { som('peca'); navigator.vibrate?.(20); aqui('#ffe08a', { n: 7 }) }
  }

  // ---------- quadro a quadro
  quadro(t, dt) {
    const e = this.e, r = this.relogio, vale = r >= 0 && !this.parado && !this.acabou, R = this.rival, m = this.comandos()
    this.mira += limita(m.dirige - this.mira, -dt * 8, dt * 8)
    if (this.dele) { // onde o outro deve estar agora, contando o tempo da viagem do aviso
      const q = this.dele, k = limita(r - q.t, 0, 0.6), a = q.ang + (q.w * k) / 2, ax = q.x + Math.sin(a) * q.v * k, az = q.z + Math.cos(a) * q.v * k, longe = Math.hypot(ax - R.x, az - R.z) > 25, s = longe ? 1 : 1 - Math.exp(-dt * 9)
      R.v += (q.v - R.v) * s; R.ang += volta360(q.ang + q.w * k - R.ang) * s
      const vx = Math.sin(R.ang) * R.v * dt, vz = Math.cos(R.ang) * R.v * dt; if (!longe) { R.x += vx; R.z += vz } R.x += (ax - R.x) * s; R.z += (az - R.z) * s
      R.d += (q.d + q.v * k - R.d) * s; R.lado += (q.lado - R.lado) * s; R.s += (q.s - R.s) * s; R.desvio += (q.q - R.desvio) * s; R.y += (q.y - R.y) * Math.min(1, dt * 18); Object.assign(R, { nivel: q.n, roda: q.g, turbo: q.b, escudo: q.e })
    }
    const P = 1 / 120
    if (vale && this.meuFim == null) {
      if (this.largou === 'boa') { e.turbo = 0.9; e.v = 14; this.largou = true; this.grita('Largada turbo!', true); som('lanca') } else if (this.largou === 'cedo') { e.lento = 0.7; this.largou = true; this.grita('Queimou a largada', false) }
      this.sobra += dt
      const c = { dirige: this.mira, deriva: m.deriva, freia: m.freia }
      while (this.sobra >= P) {
        this.sobra -= P
        for (const f of passoKart(this.p, e, c, P, r - this.sobra, R, this.manchas)) this.fato(f, t)
        if (e.d >= this.p.total) { this.chegada(); this.sobra = 0; break }
      }
      this.avanco(Math.floor((e.d / this.p.total) * 24) / 24)
      const v = Math.floor(e.d / this.p.volta); if (v > this.volta && v < VOLTAS) { this.volta = v; this.grita(v === VOLTAS - 1 ? 'Última volta!' : `Volta ${v + 1}`, true); som('passa') }
      motor(e.v / VMAX, e.turbo > 0)
    } else {
      this.sobra = 0; motor(r < 0 && r > -3.5 ? 0.12 + 0.1 * Math.abs(Math.sin(t / 260)) : null)
      if (this.meuFim != null || this.acabou) { e.turbo = 0; passoKart(this.p, e, { dirige: 0, freia: e.v > 0 && Math.random() < 0.35 }, Math.min(dt, 0.03), r) } // cruzou a linha: encosta sozinho
    }
    const so = this.sorteio
    if (so) {
      const n = Math.floor((t - so.t) / 90); if (n !== so.n && t - so.t < 800) { so.n = n; som('toque') }
      if (t - so.t > 850) { this.sorteio = null; if (AZAR[so.sai]) this.fato(sofre(e, so.sai)[0], t); else { e.item = so.sai; som('marca') } }
    }
    if (r > -2) this.manda(t, recado(e, this.mira, r))
    this.desenha(t, dt, r, m)
  }
  desenha(t, dt, r, m) {
    const g = this.g, { W, H, e, rival: R, mundo: M } = this
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height); g.setTransform(this.z, 0, 0, this.z, 0, 0)
    if (!M) {
      g.fillStyle = '#241f2b'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 16px ${LETRA}`
      g.fillText(this.erro3d ? 'Não deu pra abrir o 3D neste aparelho' : 'Montando a pista...', W / 2, H / 2); this.contagem(t); return
    }
    const md = `${W}x${H}`; if (this.medida3d !== md) { this.medida3d = md; M.tamanho(W, H, Math.min(devicePixelRatio || 1, W * H > 7e5 ? 1.25 : 1.75)) }
    // posição entre um passo e outro da conta, pra não andar aos soquinhos
    const s = this.sobra || 0, fora = (k) => Math.abs(k.lado) > 7.2 && k.y < 0.2
    const eu = { x: e.x + Math.sin(e.ang) * e.v * s, z: e.z + Math.cos(e.ang) * e.v * s, ang: e.ang, y: e.y, v: e.v, vira: this.mira, desvio: e.desvio, nivel: e.nivel, turbo: e.turbo > 0, roda: e.roda > 0, escudo: e.escudo, fora: fora(e) }
    const ele = { x: R.x, z: R.z, ang: R.ang, y: R.y, v: R.v, vira: R.s, desvio: R.desvio, nivel: R.nivel, turbo: !!R.turbo, roda: !!R.roda, escudo: !!R.escudo, fora: fora(R) }
    M.quadro({ eu: this.eu, karts: { [this.eu]: eu, [this.outro]: ele }, t, dt, r, pegou: e.pegou, manchas: this.manchas, orbita: this.meuFim != null || this.acabou })
    this.riscos(t, e)
    const q = M.naTela(R.x, this.p.altura(R.x, R.z) + 3.1 + R.y, R.z), dist = Math.hypot(R.x - e.x, R.z - e.z)
    this.viuEle = !!q && dist < 110 && q.x > 0 && q.x < W && q.y > 0 && q.y < H * 0.9 && M.karts[this.outro].fino.visible
    if (this.viuEle) { this.etiqueta(this.nomes[1], q.x, q.y, corDele(), limita(1.4 - dist / 100, 0.35, 0.92)); if (t - (this.raioNele || -1e9) < 700) this.raio(q.x, q.y + 30, t) }
    this.desenhaTinta(t)
    const cl = t - (this.clarao || -1e9); if (cl < 260) { g.fillStyle = `rgb(255 255 255 / ${0.8 * (1 - cl / 260)})`; g.fillRect(0, 0, W, H) }
    this.painel(t, dist, r, m); this.desenhaFaiscas(dt); this.desenhaGritos(t); this.contagem(t)
  }
  painel(t, dist, r, m) {
    const g = this.g, { W, H, e, p, rival: R } = this, frente = e.d >= R.d, baixo = H < 330, pc = document.documentElement.classList.contains('pc'), fim = this.meuFim != null || this.acabou
    g.textBaseline = 'middle'; g.textAlign = 'left'
    const a = baixo ? 38 : 50; pilula(g, 10, 10, a * 1.55, a, 12, frente ? '#f4c542' : VIDRO); g.fillStyle = frente ? '#231f20' : '#fff'; g.font = `italic 600 ${a * 0.72}px Fraunces, Georgia, serif`; g.fillText(frente ? '1º' : '2º', 10 + a * 0.36, 11 + a / 2)
    pilula(g, 10, a + 17, 94, 26, 13, VIDRO); g.fillStyle = '#fff'; g.font = `600 13px ${LETRA}`; g.fillText(`Volta ${limita(Math.floor(e.d / p.volta) + 1, 1, VOLTAS)} de ${VOLTAS}`, 22, a + 31)
    this.mapinha(baixo ? 78 : limita(W * 0.25, 88, 150))
    if (fim) return
    // quem vem colado atrás aparece na beirada
    if (R.d < e.d && dist < 26 && r > 2 && !this.viuEle) { const l = limita((R.x - e.x) * -Math.cos(e.ang) + (R.z - e.z) * Math.sin(e.ang), -8, 8); this.etiqueta(this.nomes[1], W / 2 + l * W * 0.03, H - 16, corDele(), limita(1.2 - dist / 26, 0.3, 0.9)) }

    const { deriva: d, item: b } = this.botoes, so = this.sorteio, mostra = so ? ['turbo', 'raio', 'azar', 'oleo', 'tinta', 'escudo'][Math.floor((t - so.t) / 90) % 6] : e.item
    // botão de derrapar, com o anel da carga em volta
    if (!pc || e.deriva) {
      disco(g, d.x, d.y, d.r, m.deriva ? 'rgb(255 255 255 / 0.34)' : VIDRO); g.lineWidth = 2.5; g.strokeStyle = 'rgb(255 255 255 / 0.75)'; g.stroke()
      const c = e.deriva ? e.carga : 0, n = e.nivel || 0
      if (c > 0) { g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = n ? COR_CARGA[n - 1] : '#fff'; g.beginPath(); g.arc(d.x, d.y, d.r + 5, -Math.PI / 2, -Math.PI / 2 + 6.283 * limita(c / CARGAS[2], 0.02, 1)); g.stroke() }
      g.save(); g.translate(d.x, d.y - 5); g.scale(d.r / 50, d.r / 50); g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; for (const l of [-9, 9]) { g.beginPath(); g.moveTo(l - 6, 17); g.bezierCurveTo(l - 14, 4, l + 14, -4, l + 5, -19); g.stroke() } g.restore()
      g.font = `600 ${Math.max(10, d.r * 0.24)}px ${LETRA}`; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('Derrapar', d.x, d.y + d.r * 0.62)
    }
    if (mostra) {
      const s = so ? 0.92 : 1 + Math.sin(t / 130) * 0.05; disco(g, b.x, b.y, b.r * s * 1.12, 'rgb(255 255 255 / 0.95)'); disco(g, b.x, b.y, b.r * s, COR_ITEM[mostra]); this.icone(mostra, b.x, b.y, b.r * 0.5)
      const s2 = so ? 'Sorteando' : pc ? `${ITENS[mostra]}: tecla E` : ITENS[mostra]; g.font = `600 12px ${LETRA}`; g.textAlign = 'center'; g.lineWidth = 3; g.lineJoin = 'round'; g.strokeStyle = 'rgb(20 18 40 / 0.7)'; const tx = Math.min(b.x, W - 8 - g.measureText(s2).width / 2); g.strokeText(s2, tx, b.y - b.r - 12); g.fillStyle = '#fff'; g.fillText(s2, tx, b.y - b.r - 12)
    } else if (!pc) { g.globalAlpha = 0.5; disco(g, b.x, b.y, b.r, VIDRO); g.setLineDash([5, 6]); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]); g.globalAlpha = 1 }
    // volante: aparece onde o dedo encostou
    for (const u of this.dedos.values()) if (u.guia) { const A = limita(W * 0.16, 46, 78); pilula(g, u.x0 - A - 14, u.y - 17, A * 2 + 28, 34, 17, 'rgb(255 255 255 / 0.2)'); disco(g, limita(u.x, u.x0 - A, u.x0 + A), u.y, 19, 'rgb(255 255 255 / 0.75)') }
    // curva fechada chegando
    const c1 = curvaDe(p, (e.d % p.volta) + 16 + e.v * 0.75), c0 = curvaDe(p, e.d % p.volta)
    if (Math.abs(c1) > 0.04 && Math.abs(c0) < 0.03 && r > 1) { const s = Math.sign(c1), y = baixo ? 28 : 40, v = Math.sin(t / 80) * 3 * s; pilula(g, W / 2 - 34, y - 19, 68, 38, 19, '#e2404c'); g.fillStyle = '#fff'; for (const k of [-0.6, 0.6]) { const x = W / 2 + k * 17 + v; caminho(g, [x - s * 7, y - 9, x - s, y - 9, x + s * 7, y, x - s, y + 9, x - s * 7, y + 9, x + s, y]); g.fill() } }
    if (e.troca) this.etiqueta('Direção trocada', W / 2, H * 0.56, '#6a3fb5', 0.95)
    if (e.perdido > 0.4) this.etiqueta('Contramão', W / 2, H * 0.5, '#c23b50', 0.95)
    // comandos, até a pessoa pegar o jeito
    const some = this.f.fase === 0 && e.d < p.volta * 0.4 ? limita((r < 0 ? 4 + r : 7 - r) / 1.2, 0, 1) : 0
    if (some) {
      g.globalAlpha = some; const fala = (s, x, y) => { g.font = `600 13px ${LETRA}`; g.textAlign = 'center'; const w = g.measureText(s).width + 22; x = limita(x, w / 2 + 6, W - w / 2 - 6); pilula(g, x - w / 2, y - 14, w, 28, 14, 'rgb(20 18 40 / 0.72)'); g.fillStyle = '#fff'; g.fillText(s, x, y + 1) }
      if (pc) { fala('Setas viram', W / 2, H - 88); fala('Segure espaço na curva pra derrapar; tecla E usa o item', W / 2, H - 54) }
      else { fala('Arraste o dedo pra virar', W * 0.32, H - 30); if (W < H) fala('Na curva, segure e solte', d.x, H - d.r * 2 - b.r * 2 - 62) }
      g.globalAlpha = 1
    }
  }
  mapinha(L) {
    const g = this.g, p = this.p
    if (!this.traco) { const xs = p.am.map((s) => s.x), zs = p.am.map((s) => s.z), x0 = Math.min(...xs), z0 = Math.min(...zs), k = 1 / Math.max(Math.max(...xs) - x0, Math.max(...zs) - z0); this.traco = { x0, z0, k, w: (Math.max(...xs) - x0) * k } }
    const T = this.traco, ox = this.W - 14 - T.w * L, em = (x, z) => [ox + (T.w - (x - T.x0) * T.k) * L, 14 + (1 - (z - T.z0) * T.k) * L] // visto de cima, com +z pra cima
    g.beginPath(); p.am.forEach((s, k) => k % 3 || g.lineTo(...em(s.x, s.z))); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = 'rgb(20 18 40 / 0.55)'; g.stroke(); g.lineWidth = 3.5; g.strokeStyle = 'rgb(255 255 255 / 0.92)'; g.stroke()
    const [lx, ly] = em(p.am[0].x, p.am[0].z); g.fillStyle = '#231f20'; g.fillRect(lx - 4, ly - 2, 8, 4)
    g.lineWidth = 1.8; g.strokeStyle = '#fff'; for (const [q, cor, r] of [[this.rival, corDele(), 5], [this.e, AZUL, 6]]) { disco(g, ...em(q.x, q.z), r, cor); g.stroke() }
  }
  icone(q, x, y, k) {
    const g = this.g; g.fillStyle = '#fff'
    if (q === 'turbo') for (const d of [-0.5, 0.35]) { caminho(g, [x - k * 0.8, y + k * (d + 0.6), x, y + k * (d - 0.35), x + k * 0.8, y + k * (d + 0.6), x, y + k * (d + 0.2)]); g.fill() }
    if (q === 'raio') { caminho(g, [x + k * 0.3, y - k * 1.1, x - k * 0.7, y + k * 0.2, x - k * 0.05, y + k * 0.2, x - k * 0.3, y + k * 1.1, x + k * 0.7, y - k * 0.2, x + k * 0.05, y - k * 0.2]); g.fill() }
    if (q === 'oleo') { g.beginPath(); g.moveTo(x, y - k); g.quadraticCurveTo(x + k * 1.2, y + k * 0.4, x, y + k); g.quadraticCurveTo(x - k * 1.2, y + k * 0.4, x, y - k); g.fill() }
    if (q === 'escudo') { g.beginPath(); g.moveTo(x, y - k); g.lineTo(x + k * 0.85, y - k * 0.6); g.quadraticCurveTo(x + k * 0.8, y + k * 0.55, x, y + k); g.quadraticCurveTo(x - k * 0.8, y + k * 0.55, x - k * 0.85, y - k * 0.6); g.fill() }
    if (q === 'tinta') { g.beginPath(); for (let n = 0; n <= 40; n++) { const a = (n / 40) * 6.283, r = k * (0.72 + 0.26 * Math.sin(a * 6)); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) } g.fill() }
    if (q === 'azar') { g.font = `700 ${k * 2.1}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, y) }
  }
  raio(x, y, t) { const g = this.g; g.strokeStyle = Math.sin(t / 30) > 0 ? '#ffe66d' : '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 6, y - 40); g.lineTo(x + 6, y - 24); g.lineTo(x - 5, y - 18); g.lineTo(x + 5, y); g.stroke() }
  riscos(t, e) {
    this.forca += ((e.turbo ? 1 : e.vacuo ? 0.4 : 0) - this.forca) * 0.12; const k = this.forca; if (k < 0.05) return
    const g = this.g, { W, H } = this; g.strokeStyle = `rgb(255 255 255 / ${0.5 * k})`; g.lineWidth = 2
    for (let n = 0; n < 22; n++) { const a = (n / 22) * 6.283 + 0.1, f = (t / 230 + n * 0.37) % 1, r1 = Math.max(W, H) * (0.36 + f * 0.4), r2 = r1 + 46; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * r1, H * 0.42 + Math.sin(a) * r1); g.lineTo(W / 2 + Math.cos(a) * r2, H * 0.42 + Math.sin(a) * r2); g.stroke() }
  }
}
