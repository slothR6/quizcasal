// Sinalização de uma call: só serve para os dois aplicativos se acharem.
// Depois que conecta, voz e tela vão direto de um PC para o outro (P2P).
import { sb } from './nuvem.js'

export function conectarSinal(idCall, eu, { onPresenca, onMsg, onStatus }) {
  let canal = null
  let morto = false
  sb.realtime.setAuth().then(() => {
    if (morto) return
    canal = sb.channel('cv-call-' + idCall, { config: { private: true, broadcast: { self: false }, presence: { key: eu.id } } })
    canal
      .on('presence', { event: 'sync' }, () =>
        onPresenca(Object.entries(canal.presenceState()).map(([id, m]) => ({ id, desde: m[0]?.desde }))),
      )
      .on('broadcast', { event: 'sinal' }, ({ payload }) => {
        if (payload?.para === eu.id) onMsg(payload)
      })
      .subscribe((status) => {
        if (morto) return
        onStatus?.(status)
        if (status === 'SUBSCRIBED') canal.track({ desde: eu.desde })
      })
  })
  return {
    enviar: (payload) => canal?.send({ type: 'broadcast', event: 'sinal', payload: { ...payload, de: eu.id } }),
    sair() {
      morto = true
      if (canal) sb.removeChannel(canal)
    },
  }
}
