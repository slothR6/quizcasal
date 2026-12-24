// Janelinha de "fulano está ligando" no canto da tela. Existe só enquanto toca.
import './aviso.css'
import { emit } from '@tauri-apps/api/event'
import { esc, corOk, letraSobre, svg, logo } from './util.js'

const q = new URLSearchParams(location.search)
const cor = corOk(q.get('cor'), '#ff7a66')
document.body.style.cssText = `--cor:${cor};--sobre:${letraSobre(cor)}`
document.getElementById('aviso').innerHTML = `${logo}
  <p><b>${esc(q.get('nome'))}</b><span>está ligando para você</span></p>
  <button id="nao" aria-label="Recusar">${svg('desligar')}</button>
  <button id="sim" aria-label="Atender">${svg('ligar')}</button>`
document.getElementById('sim').onclick = () => emit('resposta-aviso', 'atender')
document.getElementById('nao').onclick = () => emit('resposta-aviso', 'recusar')

addEventListener('contextmenu', (e) => e.preventDefault())
