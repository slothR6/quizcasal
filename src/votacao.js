// Votação dos jogos, em três etapas:
//   1 galeria:   os dois votam ao mesmo tempo e veem o voto do outro na hora
//   2 desempate: jogo com um voto só vai pra quem não votou dizer se topa
//   3 resultado: a sequência da noite, e os dois dão o pronto
import { JOGOS } from './jogos.js'

const TODOS = Object.keys(JOGOS)
const CURTAS = {
  cinco: 'Adivinhe as cinco coisas que o outro escreveu.',
  desenho: 'Um desenha, o outro vê ao vivo e chuta.',
  mentira: 'Ache a mentira no meio das verdades.',
  sintonia: 'Um tema, uma palavra. Tentem escrever igual.',
  quiz: 'Perguntas sobre vocês em três rodadas.',
  stop: 'Uma letra, seis categorias, um grito.',
  reflexo: 'A tela muda de cor. Toque primeiro.',
  anagrama: 'Letras bagunçadas, uma palavra escondida.',
  ciume: 'Quem estourar o termômetro primeiro perde.',
}
const DESENHOS = {
  cinco: '<path d="M10 12h4M10 22h4M10 32h4M10 42h4M10 52h4M22 12h32M22 22h20M22 32h28M22 42h16"/><path class="cor" d="M22 52h24"/>',
  desenho: '<path d="M44 8l12 12-30 30-15 3 3-15z"/><path d="M38 14l12 12"/><path class="cor" d="M10 58c8-6 12 4 20-1s12 3 24-1"/>',
  mentira: '<rect x="6" y="18" width="20" height="30"/><rect x="38" y="18" width="20" height="30"/><rect class="cor cheio" x="22" y="10" width="20" height="30"/>',
  sintonia: '<circle cx="24" cy="32" r="17"/><circle cx="40" cy="32" r="17"/><path class="cor cheio" d="M32 17a17 17 0 0 1 0 30 17 17 0 0 1 0-30z"/>',
  quiz: '<path d="M6 10h34v24H20l-8 8v-8H6z"/><path class="cor" d="M46 24h12v22h-6v8l-8-8H28v-6"/>',
  stop: '<path d="M21 6h22l15 15v22L43 58H21L6 43V21z"/><path class="cor" d="M20 32h24"/>',
  reflexo: '<circle cx="32" cy="32" r="25"/><path class="cor cheio" d="M36 12L20 36h11l-3 16 16-24H33z"/>',
  anagrama: '<rect x="5" y="24" width="16" height="16" transform="rotate(-12 13 32)"/><rect class="cor cheio" x="24" y="16" width="16" height="16" transform="rotate(8 32 24)"/><rect x="43" y="28" width="16" height="16" transform="rotate(-6 51 36)"/>',
  ciume: '<path d="M26 38V12a6 6 0 0 1 12 0v26a11 11 0 1 1-12 0z"/><circle class="cor cheio" cx="32" cy="47" r="6"/><path class="cor" d="M32 41V20"/>',
}
const arte = (id) => `<svg class="arte" viewBox="0 0 64 64" aria-hidden="true">${DESENHOS[id]}</svg>`

// sorteio igual nos dois celulares: depende só do código da sala
function sorteado(lista, semente) {
  let h = 7
  for (const c of semente) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return lista[h % lista.length]
}

