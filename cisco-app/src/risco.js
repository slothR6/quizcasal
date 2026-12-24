// Janela transparente por cima da tela de quem transmite: mostra os riscos dos dois no lugar certo.
// Ela não aparece na transmissão (o Rust pede isso ao Windows), então nada sai desenhado duas vezes.
import './risco.css'
import './ferramentas.css'
import { emit, listen } from '@tauri-apps/api/event'
import { criarLousa, ligarCaneta, criarFerramentas } from './lousa.js'

const canvas = document.getElementById('lousa')
const barra = document.getElementById('ferramentas')
const caixa = () => ({ x: 0, y: 0, w: canvas.clientWidth, h: canvas.clientHeight })
const lousa = criarLousa(canvas, caixa)
const daqui = (m) => {
  lousa.receber(m)
  emit('risco-saiu', m)
}
const sair = () => emit('risco-parar')
const ferramentas = criarFerramentas(barra, { aoLimpar: () => daqui({ limpa: true }), aoSair: sair, aoMudar: (s) => document.body.style.setProperty('--cor', s.cor) })
ligarCaneta(canvas, caixa, { estilo: ferramentas.estilo, enviar: daqui })

await listen('risco-entrou', ({ payload }) => lousa.receber(payload))
await listen('risco-modo', ({ payload }) => {
  barra.hidden = !payload
  document.body.classList.toggle('riscando', payload)
})
addEventListener('resize', lousa.redesenhar)
addEventListener('keydown', (e) => e.key === 'Escape' && sair())
addEventListener('contextmenu', (e) => e.preventDefault())
emit('risco-pronto')
