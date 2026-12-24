// A tela de início e os números de cada dupla.
import deitado from './gato/deitado.svg?raw'
import { esc, ler, svg } from './util.js'
import { avatar, estiloCapa, nomeEnfeitado, placa, temItem, totalNovos } from './visual.js'
import { vitrine } from './loja.js'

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
const AMOSTRAS = [['moldura', 'fone'], ['moldura', 'ondas'], ['moldura', 'folhas'], ['moldura', 'neon'], ['moldura', 'orbita'], ['moldura', 'aura']]

// Base da "Sala" com o lobby: quem está online vira uma vaga para chamar.
// papos: a última mensagem com cada amigo (e quantas faltam ler). resumir: o texto curto dela.
export function telaInicio(eu, amigos, online, papos = {}, resumir = (x) => x.texto ?? '') {
  const h = new Date().getHours()
  const on = amigos.filter((p) => online.has(p.id))
  const novas = (p) => papos[p.id]?.novas ?? 0
  const quando = (p) => (papos[p.id] ? new Date(papos[p.id].criada).getTime() : 0)
  const ordem = [...amigos].sort((a, b) => online.has(b.id) - online.has(a.id) || novas(b) - novas(a) || quando(b) - quando(a))
  const comNovas = amigos.filter(novas)
  const total = comNovas.reduce((s, p) => s + novas(p), 0)
  const ultimo = [...amigos].filter((p) => papos[p.id]).sort((a, b) => quando(b) - quando(a))[0]
  const faltam = AMOSTRAS.filter(([t, k]) => !temItem(eu.visual, t, k))
  const naVaga = ordem.filter((p) => online.has(p.id)).slice(0, 3)

  const recado = total
    ? `Miau. ${comNovas.length === 1 ? `<b>${esc(comNovas[0].nome)}</b> mandou ${plural(total, 'mensagem', 'mensagens')}` : `Você tem <b>${plural(total, 'mensagem nova', 'mensagens novas')}</b>`} enquanto você estava fora.`
    : on.length
      ? 'Miau. Chama alguém, que eu fico de olho no microfone.'
      : 'Zzz. Me acorda quando alguém aparecer.'
  const estado = (p) => {
    if (novas(p)) return `<small class="tem-novas">${esc(resumir(papos[p.id]))}</small>`
    if (online.has(p.id)) return `<small class="ligado">${esc(p.frase || 'Online')}</small>`
    const l = ler('ligacoes-' + p.id, null)
    return `<small>${l ? `Última ligação ${dia(l.fim)}, ${tempo(l.s)}` : 'Offline'}</small>`
  }
  const vaga = (p, voce) => `<article class="vaga ${voce ? 'voce' : ''}" style="${estiloCapa(p)}">
      ${voce ? '<span class="hud canto">Você</span>' : ''}
      ${avatar(p, { tamanho: 'g' })}
      <b>${nomeEnfeitado(p)}</b>
      <span class="hud etiqueta">${voce ? 'Pronto' : esc(p.frase ? p.frase.slice(0, 22) : 'Online')}</span>
      ${voce ? '' : `<div class="acoes-vaga"><button class="ctl" data-ver="${esc(p.id)}" aria-label="Conversar com ${esc(p.nome)}" title="Conversar">${svg('papo')}${novas(p) ? `<b class="novas-n">${novas(p)}</b>` : ''}</button><button class="bt cheio" data-liga="${esc(p.id)}">${svg('ligar')} Chamar</button></div>`}
    </article>`
  const linha = (p) => `<div class="gente-linha ${online.has(p.id) ? 'on' : 'fora'}">${placa(p)}
      <button class="ver" data-ver="${esc(p.id)}" aria-label="Conversar com ${esc(p.nome)}"><span class="com-ponto">${avatar(p, { tamanho: 'p' })}<i class="ponto ${online.has(p.id) ? 'on' : ''}"></i></span><span class="txt">${nomeEnfeitado(p)}${estado(p)}</span>${novas(p) ? `<b class="novas-n">${novas(p) > 99 ? '99+' : novas(p)}</b>` : ''}</button>
      <button class="ctl ${online.has(p.id) ? 'ligar' : ''}" data-liga="${esc(p.id)}" aria-label="Ligar para ${esc(p.nome)}" title="Ligar">${svg('ligar')}</button>
    </div>`
  const u = ultimo && papos[ultimo.id]
  return `<div class="inicio">
    <header class="ola">
      <div><h1>${h < 5 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}, <em>${esc(eu.nome.split(' ')[0])}.</em></h1>
      <p class="sub">${on.length ? `${esc(nomes(on.map((p) => p.nome)))} ${on.length === 1 ? 'está' : 'estão'} por aí.` : 'Ninguém online agora. Assim que alguém abrir o programa, aparece aqui.'}</p></div>
      <div class="recado-gato"><p class="balao">${recado}</p><span class="deitado" aria-hidden="true">${deitado}</span></div>
    </header>
    <section class="lobby">
      <div class="rotulo-linha"><h2 class="rotulo">Lobby</h2><span class="hud">${on.length}/${amigos.length} online${on.length ? ' · clique em chamar para ligar' : ''}</span></div>
      <div class="vagas">${vaga(eu, true)}${naVaga.map((p) => vaga(p)).join('')}<button class="vaga vazia" data-ir="adicionar"><span class="mais">${svg('mais')}</span><span class="hud">Convidar</span></button></div>
    </section>
    <section class="embaixo">
      <div><h2 class="rotulo">Amigos</h2><div class="gente">${ordem.map(linha).join('')}</div></div>
      <div>
        ${u ? `<h2 class="rotulo">Última mensagem</h2><button class="ultima" data-ver="${esc(ultimo.id)}">${avatar(ultimo, { tamanho: 'p' })}<span class="txt"><span>${nomeEnfeitado(ultimo)} <small>${u.de === eu.id ? 'você, ' : ''}${dia(u.criada)}, ${hora(u.criada)}</small></span><span class="o-que">${esc(resumir(u))}</span></span></button>` : ''}
        ${faltam.length ? `<h2 class="rotulo">Loja</h2><button class="vitrine-inicio" data-ir="loja"><span class="amostras">${faltam.slice(0, 3).map(([t, k]) => vitrine(eu, t, k)).join('')}</span><span class="txt"><b>Decorações novas</b><small>${totalNovos} itens, todos grátis</small></span>${svg('seta')}</button>` : ''}
      </div>
    </section>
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
