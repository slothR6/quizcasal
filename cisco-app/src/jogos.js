// Minigames: apresenta o "Quem conhece quem?" e leva os dois para a mesma sala.
import mesa from './quiz/votacao.webp'
import batalha from './quiz/batalha.webp'
import { $, esc, svg } from './util.js'
import { avatar } from './visual.js'
import { janela } from './dialogos.js'
import { abrirSite } from './nativo.js'

const QUIZ = 'https://quizcasal.vercel.app/'
export const codigoOk = (c) => /^[A-Z0-9]{4}$/.test(c || '')
// Aceita o código ou o link de convite inteiro
export const lerCodigo = (t) => (/[?&]sala=([a-z0-9]{4})\b/i.exec(t)?.[1] ?? t.trim()).toUpperCase()

const TIPOS = [
  ['Conhecer', 'Perguntas sobre vocês. Ganha quem conhece mais o outro.', 'Duas verdades e uma mentira, Isso ou aquilo, Verdade ou desafio'],
  ['Disputa', 'Um contra o outro, na rapidez e na estratégia.', 'Batalha naval, Stop, Cabo de guerra, Quatro em linha'],
  ['Em dupla', 'Um dá a pista e o outro entende.', 'Desenha aí, Só emoji, Sintonia fina'],
]

// ctx: amigos() que estão online, naCall(), convidar(id, codigo)
export function abrirJogos(el, ctx) {
  el.innerHTML = `<div class="jogos">
    <section class="cartaz">
      <div><p class="modos">Modo casal e modo amigos</p><h1>Quem conhece <em>quem</em>?</h1>
        <p>22 jogos ao vivo para duas pessoas. Cada um na sua tela, conversando por aqui.</p>
        <button class="jogar" id="jogar">Criar uma sala</button><small>Abre no seu navegador</small></div>
      <div class="telas" aria-hidden="true"><img src="${mesa}" alt=""><img src="${batalha}" alt=""></div>
    </section>
    <form class="chamar" id="chamar" novalidate></form>
    <div class="tipos">${TIPOS.map(([n, f, j]) => `<section><h2>${n}</h2><p>${f}</p><small>${j}</small></section>`).join('')}</div>
  </div>`
  $('#jogar', el).onclick = () => abrirSite(QUIZ)
  const f = $('#chamar', el)
  // Refaz só a lista de amigos: o código digitado fica
  function amigos() {
    const lista = ctx.amigos()
    const naCall = ctx.naCall()
    const atual = f.querySelector(':checked')?.value ?? naCall ?? lista[0]?.id
    const codigo = f.codigo?.value ?? ''
    const chave = lista.map((p) => p.id).join() + naCall
    if (f.chave === chave) return
    f.chave = chave
    f.innerHTML = `<h2>Já criou a sala? Chame alguém</h2>
      ${lista.length ? `<div class="quem-joga">${lista.map((p) => `<label><input type="radio" name="quem" value="${esc(p.id)}" ${p.id === atual ? 'checked' : ''}>${avatar(p, { tamanho: 'p' })}<span>${esc(p.nome)}${p.id === naCall ? '<small>Em ligação com você</small>' : ''}</span></label>`).join('')}</div>
      <div class="linha"><label>Código da sala<input name="codigo" maxlength="120" autocomplete="off" spellcheck="false" placeholder="LUA7" value="${esc(codigo)}"></label><button class="bt cheio">${svg('jogo')} Chamar para jogar</button></div>
      <p class="erro" role="alert"></p>` : '<p class="sub">Quando um amigo ficar online, dá para mandar o convite por aqui.</p>'}`
  }
  f.onsubmit = (e) => {
    e.preventDefault()
    const codigo = lerCodigo(f.codigo.value)
    $('.erro', f).textContent = codigoOk(codigo) ? '' : 'O código tem 4 letras e aparece na tela do jogo depois de criar a sala.'
    if (codigoOk(codigo)) ctx.convidar(f.querySelector(':checked').value, codigo)
  }
  amigos()
  return { amigos }
}

export function mostrarConvite(p, codigo) {
  const { el, fechar } = janela('pequena convite', `<span class="junta">${avatar(p, { tamanho: 'g' })}</span><h2>${esc(p.nome)} quer jogar com você</h2>
    <p class="sub">A sala ${esc(codigo)} do Quem conhece quem? está aberta, esperando.</p>
    <div class="botoes"><button class="bt" data-nao>Agora não</button><button class="bt cheio" data-sim>${svg('jogo')} Entrar na sala</button></div>`)
  $('[data-nao]', el).onclick = fechar
  $('[data-sim]', el).onclick = () => (abrirSite(`${QUIZ}?sala=${codigo}`), fechar())
}