// votos: { 1: { jogos, fechado }, 2: ... }   topa: { 1: { jogo: true|false }, 2: ... }
export function apurar(votos, topa, semente) {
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

let vistos = null // votos do outro que já apareceram, pra animar só o que chegou agora

export function telaVotacao(st, { esc, nome, eu, outro, placar }) {
  const { etapa, comuns, solo, lista, sorteio } = st.votacao
  const E = eu(), O = outro()
  const n = (j) => esc(nome(j))
  const dele = st.escolhas[O].jogos
  const novos = vistos ? dele.filter((t) => !vistos.includes(t)) : []
  vistos = dele

  if (etapa === 1) {
    const fechei = st.escolhas[E].fechado, meus = st.escolhas[E].jogos
    const selo = (j, id) => {
      const votou = st.escolhas[j].jogos.includes(id)
      return `<span class="voto s${j} ${votou ? 'on' : ''} ${j === O && novos.includes(id) ? 'novo' : ''}">${votou ? n(j) : ''}</span>`
    }
    const cards = TODOS.map((id) => {
      const meu = meus.includes(id), del = dele.includes(id)
      return `
      <li><button class="card ${meu ? 'on' : ''} ${meu && del ? 'match' : ''}" data-acao="escolher" data-jogo="${id}" aria-pressed="${meu}" ${fechei ? 'disabled' : ''}
        aria-label="${esc(JOGOS[id].nome)}. ${esc(CURTAS[id])}${del ? ` ${n(O)} votou.` : ''}">
        ${arte(id)}
        <b>${JOGOS[id].nome}</b><small>${CURTAS[id]}</small>
        <span class="votos">${selo(1, id)}${selo(2, id)}</span>
      </button></li>`
    }).join('')
    const status = (j) => {
      const e = st.escolhas[j], q = e.jogos.length
      return `<li><span>${n(j)}</span><span class="status ${e.fechado ? 'ok' : ''}">${e.fechado ? 'Fechou' : q ? `${q} ${q === 1 ? 'voto' : 'votos'}` : 'Votando'}</span></li>`
    }
    return `
    <section class="tela lobby">
      <h1>O que vai ser hoje<em>?</em></h1>
      <p class="contexto">Toque nos jogos que você quer. Os votos de ${n(O)} aparecem aqui na hora.</p>
      ${placar}
      <ol class="galeria">${cards}</ol>
      <div class="rodape-pronto">
        <ol class="indice prontos">${status(1)}${status(2)}</ol>
        ${fechei
          ? `<button class="btn largo vazado" data-acao="reabrir-voto">Mudar voto</button>`
          : `<button class="btn largo" data-acao="fechar-voto" ${meus.length ? '' : 'disabled'}>Fechar voto</button>`}
      </div>
    </section>`
  }

  if (etapa === 2) {
    const faltaEu = solo.some((s) => s.decide === E && s.resposta === undefined)
    const item = (s) => {
      const meuCaso = s.decide === E
      const fim = s.resposta === undefined ? '' : s.resposta ? 'Topou' : 'Ficou de fora'
      return `
      <li class="${s.resposta === false ? 'fora' : ''}">${arte(s.id)}
        <div><b>${JOGOS[s.id].nome}</b><small>${meuCaso ? `${n(s.de)} quer jogar. Você topa?` : `Você pediu. ${n(s.decide)} decide.`}</small></div>
        ${meuCaso
          ? `<span class="topa">
              <button class="mini ${s.resposta === true ? 'on' : ''}" data-acao="topar" data-jogo="${s.id}" data-v="1" aria-pressed="${s.resposta === true}">Topo</button>
              <button class="mini ${s.resposta === false ? 'on' : ''}" data-acao="topar" data-jogo="${s.id}" data-v="0" aria-pressed="${s.resposta === false}">Hoje não</button>
            </span>`
          : `<span class="status ${s.resposta ? 'ok' : ''}">${fim || 'Pensando'}</span>`}
      </li>`
    }
    return `
    <section class="tela lobby desempate">
      <p class="sobretitulo">Desempate</p>
      <h1>Só um votou<em>.</em></h1>
      <p class="contexto">Quem não votou decide se entra na sequência.</p>
      <ol class="disputa">${[...solo].sort((a, b) => (b.decide === E) - (a.decide === E)).map(item).join('')}</ol>
      ${comuns.length ? `<p class="garantidos">Já garantidos, com voto dos dois: <b>${comuns.map((t) => JOGOS[t].nome).join(', ')}</b></p>` : ''}
      ${faltaEu ? '' : `<p class="espera"><span class="pulso"></span> ${n(O)} ainda está decidindo</p>`}
      <button class="link" data-acao="reabrir-voto">Voltar pra votação</button>
    </section>`
  }

  const fora = solo.filter((s) => !lista.includes(s.id))
  const linha = (j) => `<li><span>${n(j)}</span><span class="status ${st.prontos[j] ? 'ok' : ''}">${st.prontos[j] ? 'Pronto' : 'Falta o ok'}</span></li>`
  return `
    <section class="tela lobby">
      <p class="sobretitulo">${sorteio ? 'Ninguém cedeu, a sorte escolheu' : 'Votação encerrada'}</p>
      <h1>${lista.length === 1 ? 'Deu esse' : 'A sequência de hoje'}<em>.</em></h1>
      <ol class="disputa sequencia">${lista.map((t, i) => {
        const s = solo.find((x) => x.id === t)
        return `<li><i>${i + 1}</i>${arte(t)}<div><b>${JOGOS[t].nome}</b><small>${!s ? 'Voto dos dois' : sorteio ? `Pedido de ${n(s.de)}, no sorteio` : `Pedido de ${n(s.de)}, ${n(s.decide)} topou`}</small></div></li>`
      }).join('')}</ol>
      ${fora.length ? `<p class="garantidos">Ficou pra outro dia: ${fora.map((s) => JOGOS[s.id].nome).join(', ')}</p>` : ''}
      <button class="link" data-acao="reabrir-voto">Voltar pra votação</button>
      <div class="rodape-pronto">
        <ol class="indice prontos">${linha(1)}${linha(2)}</ol>
        ${st.prontos[E]
          ? `<p class="espera"><span class="pulso"></span> Esperando ${n(O)}</p>`
          : '<button class="btn largo" data-acao="pronto">Tô pronto</button>'}
      </div>
    </section>`
}
export const limparVotacao = () => { vistos = null }
