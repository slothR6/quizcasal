// A tela de início e os números de cada dupla.
import deitado from './gato/deitado.svg?raw'
import { esc, ler, svg, logo } from './util.js'
import { avatar, nomeEnfeitado } from './visual.js'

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

const nomes = (l) => (l.length < 3 ? l.join(' e ') : `${l.slice(0, -1).join(', ')} e ${l.at(-1)}`)
const hora = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

// O início é uma mesa, como a ligação: você de um lado, o Cisco no meio e, do outro, quem está online para chamar.
// papos: a última mensagem com cada amigo (e quantas faltam ler). resumir: o texto curto dela.
export function telaInicio(eu, amigos, online, papos = {}, resumir = (x) => x.texto ?? '') {
  const h = new Date().getHours()
  const novas = (p) => papos[p.id]?.novas ?? 0
  const on = amigos.filter((p) => online.has(p.id)).sort((a, b) => novas(b) - novas(a))
  const comNovas = amigos.filter(novas)
  const total = comNovas.reduce((s, p) => s + novas(p), 0)
  const naVaga = on.slice(0, 3)

  const recado = total
    ? `Miau. ${comNovas.length === 1 ? `<b>${esc(comNovas[0].nome)}</b> mandou ${plural(total, 'mensagem', 'mensagens')}` : `Você tem <b>${plural(total, 'mensagem nova', 'mensagens novas')}</b>`}.`
    : on.length
      ? 'Miau. Chama alguém, que eu fico de olho no microfone.'
      : 'Zzz. Me acorda quando alguém aparecer.'
  const vaga = (p) => `<article class="vaga">
      <span class="com-ponto">${avatar(p, { tamanho: 'g' })}<i class="ponto on"></i></span>
      <b>${nomeEnfeitado(p)}</b>
      <span class="hud etiqueta">${esc(p.frase ? p.frase.slice(0, 26) : 'Online')}</span>
      <div class="acoes-vaga"><button class="ctl" data-ver="${esc(p.id)}" aria-label="Conversar com ${esc(p.nome)}" title="Conversar">${svg('papo')}${novas(p) ? `<b class="novas-n">${novas(p)}</b>` : ''}</button><button class="bt cheio" data-liga="${esc(p.id)}">${svg('ligar')} Chamar</button></div>
    </article>`
  return `<div class="inicio ${on.length ? 'tem-gente' : 'sem-gente'}">
    <header class="ola">
      <h1>${h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, <em>${esc(eu.nome.split(' ')[0])}.</em></h1>
      <p class="sub">${on.length ? `${esc(nomes(on.map((p) => p.nome)))} ${on.length === 1 ? 'está' : 'estão'} por aí.` : 'Ninguém online agora. Assim que alguém abrir o programa, aparece aqui.'}</p>
    </header>
    <section class="mesa" aria-label="Quem está aqui">
      <article class="vaga voce">${avatar(eu, { tamanho: 'g' })}<b>${nomeEnfeitado(eu)}</b><span class="hud etiqueta">Você</span></article>
      <div class="elo"><p class="balao">${recado}</p><span class="gato" aria-hidden="true">${on.length ? logo : deitado}</span></div>
      <div class="deles">${naVaga.length ? naVaga.map(vaga).join('') + (on.length > 3 ? `<span class="hud mais-gente">+${on.length - 3} online</span>` : '') : `<button class="vaga vazia" data-ir="adicionar"><span class="mais">${svg('mais')}</span><b>Ninguém por aqui</b><span class="hud">Convidar alguém</span></button>`}</div>
    </section>
    ${total ? `<button class="aviso-novas" data-ir="conversas">${svg('papo')}<span>${plural(total, 'mensagem nova', 'mensagens novas')}</span>${svg('seta')}</button>` : ''}
  </div>`
}

// A aba Conversas: a lista, da mais recente para a mais antiga. Quem nunca conversou fica embaixo.
export function telaConversas(eu, amigos, online, papos = {}, resumir = (x) => x.texto ?? '') {
  const quando = (p) => (papos[p.id] ? new Date(papos[p.id].criada).getTime() : 0)
  const com = amigos.filter((p) => papos[p.id]).sort((a, b) => quando(b) - quando(a))
  const sem = amigos.filter((p) => !papos[p.id]).sort((a, b) => online.has(b.id) - online.has(a.id) || a.nome.localeCompare(b.nome))
  const linha = (p) => {
    const u = papos[p.id]
    const n = u?.novas ?? 0
    return `<button class="papo-linha ${n ? 'com-novas' : ''}" data-ver="${esc(p.id)}">
      <span class="com-ponto">${avatar(p, { tamanho: 'p' })}<i class="ponto ${online.has(p.id) ? 'on' : ''}"></i></span>
      <span class="txt"><span class="nome-linha">${nomeEnfeitado(p)}${u ? `<small class="hud">${dia(u.criada) === 'hoje' ? hora(u.criada) : dia(u.criada)}</small>` : ''}</span>
      <span class="o-que">${u ? `${u.de === eu.id ? 'Você: ' : ''}${esc(resumir(u))}` : online.has(p.id) ? 'Online agora' : 'Diga oi'}</span></span>
      ${n ? `<b class="novas-n">${n > 99 ? '99+' : n}</b>` : ''}
    </button>`
  }
  return `<div class="conversas-lista">
    <header><h1>Conversas</h1><button class="bt" data-ir="adicionar">${svg('mais')} Adicionar amigo</button></header>
    ${com.length ? `<div class="papos">${com.map(linha).join('')}</div>` : '<p class="sub vazio-papos">Nenhuma conversa ainda. Escolha alguém abaixo para mandar a primeira mensagem.</p>'}
    ${sem.length ? `<h2 class="rotulo">Comece uma conversa</h2><div class="papos">${sem.map(linha).join('')}</div>` : ''}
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
