// Os jogos da sala em grupo: o que aparece na lista, as regras, o conteúdo sorteado e a ordem das fases.
import { gerarConteudo, escolher, textoDoItem, embaralhar } from '../jogos.js'
import { QUEM, IMPOSTOR } from './frases.js'
import { rapidos } from './rapidos.js'
import { festa } from './festa.js'
import { mesas } from './mesa.js'
import { cenas } from './cena.js'
import { pragas, fasesDaPraga, fimDaPraga } from './praga.js'
import { TAREFAS, quantasPragas } from './praga-mapa.js'

export const VELOZ = new URLSearchParams(location.search).has('teste-rapido')

// cheio: ocupa a tela toda. livre: todo mundo joga junto, então quem chega no meio já entra
export const JOGOS_GRUPO = {
  desenho: { nome: 'Desenha aí', curta: 'Um desenha, a turma corre pra adivinhar.', livre: true, regras: ['Cada um desenha na sua vez.', 'Quem adivinha antes ganha mais pontos.', 'Quem desenha ganha quando alguém acerta.'] },
  impostor: { nome: 'Impostor', min: 3, curta: 'Todos sabem a palavra, menos um. Descubram quem.', regras: ['Todo mundo recebe a mesma palavra, menos o impostor.', 'Na sua vez, dê uma pista curta, sem entregar demais.', 'Depois a turma vota em quem está fingindo.'] },
  praga: { nome: 'Praga na estufa', min: 4, curta: 'Cuidem da estufa e descubram quem é a praga.', cheio: true, loja: 'subida', fim: fimDaPraga, regras: ['Ande pela estufa e faça suas tarefas.', 'Uma pessoa é a praga: murcha os outros e sabota.', 'Achou alguém murcho? Avise, conversem e votem.'] },
  zerou: { nome: 'Zerou', curta: 'Combine cor ou número e fique sem cartas primeiro.', cheio: true, loja: 'zerou', regras: ['Jogue uma carta da mesma cor, número ou símbolo.', 'Não tem? Compre uma.', 'Com duas na mão, toque em "Última!" antes de jogar.'] },
  subida: { nome: 'Subida', curta: 'Todos na mesma torre. Chegue primeiro no topo.', cheio: true, livre: true, loja: 'subida', regras: ['Toque pra pular.', 'Só passe pela cor da sua bolha.', 'Quem chega antes ganha mais pontos.'] },
  quem: { nome: 'Quem do grupo?', min: 3, curta: 'Votem em quem combina mais com a frase.', livre: true, regras: ['Aparece uma frase. Vote em alguém da turma.', 'Pode votar em você.', 'Votou igual à maioria, ganha ponto.'] },
  stop: { nome: 'Stop', curta: 'Uma letra, seis categorias, um grito.', livre: true, regras: ['Preencha tudo com a letra sorteada.', 'Quem terminar grita Stop e para todo mundo.', 'Resposta única vale 10. Repetida vale 5.'] },
  dardos: { nome: 'Dardos', curta: 'Cada um no seu alvo, todos ao mesmo tempo.', cheio: true, livre: true, loja: 'dardos', regras: ['Segure o dardo e jogue pra cima, num movimento só.', 'Mais rápido vai mais alto.', 'São nove dardos. O meio vale 50.'] },
  arco: { nome: 'Arco e flecha', curta: 'Cinco flechas, e o alvo cada vez mais longe.', cheio: true, livre: true, loja: 'arco', regras: ['Segure, leve a mira ao alvo e solte.', 'O vento empurra a flecha: mire pro lado contrário.', 'Desistiu do tiro? Leve o dedo até Cancelar.'] },
  mentira: { nome: 'Duas verdades e uma mentira', curta: 'Engane a turma e ache as mentiras.', regras: ['Escreva duas verdades e uma mentira sobre você.', 'Depois ache a mentira de cada um.', 'Acertou, 2 pontos. Enganou alguém, 1 ponto.'] },
  reflexo: { nome: 'Mão rápida', curta: 'Ficou vermelho, toque. Cuidado com a pegadinha.', livre: true, regras: ['Ficou vermelho? Toque.', 'Azul é pegadinha.', 'Os três mais rápidos ganham pontos.'] },
  puxa: { nome: 'Cabo de guerra', curta: 'Dois times, uma corda e muito toque.', cheio: true, livre: true, regras: ['O time é sorteado a cada puxada.', 'Espere o "Já!" e toque sem parar.', 'O time vale 2 pontos. Quem mais tocou ganha mais 1.'] },
  emoji: { nome: 'Só emoji', curta: 'Explique só com emoji. A turma adivinha.', regras: ['Cada um recebe um tema secreto e explica só com emoji.', 'Depois todos adivinham, um por um.', 'Quem acerta antes ganha mais pontos.'] },
  lista: { nome: 'Lista relâmpago', curta: 'Escreva o máximo que der. Repetido não vale.', livre: true, regras: ['Escreva o que combina com o tema.', 'Só vale o que ninguém mais escreveu.', 'Depois a turma corta o que não vale.'] },
  anagrama: { nome: 'Desembaralha', curta: 'Letras bagunçadas, uma palavra escondida.', livre: true, regras: ['As letras estão fora de ordem.', 'Descubra a palavra antes dos outros.', 'Quem acerta antes ganha mais pontos.'] },
  sintonia: { nome: 'Mesma palavra', curta: 'Um tema. Escreva o que os outros escreveriam.', livre: true, regras: ['Aparece um tema. Escreva uma palavra.', 'Pense no que os outros vão escrever.', 'Ganha um ponto por pessoa que escreveu igual.'] },
  dilema: { nome: 'Isso ou aquilo', curta: 'Escolha um lado e veja quem está com você.', livre: true, regras: ['Escolha um dos dois.', 'Ninguém vê antes da hora.', 'Ficou com a maioria, ganha ponto.'] },
  cores: { nome: 'Cor enganosa', curta: 'Está escrito azul, mas a tinta é verde.', cheio: true, livre: true, regras: ['Na primeira rodada, toque na cor da tinta.', 'Na segunda, toque na cor escrita.', 'Errou, perde 1 ponto.'] },
  genius: { nome: 'Sequência', curta: 'Repita a ordem das cores sem errar.', cheio: true, livre: true, unidade: ['ordem', 'ordens'], regras: ['As cores piscam numa ordem.', 'Repita igual. A cada acerto entra mais uma.', 'Errou, acabou.'] },
  pares: { nome: 'Jogo da memória', curta: 'Vire as cartas e ache mais pares.', cheio: true, loja: 'pares', unidade: ['par', 'pares'], regras: ['Na sua vez, vire duas cartas.', 'Iguais? O par é seu, e joga de novo.', 'Ganha quem achar mais pares.'] },
  pontinhos: { nome: 'Pontinhos', curta: 'Ligue os pontos e feche mais quadrados.', cheio: true, unidade: ['quadrado', 'quadrados'], regras: ['Na sua vez, ligue dois pontos vizinhos.', 'Fechou um quadrado? É seu, e joga de novo.', 'Ganha quem fechar mais.'] },
}
export const SECOES = [
  ['Pra rir', ['praga', 'desenho', 'impostor', 'quem', 'mentira', 'emoji', 'sintonia', 'dilema']],
  ['Disputa', ['zerou', 'subida', 'dardos', 'arco', 'puxa', 'reflexo', 'pares', 'pontinhos', 'cores', 'genius']],
  ['De palavra', ['stop', 'lista', 'anagrama']],
]

