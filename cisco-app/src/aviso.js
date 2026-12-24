// Janelinha no canto da tela: "fulano está ligando" enquanto toca, ou uma mensagem que acabou de chegar.
import './aviso.css'
import { emit, listen } from '@tauri-apps/api/event'
import { esc, corOk, letraSobre, svg, logo } from './util.js'

const q = new URLSearchParams(location.search)
const el = document.getElementById('aviso')
const pintar = (c) => {
  const cor = corOk(c, '#ff7a66')
  document.body.style.cssText = `--cor:${cor};--sobre:${letraSobre(cor)}`
}
pintar(q.get('cor'))
if (q.has('texto')) {
  const recado = ({ nome, cor, texto }) => {
    pintar(cor)
    el.innerHTML = `<button id="abrir">${logo}<p><b>${esc(nome)}</b><span>${esc(texto)}</span></p></button>`
    document.getElementById('abrir').onclick = () => emit('resposta-aviso', 'abrir')
  }
  recado(Object.fromEntries(q))
  listen('recado', ({ payload }) => recado(payload))
} else {
  el.innerHTML = `${logo}
  <p><b>${esc(q.get('nome'))}</b><span>está ligando para você</span></p>
  <button id="nao" aria-label="Recusar">${svg('desligar')}</button>
  <button id="sim" aria-label="Atender">${svg('ligar')}</button>`
  document.getElementById('sim').onclick = () => emit('resposta-aviso', 'atender')
  document.getElementById('nao').onclick = () => emit('resposta-aviso', 'recusar')
}

addEventListener('contextmenu', (e) => e.preventDefault())
