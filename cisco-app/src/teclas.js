// Atalhos que funcionam com o jogo na frente. Um atalho é um texto ("Ctrl+Alt+M") ou, para qualquer outra tecla
// ou botão do mouse, { nome, vk, mods }: aí quem percebe é o src-tauri/src/teclas.rs, sem tomar a tecla do jogo.
import { ler } from './util.js'

export const PADRAO = { mic: 'Ctrl+Alt+M', som: '', atender: 'Ctrl+Alt+L', musTocar: '', musPular: '', musVoltar: '', musCalar: '' }
// Até a 1.8.3 o padrão era este. Agachar, andar devagar e ir para a direita no jogo dava Ctrl+Shift+D: mutava sozinho
const ANTIGO = { mic: 'Ctrl+Shift+M', som: 'Ctrl+Shift+D', atender: 'Ctrl+Shift+L' }

export function lerAtalhos() {
  const a = { ...PADRAO, ...ler('atalhos', {}) }
  for (const k in PADRAO) if (ANTIGO[k] && a[k] === ANTIGO[k]) a[k] = PADRAO[k]
  return a
}
export const nomeDoAtalho = (a) => (typeof a === 'string' ? a : (a?.nome ?? ''))

const NOMES = {
  ' ': 'Espaço', CapsLock: 'Caps Lock', NumLock: 'Num Lock', ScrollLock: 'Scroll Lock', Tab: 'Tab', Enter: 'Enter', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End',
  PageUp: 'Page Up', PageDown: 'Page Down', ArrowUp: 'Seta para cima', ArrowDown: 'Seta para baixo', ArrowLeft: 'Seta para a esquerda', ArrowRight: 'Seta para a direita', Pause: 'Pause', ContextMenu: 'Menu', Dead: 'Acento',
  MediaPlayPause: 'Tocar/pausar do teclado', MediaTrackNext: 'Próxima do teclado', MediaTrackPrevious: 'Anterior do teclado', AudioVolumeMute: 'Mudo do teclado',
}
const MODS = { Control: ['Ctrl', 0xa2, 0xa3], Shift: ['Shift', 0xa0, 0xa1], Alt: ['Alt', 0xa4, 0xa5] }
const MOUSE = { 1: ['Botão do meio do mouse', 4], 3: ['Botão lateral do mouse (voltar)', 5], 4: ['Botão lateral do mouse (avançar)', 6] }

// Fica de olho no campo até a pessoa apertar algo. mudar(atalho): '' limpa
export function escutarAtalho(campo, mudar) {
  let sozinha = null // Ctrl, Shift ou Alt apertado sem mais nada: só vale quando solta
  campo.onkeydown = (e) => {
    e.preventDefault()
    if (e.key === 'Escape') return campo.blur()
    if (e.repeat) return
    if (MODS[e.key]) return void (sozinha = e.code)
    sozinha = null
    if (e.key === 'Backspace') return mudar('')
    if (!e.keyCode || e.keyCode === 229 || e.key === 'Meta') return
    const mods = [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift'].filter(Boolean)
    const comum = /^(Key[A-Z]|Digit\d|F\d+|Numpad\d)$/.test(e.code)
    if (mods.length && comum) return mudar([...mods, e.code.replace(/^(Key|Digit)/, '')].join('+'))
    const tecla = comum ? e.code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ') : (NOMES[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.code))
    mudar({ nome: [...mods, tecla].join('+'), vk: e.keyCode, mods })
  }
  campo.onkeyup = (e) => {
    if (sozinha !== e.code) return
    sozinha = null
    const [nome, esq, dir] = MODS[e.key] ?? []
    if (nome) mudar({ nome: `${nome} ${e.location === 2 ? 'direito' : 'esquerdo'}`, vk: e.location === 2 ? dir : esq, mods: [] })
  }
  campo.onmousedown = (e) => {
    if (!MOUSE[e.button] || document.activeElement !== campo) return
    e.preventDefault()
    const [nome, vk] = MOUSE[e.button]
    mudar({ nome, vk, mods: [] })
  }
  campo.onmouseup = campo.onauxclick = (e) => e.button && e.preventDefault() // o botão lateral não volta a página
}
