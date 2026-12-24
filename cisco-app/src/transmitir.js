// Transmissão rápida: reconhece o que está aberto no computador e oferece um botão para cada coisa.
import { $, esc, svg } from './util.js'
import { janelasAbertas } from './nativo.js'

const NAVEGADOR = / [-–—] (?:Google Chrome|(?:[^-–—]* [-–—] )?Microsoft[\u200b\s]*Edge|Mozilla Firefox|Opera(?: GX)?|Brave|Vivaldi)$/
// O que costuma ser transmitido, na ordem em que aparece
const CONHECIDOS = [
  ['Netflix', /netflix/i],
  ['Valorant', /^valorant\s*$/i],
  ['Disney+', /disney\+/i],
  ['Prime Video', /prime video/i],
  ['Max', /\b(HBO )?Max\b(?= [-–—|]|$)/],
  ['Globoplay', /globoplay/i],
  ['Crunchyroll', /crunchyroll/i],
  ['Twitch', /twitch/i],
  ['YouTube', /youtube/i],
  ['League of Legends', /^league of legends/i],
  ['Counter-Strike 2', /^counter-strike/i],
  ['Fortnite', /^fortnite\s*$/i],
  ['Minecraft', /^minecraft/i],
  ['Roblox', /^roblox/i],
  ['GTA', /^(grand theft auto|fivem)/i],
  ['Rocket League', /^rocket league/i],
  ['Spotify', /^spotify/i],
]
const limpo = (t) => t.replace(NAVEGADOR, '').trim() || t

// [{ id, titulo, nome, conhecido }] com os conhecidos primeiro
export function reconhecer(janelas) {
  const vistos = new Set()
  return janelas
    .map((j) => {
      const i = CONHECIDOS.findIndex(([, r]) => r.test(limpo(j.titulo)))
      return { ...j, i: i < 0 ? 99 : i, conhecido: i >= 0 && !vistos.has(i) && !!vistos.add(i), nome: i < 0 ? limpo(j.titulo) : CONHECIDOS[i][0] }
    })
    .sort((a, b) => a.i - b.i)
}

// A janela de escolha. escolher(janela) ou escolher(null) para a lista completa do Windows
export async function menuDeTransmissao(botao, escolher) {
  $('.o-que', document)?.remove()
  const lista = reconhecer(await janelasAbertas())
  if (!lista.length) return escolher(null)
  const m = document.createElement('div')
  m.className = 'menu o-que'
  m.popover = 'auto'
  const linha = (j) => `<button data-id="${j.id}">${svg(j.i < 99 ? 'tela' : 'pc')}<span class="txt"><b>${esc(j.nome)}</b>${j.i < 99 && limpo(j.titulo).trim().toLowerCase() !== j.nome.toLowerCase() ? `<small>${esc(limpo(j.titulo))}</small>` : ''}</span></button>`
  m.innerHTML = `<h3>Transmitir</h3><div class="abertas">${lista.map(linha).join('')}</div><hr><button data-lista>${svg('cheia')}Tela inteira ou outra janela</button>`
  document.body.append(m)
  m.showPopover()
  const b = botao.getBoundingClientRect()
  m.style.left = Math.max(8, Math.min(b.left, innerWidth - m.offsetWidth - 8)) + 'px'
  m.style.top = Math.max(8, b.top - m.offsetHeight - 10) + 'px'
  m.style.transformOrigin = '20% 100%'
  m.onclick = (e) => {
    const x = e.target.closest('button')
    if (!x) return
    m.hidePopover()
    escolher(lista.find((j) => String(j.id) === x.dataset.id) ?? null)
  }
  m.ontoggle = (t) => t.newState === 'closed' && setTimeout(() => m.remove(), 240)
}
