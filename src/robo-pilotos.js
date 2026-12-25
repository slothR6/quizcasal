// Os pilotos do robô na Subida e no Kart. Usam as mesmas regras da tela (sem trapaça): o robô só decide a hora de
// pular, virar e frear. Nada de tela aqui, então dá pra simular uma corrida inteira fora do navegador.
import { mapaSubida, passoBola, renasce, bateu, corDaBolha, BOLA, PULO } from './subida-mapa.js'
import { montarPista, novoKart, passoKart, sofre, ponto, curvaDe, lugarDe, volta360, recado, atrasDe, VMAX } from './kart-pista.js'

const PASSO = 1 / 120
const limita = (v, a, b) => Math.max(a, Math.min(b, v))
const treme = () => Math.random() + Math.random() - 1 // de -1 a 1, quase sempre perto de 0

// erro: o quanto a mão falha. pensa: segundos entre uma decisão e outra. descansa: parada em cada bandeira
const SUBIDA = { facil: { erro: 0.52, pensa: 0.3, descansa: 2.6 }, medio: { erro: 0.28, pensa: 0.2, descansa: 1.2 }, dificil: { erro: 0.1, pensa: 0.13, descansa: 0.2 } }
export class PilotoSubida {
  constructor(f, nivel, p = 0) {
    this.n = SUBIDA[nivel]; this.mapa = mapaSubida(f.semente, f.fase)
    let piso = 0; this.mapa.pisos.forEach((y, n) => { if ((p / 1000) * this.mapa.topo >= y - 0.5) piso = n })
    this.e = renasce(this.mapa, piso); this.salvo = p; this.t = null; this.decide = -9; this.alvo = this.e.y; this.morto = 0; this.solido = 0; this.pegou = new Set(); this.quedas = 0; this.sujo = 0
  }
  // experimenta algumas alturas por quase 2 s e fica com a mais alta em que não estoura
  escolhe(t) {
    for (const sobe of [5, 3.6, 2.6, 1.8, 1.1, 0.5, 0, -0.6, -1.3, -2.2]) {
      const alvo = this.e.y + sobe, c = { ...this.e }
      let T = t, ok = true
      for (let k = 0; k < 110 && ok; k++) {
        if (c.v < 1.5 && c.y + c.v * 0.06 < alvo) c.v = PULO
        const piso = c.piso, r = passoBola(this.mapa, c, T, 1 / 60); T += 1 / 60
        if (r === 'bateu') ok = false
        else if (r === 'topo' || c.piso > piso) break
        else if (k > 4 && k % 4 === 0) { const cor = corDaBolha(this.mapa, c); ok = !this.mapa.obs.some((o) => Math.abs(o.y - c.y) < 5 && (bateu(o, c.y + 0.12, T, cor) || bateu(o, c.y - 0.12, T, cor) || bateu(o, c.y, T + 0.08, cor))) }
      }
      if (ok) return alvo
    }
    return this.e.y
  }
  anda(r) {
    const fatos = [], e = this.e, m = this.mapa
    if (r < 0 || this.t1 != null) return fatos
    if (this.t == null || r - this.t > 1) this.t = Math.max(0, r - PASSO) // a página ficou parada: não corre atrás do tempo perdido
    for (; this.t < r; this.t += PASSO) {
      if (this.morto > 0) { this.morto -= PASSO; if (this.morto <= 0) { Object.assign(e, renasce(m, e.piso)); this.decide = this.t + 0.25 } continue }
      if (this.t >= this.decide) { this.alvo = this.escolhe(this.t) + treme() * this.n.erro * (this.sujo > this.t ? 2 : 1); this.decide = this.t + this.n.pensa * (0.8 + Math.random() * 0.5) }
      if (this.t >= (this.para || 0) && e.v < 1.5 && e.y + e.v * 0.06 < this.alvo) e.v = PULO
      this.solido = Math.max(0, this.solido - PASSO)
      const fato = passoBola(m, e, this.t, PASSO)
      if (fato === 'piso') { this.para = this.t + this.n.descansa * (0.6 + Math.random() * 0.8); this.salvo = Math.round((m.pisos[e.piso] / m.topo) * 1000); fatos.push({ p: this.salvo }) }
      if (fato === 'topo') { this.t1 = Math.round(this.t * 1000); fatos.push({ p: 1000, t: this.t1 }); break }
      if (fato === 'bateu' && !this.solido) {
        if (this.escudo) { this.escudo = false; this.solido = 1.1; e.v = Math.max(e.v, 3) } else { this.morto = 0.6; this.quedas++ }
      }
      for (const it of m.itens) if (!this.pegou.has(it) && Math.abs(it.y - e.y) < 0.75) { this.pegou.add(it); if (it.tipo === 'tinta') fatos.push({ at: 'tinta' }); else this.escudo = true }
    }
    return fatos
  }
  leva(at) { if (at === 'tinta') this.sujo = this.t + 2.8 }
  onde(r) { const e = this.e; return { y: +e.y.toFixed(2), v: +e.v.toFixed(1), t: +r.toFixed(3), m: this.morto > 0 ? 1 : 0, s: this.escudo ? 1 : 0, c: corDaBolha(this.mapa, e) } }
}

