// A tela de início e os números de cada dupla.
import deitado from './gato/deitado.svg?raw'
import { esc, ler, svg } from './util.js'
import { avatar, estiloCapa, nomeEnfeitado, temItem, totalNovos } from './visual.js'
import { cartaoItem } from './loja.js'

export const dia = (d) => {
  const hoje = new Date()
  const ontem = new Date(hoje - 864e5)
  d = new Date(d)
  if (d.toDateString() === hoje.toDateString()) return 'hoje'
  if (d.toDateString() === ontem.toDateString()) return 'ontem'
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', ...(d.getFullYear() === hoje.getFullYear() ? {} : { year: 'numeric' }) })
}
export const tempo = (s) => (s < 60 ? 'menos de 1 min' : s < 3600 ? `${Math.floor(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`)
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`

const VITRINE = [['moldura', 'fogo'], ['moldura', 'gatinha'], ['placa', 'torii'], ['efeito', 'medusas'], ['tema', 'morango'], ['moldura', 'rosquinha'], ['efeito', 'lanches'], ['placa', 'teia']]

export function telaInicio(eu, amigos, online) {
  const h = new Date().getHours()
  const on = amigos.filter((p) => online.has(p.id))
  const recentes = amigos.map((p) => ({ p, l: ler('ligacoes-' + p.id, null) })).filter((x) => x.l).sort((a, b) => b.l.fim - a.l.fim).slice(0, 4)
  const novidades = VITRINE.filter(([t, k]) => !temItem(eu.visual, t, k)).slice(0, 4)
  const presente = (p) => `<article><button class="ver" data-ver="${esc(p.id)}" aria-label="Ver perfil de ${esc(p.nome)}"><span class="capa" style="${estiloCapa(p)}"></span>${avatar(p, { tamanho: 'v' })}<b>${nomeEnfeitado(p)}</b><small>${esc(p.frase || '@' + p.usuario)}</small></button><button class="bt cheio" data-liga="${esc(p.id)}">${svg('ligar')} Ligar</button></article>`
  const recente = ({ p, l }) => `<div><button class="ver" data-ver="${esc(p.id)}">${avatar(p, { tamanho: 'p' })}<span class="txt">${nomeEnfeitado(p)}<small>${dia(l.fim)}, ${tempo(l.s)}</small></span></button><button class="ctl" data-liga="${esc(p.id)}" aria-label="Ligar para ${esc(p.nome)}" title="Ligar">${svg('ligar')}</button></div>`
  return `<div class="inicio">
    <header><div><h1>${h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, ${esc(eu.nome.split(' ')[0])}</h1>
      <p class="sub">${on.length ? 'Clique em alguém para ver o perfil, ou ligue direto.' : 'Ninguém online agora. Assim que alguém abrir o programa, aparece aqui.'}</p></div>
      <span class="deitado" aria-hidden="true">${deitado}</span></header>
    ${on.length ? `<section><h2>Online agora</h2><div class="presentes">${on.map(presente).join('')}</div></section>` : ''}
    ${recentes.length ? `<section><h2>Últimas ligações</h2><div class="recentes">${recentes.map(recente).join('')}</div></section>` : ''}
    ${novidades.length ? `<section><div class="titulo"><h2>Chegou na loja</h2><p>${totalNovos} decorações novas, todas grátis</p><button class="bt" data-ir="loja">Ver a loja</button></div><div class="itens">${novidades.map(([t, k]) => cartaoItem(eu, t, k)).join('')}</div></section>` : ''}
    <section class="atalhos"><button class="bt" data-ir="jogos">${svg('jogo')} Minigames</button><button class="bt" data-ir="adicionar">${svg('mais')} Adicionar amigo</button><button class="bt" data-ir="perfil">${svg('lapis')} Editar perfil</button></section>
  </div>`
}

// n: o que o banco somou para esta dupla (cv_estatisticas)
export function vocesDois(p, n) {
  if (!n) return '<div class="nos-dois"><h2>Vocês dois</h2><p class="sub">As horas de ligação, de tela e as músicas de vocês começam a contar na próxima ligação.</p></div>'
  const semana = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][n.semana]
  const fatos = [
    ['Ligações', `${n.ligacoes}, em ${plural(n.dias, 'dia', 'dias')}`],
    ['Mais longa', tempo(n.maior)],
    n.tela_eu && ['Você transmitiu', tempo(n.tela_eu)],
    n.tela_outro && [`${esc(p.nome)} transmitiu`, tempo(n.tela_outro)],
    n.musicas && ['Músicas juntos', n.musicas],
    n.ligacoes > 2 && ['Costumam se ligar', `${semana}, perto das ${n.hora} h`],
  ].filter(Boolean)
  return `<div class="nos-dois"><h2>Vocês dois</h2><p class="total"><b>${tempo(n.segundos)}</b> em ligação</p><dl>${fatos.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl></div>`
}

export function meuTotal(numeros) {
  const l = Object.values(numeros ?? {})
  if (!l.length) return ''
  const soma = (k) => l.reduce((s, n) => s + n[k], 0)
  return `<p class="meu-total"><b>${tempo(soma('segundos'))}</b> em ${plural(soma('ligacoes'), 'ligação', 'ligações')}${soma('tela_eu') ? `, <b>${tempo(soma('tela_eu'))}</b> transmitindo` : ''}</p>`
}
