// Aparência: temas do programa e enfeites do perfil.
// Tudo que vem do perfil do outro passa por lista fechada ou por validação antes de virar CSS/HTML.
import { esc, corOk, entre, claridade, letraSobre } from './util.js'
import { urlArquivo } from './nuvem.js'
import pataCisco from './gato/pata.svg?raw'
import logoCisco from './gato/logo.svg?raw'
import molduraCisco from './gato/moldura.svg?raw'
import { ENFEITES, PLACAS_DESENHO } from './enfeites.js'

// ------------------------------------------------------------------ temas
export const TEMAS = {
  cisco: { nome: 'Cisco', fundo: '#1c1d22', painel: '#26282e', destaque: '#7c83f2', padrao: 'nenhum', fonte: 'moderna', raio: 10 },
  ciscoDia: { nome: 'Cisco de dia', fundo: '#e9eaee', painel: '#ffffff', destaque: '#5b62d6', padrao: 'nenhum', fonte: 'moderna', raio: 10 },
  noite: { nome: 'Noite', fundo: '#12141a', painel: '#1b1e27', destaque: '#ff7a66', padrao: 'nenhum', fonte: 'sistema', raio: 14 },
  claro: { nome: 'Dia', fundo: '#f1f3f5', painel: '#ffffff', destaque: '#1f7a63', padrao: 'nenhum', fonte: 'sistema', raio: 14 },
  rosa: { nome: 'Rosa', fundo: '#ffe3ee', painel: '#fff5f9', destaque: '#e0387b', padrao: 'coracoes', fonte: 'redonda', raio: 20 },
  lacinho: { nome: 'Lacinho', fundo: '#ffd3e2', painel: '#ffffff', destaque: '#d9203e', padrao: 'lacos', fonte: 'redonda', raio: 24 },
  gatinho: { nome: 'Gatinho', fundo: '#3a2333', painel: '#4a2e41', destaque: '#ff9ec4', padrao: 'patinhas', fonte: 'redonda', raio: 22 },
  rubi: { nome: 'Rubi', fundo: '#17110f', painel: '#241a18', destaque: '#ff4655', padrao: 'xadrez', fonte: 'sistema', raio: 4 },
  floresta: { nome: 'Floresta', fundo: '#122019', painel: '#1a2d23', destaque: '#8fd694', padrao: 'nenhum', fonte: 'sistema', raio: 14 },
  ceu: { nome: 'Céu', fundo: '#d8ecfb', painel: '#f6fbff', destaque: '#1769aa', padrao: 'estrelas', fonte: 'redonda', raio: 18 },
  arcade: { nome: 'Arcade', fundo: '#0b1026', painel: '#141b3d', destaque: '#ffd23f', padrao: 'estrelas', fonte: 'pixel', raio: 0 },
  aquario: { nome: 'Aquário', fundo: '#06232b', painel: '#0d333d', destaque: '#6fe3d2', padrao: 'peixes', fonte: 'redonda', raio: 20 },
  neon: { nome: 'Neon', fundo: '#0b0a14', painel: '#161424', destaque: '#25e8c0', padrao: 'xadrez', fonte: 'tecno', raio: 3 },
  brasa: { nome: 'Brasa', fundo: '#1a0f0b', painel: '#2a1812', destaque: '#ff8f45', padrao: 'nenhum', fonte: 'sistema', raio: 10 },
  orbita: { nome: 'Órbita', fundo: '#0d0f24', painel: '#181b3a', destaque: '#bba8ff', padrao: 'estrelas', fonte: 'redonda', raio: 18 },
  morango: { nome: 'Leite com morango', fundo: '#ffd9e0', painel: '#fffaf6', destaque: '#d42a45', padrao: 'vichy', fonte: 'redonda', raio: 24 },
  travessa: { nome: 'Noite travessa', fundo: '#17111f', painel: '#241a30', destaque: '#ff86c2', padrao: 'morcegos', fonte: 'redonda', raio: 18 },
  algodao: { nome: 'Algodão', fundo: '#cfe6fb', painel: '#fbfdff', destaque: '#3f78b8', padrao: 'nuvens', fonte: 'redonda', raio: 26 },
  sakura: { nome: 'Sakura', fundo: '#f7dde4', painel: '#fffbfa', destaque: '#a83a5b', padrao: 'sakura', fonte: 'redonda', raio: 16 },
  masmorra: { nome: 'Masmorra', fundo: '#14161c', painel: '#23262f', destaque: '#e0b050', padrao: 'nenhum', fonte: 'sistema', raio: 5 },
  abissal: { nome: 'Abissal', fundo: '#030c1c', painel: '#0a1a33', destaque: '#58c4ff', padrao: 'nenhum', fonte: 'redonda', raio: 22 },
  natal: { nome: 'Natal', fundo: '#10261b', painel: '#183527', destaque: '#ff6b62', padrao: 'flocos', fonte: 'redonda', raio: 18 },
  padaria: { nome: 'Padaria', fundo: '#f3dfc6', painel: '#fffaf2', destaque: '#8f4a24', padrao: 'nenhum', fonte: 'redonda', raio: 22 },
  chuva: { nome: 'Dia de chuva', fundo: '#d9e1e8', painel: '#f7f9fb', destaque: '#35597f', padrao: 'nenhum', fonte: 'redonda', raio: 16 },
}
export const FONTES = {
  sistema: { nome: 'Padrão', css: "'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif" },
  moderna: { nome: 'Moderna', css: "'Plus Jakarta Sans Variable', 'Segoe UI', sans-serif" },
  redonda: { nome: 'Redondinha', css: "'Nunito Variable', 'Segoe UI', sans-serif" },
  cursiva: { nome: 'Cursiva', css: "'Pacifico', 'Segoe Script', cursive" },
  pixel: { nome: 'Pixel', css: "'Press Start 2P', monospace" },
  tecno: { nome: 'Futurista', css: "'Orbitron', 'Segoe UI', sans-serif" },
  gibi: { nome: 'Gibi', css: "'Bangers', 'Segoe UI', sans-serif" },
  mao: { nome: 'À mão', css: "'Caveat', 'Segoe Print', cursive" },
}
// Desenho do Cisco, de 64 para os 24 dos outros
const deCisco = (svg) => `<g transform="scale(.375)">${svg.replace(/<\/?svg[^>]*>/g, '')}</g>`
const DESENHOS = {
  patinhaCisco: deCisco(pataCisco),
  cisco: deCisco(logoCisco),
  pegada: '<path d="M6 14.5Q6 10 12 10T18 14.5Q18 18.5 12 18.5T6 14.5Z"/><ellipse cx="5" cy="8.5" rx="2" ry="2.4"/><ellipse cx="9.3" cy="5.2" rx="2" ry="2.5"/><ellipse cx="14.7" cy="5.2" rx="2" ry="2.5"/><ellipse cx="19" cy="8.5" rx="2" ry="2.4"/><ellipse cx="12" cy="21.6" rx="3.2" ry="1.6"/>',
  bigode: '<path d="M3 10.5Q9 7 15 8.5T22 14.5Q18.5 12.8 14.8 13.6 10 14.6 6 13.6 2.5 12.8 3 10.5Z"/><path d="M6.5 16.5Q9 15.8 10.5 17.6 10 20.2 7.6 20.2 5.6 19.6 6.5 16.5Z"/>',
  coracao: '<path d="M12 20C5 15 3 11.5 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 11.5 19 15 12 20Z"/>',
  laco: '<path d="M11 12C8 7 4 5 2.5 6.5S2 17 3.5 17.5 8 16 11 12ZM13 12c3-5 7-7 8.5-5.5S22 17 20.5 17.5 16 16 13 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  pata: '<ellipse cx="12" cy="16" rx="5" ry="4"/><circle cx="5.5" cy="11" r="2"/><circle cx="9.5" cy="7" r="2"/><circle cx="14.5" cy="7" r="2"/><circle cx="18.5" cy="11" r="2"/>',
  estrela: '<path d="m12 3 2.6 6 6.4.6-4.8 4.3 1.4 6.3L12 17l-5.6 3.2 1.4-6.3L3 9.6 9.4 9Z"/>',
  petala: '<path d="M12 3c6 5 6 13 0 18-6-5-6-13 0-18Z"/>',
  floco: '<circle cx="12" cy="12" r="6"/>',
  bolha: '<circle cx="12" cy="12" r="9" fill-opacity=".18" stroke="currentColor" stroke-width="1.6"/><path d="M7.5 11a5 5 0 0 1 3.5-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  luz: '<circle cx="12" cy="12" r="11" fill-opacity=".16"/><circle cx="12" cy="12" r="7" fill-opacity=".3"/><circle cx="12" cy="12" r="3.5"/>',
  nota: '<path d="M9 17.5V5l11-2.5V15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="6" cy="18" rx="3.6" ry="2.8"/><ellipse cx="17" cy="15.5" rx="3.6" ry="2.8"/>',
  folha: '<path d="M4 20C3 10 9 4 20 4c0 11-6 17-16 16Z"/><path d="M5 19 15 9" stroke="#fff" stroke-opacity=".4" stroke-width="1.4"/>',
  brasa: '<path d="M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2.5-7C11 9 12 6 12 2Z"/>',
  papel: '<path d="M5 6 17 3l2 14-12 4Z"/>',
  risco: '<path d="M2 22 19 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".55"/><circle cx="19.5" cy="4.5" r="2.5"/>',
  peixe: '<path d="M2 12c4-7 11-7 15-1.5L22 6.5v11L17 13.5C13 19 6 19 2 12Z"/><circle cx="7" cy="11" r="1.2" fill="#fff"/>',
  morango: '<path fill="#e8384f" d="M12 22C4 17 2 11 5 8q7-3 14 0c3 3 1 9-7 14Z"/><path fill="#5fae57" d="M12 9 4 7l4-2 4-4 4 4 4 2Z"/><g fill="#ffe08a"><circle cx="8.5" cy="12" r=".9"/><circle cx="15.5" cy="12" r=".9"/><circle cx="12" cy="16" r=".9"/></g>',
  gatinha: '<path fill="#fffaf5" stroke="#d9b9c2" d="M3 13c0-3 .5-7 2-10l5 3h4l5-3c1.5 3 2 7 2 10 0 5-4 8-9 8s-9-3-9-8Z"/><circle cx="8.5" cy="13" r="1.2" fill="#43303a"/><circle cx="15.5" cy="13" r="1.2" fill="#43303a"/><path d="M10.5 16q.8 1 1.5 0 .7 1 1.5 0" fill="none" stroke="#43303a" stroke-linecap="round"/><g fill="#ff9dbb"><circle cx="6" cy="16" r="1.5"/><circle cx="18" cy="16" r="1.5"/></g><path fill="currentColor" d="M17.5 6c-2-3-5-2.5-5 0s3 3 5 0Zm0 0c2-3 5-2.5 5 0s-3 3-5 0Z"/>',
  morcego: '<path d="M12 8 10.5 5.5V8C8 7 4 7 1 10c2 0 3 1 3 3 2-1 4 0 4.5 2 1-1 2.5-.5 3.5 2 1-2.5 2.5-3 3.5-2 .5-2 2.5-3 4.5-2 0-2 1-3 3-3-3-3-7-3-9.5-2V5.5Z"/>',
  fantasma: '<path fill="#f1ecfa" d="M4 21V11a8 8 0 0 1 16 0v10l-3-2.5L14.5 21 12 18.5 9.5 21 7 18.5Z"/><circle cx="9.5" cy="11" r="1.4" fill="#2a2138"/><circle cx="14.5" cy="11" r="1.4" fill="#2a2138"/><ellipse cx="12" cy="14.5" rx="1.3" ry="1.7" fill="#2a2138"/>',
  nuvem: '<path fill="#fff" d="M6 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5-1.5A4.8 4.8 0 0 1 18 18Z"/>',
  flor: '<g fill="#ffb7d0"><ellipse cx="12" cy="6" rx="3.2" ry="4.5"/><ellipse cx="12" cy="6" rx="3.2" ry="4.5" transform="rotate(72 12 12)"/><ellipse cx="12" cy="6" rx="3.2" ry="4.5" transform="rotate(144 12 12)"/><ellipse cx="12" cy="6" rx="3.2" ry="4.5" transform="rotate(216 12 12)"/><ellipse cx="12" cy="6" rx="3.2" ry="4.5" transform="rotate(288 12 12)"/></g><circle cx="12" cy="12" r="2" fill="#e0567f"/>',
  brilho: '<path d="M12 1c.8 7 4 10.2 11 11-7 .8-10.2 4-11 11-.8-7-4-10.2-11-11 7-.8 10.2-4 11-11Z"/>',
  cristal: '<path d="M12 2 19 9l-7 13L5 9Z"/><path fill="#fff" fill-opacity=".45" d="m12 2 3 7-3 13L9 9Z"/><path fill="#000" fill-opacity=".14" d="M15 9h4l-7 13Z"/>',
  medusa: '<path fill-opacity=".75" d="M4 12a8 8 0 0 1 16 0c-1.5 1.5-3 0-4 1.2-1.3-1.2-2.7-1.2-4 0-1.3-1.2-2.7-1.2-4 0C7 12 5.5 13.5 4 12Z"/><path d="M7 14c-1.5 3 1 5-.5 8M12 14.5c-1.5 3 1.5 5 0 8M17 14c1.5 3-1 5 .5 8" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/><path d="M7 9.5A5 5 0 0 1 10 6.6" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.4" stroke-linecap="round"/>',
  neve: '<g stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9.5 3.8 2.5 2 2.5-2M9.5 20.2l2.5-2 2.5 2M4 10l3-1-.5-3M20 14l-3 1 .5 3M4 14l3 1-.5 3M20 10l-3-1 .5-3"/></g>',
  pizza: '<path fill="#e6a64b" d="M2 6Q12 0 22 6L20.5 9Q12 4.5 3.5 9Z"/><path fill="#ffd873" d="M3.8 8.5Q12 4.5 20.2 8.5L12 23Z"/><g fill="#d6402f"><circle cx="9" cy="10" r="1.9"/><circle cx="14.8" cy="10.5" r="1.9"/><circle cx="12" cy="15.5" r="1.8"/></g>',
  hamburguer: '<path fill="#e0963f" d="M3 11C3 5 7 3.5 12 3.5S21 5 21 11Z"/><path fill="#6fbf4b" d="M2 11h20l-2 2.5-2.5-1.5-2.5 1.5-3-1.5-3 1.5L6.5 12 4 13.5Z"/><path fill="#7a4024" d="M3 13.5h18v3H3Z"/><path fill="#e0963f" d="M3 17h18c0 2.5-1.5 3.5-4 3.5H7C4.5 20.5 3 19.5 3 17Z"/><g fill="#fff2cf"><circle cx="9" cy="7" r=".7"/><circle cx="13" cy="6" r=".7"/><circle cx="16" cy="8" r=".7"/></g>',
  quadrado: '<path d="M5 5h14v14H5Z"/>',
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
  peixes: { nome: 'Peixinhos', d: 'peixe' },
  vichy: { nome: 'Xadrez de piquenique' },
  morcegos: { nome: 'Morceguinhos', d: 'morcego' },
  nuvens: { nome: 'Nuvens', d: 'nuvem', forca: 0.7 },
  sakura: { nome: 'Flores', d: 'petala', d2: 'coracao' },
  flocos: { nome: 'Flocos', d: 'neve' },
}
function imagemPadrao(chave, cor) {
  if (chave === 'xadrez') return `repeating-conic-gradient(${cor}0d 0 25%, transparent 0 50%)`
  if (chave === 'vichy') return `repeating-linear-gradient(90deg, ${cor}1c 0 24px, transparent 0 48px), repeating-linear-gradient(${cor}1c 0 24px, transparent 0 48px)`
  const d = PADROES[chave]?.d
  if (!d) return 'none'
  const f = desenho(d)
  const f2 = desenho(PADROES[chave].d2 ?? d)
  const s = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' fill='${cor}' fill-opacity='.17' color='${cor}' opacity='${PADROES[chave].forca ?? 1}'><g transform='translate(10 10) rotate(-12 12 12)'>${f}</g><g transform='translate(58 58) rotate(14 12 12)'>${f2}</g></svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(s).replaceAll("'", '%27')}")`
}

// Quem salvou um tema do Cisco ficou com as cores antigas gravadas (1.2.0 e o verde de antes da 1.10)
const ANTIGAS = { cisco: ['#1f1e25#2c2a33#f4a6b5', '#16171b#22242b#9fd14a'], ciscoDia: ['#fbe2ea#ffffff#2c2a33', '#eceee8#ffffff#4f7a1f'] }

export function normalizarTema(t) {
  if (t && ANTIGAS[t.base]?.includes(`${t.fundo}${t.painel}${t.destaque}`)) t = { base: t.base, imagem: t.imagem, veu: t.veu }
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
  r.setProperty('--padrao-tam', url ? 'cover' : ['xadrez', 'vichy'].includes(t.padrao) ? '48px 48px' : '96px 96px')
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
  fone: 'Fone gamer',
  ondas: 'Onda sonora',
  neon: 'Neon',
  pixel: 'Pixel',
  eletrica: 'Elétrica',
  fogo: 'Em chamas',
  chifres: 'Chifrinhos',
  orbita: 'Em órbita',
  folhas: 'Coroa de folhas',
  asas: 'Asinhas',
  aureola: 'Auréola',
  gatinha: 'Orelhas com laço',
  renda: 'Renda',
  morangos: 'Morango e flor',
  morcego: 'Asas de morcego',
  aboboras: 'Doces ou travessuras',
  nuvem: 'Nas nuvens',
  sakura: 'Galho de cerejeira',
  aura: 'Aura de poder',
  foco: 'Linhas de ação',
  espadas: 'Escudo e espadas',
  runas: 'Círculo mágico',
  agua: 'Redemoinho',
  gorro: 'Gorro de Natal',
  pisca: 'Pisca-pisca',
  rosquinha: 'Rosquinha',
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
  peixes: { nome: 'Peixinhos', d: 'peixe', jeito: 'nadar', k: 1.8 },
  notas: { nome: 'Notas musicais', d: 'nota', jeito: 'soltar', k: 1.4 },
  pixels: { nome: 'Pixels', d: 'quadrado', jeito: 'soltar' },
  confete: { nome: 'Confete', d: 'papel', cores: ['var(--c1)', 'var(--c2)', '#ffd23f', '#5cc8ff'] },
  brasas: { nome: 'Brasas', d: 'brasa', jeito: 'soltar', cores: ['#ff6a1f', '#ffc93d'] },
  cadentes: { nome: 'Estrelas cadentes', d: 'risco', jeito: 'riscar', k: 2.4 },
  vagalumes: { nome: 'Vaga-lumes', d: 'luz', jeito: 'vagar', k: 1.3, cores: ['#f3ea6b', '#c9f26b'] },
  folhas: { nome: 'Folhas ao vento', d: 'folha', k: 1.4 },
  morangos: { nome: 'Chuva de morangos', d: 'morango', k: 1.5 },
  gatinhas: { nome: 'Gatinhas de laço', d: 'gatinha', k: 2 },
  morcegos: { nome: 'Revoada', d: 'morcego', jeito: 'nadar', k: 1.7 },
  fantasmas: { nome: 'Fantasminhas', d: 'fantasma', jeito: 'soltar', k: 1.8 },
  nuvens: { nome: 'Nuvens passando', d: 'nuvem', jeito: 'nadar', k: 3 },
  sakura: { nome: 'Flores de cerejeira', d: 'flor', k: 1.3 },
  brilhos: { nome: 'Brilhos', d: 'brilho', jeito: 'vagar', k: 1.4 },
  cristais: { nome: 'Cristais', d: 'cristal', jeito: 'soltar', k: 1.2 },
  medusas: { nome: 'Águas-vivas', d: 'medusa', jeito: 'soltar', k: 2.2 },
  flocos: { nome: 'Flocos de neve', d: 'neve', k: 1.3, cores: ['#ffffff', '#cfe8ff'] },
  lanches: { nome: 'Chuva de lanche', d: 'pizza', d2: 'hamburguer', k: 1.7 },
  bolhas: { nome: 'Bolhas', d: 'bolha', jeito: 'soltar', k: 1.5 },
}
// Fundo do nome na lista de amigos
export const PLACAS = {
  nenhuma: 'Sem placa',
  cores: 'Suas cores',
  cisco: 'Cisco deitado',
  patinhas: 'Pegadas',
  som: 'Volume',
  grade: 'Pôr do sol digital',
  chamas: 'Labaredas',
  galaxia: 'Planeta',
  folhas: 'Trepadeira',
  coracoes: 'Corações',
  mar: 'Maré',
  vichy: 'Piquenique',
  morangos: 'Moranguinhos',
  teia: 'Aranha de plantão',
  ceu: 'Lua e nuvens',
  torii: 'Portal ao entardecer',
  castelo: 'Castelo',
  varal: 'Varal de luzes',
  cobertura: 'Cobertura de chocolate',
}

// ------------------------------------------------------------------ loja
// Os conjuntos da loja. Tudo que o programa tem de enfeite precisa estar em um deles.
export const TIPOS = {
  moldura: { nome: 'Moldura', mapa: MOLDURAS, vazio: 'nenhuma' },
  efeito: { nome: 'Efeito', mapa: EFEITOS, vazio: 'nenhum' },
  placa: { nome: 'Placa', mapa: PLACAS, vazio: 'nenhuma' },
  fonteNome: { nome: 'Letra', mapa: FONTES, vazio: 'sistema' },
  tema: { nome: 'Tema', mapa: TEMAS },
}
export const CONJUNTOS = [
  { nome: 'Turma do Cisco', sobre: 'Tudo que o gato aprovou.', itens: { moldura: ['cisco', 'orelhas'], efeito: ['patinhas', 'cisco', 'peixes'], placa: ['cisco', 'patinhas'], tema: ['cisco', 'ciscoDia', 'aquario', 'gatinho'] } },
  { nome: 'Laço e morango', sobre: 'Fofura sem moderação.', itens: { moldura: ['gatinha', 'renda', 'morangos'], efeito: ['gatinhas', 'morangos', 'lacos'], placa: ['vichy', 'morangos'], tema: ['morango', 'lacinho'] } },
  { nome: 'Natal', sobre: 'O Cisco já derrubou a árvore.', itens: { moldura: ['gorro', 'pisca'], efeito: ['flocos'], placa: ['varal'], tema: ['natal'] } },
  { nome: 'Abertura de anime', sobre: 'Essa você não pula.', itens: { moldura: ['aura', 'foco', 'sakura'], efeito: ['sakura', 'brilhos'], placa: ['torii'], tema: ['sakura'] } },
  { nome: 'No volume máximo', sobre: 'Para quem não tira o fone.', itens: { moldura: ['fone', 'ondas'], efeito: ['notas'], placa: ['som'], fonteNome: ['redonda'] } },
  { nome: 'Só mais uma partida', sobre: 'Que nunca é só mais uma.', itens: { moldura: ['neon', 'pixel', 'eletrica', 'coroa'], efeito: ['pixels', 'confete'], placa: ['grade'], fonteNome: ['pixel', 'tecno', 'gibi'], tema: ['neon', 'arcade', 'rubi'] } },
  { nome: 'Pegando fogo', sobre: 'Não apague com água.', itens: { moldura: ['fogo', 'chifres'], efeito: ['brasas'], placa: ['chamas'], tema: ['brasa'] } },
  { nome: 'Doce travessura', sobre: 'Fofo, mas morde.', itens: { moldura: ['morcego', 'aboboras'], efeito: ['fantasmas', 'morcegos'], placa: ['teia'], tema: ['travessa'] } },
  { nome: 'Reino distante', sobre: 'Leve uma poção.', itens: { moldura: ['espadas', 'runas'], efeito: ['cristais'], placa: ['castelo'], tema: ['masmorra'] } },
  { nome: 'Fora de órbita', sobre: 'Sinal fraco, vista boa.', itens: { moldura: ['orbita', 'giro', 'estrelas'], efeito: ['cadentes', 'estrelas'], placa: ['galaxia'], tema: ['orbita', 'ceu', 'noite'] } },
  { nome: 'Jardim de madrugada', sobre: 'Quieto, com grilo ao fundo.', itens: { moldura: ['folhas'], efeito: ['vagalumes', 'folhas', 'petalas'], placa: ['folhas'], tema: ['floresta', 'claro'] } },
  { nome: 'Cabeça nas nuvens', sobre: 'Volta já.', itens: { moldura: ['nuvem', 'asas', 'aureola'], efeito: ['nuvens'], placa: ['ceu'], tema: ['algodao'] } },
  { nome: 'Fundo do mar', sobre: 'Onde o celular não pega.', itens: { moldura: ['agua'], efeito: ['medusas', 'bolhas'], placa: ['mar'], tema: ['abissal'] } },
  { nome: 'Lanche da madrugada', sobre: 'Só mais um pedaço.', itens: { moldura: ['rosquinha'], efeito: ['lanches'], placa: ['cobertura'], tema: ['padaria'] } },
  { nome: 'Coração mole', sobre: 'Assumido e sem vergonha.', itens: { moldura: ['coracoes', 'laco'], efeito: ['coracoes'], placa: ['coracoes'], fonteNome: ['cursiva', 'mao'], tema: ['rosa'] } },
  { nome: 'Dia de chuva', sobre: 'Cobertor, filme e chamada aberta.', itens: { moldura: ['anel'], efeito: ['neve'], placa: ['cores'], tema: ['chuva'] } },
]
// O que chegou com a loja, na 1.4, precisa ser resgatado. O que já existia antes é de todo mundo.
const ANTIGOS = {
  moldura: ['nenhuma', 'cisco', 'anel', 'giro', 'coracoes', 'laco', 'orelhas', 'coroa', 'estrelas'],
  efeito: ['nenhum', 'patinhas', 'cisco', 'coracoes', 'estrelas', 'petalas', 'neve', 'lacos'],
  placa: ['nenhuma'],
  fonteNome: ['sistema', 'redonda', 'cursiva', 'pixel'],
  tema: ['cisco', 'ciscoDia', 'noite', 'claro', 'rosa', 'lacinho', 'gatinho', 'rubi', 'floresta', 'ceu', 'arcade'],
}
const NOVOS = new Set(Object.entries(TIPOS).flatMap(([tipo, { mapa }]) => Object.keys(mapa).filter((k) => !ANTIGOS[tipo].includes(k)).map((k) => `${tipo}:${k}`)))
export const totalNovos = NOVOS.size
export const temItem = (visual, tipo, chave) => !NOVOS.has(`${tipo}:${chave}`) || visual?.[tipo] === chave || (Array.isArray(visual?.colecao) && visual.colecao.includes(`${tipo}:${chave}`))
export const soMeus = (visual, tipo, usando) => Object.fromEntries(Object.entries(TIPOS[tipo].mapa).filter(([k]) => k === usando || temItem(visual, tipo, k)))

export function normalizarVisual(v) {
  return {
    cor1: corOk(v?.cor1, '#ff7a66'),
    cor2: corOk(v?.cor2, '#ffc46b'),
    moldura: Object.hasOwn(MOLDURAS, v?.moldura ?? '') ? v.moldura : 'nenhuma',
    efeito: EFEITOS[v?.efeito] ? v.efeito : 'nenhum',
    fonteNome: FONTES[v?.fonteNome] ? v.fonteNome : 'sistema',
    placa: Object.hasOwn(PLACAS, v?.placa ?? '') ? v.placa : 'nenhuma',
    colecao: Array.isArray(v?.colecao) ? [...new Set(v.colecao)].filter((x) => NOVOS.has(x)) : [],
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
  if (ENFEITES[moldura]) return ENFEITES[moldura]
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

export function efeito(p, quantos = 16) {
  const v = normalizarVisual(p?.visual)
  const { d, d2 = d, jeito = 'cair', k = ['patinhas', 'cisco'].includes(v.efeito) ? 2 : 1, cores = ['var(--c1)', 'var(--c2)'] } = EFEITOS[v.efeito]
  if (!d) return ''
  const deLado = ['nadar', 'vagar', 'riscar'].includes(jeito)
  // posições fixas (não aleatórias) para não pular a cada redesenho
  const itens = Array.from({ length: quantos }, (_, i) => {
    const x = (i * 61.8 + 4) % 100
    const t = 7 + ((i * 37) % 60) / 10
    return mini(i % 2 ? d2 : d, `left:${x.toFixed(1)}%;${deLado ? `top:${((i * 38.2 + 6) % 92).toFixed(1)}%;` : ''}width:${(10 + ((i * 7) % 12)) * k}px;animation-duration:${t}s;animation-delay:-${((i * 53) % 130) / 10}s;color:${cores[i % cores.length]}`)
  }).join('')
  return `<div class="efeito ef-${jeito}" style="--c1:${v.cor1};--c2:${v.cor2}" aria-hidden="true">${itens}</div>`
}

export function placa(p) {
  const v = normalizarVisual(p?.visual)
  if (v.placa === 'nenhuma') return ''
  return `<i class="placa" style="--c1:${v.cor1};--c2:${v.cor2}" aria-hidden="true"><svg viewBox="0 0 240 60" preserveAspectRatio="xMaxYMid slice">${PLACAS_DESENHO[v.placa]}</svg></i>`
}

export const amostraTema = (x) => `<i class="mini-tema" style="background:${x.fundo};--p:${x.painel};--d:${x.destaque};--r:${Math.min(x.raio, 12)}px"><u style='background-image:${imagemPadrao(x.padrao, x.destaque)}'></u><b></b><b><s></s></b></i>`

// Quadradinhos de escolha dos ajustes
export const amostraEfeito = (chave) => (EFEITOS[chave].d ? mini(EFEITOS[chave].d) : '')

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
