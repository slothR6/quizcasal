// Junta os dois filtros de ruído. Entrada 0: RNNoise (voz quase intacta, mas deixa chiado). Entrada 1: GTCRN (tira
// tudo, mas abafa a voz e corta acima de 8 kHz). Quem se ouve é o RNNoise; o GTCRN só diz quando há voz: sem voz, fecha.
const ATRASO = 540 // o GTCRN chega 11 ms depois do RNNoise
const CORTE = 2200 // graves e agudos abrem e fecham separados

const passa = (agudo) => {
  const w = (2 * Math.PI * CORTE) / sampleRate
  const c = Math.cos(w)
  const a0 = 1 + Math.sin(w)
  const b1 = agudo ? -(1 + c) : 1 - c
  return { b0: Math.abs(b1) / 2 / a0, b1: b1 / a0, a1: (-2 * c) / a0, a2: (1 - Math.sin(w)) / a0, x1: 0, x2: 0, y1: 0, y2: 0 }
}
const filtrar = (s, x) => {
  const y = s.b0 * (x + s.x2) + s.b1 * s.x1 - s.a1 * s.y1 - s.a2 * s.y2
  s.x2 = s.x1
  s.x1 = x
  s.y2 = s.y1
  s.y1 = y
  return y
}

class Juntar extends AudioWorkletProcessor {
  constructor() {
    super()
    this.espera = new Float32Array(1024)
    this.i = 0
    this.faixas = [false, true].map((agudo) => ({ sinal: agudo ? -1 : 1, voz: passa(agudo), guia: passa(agudo), eVoz: 1e-9, eGuia: 1e-9, ganho: 0 }))
    this.chiado = 0 // o que sobra do ruído quando ninguém fala
    this.mistura = 0 // com microfone muito chiado, um pouco do GTCRN entra também durante a fala
    this.port.onmessage = () => (this.fim = true)
  }
  process([[voz], [guia]], [[sai]]) {
    for (let n = 0; n < sai.length; n++) {
      this.espera[this.i] = voz ? voz[n] : 0
      const v = this.espera[(this.i - ATRASO) & 1023]
      this.i = (this.i + 1) & 1023
      let soma = 0
      for (const f of this.faixas) {
        const a = filtrar(f.voz, v)
        const b = filtrar(f.guia, guia ? guia[n] : 0)
        f.eVoz += 0.004 * (a * a - f.eVoz)
        f.eGuia += 0.004 * (b * b - f.eGuia)
        const alvo = Math.min(1, (1.6 * f.eGuia) / (f.eVoz + 1e-8)) ** 0.75
        f.ganho += (alvo > f.ganho ? 0.02 : 0.0006) * (alvo - f.ganho) // abre em 1 ms, fecha em 35
        soma += f.sinal * (a + (b - a) * this.mistura) * f.ganho
      }
      sai[n] = soma
    }
    const agudos = this.faixas[1]
    if (agudos.ganho < 0.2 && agudos.eVoz > 1e-9) this.chiado += 0.025 * (agudos.eVoz - this.chiado)
    this.mistura = Math.min(0.8, Math.max(0, Math.sqrt(this.chiado) * 120 - 0.1))
    return !this.fim
  }
}
registerProcessor('juntar', Juntar)
