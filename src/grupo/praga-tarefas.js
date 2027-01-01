// As tarefas da estufa: uma janelinha por cima do mapa. Cada uma monta a tela em `el` e chama `pronto()` uma vez.
// Dá pra fechar a qualquer momento, sem perder nada além daquela tentativa.
import { som, nota } from '../som.js'
import { embaralha } from './base.js'

const sorteia = (n) => Math.floor(Math.random() * n)
const toque = (el, fn) => el.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('button'); if (!b || b.disabled) return; ev.preventDefault(); fn(b, ev) })
// quadro a quadro enquanto a janela estiver aberta
const roda = (el, fn) => { let a = performance.now(); const q = () => { if (!el.isConnected) return; const t = performance.now(); if (fn(Math.min(0.1, (t - a) / 1000), t) === false) return; a = t; requestAnimationFrame(q) }; requestAnimationFrame(q) }
const erra = (el) => { som('erro'); navigator.vibrate?.(30); el.classList.remove('treme'); void el.offsetWidth; el.classList.add('treme') }
// segurar o botão (ou a barra de espaço com ele em foco)
function segura(b, muda) {
  const poe = (v) => (ev) => { if (ev.type.startsWith('key') && ev.code !== 'Space' && ev.code !== 'Enter') return; ev.preventDefault(); if (ev.pointerId != null && v) try { b.setPointerCapture(ev.pointerId) } catch {} ; muda(v) }
  b.addEventListener('pointerdown', poe(true)); b.addEventListener('keydown', poe(true))
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'keyup', 'blur']) b.addEventListener(t, poe(false))
}
const FOLHA = '<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M6 34C4 14 16 5 35 5c1 20-9 31-27 27M8 33 25 15"/></svg>'
const CORES4 = ['#c94b3b', '#2f74bd', '#e0a526', '#7a4aa0']
const MARCAS = ['<path d="M20 6 35 33H5z"/>', '<circle cx="20" cy="20" r="14"/>', '<path d="M7 7h26v26H7z"/>', '<path d="M20 3 37 20 20 37 3 20z"/>'] // além da cor, a forma
const marca = (k) => `<svg viewBox="0 0 40 40" aria-hidden="true">${MARCAS[k]}</svg>`