// ------------------------------------------------------------ conteúdo
const jaSaiu = (banco) => { try { return JSON.parse(localStorage.getItem('quiz-casal:usados'))?.[banco] || [] } catch { return [] } }
const doBanco = (banco, lista, n) => { const r = escolher(lista, n, jaSaiu(banco)); return { r, usados: { [banco]: r.map(textoDoItem) } } }
const variar = (x, n) => Array.from({ length: n }, x)
// o sorteio dos jogos a dois rende poucas palavras por partida: aqui junta quantas vezes precisar
function juntar(tipo, chave, n) {
  const l = [], usados = {}
  for (let t = 0; l.length < n && t < 12; t++) {
    const c = gerarConteudo(tipo, 'amigos')
    for (const x of c[chave].flatMap((r) => (tipo === 'emoji' ? [r[1], r[2]] : [r]))) if (!l.some((y) => textoDoItem(y) === textoDoItem(x))) l.push(x)
    for (const b in c.usados) usados[b] = [...new Set([...(usados[b] || []), ...c.usados[b]])]
  }
  return { l: l.slice(0, n), usados }
}
export function gerarGrupo(tipo, slots) {
  const ordem = embaralhar(slots), N = slots.length
  const proprio = {
    desenho() { const vezes = N <= 3 ? 2 : 1, { l, usados } = juntar('desenho', 'palavras', N * vezes * 3); return { vez: variar((_, n) => ({ j: ordem[n % N], w: l.slice(n * 3, n * 3 + 3) }), N * vezes), usados } },
    emoji() { const vezes = N <= 3 ? 2 : 1, { l, usados } = juntar('emoji', 'rodadas', N * vezes); return { rodadas: variar((_, r) => Object.fromEntries(ordem.map((j, n) => [j, l[(r * N + n) % l.length]])), vezes), ordem, usados } },
    quem() { const { r, usados } = doBanco('quem', QUEM, 8); return { frases: r, usados } },
    impostor() { const { r, usados } = doBanco('impostor', IMPOSTOR.map(([c, w]) => [w, c]), 3); return { rodadas: r.map(([w, cat]) => ({ w, cat, quem: slots[Math.floor(Math.random() * N)], ordem: embaralhar(slots) })), usados } },
    mentira() { const c = gerarConteudo('mentira', 'amigos'); return { tema: c.rodadas[0].tema, ordem: Object.fromEntries(slots.map((j) => [j, embaralhar([0, 1, 2])])), vez: ordem, usados: { mentira: [c.rodadas[0].tema] } } },
    puxa: () => ({ times: variar(() => embaralhar(slots), 3) }),
    zerou: () => ({ rodadas: variar((_, n) => ({ semente: Math.floor(Math.random() * 1e9), ordem: [...slots.slice(n % N), ...slots.slice(0, n % N)] }), N <= 3 ? 2 : 1) }),
    pares: () => ({ ...gerarConteudo('pares', 'amigos'), ordem }),
    pontinhos: () => ({ ordem }),
    praga: () => ({ pragas: embaralhar(slots).slice(0, quantasPragas(N)), lista: Object.fromEntries(slots.map((j) => [j, embaralhar(TAREFAS.map((_, n) => n)).slice(0, 5)])) }),
  }[tipo]
  const c = proprio ? proprio() : gerarConteudo(tipo, 'amigos')
  return c
}

