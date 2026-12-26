// O quadrinho por cima do jogo. Só desenha o que o programa manda (sobreposicao.js).
import './sobre.css'
import { emit, listen } from '@tauri-apps/api/event'
import { esc, corOk, svg } from './util.js'

const el = document.getElementById('sobre')
export function desenhar({ canto, modo, eu, outro, alerta }) {
  document.body.className = canto
  const linha = (p, meu) => {
    const estado = p.fora ? 'saiu' : p.surdo ? 'sem ouvir' : p.mudo ? 'mudo' : ''
    return `<p class="${p.falando && !p.mudo ? 'fala' : ''} ${estado ? 'calado' : ''}" style="--c:${corOk(p.cor, '#9fd14a')}">
      <i>${p.foto ? `<img src="${esc(p.foto)}" alt="">` : esc((p.nome || '?')[0].toUpperCase())}</i><b>${esc(meu ? 'Você' : p.nome)}</b>${p.mudo && !p.fora ? svg(p.surdo ? 'foneOff' : 'micOff') : ''}${p.fora ? '<small>saiu</small>' : ''}</p>`
  }
  el.innerHTML = `${alerta ? `<strong>${svg('micOff')}<span>Você está mutado</span></strong>` : ''}${modo === 'sempre' ? linha(outro) + linha(eu, true) : ''}`
}
if ('__TAURI_INTERNALS__' in window) listen('sobre', ({ payload }) => desenhar(payload)).then(() => emit('sobre-pronto'))
else window.desenhar = desenhar // prévia e teste