export const FAZER = {
  regar: ['Segure e solte na faixa', (el, pronto) => {
    const alvo = 0.5 + Math.random() * 0.3
    el.innerHTML = `<div class="p-vaso"><i class="nivel"></i><i class="faixa-certa" style="bottom:${alvo * 100}%"></i></div><button class="btn p-acao">Regar</button>`
    const n = el.querySelector('.nivel'), b = el.querySelector('button')
    let v = 0, on = false, fim = false
    segura(b, (s) => { if (fim) return; if (on && !s) { if (v >= alvo && v <= alvo + 0.16) { fim = true; pronto() } else if (v > 0.06) { erra(el); v = 0 } } else if (s && !on) som('agua'); on = s })
    roda(el, (dt) => { if (fim) return false; if (on) { v += dt * 0.55; if (v > 1) { v = 0; on = false; erra(el) } } n.style.height = `${v * 100}%` })
  }],
  semear: ['Toque na ordem, de 1 a 6', (el, pronto) => {
    el.innerHTML = `<div class="p-grade tres">${embaralha([1, 2, 3, 4, 5, 6]).map((n) => `<button class="cova" data-n="${n}">${n}</button>`).join('')}</div>`
    let n = 1
    toque(el, (b) => { if (+b.dataset.n !== n) { n = 1; el.querySelectorAll('button').forEach((x) => { x.disabled = false }); return erra(el) } b.disabled = true; nota(60 + n * 2, 0.15); if (++n > 6) pronto() })
  }],
  canos: ['Gire até a água passar', (el, pronto) => {
    // lados: 0 cima, 1 direita, 2 baixo, 3 esquerda
    const vira = Math.random() < 0.5, base = vira ? { 6: 'r', 7: 'c', 4: 'c', 5: 'c', 2: 'c' } : { 0: 'r', 1: 'c', 4: 'c', 5: 'c', 8: 'c' }, entra = vira ? 6 : 0, sai = vira ? 2 : 8
    const pecas = Array.from({ length: 9 }, (_, k) => ({ t: base[k] || (Math.random() < 0.5 ? 'r' : 'c'), g: sorteia(4) }))
    const bocas = (p) => (p.t === 'r' ? [1, 3] : [1, 2]).map((l) => (l + p.g) % 4)
    const caminho = () => { const ok = new Set(); let k = entra, de = 3; for (;;) { const b = bocas(pecas[k]); if (!b.includes(de) || ok.has(k)) return { ok, chegou: false }; ok.add(k); const vai = b.find((l) => l !== de); if (k === sai && vai === 1) return { ok, chegou: true }; if ((vai === 1 && k % 3 === 2) || (vai === 3 && k % 3 === 0) || (vai === 0 && k < 3) || (vai === 2 && k > 5)) return { ok, chegou: false }; k += [-3, 1, 3, -1][vai]; de = (vai + 2) % 4 } }
    if (caminho().chegou) pecas[entra].g++
    el.innerHTML = `<div class="p-canos ${vira ? 'vira' : ''}"><div class="p-grade tres">${pecas.map((p, k) => `<button data-k="${k}" aria-label="Girar cano"><svg viewBox="0 0 40 40"><path d="${p.t === 'r' ? 'M0 20h40' : 'M40 20Q20 20 20 40'}"/></svg></button>`).join('')}</div></div>`
    const bs = [...el.querySelectorAll('button')]
    const pinta = () => { const { ok, chegou } = caminho(); bs.forEach((b, k) => { b.firstChild.style.transform = `rotate(${pecas[k].g * 90}deg)`; b.classList.toggle('cheio', ok.has(k)) }); return chegou }
    pinta()
    let fim = false
    toque(el, (b) => { if (fim) return; pecas[b.dataset.k].g++; som('toque'); if (pinta()) { fim = true; pronto() } })
  }],
  temperatura: ['Deixe na temperatura certa', (el, pronto) => {
    const alvo = 17 + sorteia(16); let v = alvo > 24 ? 12 : 36, t = 0, fim = false
    el.innerHTML = `<p class="p-graus"><b>${v}°</b><span>Certo: ${alvo}°</span></p><div class="p-par"><button class="btn" data-d="-1" aria-label="Menos">-</button><button class="btn" data-d="1" aria-label="Mais">+</button></div>`
    const b = el.querySelector('b'); let d = 0, seg = 0
    el.querySelectorAll('button').forEach((x) => segura(x, (s) => { if (s && !d) { d = +x.dataset.d; v = Math.max(5, Math.min(42, v + d)); seg = -0.35; som('toque') } else if (!s) d = 0 }))
    roda(el, (dt) => { if (fim) return false; if (d && (seg += dt) > 0.09) { seg = 0; v = Math.max(5, Math.min(42, v + d)) } b.textContent = `${v}°`; b.classList.toggle('certo', v === alvo); t = v === alvo && !d ? t + dt : 0; if (t > 0.5) { fim = true; pronto() } })
  }],
  mistura: ['Copie a receita, na ordem', (el, pronto) => {
    const r = Array.from({ length: 5 }, () => sorteia(4)); let n = 0
    el.innerHTML = `<p class="p-receita">${r.map((k) => `<i style="--c:${CORES4[k]}">${marca(k)}</i>`).join('')}</p><div class="p-grade dois">${[0, 1, 2, 3].map((k) => `<button class="saco" data-k="${k}" style="--c:${CORES4[k]}" aria-label="Saco ${k + 1}">${marca(k)}</button>`).join('')}</div>`
    const is = [...el.querySelectorAll('i')]
    toque(el, (b) => { if (n >= r.length) return; if (+b.dataset.k !== r[n]) { n = 0; is.forEach((x) => x.classList.remove('foi')); return erra(el) } is[n].classList.add('foi'); nota(62 + b.dataset.k * 3, 0.14); if (++n === r.length) pronto() })
  }],
  luzes: ['Olhe e repita', (el, pronto) => {
    const r = Array.from({ length: 4 }, () => sorteia(9)); let n = 0, ve = true
    el.innerHTML = `<div class="p-grade tres">${Array.from({ length: 9 }, (_, k) => `<button class="lampada" data-k="${k}" aria-label="Luz ${k + 1}"></button>`).join('')}</div>`
    const bs = [...el.querySelectorAll('button')], acende = (k) => { bs[k].classList.remove('on'); void bs[k].offsetWidth; bs[k].classList.add('on'); nota(60 + k * 2, 0.22) }
    const mostra = async () => { ve = true; n = 0; await new Promise((r) => setTimeout(r, 450)); for (const k of r) { if (!el.isConnected) return; acende(k); await new Promise((r) => setTimeout(r, 480)) } ve = false }
    mostra()
    toque(el, (b) => { if (ve || n >= r.length) return; const k = +b.dataset.k; if (k !== r[n]) { erra(el); return mostra() } acende(k); if (++n === r.length) pronto() })
  }],
  podar: ['Tire só as folhas secas', (el, pronto) => {
    const l = embaralha([...Array(5).fill(1), ...Array(7).fill(0)]); let falta = 5
    el.innerHTML = `<div class="p-grade quatro">${l.map((s, k) => `<button class="ramo ${s ? 'seca' : ''}" style="--g:${(k * 47) % 60 - 30}deg" aria-label="${s ? 'Folha seca' : 'Folha verde'}">${FOLHA}</button>`).join('')}</div>`
    toque(el, (b) => { if (!b.classList.contains('seca')) return erra(el); b.disabled = true; b.classList.add('caiu'); som('estica'); if (!--falta) pronto() })
  }],
  pulgoes: ['Toque nos pulgões', (el, pronto) => {
    el.innerHTML = `<div class="p-campo">${Array.from({ length: 6 }, () => '<button class="pulgao" aria-label="Pulgão"><svg viewBox="0 0 40 40" aria-hidden="true"><path class="pata" d="M6 12l8 6M4 22h9M7 32l8-6M34 12l-8 6M36 22h-9M33 32l-8-6"/><ellipse cx="20" cy="22" rx="9" ry="12"/><circle cx="20" cy="9" r="5"/></svg></button>').join('')}</div>`
    const bs = [...el.querySelectorAll('button')], p = bs.map(() => ({ x: 0.1 + Math.random() * 0.8, y: 0.1 + Math.random() * 0.8, a: Math.random() * 6.3 })); let falta = 6
    toque(el, (b) => { b.disabled = true; b.classList.add('caiu'); som('peca'); if (!--falta) pronto() })
    roda(el, (dt) => bs.forEach((b, k) => { if (b.disabled) return; const q = p[k]; q.a += (Math.random() - 0.5) * 9 * dt; q.x += Math.cos(q.a) * 0.2 * dt; q.y += Math.sin(q.a) * 0.2 * dt; if (q.x < 0.08 || q.x > 0.92) { q.a = Math.PI - q.a; q.x = Math.max(0.08, Math.min(0.92, q.x)) } if (q.y < 0.08 || q.y > 0.92) { q.a = -q.a; q.y = Math.max(0.08, Math.min(0.92, q.y)) } b.style.left = `${q.x * 100}%`; b.style.top = `${q.y * 100}%`; b.firstChild.style.transform = `rotate(${q.a + Math.PI / 2}rad)` }) && undefined)
  }],
  fios: ['Ligue as cores iguais', (el, pronto) => {
    const dir = embaralha([0, 1, 2, 3]), esq = embaralha([0, 1, 2, 3]); let pego = null, falta = 4
    const col = (l, lado) => `<div>${l.map((k) => `<button class="ponta" data-lado="${lado}" data-k="${k}" style="--c:${CORES4[k]}" aria-label="Fio ${k + 1}">${marca(k)}</button>`).join('')}</div>`
    el.innerHTML = `<div class="p-fios">${col(esq, 0)}<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"></svg>${col(dir, 1)}</div>`
    toque(el, (b) => {
      const k = +b.dataset.k
      if (!pego || pego.dataset.lado === b.dataset.lado) { pego?.classList.remove('on'); pego = b; b.classList.add('on'); return som('toque') }
      pego.classList.remove('on')
      if (+pego.dataset.k !== k) { pego = null; return erra(el) }
      pego.disabled = b.disabled = true; pego = null; som('marca')
      el.querySelector('svg[preserveAspectRatio]').innerHTML += `<path d="M0 ${12.5 + esq.indexOf(k) * 25}C50 ${12.5 + esq.indexOf(k) * 25} 50 ${12.5 + dir.indexOf(k) * 25} 100 ${12.5 + dir.indexOf(k) * 25}" stroke="${CORES4[k]}"/>`
      if (!--falta) pronto()
    })
  }],
  lavar: ['Esfregue a sujeira', (el, pronto) => {
    el.innerHTML = `<div class="p-campo vaso">${Array.from({ length: 6 }, (_, k) => `<i class="mancha" style="left:${18 + (k % 3) * 32 + sorteia(10) - 5}%;top:${28 + Math.floor(k / 3) * 42 + sorteia(14) - 7}%"></i>`).join('')}</div>`
    const campo = el.firstChild, ms = [...el.querySelectorAll('i')].map((i) => ({ i, v: 1 })); let ult = null, fim = false
    const passa = (ev) => { if (fim) return; ev.preventDefault(); if (ult) { const d = Math.hypot(ev.clientX - ult[0], ev.clientY - ult[1]); for (const m of ms) { const r = m.i.getBoundingClientRect(); if (m.v > 0 && Math.hypot(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2) < r.width * 0.75) { m.v -= d / 170; m.i.style.opacity = Math.max(0, m.v); if (m.v <= 0) som('toque') } } } ult = [ev.clientX, ev.clientY]; if (ms.every((m) => m.v <= 0)) { fim = true; pronto() } }
    campo.addEventListener('pointerdown', (ev) => { ult = null; try { campo.setPointerCapture(ev.pointerId) } catch {} passa(ev) }); campo.addEventListener('pointermove', (ev) => (ev.buttons || ev.pointerType === 'touch') && passa(ev))
  }],
  mexer: ['Gire a pá em círculos', (el, pronto) => {
    el.innerHTML = '<div class="p-campo tacho"><i class="pa"></i><b></b></div>'
    const campo = el.firstChild, pa = el.querySelector('.pa'), b = el.querySelector('b'); let ang = null, soma = 0, fim = false; b.textContent = '0%'
    const gira = (ev) => { if (fim) return; ev.preventDefault(); const r = campo.getBoundingClientRect(), a = Math.atan2(ev.clientY - r.top - r.height / 2, ev.clientX - r.left - r.width / 2); if (ang != null) { const d = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))); if (d < 1.2) soma += d } ang = a; pa.style.transform = `rotate(${a}rad)`; const p = Math.min(1, soma / (Math.PI * 9)); b.textContent = `${Math.floor(p * 100)}%`; if (p >= 1) { fim = true; pronto() } }
    campo.addEventListener('pointerdown', (ev) => { ang = null; try { campo.setPointerCapture(ev.pointerId) } catch {} gira(ev) }); campo.addEventListener('pointermove', (ev) => (ev.buttons || ev.pointerType === 'touch') && gira(ev))
  }],
  // consertos
  quadro: ['Ligue todas as chaves', (el, pronto) => {
    const l = Array.from({ length: 5 }, (_, k) => k === 2 || Math.random() < 0.6); let fim = false
    el.innerHTML = `<div class="p-grade cinco">${l.map((d, k) => `<button class="chave ${d ? '' : 'on'}" aria-label="Chave ${k + 1}"><i></i></button>`).join('')}</div>`
    toque(el, (b) => { if (fim || b.classList.contains('on')) return; b.classList.add('on'); som('peca'); if (!el.querySelector('.chave:not(.on)')) { fim = true; pronto() } })
  }],
  valvula: ['Segure até fechar', (el, pronto) => {
    el.innerHTML = '<button class="p-valvula" aria-label="Segurar a válvula"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="38"/><path d="M50 12v76M12 50h76M23 23l54 54M77 23 23 77"/><circle class="meio" cx="50" cy="50" r="11"/></svg></button><div class="p-anda"><i></i></div>'
    const b = el.querySelector('button'), i = el.querySelector('.p-anda i'); let on = false, v = 0
    segura(b, (s) => { if (s && !on) som('estica'); on = s })
    roda(el, (dt) => { v = on ? v + dt / 2 : Math.max(0, v - dt); b.firstChild.style.transform = `rotate(${v * 540}deg)`; i.style.width = `${Math.min(1, v) * 100}%`; if (v >= 1) { pronto(); return false } })
  }],
  saco: ['Segure pra pegar o saco', (el, pronto, nota_) => {
    el.innerHTML = `<p class="p-saco"><svg viewBox="0 0 60 70" aria-hidden="true"><path d="M14 16C4 34 4 54 9 64h42c5-10 5-30-5-48z"/><path d="M14 16c8 5 24 5 32 0L42 6H18z"/></svg></p><button class="btn p-acao">${nota_?.segunda ? 'Despejar' : 'Pegar'}</button><div class="p-anda"><i></i></div>`
    const b = el.querySelector('button'), i = el.querySelector('.p-anda i'); let on = false, v = 0
    segura(b, (s) => { on = s })
    roda(el, (dt) => { v = on ? v + dt / 1.1 : Math.max(0, v - dt * 2); i.style.width = `${Math.min(1, v) * 100}%`; if (v >= 1) { pronto(); return false } })
  }],
}
