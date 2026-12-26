// Lado do programa do quadrinho por cima do jogo: abre só na ligação, com outra janela na frente, e manda o que mudou.
import { invoke } from '@tauri-apps/api/core'
import { listen, emitTo } from '@tauri-apps/api/event'
import { ler } from './util.js'
import { noApp } from './nativo.js'

export const MODOS = { sempre: 'Mostrar durante a ligação toda', avisos: 'Só avisar quando eu falar mutado', nao: 'Não mostrar' }
export const CANTOS = { 'cima-esquerda': 'Em cima, à esquerda', 'cima-direita': 'Em cima, à direita', 'baixo-esquerda': 'Embaixo, à esquerda', 'baixo-direita': 'Embaixo, à direita' }
export const modoSobre = () => (MODOS[ler('sobre', 'sempre')] ? ler('sobre', 'sempre') : 'sempre')
export const cantoSobre = () => (CANTOS[ler('sobreCanto', '')] ? ler('sobreCanto', '') : 'cima-esquerda')

export function criarSobre() {
  let aberta = false
  let pronta = false
  let fechada = false
  let estado = null
  let mandado = ''
  let visivel = false
  let soltar = null
  const falha = () => {}

  async function abrir() {
    aberta = true
    soltar ??= listen('sobre-pronto', () => {
      pronta = true
      mandado = ''
      mandar()
    })
    await soltar
    await invoke('abrir_sobre', { canto: cantoSobre() }).catch(falha)
  }
  function mandar() {
    if (!noApp || fechada || !estado) return
    const modo = modoSobre()
    const quero = modo !== 'nao' && !document.hasFocus()
    if (quero && !aberta) abrir()
    if (!pronta) return
    const ver = quero && (modo === 'sempre' || estado.alerta)
    if (ver) {
      const m = JSON.stringify({ ...estado, modo, canto: cantoSobre() })
      if (m !== mandado) emitTo('sobre', 'sobre', JSON.parse((mandado = m)))
    }
    if (ver !== visivel) invoke('ver_sobre', { ver: (visivel = ver) }).catch(falha)
  }
  const foco = () => setTimeout(mandar, 60) // clicar no tocador de música também tira o foco por um instante
  addEventListener('focus', foco)
  addEventListener('blur', foco)
  return {
    aberta: () => visivel,
    mostrar(e) {
      estado = e
      mandar()
    },
    // trocou o modo ou o canto nos ajustes
    mudou() {
      if (aberta) invoke('abrir_sobre', { canto: cantoSobre() }).catch(falha)
      mandado = ''
      mandar()
    },
    fechar() {
      fechada = true
      removeEventListener('focus', foco)
      removeEventListener('blur', foco)
      soltar?.then((f) => f())
      if (aberta) invoke('fechar_sobre').catch(falha)
    },
  }
}
