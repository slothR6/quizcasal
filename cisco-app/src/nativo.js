// Ponte com o Windows (Tauri). No navegador comum, usado só para desenvolver, vira "não faz nada".
import { invoke, isTauri } from '@tauri-apps/api/core'
import { listen, emitTo } from '@tauri-apps/api/event'
import { register, unregisterAll } from '@tauri-apps/plugin-global-shortcut'
import { enable, disable, isEnabled } from '@tauri-apps/plugin-autostart'
import { check } from '@tauri-apps/plugin-updater'
import { openUrl } from '@tauri-apps/plugin-opener'
import { getVersion } from '@tauri-apps/api/app'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { ler } from './util.js'

export const noApp = isTauri()
export const naWeb = import.meta.env.MODE.startsWith('web') // versão do celular e do navegador, ver web.js

export const mostrarAviso = (nome, cor) => noApp && invoke('mostrar_aviso', { nome, cor }).catch(() => {})
export const fecharAviso = () => noApp && invoke('fechar_aviso').catch(() => {})
// Mensagem nova com o programa fora da frente: some sozinha depois de alguns segundos
let some = null
export async function mostrarRecado(nome, cor, texto) {
  if (!noApp || !ler('recados', true)) return
  clearTimeout(some)
  some = setTimeout(fecharRecado, 6000)
  const recado = { nome, cor, texto: texto.slice(0, 140) }
  if (await invoke('mostrar_recado', recado).catch(() => false)) emitTo('recado', 'recado', recado) // já estava aberta
}
export const fecharRecado = () => {
  clearTimeout(some)
  if (some) noApp && invoke('fechar_recado').catch(() => {})
  some = null
}
export const mostrarJanela = () => noApp && invoke('mostrar_janela').catch(() => {})
export const aoResponderAviso = (f) => noApp && listen('resposta-aviso', ({ payload }) => f(payload))

export const abreComWindows = () => (noApp ? isEnabled().catch(() => false) : Promise.resolve(false))
export const setAbreComWindows = (sim) => (noApp ? (sim ? enable() : disable()) : Promise.resolve())

// ---- transmissão de tela. Fora do programa, o teste põe a lista em window.janelasDeTeste.
export const janelasAbertas = () => (noApp ? invoke('janelas_abertas').catch(() => []) : Promise.resolve(window.janelasDeTeste ?? []))
// Responde à janelinha de escolha do WebView2 com o que a pessoa já escolheu no botão. Se não der, a janelinha fica aberta.
export const escolherNoSeletor = (janela) => noApp && invoke('escolher_no_seletor', { janela }).catch(() => false)

// Riscos em cima da tela de quem transmite. onde: rótulo da faixa de vídeo ("window:123:0", "screen:0:0")
export function criarRisco({ aoRiscar, aoParar }) {
  let aberto = null
  let soltar = []
  const largar = () => {
    soltar.forEach((f) => f())
    soltar = []
    aberto = null
  }
  async function abrir(onde) {
    const [, tipo, n] = /^(window|screen):(\d+)/.exec(onde) ?? []
    if (!tipo) return false
    let pronto
    const chegou = new Promise((r) => (pronto = r))
    soltar = await Promise.all([listen('risco-pronto', () => pronto()), listen('risco-saiu', ({ payload }) => aoRiscar(payload)), listen('risco-parar', aoParar), listen('risco-caiu', () => (largar(), aoParar()))])
    if ((await invoke('abrir_risco', tipo === 'window' ? { janela: +n } : { tela: +n })) === false) {
      const este = aberto
      setTimeout(() => aberto === este && largar(), 2000) // com o Valorant aberto não pode; daqui a pouco dá para tentar de novo
      return false
    }
    await Promise.race([chegou, new Promise((r) => setTimeout(r, 6000))])
    return true
  }
  const garantir = (onde) => (aberto ??= noApp ? abrir(onde).catch(() => false) : Promise.resolve(false))
  return {
    // só abre a camada quando alguém risca: sem desenho, nada a mais na memória
    async receber(onde, m) {
      if (await garantir(onde)) emitTo('risco', 'risco-entrou', m)
    },
    async caneta(onde, ativo) {
      if (!ativo && !aberto) return true
      const ok = await garantir(onde)
      if (ok) await invoke('riscar', { ativo })
      return ok
    },
    async fechar() {
      const havia = await aberto
      largar()
      if (havia) invoke('fechar_risco')
    },
  }
}

// Atalhos que funcionam com o jogo na frente (teclas.js). Devolve os que o Windows não deixou registrar.
const VK_MOD = { Ctrl: 0x11, Alt: 0x12, Shift: 0x10 }
let ouvindo = null
export async function atalhosGlobais(mapa) {
  if (!noApp) return []
  await unregisterAll().catch(() => {})
  const recusados = []
  const soltas = []
  for (const { atalho, acao, id } of mapa) {
    if (!atalho) continue
    if (typeof atalho === 'object') soltas.push({ acao: id, vk: atalho.vk, mods: atalho.mods.map((m) => VK_MOD[m]) })
    else await register(atalho, (e) => e.state === 'Pressed' && acao()).catch(() => recusados.push(atalho))
  }
  ouvindo?.()
  // Uma tecla comum também é usada para escrever: dentro do programa, digitando, ela não vale como atalho
  const digitando = () => document.hasFocus() && document.activeElement?.matches('input, textarea, select, [contenteditable]')
  ouvindo = await listen('tecla', ({ payload }) => !digitando() && mapa.find((x) => x.id === payload)?.acao())
  await invoke('vigiar_teclas', { teclas: soltas }).catch(() => {})
  return recusados
}

// Versão nova publicada? Baixar e instalar fecha o programa e abre de novo sozinho.
export const versaoAtual = () => (noApp ? getVersion() : Promise.resolve('de teste'))
export const procurarAtualizacao = () => (noApp ? check() : Promise.resolve(null))

export const aliviarMemoria = (sim) => noApp && invoke('aliviar_memoria', { sim }).catch(() => {})

// No navegador padrão. Só http e https (capabilities/principal.json)
export const abrirSite = (url) => (noApp ? openUrl(url).catch(() => {}) : window.open(url, '_blank', 'noopener'))

// Barra de título própria. O X esconde: quem decide é o main.rs.
export const minimizar = () => getCurrentWindow().minimize()
export const maximizar = () => getCurrentWindow().toggleMaximize()
export const fecharJanela = () => getCurrentWindow().close()
