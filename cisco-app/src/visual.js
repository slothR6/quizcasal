// Aparência: temas do programa e enfeites do perfil.
// Tudo que vem do perfil do outro passa por lista fechada ou por validação antes de virar CSS/HTML.
import { esc, corOk, entre, claridade, letraSobre } from './util.js'
import { urlArquivo } from './nuvem.js'
import pataCisco from './gato/pata.svg?raw'
import logoCisco from './gato/logo.svg?raw'
import molduraCisco from './gato/moldura.svg?raw'

// ------------------------------------------------------------------ temas
export const TEMAS = {
  cisco: { nome: 'Cisco', fundo: '#16171b', painel: '#22242b', destaque: '#9fd14a', padrao: 'cisco', fonte: 'redonda', raio: 18 },
  ciscoDia: { nome: 'Cisco de dia', fundo: '#eceee8', painel: '#ffffff', destaque: '#4f7a1f', padrao: 'cisco', fonte: 'redonda', raio: 18 },
  noite: { nome: 'Noite', fundo: '#12141a', painel: '#1b1e27', destaque: '#ff7a66', padrao: 'nenhum', fonte: 'sistema', raio: 14 },
  claro: { nome: 'Dia', fundo: '#f1f3f5', painel: '#ffffff', destaque: '#1f7a63', padrao: 'nenhum', fonte: 'sistema', raio: 14 },
  rosa: { nome: 'Rosa', fundo: '#ffe3ee', painel: '#fff5f9', destaque: '#e0387b', padrao: 'coracoes', fonte: 'redonda', raio: 20 },
  lacinho: { nome: 'Lacinho', fundo: '#ffd3e2', painel: '#ffffff', destaque: '#d9203e', padrao: 'lacos', fonte: 'redonda', raio: 24 },
  gatinho: { nome: 'Gatinho', fundo: '#3a2333', painel: '#4a2e41', destaque: '#ff9ec4', padrao: 'patinhas', fonte: 'redonda', raio: 22 },
  rubi: { nome: 'Rubi', fundo: '#17110f', painel: '#241a18', destaque: '#ff4655', padrao: 'xadrez', fonte: 'sistema', raio: 4 },
  floresta: { nome: 'Floresta', fundo: '#122019', painel: '#1a2d23', destaque: '#8fd694', padrao: 'nenhum', fonte: 'sistema', raio: 14 },
  ceu: { nome: 'Céu', fundo: '#d8ecfb', painel: '#f6fbff', destaque: '#1769aa', padrao: 'estrelas', fonte: 'redonda', raio: 18 },
  arcade: { nome: 'Arcade', fundo: '#0b1026', painel: '#141b3d', destaque: '#ffd23f', padrao: 'estrelas', fonte: 'pixel', raio: 0 },
}
export const FONTES = {
  sistema: { nome: 'Padrão', css: "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif" },
  redonda: { nome: 'Redondinha', css: "'Nunito Variable', 'Segoe UI', sans-serif" },
  cursiva: { nome: 'Cursiva', css: "'Pacifico', 'Segoe Script', cursive" },
  pixel: { nome: 'Pixel', css: "'Press Start 2P', monospace" },
}
// Desenho do Cisco, de 64 para os 24 dos outros
const deCisco = (svg) => `<g transform="scale(.375)">${svg.replace(/<\/?svg[^>]*>/g, '')}</g>`
const DESENHOS = {
  patinhaCisco: deCisco(pataCisco),
  cisco: deCisco(logoCisco),
  pegada: '<path d="M6 14.5Q6 10 12 10T18 14.5Q18 18.5 12 18.5T6 14.5Z"/><ellipse cx="5" cy="8.5" rx="2" ry="2.4"/><ellipse cx="9.3" cy="5.2" rx="2" ry="2.5"/><ellipse cx="14.7" cy="5.2" rx="2" ry="2.5"/><ellipse cx="19" cy="8.5" rx="2" ry="2.4"/><ellipse cx="12" cy="21.6" rx="3.2" ry="1.6"/>',
  bigode: '<path d="M3 10.5Q9 7 15 8.5T22 14.5Q18.5 12.8 14.8 13.6 10 14.6 6 13.6 2.5 12.8 3 10.5Z"/><path d="M6.5 16.5Q9 15.8 10.5 17.6 10 20.2 7.6 20.2 5.6 19.6 6.5 16.5Z"/>',
  coracao: '<path d="M12 20C5 15 3 11.5 3 8.500A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.500C21 11.5 19 15 12 20Z"/>',
  laco: '<path d="M11 12C8 7 4 5 2.5 6.500S2 17 3.5 17.5 8 16 11 12ZM13 12c3-5 7-7 8.5-5.500S22 17 20.5 17.5 16 16 13 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  pata: '<ellipse cx="12" cy="16" rx="5" ry="4"/><circle cx="5.5" cy="11" r="2"/><circle cx="9.5" cy="7" r="2"/><circle cx="14.5" cy="7" r="2"/><circle cx="18.5" cy="11" r="2"/>',
  estrela: '<path d="m12 3 2.6 6 6.4.6-4.8 4.3 1.4 6.300L12 17l-5.6 3.2 1.4-6.300L3 9.6 9.4 9Z"/>',
  petala: '<path d="M12 3c6 5 6 13 0 18-6-5-6-13 0-18Z"/>',
  floco: '<circle cx="12" cy="12" r="6"/>',
}
const desenho = (n) => DESENHOS[n]
export const PADROES = {
  nenhum: { nome: 'Liso' },
  cisco: { nome: 'Patinhas e bigodes', d: 'pegada', d2: 'bigode' },
  coracoes: { nome: 'Corações', d: 'coracao' },
  lacos: { nome: 'Lacinhos', d: 'laco' },
  patinhas: { nome: 'Patinhas', d: 'pata' },
  estrelas: { nome: 'Estrelas', d: 'estrela' },
  xadrez: { nome: 'Xadrez' },
}
function imagemPadrao(chave, cor) {
  if (chave === 'xadrez') return `repeating-conic-gradient(${cor}0d 0 25%, transparent 0 50%)`
  const d = PADROES[chave]?.d
  if (!d) return 'none'
  const f = desenho(d)
  const f2 = desenho(PADROES[chave].d2 ?? d)
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' fill='${cor}' fill-opacity='.17'><g transform='translate(10 10) rotate(-12 12 12)'>${f}</g><g transform='translate(58 58) rotate(14 12 12)'>${f2}</g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(s).replaceAll("'", '%27')}")`
}

// Quem salvou um tema do Cisco na 1.2.0 ficou com as cores antigas gravadas
const ANTIGAS = { cisco: '#1f1e25#2c2a33#f4a6b5', ciscoDia: '#fbe2ea#ffffff#2c2a33' }

export function normalizarTema(t) {
  if (t && ANTIGAS[t.base] === `${t.fundo}${t.painel}${t.destaque}`) t = { base: t.base, imagem: t.imagem, veu: t.veu }
  const base = TEMAS[t?.base] ?? TEMAS.noite
  return {
    base: TEMAS[t?.base] ? t.base : 'noite',
    fundo: corOk(t?.fundo, base.fundo),
    painel: corOk(t?.painel, base.painel),
    destaque: corOk(t?.destaque, base.destaque),
    padrao: PADROES[t?.padrao] ? t.padrao : base.padrao,
    fonte: FONTES[t?.fonte] ? t.fonte : base.fonte,
    raio: entre(t?.raio, 0, 28, base.raio),
    imagem: typeof t?.imagem === 'string' ? t.imagem : null,
    veu: entre(t?.veu, 0, 90, 45),
  }
}

export function aplicarTema(tema) {
  const t = normalizarTema(tema)
  const r = document.documentElement.style
  const url = t.imagem && urlArquivo(t.imagem)
  r.setProperty('--fundo', t.fundo)
  r.setProperty('--painel', t.painel)
  r.setProperty('--destaque', t.destaque)
  r.setProperty('--sobre-destaque', letraSobre(t.destaque))
  r.setProperty('--texto', letraSobre(t.painel))
  r.setProperty('--texto-fundo', letraSobre(t.fundo))
  r.setProperty('--raio', t.raio + 'px')
  r.setProperty('--fonte', FONTES[t.fonte].css)
  r.setProperty('--padrao', url ? `url("${url}")` : imagemPadrao(t.padrao, t.destaque))
  r.setProperty('--padrao-tam', url ? 'cover' : t.padrao === 'xadrez' ? '48px 48px' : '96px 96px')
  r.setProperty('--veu', url ? t.veu + '%' : '0%')
  document.documentElement.dataset.fonte = t.fonte
  document.documentElement.dataset.base = t.base
  document.documentElement.style.colorScheme = claridade(t.painel) > 0.22 ? 'light' : 'dark'
}

// ------------------------------------------------------------------ perfil
export const MOLDURAS = {
  nenhuma: 'Sem moldura',
  cisco: 'Cisco',
  anel: 'Anel duplo',
  giro: 'Luz girando',
  coracoes: 'Corações',
  laco: 'Lacinho',
  orelhas: 'Orelhinhas',
  coroa: 'Coroa',
  estrelas: 'Estrelas',
}
export const EFEITOS = {
  nenhum: { nome: 'Sem efeito' },
  patinhas: { nome: 'Patinhas do Cisco', d: 'patinhaCisco' },
  cisco: { nome: 'Chuva de Cisco', d: 'cisco' },
  coracoes: { nome: 'Chuva de corações', d: 'coracao' },
  estrelas: { nome: 'Estrelas', d: 'estrela' },
  petalas: { nome: 'Pétalas', d: 'petala' },
  neve: { nome: 'Neve', d: 'floco' },
  lacos: { nome: 'Lacinhos', d: 'laco' },
}

export function normalizarVisual(v) {
  return {
    cor1: corOk(v?.cor1, '#ff7a66'),
    cor2: corOk(v?.cor2, '#ffc46b'),
    moldura: MOLDURAS[v?.moldura] ? v.moldura : 'nenhuma',
    efeito: EFEITOS[v?.efeito] ? v.efeito : 'nenhum',
    fonteNome: FONTES[v?.fonteNome] ? v.fonteNome : 'sistema',
    capaY: entre(v?.capaY, 0, 100, 50),
  }
}

const mini = (d, estilo = '') => `<svg viewBox="0 0 24 24" fill="currentColor" style="${estilo}" aria-hidden="true">${desenho(d)}</svg>`
function enfeite(moldura) {
  const volta = (d, n) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2
      return mini(d, `left:${(50 + 52 * Math.sin(a)).toFixed(1)}%;top:${(50 - 52 * Math.cos(a)).toFixed(1)}%`)
    }).join('')
  if (moldura === 'coracoes') return `<i class="volta">${volta('coracao', 8)}</i>`
  if (moldura === 'estrelas') return `<i class="volta">${volta('estrela', 7)}</i>`
  if (moldura === 'cisco') return `<i class="abraco">${molduraCisco}</i>`
  if (moldura === 'laco') return `<i class="topo laco">${mini('laco')}</i>`
  if (moldura === 'orelhas')
    return '<i class="orelhas"><svg viewBox="0 0 100 40" aria-hidden="true"><path d="M8 38 16 3l24 17ZM92 38 84 3 60 20Z" fill="currentColor"/><path d="m15 28 5-15 11 9ZM85 28 80 13l-11 9Z" fill="#fff" opacity=".55"/></svg></i>'
  if (moldura === 'coroa')
    return '<i class="topo coroa"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 18 2 7l5.5 4L12 4l4.5 7L22 7l-1 11Z"/></svg></i>'
  return ''
}

// src: endereço de prévia (blob:) quando a pessoa ainda não salvou
export function avatar(p, { src, tamanho = 'm' } = {}) {
  const v = normalizarVisual(p?.visual)
  const url = src ?? urlArquivo(p?.avatar)
  const miolo = url ? `<img src="${esc(url)}" alt="" draggable="false">` : `<b>${esc((p?.nome || '?')[0].toUpperCase())}</b>`
  return `<span class="avatar av-${tamanho} mold-${v.moldura}" style="--c1:${v.cor1};--c2:${v.cor2};--sobre-c1:${letraSobre(v.cor1)}"><span class="miolo">${miolo}</span>${enfeite(v.moldura)}</span>`
}

export function estiloCapa(p, src) {
  const v = normalizarVisual(p?.visual)
  const url = src ?? urlArquivo(p?.capa)
  return `--c1:${v.cor1};--c2:${v.cor2};${url ? `background-image:url('${esc(url)}');background-position:center ${v.capaY}%` : ''}`
}

export function efeito(p) {
  const v = normalizarVisual(p?.visual)
  const d = EFEITOS[v.efeito].d
  if (!d) return ''
  const grande = ['patinhas', 'cisco'].includes(v.efeito)
  // posições fixas (não aleatórias) para não pular a cada redesenho
  const itens = Array.from({ length: 16 }, (_, i) => {
    const x = (i * 61.8) % 100
    const t = 7 + ((i * 37) % 60) / 10
    return mini(d, `left:${x.toFixed(1)}%;width:${(10 + ((i * 7) % 12)) * (grande ? 2 : 1)}px;animation-duration:${t}s;animation-delay:-${((i * 53) % 90) / 10}s;color:var(--c${(i % 2) + 1})`)
  }).join('')
  return `<div class="efeito" style="--c1:${v.cor1};--c2:${v.cor2}" aria-hidden="true">${itens}</div>`
}

// Quadradinhos de escolha dos ajustes
export const amostraEfeito = (chave) => (EFEITOS[chave].d ? mini(EFEITOS[chave].d) : '')
export const amostraPadrao = (chave, cor) => imagemPadrao(chave, cor)

export const nomeEnfeitado = (p) => `<span class="nome-p" style="font-family:${esc(FONTES[normalizarVisual(p?.visual).fonteNome].css)}">${esc(p?.nome)}</span>`

export function cartaoPerfil(p, { avatarSrc, capaSrc, online, rodape = '' } = {}) {
  return `<article class="cartao">
    <div class="capa" style="${estiloCapa(p, capaSrc)}"></div>
    ${efeito(p)}
    <div class="corpo">
      <div class="linha-av">${avatar(p, { src: avatarSrc, tamanho: 'g' })}${online === undefined ? '' : `<span class="presenca ${online ? 'on' : ''}">${online ? 'Online' : 'Offline'}</span>`}</div>
      <h2>${nomeEnfeitado(p)}</h2>
      <p class="usuario">@${esc(p.usuario)}${p.pronomes ? ` · ${esc(p.pronomes)}` : ''}</p>
      ${p.frase ? `<p class="frase">${esc(p.frase)}</p>` : ''}
      ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
      ${rodape}
    </div>
  </article>`
}

// ------------------------------------------------------------------ imagens
// Foto comum é reduzida antes de enviar (leve para carregar); GIF vai inteiro para não perder a animação.
export async function prepararImagem(arquivo, max) {
  if (!/^image\/(png|jpeg|webp|gif)$/.test(arquivo.type)) throw new Error('Use uma imagem PNG, JPG, WEBP ou GIF.')
  if (arquivo.type === 'image/gif') {
    if (arquivo.size > 10 * 1024 * 1024) throw new Error('Esse GIF tem mais de 10 MB. Escolha um menor.')
    return arquivo
  }
  const bmp = await createImageBitmap(arquivo).catch(() => {
    throw new Error('Não consegui abrir essa imagem.')
  })
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = new OffscreenCanvas(Math.round(bmp.width * k), Math.round(bmp.height * k))
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  return c.convertToBlob({ type: 'image/webp', quality: 0.86 })
}