// teto: parte da velocidade máxima que ele usa. erro: a mão no volante. deriva: sabe derrapar nas curvas fechadas
const KART = { facil: { teto: 0.8, erro: 0.5, deriva: 0, item: 3 }, medio: { teto: 0.91, erro: 0.25, deriva: 0.6, item: 1.8 }, dificil: { teto: 1, erro: 0.08, deriva: 1, item: 0.8 } }
export class PilotoKart {
  constructor(f, nivel, p = 0) {
    this.n = KART[nivel]; this.p = montarPista(f.semente, f.fase)
    this.e = novoKart(this.p, (p / 1000) * this.p.total, 2.6)
    this.salvo = p; this.t = null; this.mira = 0; this.quer = 0; this.decide = -9; this.manchas = []; this.batidas = 0; this.alvo = 0
  }
  decideVolante(t) {
    const e = this.e, p = this.p, s = ((e.d % p.volta) + p.volta) % p.volta
    // corta por dentro da curva que vem, e desvia do que atrapalha
    let alvo = limita(curvaDe(p, s + 16) * 90, -3.8, 3.8)
    for (const o of p.coisas) {
      const falta = (o.s - s + p.volta) % p.volta; if (falta < 2 || falta > 32) continue
      const l = lugarDe(o, t + falta / 28).lado, bom = (o.que === 'caixa' && !e.item) || o.que === 'turbo' || o.que === 'rampa'
      if (bom && Math.abs(l - e.lado) < falta * 0.35) alvo = l
      else if (!bom && o.que !== 'caixa' && Math.abs(l - alvo) < 2.8) alvo = l > 0 ? l - 3.4 : l + 3.4
    }
    this.alvo += (alvo - this.alvo) * 0.25
    const q = ponto(p, e.d + 7 + e.v * 0.42, this.alvo), erro = volta360(e.ang - Math.atan2(q.x - e.x, q.z - e.z))
    this.quer = limita(erro * 2.6 + treme() * this.n.erro, -1, 1) * (e.troca ? -1 : 1)
    let c = 0; for (let k = 1; k < 8; k++) c += curvaDe(p, s + k * 3.5) / 7
    if (!this.deriva) { if (Math.abs(c) * e.v > 0.95 && Math.random() < this.n.deriva * 0.35) this.deriva = Math.sign(c) }
    else if (c * this.deriva * e.v < 0.5 || erro * this.deriva < -0.35) this.deriva = 0
    if (this.deriva && !e.deriva && this.quer * this.deriva < 0.25) this.quer = this.deriva * 0.3
    this.freia = !this.n.deriva && Math.abs(c) > 0.05 && e.v > 21
  }
  anda(r, humano) {
    const fatos = [], e = this.e
    if (r < 0 || this.t1 != null) return fatos
    if (this.t == null || r - this.t > 1) this.t = Math.max(0, r - PASSO)
    // quem está muito na frente alivia um pouco, quem ficou pra trás aperta: a corrida continua disputada
    const na = humano ? e.d - humano.d : 0, teto = VMAX * limita(this.n.teto - limita(na / 900, -0.06, this.n.teto === 1 ? 0.03 : 0.1), 0.6, 1.04)
    for (; this.t < r; this.t += PASSO) {
      if (this.t >= this.decide) { this.decideVolante(this.t); this.decide = this.t + 0.03 + Math.random() * 0.05 }
      this.mira += limita(this.quer - this.mira, -PASSO * 7, PASSO * 7)
      const antes = e.v, k = humano && limita(this.t - humano.t, 0, 0.5), rival = humano && { ...humano, x: humano.x + Math.sin(humano.ang) * humano.v * k, z: humano.z + Math.cos(humano.ang) * humano.v * k, d: humano.d + humano.v * k }
      for (const q of passoKart(this.p, e, { dirige: this.mira, deriva: !!this.deriva, freia: this.freia }, PASSO, this.t, rival, this.manchas)) {
        if (q === 'muro') this.batidas++
        if (q === 'caixa' && !e.item && !this.abre) this.abre = this.t + 0.85
        if (q === 'ruim') sofre(e, ['furado', 'troca', 'tinta'][Math.floor(Math.random() * 3)])
      }
      if (!e.turbo && e.v > teto && e.v > antes) e.v = Math.max(teto, antes - 13 * PASSO)
      if (this.abre && this.t > this.abre) { this.abre = 0; e.item = ['turbo', 'oleo', 'raio', 'tinta', 'escudo'][Math.floor(Math.random() * 5)]; this.usa = this.t + this.n.item * (0.5 + Math.random()) }
      if (e.item && this.t > this.usa) {
        const it = e.item, frente = humano && humano.d > e.d
        // o óleo só serve pra quem está na frente, e o raio pra quem está atrás
        if ((it === 'oleo' && frente) || (it === 'raio' && !frente)) this.usa = this.t + 1.5
        else {
          e.item = null
          if (it === 'escudo') e.escudo = true
          else if (it === 'turbo') e.turbo = 1.5
          else if (it === 'oleo') { const o = atrasDe(e); this.manchas.push({ ...o, t: this.t + 0.8 }); fatos.push({ at: 'oleo', ...o }) } else fatos.push({ at: it })
        }
      }
      const p = Math.floor((e.d / this.p.total) * 24) / 24
      if (e.d >= this.p.total) { this.t1 = Math.round(this.t * 1000); fatos.push({ p: 1000, t: this.t1 }); break }
      if (Math.round(p * 1000) > this.salvo) { this.salvo = Math.round(p * 1000); fatos.push({ p: this.salvo }) }
    }
    return fatos
  }
  leva(at, m) { if (at === 'oleo') this.manchas.push({ x: m.x, z: m.z, t: 0 }); else sofre(this.e, at) }
  onde(r) { return recado(this.e, this.mira, r) }
}
