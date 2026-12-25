// Sinal de mentira (prévias): a outra pessoa aparece na sala, mas a voz não conecta
export function conectarSinal(canal, eu, contas, { onPresenca, onStatus }) {
  setTimeout(() => { onStatus?.('SUBSCRIBED'); onPresenca?.([{ id: eu.id, desde: eu.desde }]) }, 50)
  return { enviar() {}, sair() {} }
}
