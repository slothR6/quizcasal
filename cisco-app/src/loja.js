// Loja de decorações: ver tudo em movimento, experimentar no próprio perfil e resgatar de graça.
import { $, $$, esc, svg, toast } from './util.js'
import { TIPOS, CONJUNTOS, temItem, normalizarVisual, avatar, efeito, placa, cartaoPerfil, amostraTema, nomeEnfeitado } from './visual.js'
import { confirmar } from './dialogos.js'

const FILTROS = { tudo: 'Tudo', moldura: 'Molduras', efeito: 'Efeitos', placa: 'Placas', fonteNome: 'Letras', tema: 'Temas', meus: 'Meus itens' }
const nomeDoItem = (tipo, k) => TIPOS[tipo].mapa[k].nome ?? TIPOS[tipo].mapa[k]
const com = (p, tipo, k) => ({ ...p, visual: { ...normalizarVisual(p.visual), [tipo]: k } })

export function vitrine(p, tipo, k, src) {
  if (tipo === 'moldura') return avatar(com(p, tipo, k), { tamanho: 'v', src })
  if (tipo === 'efeito') return efeito(com(p, tipo, k), 9)
  if (tipo === 'placa') return `<span class="fita">${placa(com(p, tipo, k))}${avatar({ ...p, visual: { ...normalizarVisual(p.visual), moldura: 'nenhuma' } }, { tamanho: 'p' })}<b>${esc(p.nome)}</b></span>`
  if (tipo === 'fonteNome') return `<b class="letra">${nomeEnfeitado(com(p, tipo, k))}</b>`
  return amostraTema(TIPOS.tema.mapa[k])
}
export const cartaoItem = (p, tipo, k, etiqueta = '') => `<button class="item" data-tipo="${tipo}" data-k="${k}"><span class="vitrine v-${tipo}">${vitrine(p, tipo, k)}</span><b>${esc(nomeDoItem(tipo, k))}</b><small>${TIPOS[tipo].nome}</small>${etiqueta}</button>`

