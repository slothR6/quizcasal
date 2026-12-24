// Sinalização do Cisco Voice: só serve para os dois navegadores se acharem.
// Depois que a call conecta, voz e tela vão direto de um PC para o outro (P2P),
// sem passar por servidor nenhum.
// - Supabase Realtime (broadcast + presence) quando as variáveis de ambiente existem
// - BroadcastChannel (duas abas do mesmo navegador) para testar sem configurar nada
import { createClient } from '@supabase/supabase-js'

const env = import.meta.env
const URL = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const modoLocal = !URL || !KEY

// onPresenca(lista de { id, nome, desde }) e onMsg(payload) — payload sempre tem { de, para }
export function conectarSinal(sala, eu, { onPresenca, onMsg, onStatus }) {
  return modoLocal ? sinalLocal(sala, eu, onPresenca, onMsg, onStatus) : sinalSupabase(sala, eu, onPresenca, onMsg, onStatus)
}

function sinalSupabase(sala, eu, onPresenca, onMsg, onStatus) {
  const sb = createClient(URL, KEY)
  const canal = sb.channel('cisco-' + sala, {
    config: { broadcast: { self: false }, presence: { key: eu.id } },
  })
  const lista = () =>
    Object.entries(canal.presenceState()).map(([id, metas]) => ({ id, nome: metas[0]?.nome, desde: metas[0]?.desde }))

  canal
    .on('presence', { event: 'sync' }, () => onPresenca(lista()))
    .on('broadcast', { event: 'sinal' }, ({ payload }) => {
      if (payload?.para === eu.id) onMsg(payload)
    })
    .subscribe(async (status) => {
      onStatus?.(status)
      if (status === 'SUBSCRIBED') await canal.track({ nome: eu.nome, desde: eu.desde })
    })

  return {
    enviar: (payload) => canal.send({ type: 'broadcast', event: 'sinal', payload: { ...payload, de: eu.id } }),
    sair: () => {
      canal.untrack()
      sb.removeChannel(canal)
    },
  }
}

function sinalLocal(sala, eu, onPresenca, onMsg, onStatus) {
  const bc = new BroadcastChannel('cisco-' + sala)
  const vistos = new Map() // id -> { id, nome, desde, visto }
  vistos.set(eu.id, { ...eu, visto: Infinity })
  let ultimo = ''
  const avisar = () => {
    const agora = Date.now()
    for (const [id, p] of vistos) if (agora - p.visto > 3500) vistos.delete(id)
    const lista = [...vistos.values()].map(({ id, nome, desde }) => ({ id, nome, desde }))
    const chave = lista.map((p) => p.id).sort().join()
    if (chave !== ultimo) {
      ultimo = chave
      onPresenca(lista)
    }
  }
  const oi = () => bc.postMessage({ tipo: 'oi', id: eu.id, nome: eu.nome, desde: eu.desde })
  bc.onmessage = ({ data }) => {
    if (data.tipo === 'oi') {
      const novo = !vistos.has(data.id)
      vistos.set(data.id, { id: data.id, nome: data.nome, desde: data.desde, visto: Date.now() })
      if (novo) oi()
      avisar()
    } else if (data.tipo === 'tchau') {
      vistos.delete(data.id)
      avisar()
    } else if (data.tipo === 'sinal' && data.payload.para === eu.id) onMsg(data.payload)
  }
  const timer = setInterval(() => (oi(), avisar()), 1000)
  setTimeout(() => (onStatus?.('SUBSCRIBED'), oi(), avisar()), 0)
  const sair = () => {
    clearInterval(timer)
    bc.postMessage({ tipo: 'tchau', id: eu.id })
    bc.close()
  }
  addEventListener('pagehide', sair)
  return {
    enviar: (payload) => bc.postMessage({ tipo: 'sinal', payload: { ...payload, de: eu.id } }),
    sair,
  }
}
