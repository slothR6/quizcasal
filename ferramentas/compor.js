// Compõe as músicas de fundo com Web Audio. Não entra no site: o resultado está em public/musica-*.mp3.
// Pra mudar uma música: `npm run dev`, chamar compor('casal') no navegador, gravar o áudio num arquivo e converter pra mp3.
// O arquivo leva 1 s a mais, repetindo o começo, pra src/som.js conseguir emendar sem falha.
const hz = (nota) => 440 * 2 ** ((nota - 69) / 12)

// ------------------------------------------------------------ música
const MUSICAS = {
  // devagar e quente: acordes longos e um piano elétrico espaçado
  casal: { bpm: 70, acordes: [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59], [53, 57, 60, 64], [55, 59, 62, 64], [57, 60, 64, 67], [55, 58, 62, 65]], escala: [72, 74, 76, 79, 81, 84], chance: 0.34, bateria: 0, semente: 11 },
  // um pouco mais solta, com baixo e uma batida leve
  amigos: { bpm: 86, acordes: [[57, 60, 64, 67], [50, 54, 57, 60], [55, 59, 62, 66], [48, 52, 55, 59], [57, 60, 64, 67], [50, 54, 57, 60], [53, 57, 60, 64], [52, 56, 59, 62]], escala: [69, 72, 74, 76, 79, 81], chance: 0.42, bateria: 1, semente: 29 },
}
function sorte(s) { return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646 }

export async function compor(modo, taxa = 32000) {
  const { bpm, acordes, escala, chance, bateria, semente } = MUSICAS[modo]
  const r = sorte(semente), t1 = 60 / bpm, compasso = t1 * 4
  const dura = compasso * acordes.length * 2, rabo = 5
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext
  const o = new Off(2, Math.ceil((dura + rabo) * taxa), taxa)

  const saida = o.createGain()
  saida.connect(o.destination)
  const eco = o.createConvolver(), ecoVol = o.createGain()
  const imp = o.createBuffer(2, taxa * 2.4, taxa)
  for (const c of [0, 1]) { const d = imp.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * (1 - i / d.length) ** 3 }
  eco.buffer = imp
  ecoVol.gain.value = 0.35
  eco.connect(ecoVol).connect(saida)

  const nota = (tipo, n, t, dur, vol, { ataque = 0.01, corte = 0, lado = 0, eco: e = 1, desafina = 0 } = {}) => {
    const osc = o.createOscillator(), g = o.createGain(), p = o.createStereoPanner?.()
    osc.type = tipo; osc.frequency.value = hz(n); osc.detune.value = desafina
    g.gain.setValueAtTime(0.0001, t)
    g.gain.linearRampToValueAtTime(vol, t + ataque)
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
    let fim = osc
    if (corte) { const f = o.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; fim = osc.connect(f) }
    fim = fim.connect(g)
    if (p) { p.pan.value = lado; fim = fim.connect(p) }
    fim.connect(saida)
    if (e) fim.connect(eco)
    osc.start(t); osc.stop(t + dur + 0.05)
  }
  const piano = (n, t, vol, lado) => { nota('sine', n, t, 2.2, vol, { lado }); nota('sine', n + 12, t, 0.7, vol * 0.25, { lado }); nota('triangle', n, t, 1.1, vol * 0.2, { lado, corte: 1800 }) }
  const chiado = (t, vol, dur, agudo) => {
    const b = o.createBuffer(1, taxa * dur, taxa), d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * (1 - i / d.length) ** 4
    const f = o.createBiquadFilter(), g = o.createGain(), s = o.createBufferSource()
    f.type = agudo ? 'highpass' : 'bandpass'; f.frequency.value = agudo ? 7000 : 1700; g.gain.value = vol; s.buffer = b
    s.connect(f).connect(g).connect(saida); s.start(t)
  }

  let ultima = 2
  for (let c = 0; c < acordes.length * 2; c++) {
    const t = c * compasso, ac = acordes[c % acordes.length]
    ac.forEach((n, k) => { for (const d of [-6, 6]) nota('triangle', n, t, compasso * 1.25, 0.028, { ataque: compasso * 0.3, corte: 850, lado: (k - 1.5) * 0.25, desafina: d }) })
    nota('sine', ac[0] - 12, t, compasso * 0.9, 0.13, { ataque: 0.03, eco: 0 })
    if (bateria) nota('sine', ac[0] - 12, t + t1 * 2.5, t1 * 1.2, 0.1, { ataque: 0.02, eco: 0 })
    // o acorde entra dedilhado
    ac.forEach((n, k) => piano(n + 12, t + k * (bateria ? t1 / 2 : t1 * 0.12) + r() * 0.012, 0.05, (k - 1.5) * 0.3))
    // melodia: anda pela escala, com bastante espaço
    for (let m = 2; m < 8; m++) {
      if (r() > chance) continue
      ultima = Math.max(0, Math.min(escala.length - 1, ultima + Math.floor(r() * 5) - 2))
      piano(escala[ultima], t + m * (t1 / 2) + (m % 2 ? t1 * 0.06 : 0) + r() * 0.015, 0.045 + r() * 0.025, r() * 0.6 - 0.3)
    }
    if (bateria) for (let b = 0; b < 4; b++) {
      if (b % 2 === 0) { const k = o.createOscillator(), g = o.createGain(), q = t + b * t1; k.frequency.setValueAtTime(105, q); k.frequency.exponentialRampToValueAtTime(45, q + 0.12); g.gain.setValueAtTime(0.16, q); g.gain.exponentialRampToValueAtTime(0.0001, q + 0.22); k.connect(g).connect(saida); k.start(q); k.stop(q + 0.25) }
      else chiado(t + b * t1, 0.05, 0.16, false)
      chiado(t + b * t1 + t1 * 0.56, 0.022, 0.06, true)
    }
  }

  // o que sobra no fim (eco, notas longas) entra por cima do começo: a emenda não aparece
  const cru = await o.startRendering()
  const n = Math.round(dura * taxa), pronto = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: taxa })
  let pico = 0
  for (const c of [0, 1]) {
    const de = cru.getChannelData(c), para = pronto.getChannelData(c)
    para.set(de.subarray(0, n))
    for (let i = n; i < de.length; i++) para[i - n] += de[i]
    for (const v of para) pico = Math.max(pico, Math.abs(v))
  }
  for (const c of [0, 1]) { const d = pronto.getChannelData(c); for (let i = 0; i < n; i++) d[i] *= 0.8 / pico }
  return pronto
}

