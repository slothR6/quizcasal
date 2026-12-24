// Ponte com o Windows (Tauri). No navegador comum, usado só para desenvolver, vira "não faz nada".
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { register, unregisterAll } from '@tauri-apps/plugin-global-shortcut'
import { enable, disable, isEnabled } from '@tauri-apps/plugin-autostart'

export const noApp = isTauri()

export const mostrarAviso = (nome, cor) => noApp && invoke('mostrar_aviso', { nome, cor }).catch(() => {})
export const fecharAviso = () => noApp && invoke('fechar_aviso').catch(() => {})
export const mostrarJanela = () => noApp && invoke('mostrar_janela').catch(() => {})
export const aoResponderAviso = (f) => noApp && listen('resposta-aviso', ({ payload }) => f(payload))

export const abreComWindows = () => (noApp ? isEnabled().catch(() => false) : Promise.resolve(false))
export const setAbreComWindows = (sim) => (noApp ? (sim ? enable() : disable()) : Promise.resolve())

// Atalhos que funcionam com o jogo na frente. Devolve os que o Windows não deixou registrar.
export async function atalhosGlobais(mapa) {
  if (!noApp) return []
  await unregisterAll().catch(() => {})
  const recusados = []
  for (const [tecla, acao] of Object.entries(mapa)) {
    if (!tecla) continue
    await register(tecla, (e) => e.state === 'Pressed' && acao()).catch(() => recusados.push(tecla))
  }
  return recusados
}
