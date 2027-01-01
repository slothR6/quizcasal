// Dardos, Arco e Subida com a turma toda ao mesmo tempo: cada um no próprio alvo, ou todos na mesma torre.
import { cena, valorDardo, valorFlecha, POR_VEZ, VISITAS, FLECHAS } from '../mira.js'
import { Subida } from '../subida.js'
import { LARGADA, disco, mistura, limita, caminho } from '../aovivo.js'
import { BOLA } from '../subida-mapa.js'
import { aviso, avisar } from '../hud.js'
import { porOrdem, cor, linhas, seg, plural } from './base.js'

// ------------------------------------------------------------ Dardos e Arco
const pontaria = (tipo) => {
  const valor = tipo === 'dardos' ? valorDardo : valorFlecha, TOTAL = tipo === 'dardos' ? POR_VEZ * VISITAS : FLECHAS
  const soma = (r, ate = 99) => (r?.m || []).slice(0, ate).reduce((s, p) => s + valor(p).v, 0)
  return {
    dur: 150, cheio: 'cena', pausa: 3200,
    html: () => `<section class="tela mesa m-${tipo}"><div class="folha"><div class="cena"><canvas></canvas></div></div>${aviso}</section>`,
    depois(c) { c.rasc.viu = false; c.rasc.disse = '' },
    pinta(c, main) {
      const el = main.querySelector('.cena'), m = c.minha?.m || [], r = c.rasc
      if (!el) return
      const t = { vez: c.eu, total: m.length, fim: m.length >= TOTAL, feitos: { [c.eu]: m.length }, pontos: { [c.eu]: soma(c.minha) }, lances: m.map((p, n) => ({ j: c.eu, p, n, ...valor(p) })) }, tela = cena(el, tipo)
      tela.recebe({ ...c.f, ventos: c.f.ventos }, t, r.viu, { eu: c.eu, visuais: { [c.eu]: c.visual(c.eu) }, jogar(p) { const a = c.de(c.i).minha?.m || []; if (a.length >= TOTAL) return false; c.gravar({ m: [...a, p] }) } })
      r.viu = true; r.caiu = tela.lances.length // quantos já bateram no alvo: o placar não pode contar antes
      const falta = c.quem.filter((j) => j !== c.eu && c.jog.includes(j) && (c.resp[j]?.m?.length || 0) < TOTAL).length
      const fim = t.fim && r.caiu >= TOTAL && performance.now() > tela.ate, diz = fim ? `<b>${plural(t.pontos[c.eu], 'ponto', 'pontos')}</b>${falta ? `<span>${falta === 1 ? 'Falta 1 pessoa' : `Faltam ${falta} pessoas`}</span>` : ''}` : tipo === 'dardos' && r.caiu < TOTAL ? `<span>${TOTAL - r.caiu === 1 ? 'Último dardo' : `${TOTAL - r.caiu} dardos`}</span>` : tipo === 'arco' ? `<span>Flecha ${Math.min(TOTAL, r.caiu + 1)} de ${TOTAL}</span>` : ''
      if (diz !== r.disse) { r.disse = diz; avisar(diz, fim ? 'meu' : 'conta') }
    },
    completo: (c, j) => (c.resp[j]?.m?.length || 0) >= TOTAL,
    aoVivo: (c) => Object.fromEntries(c.jog.map((j) => [j, (c.st.pts[j] || 0) + soma(c.resp[j], j === c.eu ? c.rasc.caiu : 99)])),
    pontos: (f, i, st) => Object.fromEntries(st.jog.map((j) => [j, soma(st.resp[i]?.[j])])),
  }
}

