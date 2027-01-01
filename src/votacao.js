// Votação dos jogos, em três etapas:
//   1 votar:    os dois marcam ao mesmo tempo e veem o voto do outro na hora
//   2 combinar: jogo com um voto só vira uma pergunta pra quem não votou, uma por vez
//   3 jogar:    a lista final, e os dois tocam em Começar
import { escolhaDeNivel } from './robo.js'
import { vitrine } from './loja.js'
import { JOGOS, TIPOS } from './jogos.js'

const DESENHOS = {
  quem: '<circle cx="16" cy="24" r="7"/><path d="M4 50c0-16 24-16 24 0"/><circle cx="48" cy="24" r="7"/><path d="M36 50c0-16 24-16 24 0"/><path class="cor" d="M26 12c0-9 12-9 12-1 0 6-6 6-6 12"/><circle class="cor cheio" cx="32" cy="32" r="2.500"/>',
  praga: '<path d="M32 58V34M32 40C32 26 20 22 9 24c0 13 11 19 23 16M32 34c0-13 10-18 22-16 1 12-8 19-22 16"/><path class="cor" d="M18 12l6 6M46 6l-5 7M32 4v9"/><path class="cor cheio" d="M20 58h24l-3-8H23z"/>',
  impostor: '<path d="M10 28h44L46 10H18z"/><path d="M4 28h56"/><path class="cor cheio" d="M12 36h17v6a8 8 0 0 1-17 0zM35 36h17v6a8 8 0 0 1-17 0z"/><path d="M29 38h6M22 56h20"/>',
  cinco: '<path d="M10 12h4M10 22h4M10 32h4M10 42h4M10 52h4M22 12h32M22 22h20M22 32h28M22 42h16"/><path class="cor" d="M22 52h24"/>',
  desenho: '<path d="M44 8l12 12-30 30-15 3 3-15z"/><path d="M38 14l12 12"/><path class="cor" d="M10 58c8-6 12 4 20-1s12 3 24-1"/>',
  mentira: '<rect x="6" y="18" width="20" height="30"/><rect x="38" y="18" width="20" height="30"/><rect class="cor cheio" x="22" y="10" width="20" height="30"/>',
  sintonia: '<circle cx="24" cy="32" r="17"/><circle cx="40" cy="32" r="17"/><path class="cor cheio" d="M32 17a17 17 0 0 1 0 30 17 17 0 0 1 0-30z"/>',
  quiz: '<path d="M6 10h34v24H20l-8 8v-8H6z"/><path class="cor" d="M46 24h12v22h-6v8l-8-8H28v-6"/>',
  stop: '<path d="M21 6h22l15 15v22L43 58H21L6 43V21z"/><path class="cor" d="M20 32h24"/>',
  reflexo: '<circle cx="32" cy="32" r="25"/><path class="cor cheio" d="M36 12L20 36h11l-3 16 16-24H33z"/>',
  anagrama: '<rect x="5" y="24" width="16" height="16" transform="rotate(-12 13 32)"/><rect class="cor cheio" x="24" y="16" width="16" height="16" transform="rotate(8 32 24)"/><rect x="43" y="28" width="16" height="16" transform="rotate(-6 51 36)"/>',
  kart: '<path d="M8 44h48l-6-14H36l-5-8H20l-3 8H8z"/><circle class="cor cheio" cx="18" cy="46" r="8"/><circle class="cor cheio" cx="46" cy="46" r="8"/><path d="M26 22a7 7 0 1 1 1 0"/>',
  subida: '<path d="M17 40a17 17 0 0 1 9-26M47 40a17 17 0 0 0-9-26"/><path d="M12 58h40"/><circle class="cor cheio" cx="32" cy="34" r="6"/><path class="cor" d="M32 52v-8M27 49l5-5 5 5"/>',
  dardos: '<circle cx="28" cy="36" r="22"/><circle cx="28" cy="36" r="12"/><circle class="cor cheio" cx="28" cy="36" r="4"/><path class="cor" d="M28 36L50 14M50 14V5M50 14h9"/>',
  arco: '<path d="M18 6c30 8 30 44 0 52"/><path d="M18 6v52" stroke-dasharray="3 3"/><path class="cor" d="M6 32h50M48 25l8 7-8 7M6 32l-3-5M6 32l-3 5"/>',
  linha: '<rect x="6" y="10" width="52" height="44"/><circle class="cor cheio" cx="16" cy="44" r="5"/><circle class="cor cheio" cx="27" cy="35" r="5"/><circle class="cor cheio" cx="38" cy="26" r="5"/><circle class="cor cheio" cx="49" cy="18" r="5"/><circle cx="38" cy="44" r="5"/><circle cx="49" cy="44" r="5"/><circle cx="27" cy="46" r="3"/>',
  batalha: '<path d="M4 50c5-5 9-5 14 0s9 5 14 0 9-5 14 0 9 5 14 0"/><path class="cor cheio" d="M10 36h44l-7 10H17z"/><path d="M22 36V26h16v10M30 26V14M30 14l12 5-12 5"/>',
  pontinhos: '<rect class="cor cheio" x="14" y="14" width="18" height="18"/><path d="M10 10h26v26H10zM36 36h18"/><circle cx="10" cy="10" r="3"/><circle cx="36" cy="10" r="3"/><circle cx="10" cy="36" r="3"/><circle cx="36" cy="36" r="3"/><circle cx="54" cy="36" r="3"/><circle cx="54" cy="10" r="3"/><circle cx="36" cy="54" r="3"/><circle cx="10" cy="54" r="3"/><circle cx="54" cy="54" r="3"/>',
  velha: '<path d="M24 8v48M40 8v48M8 24h48M8 40h48"/><path class="cor" d="M10 10l10 10M20 10L10 20M44 44l10 10M54 44L44 54"/><circle cx="32" cy="32" r="5" stroke-dasharray="3 3"/>',
  zerou: '<rect x="8" y="14" width="24" height="36" rx="3" transform="rotate(-12 20 32)"/><rect class="cor cheio" x="30" y="12" width="24" height="36" rx="3" transform="rotate(10 42 30)"/><path d="M36 23h11L38 38h11"/>',
  pares: '<rect x="6" y="12" width="24" height="36" transform="rotate(-6 18 30)"/><rect x="34" y="14" width="24" height="36" transform="rotate(6 46 32)"/><circle class="cor cheio" cx="18" cy="30" r="6"/><circle class="cor cheio" cx="46" cy="32" r="6"/>',
  puxa: '<path d="M4 32h56M8 26v12M14 26v12M50 26v12M56 26v12"/><path class="cor cheio" d="M27 24h10v22l-5-5-5 5z"/>',
  cores: '<path d="M8 12h48v28H8z"/><path class="cor" d="M16 32l5-14 5 14M18 28h6M32 18h8L32 32h8M46 18v14h5"/><circle class="cor cheio" cx="18" cy="52" r="5"/><circle cx="32" cy="52" r="5"/><circle cx="46" cy="52" r="5"/>',
  genius: '<path d="M30 8v22H8A24 24 0 0 1 30 8zM34 56V34h22a24 24 0 0 1-22 22zM8 34h22v22A24 24 0 0 1 8 34z"/><path class="cor cheio" d="M34 8a24 24 0 0 1 22 22H34z"/>',
  dilema: '<path d="M32 58V8M32 14H10l-5 7 5 7h22"/><path class="cor cheio" d="M32 32h22l5 7-5 7H32z"/>',
  escala: '<path d="M6 40h52M6 32v16M58 32v16M19 36v8M45 36v8"/><path class="cor cheio" d="M32 34l-7-14h14z"/>',
  emoji: '<circle cx="32" cy="32" r="25"/><path d="M22 24v5M42 24v5"/><path class="cor" d="M20 38c5 10 19 10 24 0"/>',
  lista: '<circle cx="32" cy="36" r="22"/><path d="M26 6h12M32 6v8"/><path class="cor" d="M32 36V22M32 36l9 6"/>',
  vd: '<path d="M8 20h30v36H8z"/><path class="cor cheio" d="M28 8h28v36H38V20H28z"/>',
  treta: '<path class="cor cheio" d="M32 6c4 12 18 16 18 32a18 18 0 0 1-36 0c0-8 5-11 7-18 5 3 6 6 6 9 5-6 6-14 5-23z"/>',
  ciume: '<path d="M26 38V12a6 6 0 0 1 12 0v26a11 11 0 1 1-12 0z"/><circle class="cor cheio" cx="32" cy="47" r="6"/><path class="cor" d="M32 41V20"/>',
}
export const arte = (id) => `<svg class="arte" viewBox="0 0 64 64" aria-hidden="true">${DESENHOS[id]}</svg>`

