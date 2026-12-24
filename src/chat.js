// Chat da partida: fica fora da área do jogo, então não some quando a tela muda.
import { backend } from './backend.js'

const RAPIDAS = ['kkkkkk', 'roubou!', 'mentira', 'essa foi fácil', 'te amo']

export function criarChat({ esc }) {
  const raiz = document.createElement('div')
  raiz.id = 'chat'
  raiz.hidden = true
  raiz.innerHTML = `
    <div class="chat-previa" hidden></div>
    <button class="chat-abrir" aria-label="Abrir conversa"><span>Conversa</span><b hidden></b></button>
    <section class="chat-painel" hidden aria-label="Conversa da partida">
      <header><p>Conversa</p><button class="chat-fechar">Fechar</button></header>
      <div class="chat-lista" aria-live="polite"></div>
      <div class="chat-rapidas">${RAPIDAS.map((r) => `<button type="button">${r}</button>`).join('')}</div>
      <form autocomplete="off"><input maxlength="300" enterkeyhint="send" placeholder="Escreve aqui" aria-label="Mensagem"><button class="btn">Enviar</button></form>
      <p class="chat-erro" role="alert"></p>
    </section>`
  document.body.append(raiz)
  const $ = (s) => raiz.querySelector(s)
  const painel = $('.chat-painel'), lista = $('.chat-lista'), previa = $('.chat-previa'), selo = $('.chat-abrir b'), campo = $('form input')

  let sala = null, jogador = 1, nomes = () => '', desassinar = null
  let msgs = [], vistas = 0, carregou = false, timerPrevia = 0
  const aberto = () => !painel.hidden

  function mostrar() {
    const noFim = lista.scrollHeight - lista.scrollTop - lista.clientHeight < 60
    lista.innerHTML = msgs.length
      ? msgs.map((m) => `<p class="${m.jogador === jogador ? 'minha' : ''}">${m.jogador === jogador ? '' : `<small>${esc(nomes(m.jogador))}</small>`}<span>${esc(m.valor.m)}</span></p>`).join('')
      : '<p class="chat-vazio">Só vocês dois nesta sala. A conversa continua quando vocês trocam de jogo.</p>'
    if (noFim || !carregou) lista.scrollTop = lista.scrollHeight
    if (aberto()) vistas = msgs.length
    const novas = msgs.slice(vistas).filter((m) => m.jogador !== jogador).length
    selo.hidden = !novas
    selo.textContent = novas
  }

  async function carregar() {
    const s = sala
    if (!s) return
    try {
      const novas = await backend.mensagens(s)
      if (s !== sala) return
      const antes = msgs.length
      if (carregou && novas.length === antes && novas.at(-1)?.passo === msgs.at(-1)?.passo) return
      const conhecidas = new Set(msgs.map((m) => m.passo))
      const chegou = novas.filter((m) => m.jogador !== jogador && !conhecidas.has(m.passo)).at(-1)
      msgs = novas
      if (!carregou) vistas = msgs.length
      mostrar()
      if (carregou && chegou && !aberto()) {
        previa.innerHTML = `<small>${esc(nomes(chegou.jogador))}</small>${esc(chegou.valor.m)}`
        previa.hidden = false
        navigator.vibrate?.(20)
        clearTimeout(timerPrevia)
        timerPrevia = setTimeout(() => (previa.hidden = true), 5000)
      }
      carregou = true
    } catch (e) { console.warn('chat', e) }
  }

  function abrir(sim) {
    painel.hidden = !sim
    document.body.classList.toggle('com-chat', sim)
    previa.hidden = true
    if (sim) { mostrar(); lista.scrollTop = lista.scrollHeight; if (matchMedia('(hover: hover)').matches) campo.focus() }
    else campo.blur()
  }

  async function mandar(texto) {
    texto = texto.trim()
    if (!texto || !sala) return false
    $('.chat-erro').textContent = ''
    try {
      await backend.mandarMensagem(sala, jogador, texto)
      await carregar()
      lista.scrollTop = lista.scrollHeight
      return true
    } catch (e) {
      $('.chat-erro').textContent = 'Não foi. Confere a internet e tenta de novo.'
      return false
    }
  }

  $('.chat-abrir').onclick = () => abrir(!aberto())
  $('.chat-fechar').onclick = () => abrir(false)
  previa.onclick = () => abrir(true)
  $('.chat-rapidas').onclick = (ev) => { if (ev.target.tagName === 'BUTTON') mandar(ev.target.textContent) }
  $('form').onsubmit = async (ev) => {
    ev.preventDefault()
    const t = campo.value
    campo.value = ''
    if (!(await mandar(t))) campo.value ||= t
  }
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && aberto()) abrir(false) })

  // no iPhone o teclado cobre a tela em vez de encolher: sobe o painel junto
  const vv = window.visualViewport
  const teclado = () => {
    document.documentElement.style.setProperty('--teclado', Math.max(0, innerHeight - vv.height - vv.offsetTop) + 'px')
    // celular em pé com o teclado aberto: a tela do jogo fica compacta
    document.documentElement.classList.toggle('compacto', vv.height < 520 && vv.width < 520 && vv.height * 1.4 > vv.width)
  }
  if (vv) teclado()
  vv?.addEventListener('resize', teclado)
  vv?.addEventListener('scroll', teclado)

  return {
    ligar(novaSala, j, fnNomes) {
      jogador = j
      nomes = fnNomes
      raiz.hidden = false
      if (sala === novaSala) return
      desassinar?.()
      sala = novaSala
      msgs = []; vistas = 0; carregou = false
      desassinar = backend.assinarChat(sala, carregar)
      carregar()
    },
    desligar() {
      desassinar?.()
      desassinar = null
      sala = null
      msgs = []
      raiz.hidden = true
      abrir(false)
    },
  }
}