// ------------------------------------------------------------ Subida
const cenas_ = new WeakMap()
let aberta = null
class SubidaGrupo extends Subida {
  comeca(p) { super.comeca(p); this.rivais = new Map() }
  terminou() { return !!this.acabouTudo }
  fimDoGrupo() {}
  corDe(j) { return cor(j) }
  chegou(m) {
    if (m.at === 'tinta') { if (m.alvo === this.eu) this.suja('Tinta na tela!'); return }
    if (m.y == null) return
    const l = this.rivais.get(m.j) || []; l.push(m); if (l.length > 8) l.shift(); this.rivais.set(m.j, l)
  }
  // com mais gente cada aviso demora mais pra vir, então o desenho fica um pouco mais atrás no tempo
  posDe(j) {
    const l = this.rivais.get(j), t = this.relogio - this.ritmo / 1000 - 0.16
    if (!l?.length || this.a?.[j]?.t != null) return { y: ((this.a?.[j]?.p || 0) / 1000) * this.mapa.topo + BOLA, c: 0 }
    let n = l.length - 1; while (n > 0 && l[n].t > t) n--
    const a = l[n], b = l[n + 1]
    return b ? { ...a, y: mistura(a.y, b.y, limita((t - a.t) / (b.t - a.t || 1), 0, 1)) } : { ...a, y: Math.max(BOLA, a.y + a.v * limita(t - a.t, 0, 0.12)) }
  }
  desenhaRivais(t) {
    const g = this.g, { W, H, u } = this, acima = [], abaixo = []
    this.lugares = this.outros.map((j) => ({ j, d: this.posDe(j) })).sort((a, b) => a.d.y - b.d.y)
    this.lugares.forEach(({ j, d }, n) => {
      const y = this.tela(d.y), x = W / 2 + ((n % 3) - 1) * BOLA * u * 1.5
      if (y < -30) return acima.push(j)
      if (y > H + 30) return abaixo.push(j)
      this.personagem(x, y, d.c || 0, j, d.v || 0, t, d.m ? 0.12 : 0.42); this.etiqueta(this.nomeDe(j), W / 2 + (n % 2 ? -1 : 1) * (BOLA * u * 2.6 + 34), y, cor(j), 0.75)
    })
    // quem está fora da tela vira bolinha na beirada
    const fila = (l, y, cima) => l.forEach((j, n) => { const x = W / 2 + (n - (l.length - 1) / 2) * 26; disco(g, x, y, 9, cor(j)); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = cor(j); caminho(g, cima ? [x - 5, y - 11, x + 5, y - 11, x, y - 17] : [x - 5, y + 11, x + 5, y + 11, x, y + 17]); g.fill() })
    fila(acima, this.margem.topo + 24, true); fila(abaixo, H - 26 - this.margem.base, false)
    return { y: 0 }
  }
  bolinhas(x, em) { const g = this.g; for (const { j, d } of this.lugares || []) { disco(g, x, em(d.y), 6, cor(j)); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke() } }
}
addEventListener('keydown', (ev) => { if (aberta?.cv.isConnected && !ev.target.closest?.('input, textarea, dialog') && aberta.tecla(ev.code, true, ev.repeat)) ev.preventDefault() })
const ESPERA = 30 // segundos pros outros depois que o primeiro chega
const chegadas = (jog, a) => jog.filter((j) => a[j]?.t != null).sort((x, y) => a[x].t - a[y].t)
const fecha = (c) => { const o = chegadas(c.jog, c.resp)[0]; return o == null ? null : LARGADA + c.resp[o].t / 1000 + ESPERA }
const altura = (r) => (r?.t != null ? 1e9 - r.t : r?.p || 0)
const subida = {
  dur: 190, cheio: 'cena', pausa: 2600, fixaLargada: true,
  html: () => `<section class="tela mesa m-subida"><div class="folha"><div class="cena"><canvas></canvas></div></div>${aviso}</section>`,
  pinta(c, main) {
    const el = main.querySelector('.cena'), r = c.rasc
    if (!el) return
    let s = cenas_.get(el); if (!s) cenas_.set(el, (s = new SubidaGrupo(el)))
    aberta = s; s.ritmo = c.ritmo; s.outros = c.jog.filter((j) => j !== c.eu && !c.ausente(j)); s.nomeDe = (j) => c.st.membros[j]?.nome || ''
    if (import.meta.env.MODE === 'teste') window.__cena = s
    s.acabouTudo = subida.acabou(c)
    s.recebe(c.f, c.i, c.resp, {
      eu: c.eu, outro: -1, nomes: ['', ''], visuais: Object.fromEntries(c.jog.map((j) => [j, c.visual(j)])), passou: c.passou, parado: false, gravar: (v) => c.gravar(v),
      // a tinta vai em quem está na frente (fora você)
      enviar(m) { if (m.at === 'tinta') { const alvo = s.lugares?.at(-1)?.j; if (alvo == null) return; m.alvo = alvo; s.nomes = ['', s.nomeDe(alvo)] } c.transmitir('corrida', m) },
    })
    const o = chegadas(c.jog, c.resp), minha = c.minha?.t, ate = fecha(c), falta = ate == null ? null : Math.max(0, Math.ceil(ate - c.passou))
    for (const j of o) if (j !== c.eu && !(r.vi ||= new Set()).has(j)) { r.vi.add(j); s.grita(`${s.nomeDe(j)} chegou!`, false, 1500) }
    const diz = minha != null ? `<b>${o.indexOf(c.eu) + 1}º lugar</b><span>${s.acabouTudo ? '' : `Esperando ${falta}`}</span>` : falta != null && falta <= ESPERA ? `<b>${falta}</b><span>pra chegar</span>` : ''
    if (diz !== r.disse) { r.disse = diz; avisar(diz, minha != null ? 'meu' : 'dele conta') }
  },
  chegou(c, ev, m) { if (ev === 'corrida' && m.i === c.i && m.j !== c.eu && aberta?.cv.isConnected && aberta.rivais) aberta.chegou(m) },
  completo: (c, j) => c.resp[j]?.t != null,
  acabou(c) { const ate = fecha(c), l = c.quem.filter((j) => c.jog.includes(j)); return (l.length > 0 && l.every((j) => c.resp[j]?.t != null)) || (ate != null && c.passou > ate) },
  pontos(f, i, st) { const a = st.resp[i] || {}, l = st.jog.filter((j) => altura(a[j]) > 0).sort((x, y) => altura(a[y]) - altura(a[x])); return { ...Object.fromEntries(st.jog.map((j) => [j, 0])), ...porOrdem(l, (j) => altura(a[j])) } },
  revela(c) {
    const p = subida.pontos(c.f, c.i, c.st), l = [...c.jog].sort((a, b) => altura(c.resp[b]) - altura(c.resp[a])), um = c.resp[l[0]]
    return `<h1 class="pergunta menor">${um?.t != null ? `<em style="color:${cor(l[0])}">${c.nome(l[0])}</em> chegou primeiro no topo.` : 'Ninguém chegou no topo.'}</h1>${linhas(c, l.map((j) => ({ j, pts: p[j], texto: c.resp[j]?.t != null ? seg(c.resp[j].t) : `${Math.round((c.resp[j]?.p || 0) / 10)}% do caminho` })))}`
  },
}
export const cenas = { dardos: pontaria('dardos'), arco: pontaria('arco'), subida }