// ------------------------------------------------------------ fases
// cada rodada é uma fase de jogar e uma de ver o resultado
const par = (add, tipo, base, dur) => { const ref = add({ tipo, ...base }); add({ tipo: 'revela', ref, n: base.n, de: base.de, dur }); return ref }
const cada = (add, tipo, lista, dur, faz) => lista.forEach((x, n) => par(add, tipo, { n: n + 1, de: lista.length, ...faz(x, n) }, dur))
const FASES = {
  praga: fasesDaPraga,
  desenho: (c, add) => cada(add, 'desenho', c.vez, 8, (v) => v),
  impostor: (c, add, slots) => c.rodadas.forEach((r, n) => {
    const base = { n: n + 1, de: c.rodadas.length, ...r }
    const papel = add({ tipo: 'papel', ...base }), dicas = []
    for (let v = 0; v < (slots.length <= 4 ? 2 : 1); v++) for (const j of r.ordem) { const x = { tipo: 'dica', ...base, j, volta: v, papel, dicas: [...dicas] }; dicas.push(add(x)) }
    const acusa = add({ tipo: 'acusa', ...base, dicas }), ultima = add({ tipo: 'ultima', ...base, acusa })
    add({ tipo: 'revela', ref: ultima, n: base.n, de: base.de, dur: 12 })
  }),
  quem: (c, add) => cada(add, 'quem', c.frases, 8, (t) => ({ t })),
  dilema: (c, add) => cada(add, 'dilema', c.perguntas, 7, (p) => ({ op: p.opcoes })),
  sintonia: (c, add) => cada(add, 'sintonia', c.temas, 9, (t) => ({ t })),
  mentira(c, add) { const ref = add({ tipo: 'fatos', t: c.tema }); cada(add, 'achafalso', c.vez, 9, (j) => ({ j, esc: ref, ordem: c.ordem[j] })) },
  emoji: (c, add) => c.rodadas.forEach((t, r) => { const ref = add({ tipo: 'emoji', t }); c.ordem.forEach((j, n, a) => par(add, 'adivinha', { n: r * a.length + n + 1, de: a.length * c.rodadas.length, j, w: t[j], esc: ref }, 7)) }),
  stop: (c, add) => c.rodadas.forEach((r, n) => { const base = { n: n + 1, de: c.rodadas.length, ...r }, ref = add({ tipo: 'stop', ...base }); add({ tipo: 'parou', ref, ...base, fixa: true }); par(add, 'corrige', { ref, ...base }, 16) }),
  lista: (c, add) => c.temas.forEach((t, n, a) => { const base = { n: n + 1, de: a.length, t }, ref = add({ tipo: 'lista', ...base }); par(add, 'corta', { ref, ...base }, 14) }),
  reflexo: (c, add) => cada(add, 'reflexo', c.rodadas, 5, (r) => ({ ...r, fixa: true, dur: r.espera / 1000 + 3.5 })),
  anagrama: (c, add) => cada(add, 'anagrama', c.palavras, 6, (p) => p),
  cores: (c, add) => cada(add, 'cores', c.series, 7, (serie, n) => ({ serie, regra: n % 2 ? 'palavra' : 'tinta' })),
  genius: (c, add) => cada(add, 'genius', c.ordens, 7, (ordem) => ({ ordem })),
  puxa: (c, add) => cada(add, 'puxa', c.times, 6, (time) => ({ time, fixa: true })),
  zerou: (c, add) => cada(add, 'zerou', c.rodadas, 9, (r) => r),
  pares: (c, add) => { add({ tipo: 'pares', cartas: c.cartas, ordem: c.ordem }) },
  pontinhos: (c, add) => { add({ tipo: 'pontinhos', ordem: c.ordem }) },
  dardos: (c, add) => { add({ tipo: 'dardos' }) },
  arco: (c, add) => { add({ tipo: 'arco', ventos: c.ventos }) },
  subida: (c, add) => cada(add, 'subida', c.sementes.slice(0, 2), 7, (semente, n) => ({ semente, fase: n ? 2 : 0 })),
}
for (const id in JOGOS_GRUPO) JOGOS_GRUPO[id].fases = FASES[id]

export const TIPOS = {
  ...rapidos, ...festa, ...mesas, ...cenas, ...pragas,
  regras: { completo: (c, j) => !!c.resp[j]?.ok },
  contagem: { semRelogio: true },
  final: {},
  revela: {
    assiste: true,
    html(c) { const r = c.de(c.f.ref); return `<section class="tela revela">${TIPOS[r.f.tipo].revela(r)}<div class="pe"><button class="btn largo fantasma" data-acao="seguir" ${c.minha?.ok || c.espectador ? 'disabled' : ''}>${c.minha?.ok ? 'Esperando a turma' : 'Continuar'}</button></div></section>` },
    depois(c, main) { const r = c.de(c.f.ref); TIPOS[r.f.tipo].revelou?.(r, main) },
    completo: (c, j) => !!c.resp[j]?.ok,
    toque(c, el) { if (el.dataset.acao !== 'seguir') return; el.disabled = true; el.textContent = 'Esperando a turma'; c.gravar({ ok: true }) },
  },
}
