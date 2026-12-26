import desenhoLogo from './gato/logo.svg?raw'

// De onde vêm o tocador e as funções da pasta api
export const SITE = import.meta.env.VITE_CISCO_SITE || 'https://quizcasal.vercel.app'

export const $ = (sel, el = document) => el.querySelector(sel)
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)]
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

export const ler = (k, padrao) => {
  try {
    return JSON.parse(localStorage.getItem('cv-' + k)) ?? padrao
  } catch {
    return padrao
  }
}
export const gravar = (k, v) => localStorage.setItem('cv-' + k, JSON.stringify(v))
export const apagarSalvos = (quais) => Object.keys(localStorage).forEach((k) => k.startsWith('cv-') && quais.test(k.slice(3)) && localStorage.removeItem(k))

export const corOk = (c, padrao) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : padrao)
export const entre = (v, min, max, padrao) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(max, Math.max(min, +v)) : padrao)

// 0 (preto) a 1 (branco), como o olho percebe
export function claridade(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
// Letra escura ou clara: a que der mais contraste em cima da cor
export const letraSobre = (hex) => (claridade(hex) > 0.22 ? '#17131a' : '#ffffff')

export function toast(texto, ms = 4500) {
  let el = $('#toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'toast'
    el.setAttribute('role', 'status')
    el.popover = 'manual' // camada de cima: aparece também por cima dos ajustes
    document.body.append(el)
  }
  el.textContent = texto
  if (el.matches(':popover-open')) el.hidePopover()
  el.showPopover()
  clearTimeout(toast.t)
  toast.t = setTimeout(() => el.hidePopover(), ms)
}

const ic = {
  cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  escudo: '<path d="M12 3.5 5 6v5.5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6ZM8.8 12l2.3 2.3 4.3-4.5"/>',
  papo: '<path d="M5 4.5h14A1.5 1.5 0 0 1 20.5 6v9.5a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 5 4.5ZM8 9h8M8 12.5h5"/>',
  responder: '<path d="M9.5 6 4 11.5 9.5 17M4.5 11.5H14a6 6 0 0 1 6 6V19"/>',
  arquivo: '<path d="M6 3.5h8l4.5 4.5v12a.8.8 0 0 1-.8.8H6a.8.8 0 0 1-.8-.8V4.3A.8.8 0 0 1 6 3.5ZM13.5 3.5V8.5h5"/>',
  mandar: '<path d="M4 12 20 4l-5 16-3.5-6.5ZM11.5 13.5 20 4"/>',
  esquerda: '<path d="m14.5 5-7 7 7 7"/>',
  parar: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/>',
  abaixo: '<path d="m5 9.5 7 7 7-7"/>',
  seta: '<path d="m9.5 5 7 7-7 7"/>',
  casa: '<path d="M4 11 12 4l8 7v8.5a1 1 0 0 1-1 1h-4.5V15h-5v5.5H5a1 1 0 0 1-1-1Z"/>',
  caneta: '<path d="M4 20c3 .5 5-.5 5-3 0-1.7-1.3-3-3-3-2.5 0-2 3-2 6ZM9 14.5 18.5 5a2 2 0 0 1 2.8 2.8L11.5 17.3"/>',
  borracha: '<path d="m8 19-4.5-4.5a1.5 1.5 0 0 1 0-2L12 4a1.5 1.5 0 0 1 2 0l6 6a1.5 1.5 0 0 1 0 2L13 19ZM8.5 7.5l8 8M7 19h13"/>',
  fixar: '<path d="M9 4h6l-1 6 3 3.5H7L10 10ZM12 13.5V20"/>',
  troca: '<path d="M4 9h14l-4-4M20 15H6l4 4"/>',
  jogo: '<path d="M7.5 7h9a5 5 0 0 1 4.9 4l.9 4.5a2.6 2.6 0 0 1-4.7 2L16 15H8l-1.6 2.5a2.6 2.6 0 0 1-4.7-2L2.6 11a5 5 0 0 1 4.9-4ZM8 9.5v3M6.5 11h3M15.5 11h.01M18 12.5h.01"/>',
  loja: '<path d="M4.5 10v9.5a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V10M3 8l2-4.5h14L21 8a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM9.5 20.5v-6h5v6"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  paleta: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1.6-2.2-.5-1.5.4-2.8 2-2.8H18a3 3 0 0 0 3-3c0-5.5-4-10-9-10Z"/><path d="M7.5 12h.01M9.5 7.5h.01M14.5 7.5h.01"/>',
  som: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5ZM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  pc: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M9 20.5h6M3 8h18"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
  cortar: '<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M7.5 16 17 4M16.5 16 7 4"/>',
  colar: '<path d="M9 4H6.5A1.5 1.5 0 0 0 5 5.5v14A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-14A1.5 1.5 0 0 0 17.5 4H15"/><rect x="9" y="2.5" width="6" height="4" rx="1"/>',
  tudo: '<path d="M4 7V4h3M17 4h3v3M20 17v3h-3M7 20H4v-3M8 9h8M8 12h8M8 15h5"/>',
  lapis: '<path d="m4 20 1-4L16 5l3 3L8 19Z"/>',
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z"/><circle cx="12" cy="12" r="3"/>',
  sair: '<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M10 8l-4 4 4 4M6 12h9"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4Z"/><circle cx="12" cy="13" r="3.5"/>',
  lixo: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>',
  baixar: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>',
  ruido: '<path d="M4 10v4M8 6v12M12 9v6"/><path d="m17 5 1 2.6L20.6 8.6 18 9.6 17 12.2 16 9.6l-2.6-1L16 7.6Z"/>',
  mic: '<path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3Z"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  micOff: '<path d="M9 9v3a3 3 0 0 0 5.1 2.1M15 9.3V6a3 3 0 0 0-5.7-1.3"/><path d="M5 11a7 7 0 0 0 11.6 5.3M19 11a7 7 0 0 1-.6 2.8M12 18v3M3 3l18 18"/>',
  fone: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5Z"/>',
  foneOff: '<path d="M4 14v-2a8 8 0 0 1 12.5-6.6M20 12v2"/><path d="M4 14h3v6H5a1 1 0 0 1-1-1v-5ZM20 14h-3v6h2a1 1 0 0 0 1-1v-5ZM3 3l18 18"/>',
  tela: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  ligar: '<path d="M6.5 3.5 9 4l1 4-2 1.5a12 12 0 0 0 6.5 6.5L16 14l4 1 .5 2.5a2.5 2.5 0 0 1-2.5 3C10.5 20.5 3.5 13.5 3.5 6a2.5 2.5 0 0 1 3-2.5Z"/>',
  desligar: '<path d="M3 15.5c5-5 13-5 18 0l-2.5 2.5-3-1.5v-2.5a10 10 0 0 0-7 0v2.5l-3 1.5Z"/>',
  ajustes: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  cheia: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  mais: '<circle cx="10" cy="8" r="4"/><path d="M3 20a7 7 0 0 1 14 0M19 8v6M16 11h6"/>',
  nota: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  raio: '<path d="M13 2.5 4.5 13.5h6.5l-1 8 8.5-11h-6.5Z"/>',
  play: '<path d="M8 5.5v13l10.5-6.5Z" fill="currentColor"/>',
  pausa: '<path d="M8.5 6v12M15.5 6v12" stroke-width="3.2"/>',
  pular: '<path d="M6 6v12l8.5-6Z" fill="currentColor"/><path d="M18 6v12"/>',
  voltar: '<path d="M18 6v12l-8.5-6Z" fill="currentColor"/><path d="M6 6v12"/>',
  lupa: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  mais2: '<path d="M12 5v14M5 12h14"/>',
  certo: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  fechar: '<path d="M6 6l12 12M18 6 6 18"/>',
}
export const svg = (n) =>
  `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ic[n]}</svg>`

// O Cisco: gato de verdade, dono do nome do programa
export const logo = desenhoLogo.replace('<svg', '<svg class="logo" aria-hidden="true"')
