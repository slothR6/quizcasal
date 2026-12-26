// Janelas, menus e confirmações do próprio programa, no lugar dos do navegador.
import { $, $$, esc, svg, toast } from './util.js'

const DURACAO = 240 // igual ao --t do style.css

// Abre uma janela por cima. Clicar fora ou Esc fecha, a não ser que podeFechar() diga não.
export function janela(classe, html, { podeFechar = () => true, aoFechar } = {}) {
  const el = document.createElement('dialog')
  el.className = classe
  el.innerHTML = html
  document.body.append(el)
  let fechada = false
  const fechar = async () => {
    if (fechada || !(await podeFechar()) || fechada) return
    fechada = true
    aoFechar?.()
    el.close()
    setTimeout(() => el.remove(), DURACAO + 40) // espera a animação de saída
  }
  el.oncancel = (e) => {
    if (e.target !== el) return
    e.preventDefault()
    fechar()
  }
  // chaves de propósito: devolver false aqui cancelaria o clique, e nenhuma lista de opções abriria
  el.onpointerdown = (e) => {
    if (e.target === el) fechar()
  }
  el.showModal()
  return { el, fechar }
}

export function confirmar(titulo, texto, acao, perigo = true) {
  return new Promise((responder) => {
    let sim = false
    const j = janela('pequena', `<h2>${esc(titulo)}</h2><p class="sub">${esc(texto)}</p>
      <div class="botoes"><button class="bt" data-nao>Voltar</button><button class="bt ${perigo ? 'perigo' : 'cheio'}" data-sim>${esc(acao)}</button></div>`, { aoFechar: () => responder(sim) })
    $('[data-nao]', j.el).onclick = j.fechar
    $('[data-sim]', j.el).onclick = () => {
      sim = true
      j.fechar()
    }
  })
}

// Balão com qualquer conteúdo, em cima do botão que o abriu. Fecha ao clicar fora ou mudar o tamanho da janela
export function balao(botao, html, classe) {
  $('.' + classe, document)?.remove()
  const m = document.createElement('div')
  m.className = 'menu ' + classe
  m.popover = 'auto'
  m.innerHTML = html
  document.body.append(m)
  m.showPopover()
  const b = botao.getBoundingClientRect()
  m.style.left = Math.max(8, Math.min(b.left, innerWidth - m.offsetWidth - 8)) + 'px'
  m.style.top = Math.max(8, b.top - m.offsetHeight - 10) + 'px'
  m.style.transformOrigin = '20% 100%'
  m.ontoggle = (t) => t.newState === 'closed' && setTimeout(() => m.remove(), DURACAO)
  return m
}
addEventListener('resize', () => $$('.menu:popover-open').forEach((m) => m.hidePopover()))

// itens: [ícone, texto, função, 'perigo'?], e null vira uma linha separando
export function menu(e, itens) {
  e.preventDefault()
  e.stopPropagation()
  $('.menu')?.remove()
  const m = document.createElement('div')
  m.className = 'menu'
  m.popover = 'auto'
  m.setAttribute('role', 'menu')
  m.innerHTML = itens.map((x, i) => (x ? `<button role="menuitem" data-i="${i}" class="${x[3] ?? ''}">${svg(x[0])}${esc(x[1])}</button>` : '<hr>')).join('')
  // dentro da janela aberta, senão ela não deixa clicar no menu
  ;($$('dialog[open]').at(-1) ?? document.body).append(m)
  m.showPopover()
  const caixa = e.currentTarget?.getBoundingClientRect?.()
  const x = e.clientX || caixa?.left || 0
  const y = e.clientY || caixa?.bottom || 0
  m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px'
  m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px'
  const botoes = $$('button', m)
  botoes[0].focus({ focusVisible: false })
  m.onkeydown = (k) => {
    const passo = { ArrowDown: 1, ArrowUp: -1 }[k.key]
    if (!passo) return
    k.preventDefault()
    botoes.at((botoes.indexOf(document.activeElement) + passo) % botoes.length).focus()
  }
  m.onclick = (c) => {
    const b = c.target.closest('[data-i]')
    if (!b) return
    m.hidePopover()
    itens[b.dataset.i][2]()
  }
  m.ontoggle = (t) => t.newState === 'closed' && setTimeout(() => m.remove(), DURACAO)
}

export const copiar = (texto, aviso) => navigator.clipboard.writeText(texto).then(() => aviso && toast(aviso), () => toast('Não consegui copiar.'))

const CAMPO = "input:not([type='range'], [type='color'], [type='checkbox'], [type='radio']), textarea"

// Tira o que é de navegador: imprimir, salvar como, recarregar, procurar, voltar, arrastar imagem
export function semCaraDeNavegador() {
  addEventListener('contextmenu', (e) => {
    e.preventDefault()
    const campo = e.target.closest?.(CAMPO)
    const marcado = campo ? campo.value.slice(campo.selectionStart ?? 0, campo.selectionEnd ?? 0) : String(getSelection())
    const segredo = campo?.type === 'password'
    if (campo && !campo.readOnly) {
      const usar = (f) => () => (campo.focus(), f())
      menu(e, [
        ...(marcado && !segredo ? [['cortar', 'Recortar', usar(() => document.execCommand('cut'))], ['copiar', 'Copiar', usar(() => document.execCommand('copy'))]] : []),
        ['colar', 'Colar', usar(async () => document.execCommand('insertText', false, await navigator.clipboard.readText().catch(() => (toast('Use Ctrl+V para colar.'), ''))))],
        ...(campo.value ? [['tudo', 'Selecionar tudo', usar(() => campo.select())]] : []),
      ])
    } else if (marcado) menu(e, [['copiar', 'Copiar', () => copiar(marcado)]])
  })
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase()
    if (['f3', 'f5', 'f7'].includes(k) || (e.ctrlKey && !e.altKey && 'fghjoprsu'.includes(k) && k.length === 1) || (e.altKey && ['arrowleft', 'arrowright'].includes(k))) e.preventDefault()
  })
  addEventListener('dragstart', (e) => e.preventDefault())
  for (const t of ['dragover', 'drop']) addEventListener(t, (e) => e.preventDefault())
}
