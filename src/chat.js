// Conversa da partida. Fica fora da área do jogo, então não some quando a tela muda.
// No celular ela divide a tela: jogo em cima, conversa embaixo (ou do lado, com o celular deitado).
import { backend, passoDeChat } from './backend.js'
import { som } from './som.js'

const RAPIDAS = { casal: ['kkkkkk', 'roubou!', 'mentira', 'essa foi fácil', 'te amo'], amigos: ['kkkkkk', 'roubou!', 'mentira', 'essa foi fácil', 'chora'] }

export function criarChat({ esc, aoMudarTamanho, aoContar }) {
  const raiz = document.createElement('div')
  raiz.id = 'chat'
  raiz.hidden = true
  raiz.innerHTML = `
    <button class="chat-previa" hidden></button>
    <section class="chat-painel" hidden aria-label="Conversa da partida">
      <header><p>Conversa</p><button type="button" class="chat-fechar">Fechar</button></header>
      <div class="chat-lista" aria-live="polite"></div>
      <div class="chat-rapidas"></div>
      <form autocomplete="off"><input maxlength="300" enterkeyhint="send" placeholder="Mensagem" aria-label="Mensagem"><button class="btn">Enviar</button></form>
    </section>`
  document.body.append(raiz)
  const $ = (s) => raiz.querySelector(s)
  const painel = $('.chat-painel'), lista = $('.chat-lista'), previa = $('.chat-previa'), campo = $('form input')

  let sala = null, jogador = 1, grupo = false, cores = null, nomes = () => '', canal = null
  let msgs = [], vistas = new Set(), carregou = false, timerPrevia = 0
  const aberto = () => !painel.hidden
  const novas = () => msgs.filter((m) => m.jogador !== jogador && !vistas.has(m.passo)).length

  // no grupo todas as linhas são do "jogador 1" e quem falou vai dentro da mensagem
  const deQuem = (m) => (m.valor?.j == null ? m : { ...m, jogador: m.valor.j })
  const noBanco = (m) => ({ passo: m.passo, jogador: m.valor.j == null ? m.jogador : 1, valor: m.valor })

  function mostrar(proFim) {
    const noFim = proFim || lista.scrollHeight - lista.scrollTop - lista.clientHeight < 80
    lista.innerHTML = msgs.length
      ? msgs.map((m, k) => `<p class="${m.jogador === jogador ? 'minha' : ''} ${m.falhou ? 'falhou' : ''}">${m.jogador === jogador || msgs[k - 1]?.jogador === m.jogador ? '' : `<small${cores ? ` style="color:${cores(m.jogador)};font-weight:600"` : ''}>${esc(nomes(m.jogador))}</small>`}<span>${esc(m.valor.m)}</span>${m.falhou ? `<button type="button" data-de-novo="${m.passo}">Não foi. Tentar de novo</button>` : ''}</p>`).join('')
      : `<p class="chat-vazio">${grupo ? 'Só quem está na sala lê.' : 'Só vocês dois leem. A conversa continua quando trocam de jogo.'}</p>`
    if (noFim) lista.scrollTop = lista.scrollHeight
    if (aberto()) for (const m of msgs) vistas.add(m.passo)
    aoContar(novas())
  }

  function avisar(m) {
    if (aberto()) return
    previa.innerHTML = `<small>${esc(nomes(m.jogador))}</small>${esc(m.valor.m)}`
    previa.hidden = false
    navigator.vibrate?.(20)
    som('mensagem')
    clearTimeout(timerPrevia)
    timerPrevia = setTimeout(() => (previa.hidden = true), 5000)
  }

  function chegou(m) {
    m = m && deQuem(m)
    if (!m?.valor?.m || msgs.some((x) => x.passo === m.passo)) return
    msgs.push(m)
    mostrar()
    if (m.jogador !== jogador) avisar(m)
  }

  async function carregar() {
    const s = sala
    if (!s) return
    try {
      const doBanco = (await backend.mensagens(s)).map(deQuem)
      if (s !== sala) return
      const ids = new Set(doBanco.map((m) => m.passo)), tinha = new Set(msgs.map((m) => m.passo))
      const inedita = doBanco.filter((m) => m.jogador !== jogador && !tinha.has(m.passo)).at(-1)
      if (carregou && doBanco.every((m) => tinha.has(m.passo))) return
      // o que ainda está a caminho do banco continua no fim
      msgs = [...doBanco, ...msgs.filter((m) => !ids.has(m.passo))]
      if (!carregou) for (const m of doBanco) vistas.add(m.passo)
      mostrar(!carregou)
      if (carregou && inedita) avisar(inedita)
      carregou = true
    } catch (e) { console.warn('chat', e) }
  }

  function abrir(sim) {
    if (sim === aberto()) return
    painel.hidden = !sim
    document.documentElement.classList.toggle('com-chat', sim)
    previa.hidden = true
    if (!sim) campo.blur()
    aoMudarTamanho()
    mostrar(true)
    if (sim && matchMedia('(hover: hover)').matches) campo.focus()
  }

  async function entregar(m) {
    const s = sala
    m.falhou = false
    canal?.transmitir(noBanco(m))
    for (let t = 0; t < 4; t++) {
      try { return await backend.mandarMensagem(s, noBanco(m)) } catch { await new Promise((ok) => setTimeout(ok, 700 * (t + 1))) }
    }
    m.falhou = true
    if (s === sala) mostrar()
  }
  // a mensagem aparece na hora e vai pro banco por trás
  function mandar(texto) {
    texto = texto.trim()
    if (!texto || !sala) return
    const m = { passo: passoDeChat(), jogador, valor: grupo ? { m: texto, j: jogador } : { m: texto } }
    msgs.push(m)
    mostrar(true)
    entregar(m)
  }

  $('.chat-fechar').onclick = () => abrir(false)
  previa.onclick = () => abrir(true)
  // tocar num botão da conversa não pode fechar o teclado
  painel.addEventListener('mousedown', (ev) => { if (ev.target.closest('button:not(.chat-fechar)')) ev.preventDefault() })
  $('.chat-rapidas').onclick = (ev) => { if (ev.target.tagName === 'BUTTON') mandar(ev.target.textContent) }
  lista.onclick = (ev) => { const m = msgs.find((x) => String(x.passo) === ev.target.dataset.deNovo); if (m) { entregar(m); mostrar() } }
  $('form').onsubmit = (ev) => {
    ev.preventDefault()
    mandar(campo.value)
    campo.value = ''
    campo.focus({ preventScroll: true })
  }
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && aberto()) abrir(false) })

  return {
    aberto, abrir, novas,
    proFim() { lista.scrollTop = lista.scrollHeight },
    ligar(novaSala, j, fnNomes, modo, fnCores = null) {
      jogador = j
      grupo = !!fnCores
      cores = fnCores
      nomes = fnNomes
      if (sala === novaSala) return
      canal?.parar()
      raiz.hidden = false
      sala = novaSala
      msgs = []; vistas = new Set(); carregou = false
      $('.chat-rapidas').innerHTML = (RAPIDAS[modo] || RAPIDAS.casal).map((r) => `<button type="button">${r}</button>`).join('')
      canal = backend.assinarChat(sala, { aoMudar: carregar, aoMensagem: chegou, grupo })
      carregar()
    },
    desligar() {
      abrir(false)
      canal?.parar()
      canal = null
      sala = null
      msgs = []
      raiz.hidden = true
    },
  }
}
