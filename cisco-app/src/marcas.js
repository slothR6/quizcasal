// Selinhos do atalho de transmitir: um quadradinho com a cor e a inicial de cada serviço ou jogo.
// Desenhos simples nossos, só para reconhecer de relance (não são os logotipos oficiais).
import { esc } from './util.js'

const MARCAS = {
  YouTube: ['#ff0033', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 7.8v8.4L17 12Z" fill="#fff"/></svg>'],
  Netflix: ['#141414', '<b style="color:#e50914">N</b>'],
  'Disney+': ['#0b2a6f', '<b>D+</b>'],
  'Prime Video': ['#1a98ff', '<b>P</b>'],
  Max: ['#0026e0', '<b>max</b>'],
  Globoplay: ['#ff4e1c', '<b>g</b>'],
  Crunchyroll: ['#f47521', '<b>CR</b>'],
  Twitch: ['#9146ff', '<b>T</b>'],
  Valorant: ['#ff4655', '<b>V</b>'],
  'League of Legends': ['#0a1428', '<b style="color:#c89b3c">LoL</b>'],
  'Counter-Strike 2': ['#de9b35', '<b>CS</b>'],
  Fortnite: ['#4c51f7', '<b>F</b>'],
  Minecraft: ['#5d8c2f', '<b>M</b>'],
  Roblox: ['#222', '<b>R</b>'],
  GTA: ['#1f6b3a', '<b>GTA</b>'],
  'Rocket League': ['#0a5bd8', '<b>RL</b>'],
  Spotify: ['#1ed760', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5c3.8-1.1 7.7-.8 11 1M7.3 12.6c3-.8 6-.5 8.6.9M8 15.5c2.4-.6 4.6-.4 6.6.7" stroke="#000" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>'],
}

export function marca(nome) {
  const [cor, miolo] = MARCAS[nome] ?? ['var(--campo)', `<b>${esc((nome.match(/\p{L}|\d/u)?.[0] ?? '?').toUpperCase())}</b>`]
  return `<span class="marca" style="--m:${cor}">${miolo}</span>`
}