// sorteio igual nos dois celulares: depende só do código da sala
function sorteado(lista, semente) {
  let h = 7
  for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return lista[h % lista.length]
}

// votos: { 1: { jogos, fechado }, 2: ... }   topa: { 1: { jogo: true|false }, 2: ... }
export function apurar(votos, topa, semente, TODOS) {
  const tem = (j, t) => votos[j].jogos.includes(t)
  const comuns = TODOS.filter((t) => tem(1, t) && tem(2, t))
  const solo = TODOS.filter((t) => tem(1, t) !== tem(2, t)).map((id) => {
    const de = tem(1, id) ? 1 : 2
    return { id, de, decide: de === 1 ? 2 : 1, resposta: topa[de === 1 ? 2 : 1][id] }
  })
  const r = { comuns, solo, lista: [], sorteio: false, etapa: 1 }
  if (!votos[1].fechado || !votos[2].fechado || !(comuns.length + solo.length)) return r
  if (solo.some((s) => s.resposta === undefined)) return { ...r, etapa: 2 }
  let entram = [...comuns, ...solo.filter((s) => s.resposta).map((s) => s.id)]
  if (!entram.length) {
    // ninguém cedeu: a sorte escolhe um jogo de cada um
    r.sorteio = true
    entram = [1, 2].map((j) => solo.filter((s) => s.de === j).map((s) => s.id)).filter((l) => l.length).map((l) => sorteado(l, semente))
  }
  return { ...r, etapa: 3, lista: TODOS.filter((t) => entram.includes(t)) }
}