// ctx: perfil(), temaAtual(), salvarVisual(visual), usarTema(chave), editar()
export function abrirLoja(el, ctx, item) {
  let filtro = 'tudo'
  let escolha = item ?? ['moldura', normalizarVisual(ctx.perfil().visual).moldura]
  if (!item && escolha[1] === 'nenhuma') escolha = ['moldura', 'fogo']

  const visual = () => normalizarVisual(ctx.perfil().visual)
  const usando = (tipo, k) => (tipo === 'tema' ? ctx.temaAtual() === k : visual()[tipo] === k)
  const meu = (tipo, k) => usando(tipo, k) || temItem(visual(), tipo, k)
  const itensDe = (c) => Object.entries(c.itens).flatMap(([tipo, l]) => l.map((k) => [tipo, k]))

  el.innerHTML = `<div class="loja">
    <div class="prateleiras">
      <header><h1>Loja de decorações</h1><p class="sub">Tudo de graça. Clique para experimentar no seu perfil.</p>
        <div class="filtros" role="group" aria-label="Filtrar">${Object.entries(FILTROS).map(([k, n]) => `<button data-filtro="${k}">${n}</button>`).join('')}</div></header>
      <div id="lista"></div>
    </div>
    <aside class="provador" id="provador" aria-live="polite"></aside>
  </div>`

  const etiqueta = (tipo, k) => (usando(tipo, k) ? '<i class="etq usando">Em uso</i>' : meu(tipo, k) ? '' : '<i class="etq">Novo</i>')
  function pintarLista() {
    $$('[data-filtro]', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.filtro === filtro))
    const p = ctx.perfil()
    const grade = (itens) => `<div class="itens">${itens.map(([t, k]) => cartaoItem(p, t, k, etiqueta(t, k))).join('')}</div>`
    // "Tudo" vai por coleção; um tipo só vai corrido, para comparar
    const html = filtro !== 'tudo'
      ? grade(CONJUNTOS.flatMap(itensDe).filter(([t, k]) => t === filtro || (filtro === 'meus' && meu(t, k))))
      : CONJUNTOS.map((c, i) => `<section><div class="titulo"><h2>${c.nome}</h2><p>${c.sobre}</p>${itensDe(c).some(([t, k]) => !meu(t, k)) ? `<button class="bt" data-levar="${i}">Resgatar tudo</button>` : ''}</div>${grade(itensDe(c))}</section>`).join('')
    $('#lista', el).innerHTML = html
    marcar()
  }
  const marcar = () => $$('.item', el).forEach((b) => b.setAttribute('aria-pressed', b.dataset.tipo === escolha[0] && b.dataset.k === escolha[1]))
  // troca só as etiquetas: redesenhar tudo recomeçaria as animações
  function pintarEtiquetas() {
    $$('.item', el).forEach((b) => {
      $('.etq', b)?.remove()
      b.insertAdjacentHTML('beforeend', etiqueta(b.dataset.tipo, b.dataset.k))
    })
    $$('[data-levar]', el).forEach((b) => (b.hidden = itensDe(CONJUNTOS[b.dataset.levar]).every(([t, k]) => meu(t, k))))
  }

  function pintarProvador() {
    const [tipo, k] = escolha
    const p = tipo === 'tema' ? ctx.perfil() : com(ctx.perfil(), tipo, k)
    const tira = usando(tipo, k) && tipo !== 'tema' && k !== TIPOS[tipo].vazio
    $('#provador', el).innerHTML = `
      <div class="espelho">${tipo === 'tema' ? `<div class="espelho-tema">${amostraTema(TIPOS.tema.mapa[k])}</div>` : cartaoPerfil(p)}</div>
      ${tipo === 'tema' ? '' : `<div class="na-lista">${placa(p)}<span class="com-ponto">${avatar(p)}<i class="ponto on"></i></span><span class="txt">${nomeEnfeitado(p)}<small>Na lista dos amigos</small></span></div>`}
      <div class="compra"><h2>${esc(nomeDoItem(tipo, k))}</h2><p class="sub">${{ moldura: 'Moldura da foto', efeito: 'Efeito no perfil', placa: 'Placa na lista de amigos', fonteNome: 'Letra do seu nome', tema: 'Tema do programa, só você vê' }[tipo]}</p>
        ${!meu(tipo, k) ? '<button class="bt cheio grande largo" data-resgatar>Resgatar grátis</button>' : tira ? '<button class="bt grande largo" data-tirar>Tirar do perfil</button>' : usando(tipo, k) ? '<button class="bt grande largo" disabled>Em uso</button>' : '<button class="bt cheio grande largo" data-usar>Usar agora</button>'}
        ${tipo === 'tema' ? '' : '<button class="bt texto largo" data-editar>Mudar as cores do perfil</button>'}</div>`
  }

  async function fazer(bt, f) {
    bt.disabled = true
    try {
      await f()
      pintarEtiquetas()
    } catch (e) {
      toast(e.message)
    }
    pintarProvador()
  }
  const resgatar = (itens) => ctx.salvarVisual({ ...visual(), colecao: [...visual().colecao, ...itens.map((i) => i.join(':'))] })

  el.firstElementChild.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const d = b.dataset
    const [tipo, k] = escolha
    if (d.filtro) {
      filtro = d.filtro
      pintarLista()
      $('.prateleiras', el).scrollTop = 0
    } else if (d.levar) fazer(b, async () => {
      await resgatar(itensDe(CONJUNTOS[d.levar]))
      toast(`Conjunto ${CONJUNTOS[d.levar].nome} resgatado.`)
    })
    else if (d.k) {
      escolha = [d.tipo, d.k]
      marcar()
      pintarProvador()
    } else if ('resgatar' in d) fazer(b, async () => {
      await resgatar([escolha])
      $('.item[aria-pressed=true]', el)?.classList.add('ganhou')
    })
    else if ('usar' in d) fazer(b, async () => {
      if (tipo !== 'tema') return ctx.salvarVisual({ ...visual(), [tipo]: k })
      if (ctx.temaMexido() && !(await confirmar('Trocar o seu tema?', 'As cores e a imagem de fundo que você montou no tema atual vão ser substituídas.', 'Trocar tema', false))) return
      await ctx.usarTema(k)
    })
    else if ('tirar' in d) fazer(b, () => ctx.salvarVisual({ ...visual(), [tipo]: TIPOS[tipo].vazio }))
    else if ('editar' in d) ctx.editar()
  }

  pintarLista()
  pintarProvador()
  if (item) $('.item[aria-pressed=true]', el)?.scrollIntoView({ block: 'center' })
}
