// Quem está na sala agora.
// - Sair pelo menu grava uma linha no banco: o aviso chega mesmo que o outro só abra o jogo depois.
// - Trocar de app, fechar a página ou perder a internet não grava nada: cada celular manda um sinal a cada
//   poucos segundos, direto pro outro, e a falta dele vira aviso.
const RITMO = 4000
const SILENCIO = 14000 // sem sinal por esse tempo, avisa
const CARENCIA = 2500 // olhar uma notificação por um instante não conta

export function criarPresenca({ canal, eu }) {
  let visto = 0, foraDesde = 0, ultimo = Date.now()

  const avisar = () => canal()?.transmitir('vivo', { j: eu(), fora: document.visibilityState === 'hidden' })
  setInterval(() => {
    // o relógio parou (celular bloqueado): o silêncio foi deste lado, começa a contar de novo
    if (Date.now() - ultimo > RITMO * 2) visto = Date.now()
    ultimo = Date.now()
    avisar()
  }, RITMO)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') visto = Date.now(); avisar() })
  addEventListener('pagehide', () => canal()?.transmitir('vivo', { j: eu(), fora: true }))

  return {
    avisar,
    limpar() { visto = 0; foraDesde = 0 },
    // chegou qualquer coisa do outro
    chegou(fora = false) {
      visto = Date.now()
      foraDesde = fora ? foraDesde || Date.now() : 0
    },
    // null = está aqui; 'fora' = abriu outro app ou fechou a página; 'mudo' = parou de responder
    ausente() {
      const desde = canal()?.desde()
      if (!desde) return null // quem está sem ligação é este celular
      if (foraDesde && Date.now() - foraDesde > CARENCIA) return 'fora'
      return Date.now() - Math.max(visto, desde) > SILENCIO ? 'mudo' : null
    },
  }
}