let filtro = 'todos' // tipo de jogo aberto na galeria deste celular
export const filtrar = (t) => { filtro = t }

let vistos = null // votos do outro que já apareceram, pra animar só o que chegou agora

// Em que passo da votação os dois estão. Fica sempre no alto, pra ninguém achar que o jogo já começou.
const passos = (n) => `<ol class="passos" aria-label="Passo ${n} de 3">${['Votar', 'Combinar', 'Jogar'].map((t, k) => `<li class="${k + 1 === n ? 'agora' : k + 1 < n ? 'foi' : ''}">${t}</li>`).join('')}</ol>`

export function telaVotacao(st, { esc, nome, eu, outro, placar, jogos, robo }) {
  const { etapa, comuns, solo, lista, sorteio } = st.votacao
  const E = eu(), O = outro()
  const n = (j) => esc(nome(j))
  const dele = st.escolhas[O].jogos
  const novos = vistos ? dele.filter((t) => !vistos.includes(t)) : []
  vistos = dele
  const nomes = (l) => l.map((t) => JOGOS[t].nome).join(', ')

  if (etapa === 1) {
    const fechei = st.escolhas[E].fechado, fechou = st.escolhas[O].fechado, meus = st.escolhas[E].jogos
    const voto = (j, id) => {
      const votou = st.escolhas[j].jogos.includes(id)
      return `<span class="voto ${j === E ? 'meu' : 'dele'} ${votou ? 'on' : ''} ${j === O && novos.includes(id) ? 'novo' : ''}">${votou ? (j === E ? 'Você' : n(j)) : ''}</span>`
    }
    const card = (id) => {
      const meu = meus.includes(id), del = dele.includes(id)
      return `
      <li><button class="card ${meu ? 'on' : ''} ${meu && del ? 'match' : ''}" data-acao="escolher" data-jogo="${id}" aria-pressed="${meu}" ${fechei ? 'disabled' : ''}
        aria-label="${esc(JOGOS[id].nome)}. ${esc(JOGOS[id].curta)}${del ? ` ${n(O)} votou.` : ''}">
        ${arte(id)}
        <b>${JOGOS[id].nome}</b><small>${JOGOS[id].curta}</small>
        ${robo ? '' : `<span class="votos">${voto(1, id)}${voto(2, id)}</span>`}
      </button></li>`
    }
    // quantos votos cada tipo tem, pra ninguém perder o voto do outro numa aba fechada
    const marcas = (l) => [[meus, 'meu'], [dele, 'dele']].map(([v, c]) => { const q = v.filter((t) => l.includes(t)).length; return q ? `<i class="${c}">${q}</i>` : '' }).join('')
    const doTipo = (t) => jogos.filter((id) => t === 'todos' || JOGOS[id].tipo === t)
    const abas = ['todos', ...Object.keys(TIPOS)].map((t) => `<button data-acao="filtrar" data-tipo="${t}" aria-pressed="${filtro === t}"><b>${TIPOS[t]?.nome || 'Todos'}</b><span>${marcas(doTipo(t))}</span></button>`).join('')
    const grupos = robo ? `<ol class="galeria">${jogos.map(card).join('')}</ol>` : Object.keys(TIPOS).filter((t) => filtro === 'todos' || filtro === t).map((t) => `
      <h2 class="grupo">${TIPOS[t].nome}</h2>
      <ol class="galeria ${fechei ? 'fechada' : ''}">${doTipo(t).map(card).join('')}</ol>`).join('')
    const situacao = fechei
      ? `<b>Seu voto está guardado.</b> Falta ${n(O)} terminar de escolher.`
      : fechou ? `<b>${n(O)} já terminou.</b> Falta só você.`
      : dele.length ? `${n(O)} marcou ${dele.length} ${dele.length === 1 ? 'jogo' : 'jogos'} e ainda está escolhendo.` : `${n(O)} ainda está olhando os jogos.`
    return `
    <section class="tela lobby">
      ${robo ? '' : passos(1)}
      <h1>${robo ? 'O que vamos jogar?' : fechei ? `Esperando ${n(O)}` : 'Marque os jogos que você quer'}</h1>
      ${robo ? escolhaDeNivel() : ''}
      ${placar}${vitrine}
      <div class="ancora"></div>
      ${robo ? '' : `<div class="abas" role="group" aria-label="Tipo de jogo">${abas}</div>`}
      ${grupos}
      <div class="pe">
        ${robo ? '' : `<p class="situacao">${situacao}</p>`}
        ${fechei
          ? '<button class="btn largo fantasma" data-acao="reabrir-voto">Mudar meus votos</button>'
          : `<button class="btn largo" data-acao="fechar-voto" ${meus.length ? '' : 'disabled'}>${meus.length ? `${robo ? 'Jogar' : 'Terminei'}: ${meus.length} ${meus.length === 1 ? 'jogo' : 'jogos'}` : 'Marque pelo menos um'}</button>`}
      </div>
    </section>`
  }

  if (etapa === 2) {
    // uma pergunta por vez: quem não votou no jogo diz se quer jogar também
    const minhas = solo.filter((s) => s.decide === E)
    const agora = minhas.find((s) => s.resposta === undefined)
    const faltam = solo.filter((s) => s.decide === O && s.resposta === undefined)
    const certos = comuns.length ? `<p class="garantidos"><b>Já estão na lista:</b> ${nomes(comuns)}</p>` : ''
    if (agora) return `
    <section class="tela lobby">
      ${passos(2)}
      <p class="contexto">${minhas.length > 1 ? `${minhas.indexOf(agora) + 1} de ${minhas.length}` : ''}</p>
      <div class="proposta">${arte(agora.id)}<p>${n(agora.de)} escolheu</p><h1>${JOGOS[agora.id].nome}</h1><p>${JOGOS[agora.id].curta}</p></div>
      ${certos}
      <div class="pe">
        <p class="situacao"><b>Você também quer jogar esse?</b></p>
        <div class="par"><button class="btn" data-acao="topar" data-jogo="${agora.id}" data-v="1">Sim, pode entrar</button><button class="btn fantasma" data-acao="topar" data-jogo="${agora.id}" data-v="0">Não, tira da lista</button></div>
      </div>
    </section>`
    return `
    <section class="tela lobby">
      ${passos(2)}
      <h1>Agora é com ${n(O)}</h1>
      <p class="contexto">Só você escolheu ${faltam.length === 1 ? 'este jogo' : 'estes jogos'}. ${n(O)} está dizendo se quer jogar também.</p>
      <ol class="disputa">${faltam.map((s) => `<li>${arte(s.id)}<div><b>${JOGOS[s.id].nome}</b></div><span class="pulso"></span></li>`).join('')}</ol>
      ${certos}
      <div class="pe"><p class="situacao">Você não precisa fazer nada agora.</p><button class="btn largo fantasma" data-acao="reabrir-voto">Mudar meus votos</button></div>
    </section>`
  }

  const fora = solo.filter((s) => !lista.includes(s.id))
  return `
    <section class="tela lobby">
      ${passos(3)}
      <h1>${sorteio ? 'Ninguém cedeu, então a sorte escolheu' : lista.length === 1 ? 'Vocês vão jogar' : `Vocês vão jogar ${lista.length} jogos`}</h1>
      <ol class="disputa sequencia">${lista.map((t, i) => `<li><i>${i + 1}</i>${arte(t)}<div><b>${JOGOS[t].nome}</b></div></li>`).join('')}</ol>
      ${fora.length ? `<p class="garantidos">Ficou pra outro dia: ${nomes(fora.map((s) => s.id))}</p>` : ''}
      <button class="link" data-acao="reabrir-voto">Refazer a votação</button>
      <div class="pe">
        <p class="situacao">${st.prontos[E] ? `<b>Tudo certo do seu lado.</b> Começa quando ${n(O)} tocar em Começar.` : st.prontos[O] ? `<b>${n(O)} já tocou em Começar.</b> Falta você.` : 'Começa quando os dois tocarem em Começar.'}</p>
        ${st.prontos[E] ? `<button class="btn largo" disabled><span class="pulso"></span> Esperando ${n(O)}</button>` : '<button class="btn largo" data-acao="pronto">Começar</button>'}
      </div>
    </section>`
}
export const limparVotacao = () => { vistos = null; filtro = 'todos' }
