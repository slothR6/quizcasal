// Ponte com o Windows (Tauri). No navegador comum, usado só para desenvolver, vira "não faz nada".
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { register, unregisterAll } from '@tauri-apps/plugin-global-shortcut'
import { enable, disable, isEnabled } from '@tauri-apps/plugin-autostart'
import { check } from '@tauri-apps/plugin-updater'
import { openUrl } from '@tauri-apps/plugin-opener'
import { getVersion } from '@tauri-apps/api/app'
import { getCurrentWindow } from '@tauri-apps/api/window'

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

// Versão nova publicada? Baixar e instalar fecha o programa e abre de novo sozinho.
export const versaoAtual = () => (noApp ? getVersion() : Promise.resolve('de teste'))
export const procurarAtualizacao = () => (noApp ? check() : Promise.resolve(null))

// Só abre os endereços liberados em capabilities/principal.json
export const abrirSite = (url) => (noApp ? openUrl(url).catch(() => {}) : window.open(url, '_blank', 'noopener'))

// Barra de título própria. O X esconde: quem decide é o main.rs.
export const minimizar = () => getCurrentWindow().minimize()
export const maximizar = () => getCurrentWindow().toggleMaximize()
export const fecharJanela = () => getCurrentWindow().close()
