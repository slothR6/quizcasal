// Loja: o que existe pra personalizar, o que esta pessoa escolheu e o que o outro está usando.
// As escolhas ficam neste aparelho e vão junto pra sala, então os dois veem o visual um do outro.
// Por enquanto tudo custa zero; `preco` já existe em cada item pra quando isso mudar.
const itens = (lista) => lista.map(([id, nome, extra]) => ({ id, nome, preco: 0, ...extra }))
const CORES_LISAS = [['amarelo', 'Amarelo', '#f2b91d'], ['laranja', 'Laranja', '#ee7a2c'], ['verde', 'Verde', '#3f9f5a'], ['menta', 'Menta', '#4cc3a5'], ['rosa', 'Rosa', '#ec7fa9'], ['roxo', 'Roxo', '#8159c7'], ['grafite', 'Grafite', '#3b3d49'], ['branco', 'Branco', '#eee9e0']]
const auto = ['auto', 'Cor do jogador']

export const LOJA = {
  personagem: { nome: 'Personagem', onde: 'Aparece na Subida e no volante do Kart', itens: itens([['bolota', 'Bolota'], ['gato', 'Gato'], ['coelho', 'Coelho'], ['urso', 'Urso'], ['sapo', 'Sapo'], ['pinguim', 'Pinguim'], ['fantasma', 'Fantasma'], ['robo', 'Robô'], ['dino', 'Dino']]) },
  corpo: { nome: 'Cor', onde: 'A cor do seu personagem', itens: itens([auto, ...CORES_LISAS.map(([i, n, cor]) => [i, n, { cor }])]) },
  chapeu: { nome: 'Chapéu', onde: 'Vai na cabeça do personagem', itens: itens([['nada', 'Sem chapéu'], ['bone', 'Boné'], ['coroa', 'Coroa'], ['laco', 'Laço'], ['cartola', 'Cartola'], ['festa', 'Festa'], ['fone', 'Fone'], ['flor', 'Flor'], ['aureola', 'Auréola'], ['gorro', 'Gorro de Natal'], ['viking', 'Viking'], ['chef', 'Chef']]) },
  rastro: { nome: 'Rastro', onde: 'Segue você na Subida e no Kart', itens: itens([['nada', 'Sem rastro'], ['estrelas', 'Estrelas'], ['coracoes', 'Corações'], ['arco', 'Arco-íris'], ['bolhas', 'Bolhas'], ['fogo', 'Fogo'], ['flores', 'Flores']]) },
  carro: { nome: 'Kart', onde: 'O modelo do seu kart', itens: itens([['classico', 'Clássico'], ['formula', 'Fórmula'], ['fusca', 'Fusquinha'], ['foguete', 'Foguete']]) },
  pintura: { nome: 'Pintura', onde: 'A lataria do seu kart', itens: itens([auto, ...CORES_LISAS.map(([i, n, cor]) => [i, n, { cor }]), ['chamas', 'Chamas', { cor: '#23212b' }], ['listras', 'Listras', { cor: '#e9e4da' }], ['xadrez', 'Xadrez', { cor: '#f1efe9' }], ['onca', 'Onça', { cor: '#dfa443' }], ['galaxia', 'Galáxia', { cor: '#2b2262' }]]) },
  penas: { nome: 'Penas', onde: 'Nos dardos e nas flechas', itens: itens([auto, ['ouro', 'Douradas', { cores: ['#e3a81f', '#f5cf5a'] }], ['doce', 'Algodão-doce', { cores: ['#f29ac0', '#8fd3f0'] }], ['brasil', 'Brasil', { cores: ['#1f9a4d', '#ffd23c', '#2856a8', '#f4f1ea'] }], ['iris', 'Arco-íris', { cores: ['#e2404c', '#f5b32a', '#2f9d62', '#3a7fd0'] }], ['fogo', 'Fogo', { cores: ['#d92f1f', '#ff8a1f', '#ffd23c'] }], ['zebra', 'Zebra', { cores: ['#1d1a1f', '#f4f1ea'] }], ['neon', 'Neon', { cores: ['#19e0c5', '#ff3d9a'] }]]) },
  metal: { nome: 'Dardo', onde: 'O metal do corpo do dardo', itens: itens([['latao', 'Latão', { tons: ['#f5dc95', '#a8782a', '#d3a648'] }], ['prata', 'Prata', { tons: ['#fbfcfd', '#8a949c', '#c6ced4'] }], ['cobre', 'Ouro rosa', { tons: ['#ffd9cb', '#b96a55', '#e2a08c'] }], ['preto', 'Preto', { tons: ['#6d6a78', '#1c1a22', '#3b3844'] }], ['azul', 'Azul elétrico', { tons: ['#a9dcff', '#1e62b8', '#4f9ce6'] }], ['roxo', 'Roxo', { tons: ['#dcc4ff', '#5d35a0', '#9468d8'] }]]) },
  arco: { nome: 'Arco', onde: 'No Arco e flecha', itens: itens([['madeira', 'Madeira', { tons: ['#3f2415', '#a4612f', '#e6b07a'] }], ['noite', 'Noite', { tons: ['#0f0e16', '#35324a', '#8f8ab8'] }], ['osso', 'Marfim', { tons: ['#8a7a5c', '#efe4c8', '#ffffff'] }], ['ouro', 'Dourado', { tons: ['#7d5410', '#e3a81f', '#fff0ae'] }], ['rosa', 'Rosa', { tons: ['#8f3560', '#ec7fa9', '#ffd6e6'] }], ['elfo', 'Élfico', { tons: ['#174a35', '#3f9f6a', '#b9f0c8'] }]]) },
  marca: { nome: 'Marca', onde: 'No Jogo da velha e no Ligue 4', itens: itens([['auto', 'X e bolinha'], ['coracao', 'Coração'], ['estrela', 'Estrela'], ['pata', 'Patinha'], ['flor', 'Flor'], ['raio', 'Raio'], ['coroa', 'Coroa'], ['lua', 'Lua']]) },
  cartas: { nome: 'Cartas', onde: 'O verso das cartas no Memória e no Zerou', itens: itens([['auto', 'Clássico'], ['listras', 'Listras'], ['bolinhas', 'Bolinhas'], ['noite', 'Noite'], ['doce', 'Doce'], ['mato', 'Folhagem']]) },
  frota: { nome: 'Navios', onde: 'A sua frota na Batalha naval', itens: itens([['auto', 'Cinza'], ['marinho', 'Azul-marinho'], ['camuflado', 'Camuflado'], ['pirata', 'Pirata'], ['rosa', 'Rosa'], ['dourado', 'Dourado']]) },
  festa: { nome: 'Comemoração', onde: 'Cai na tela no fim da partida', itens: itens([['papel', 'Papel picado'], ['coracoes', 'Corações'], ['estrelas', 'Estrelas'], ['flores', 'Flores'], ['raios', 'Raios']]) },
}
export const PADRAO = Object.fromEntries(Object.entries(LOJA).map(([c, l]) => [c, l.itens[0].id]))
export const item = (cat, v) => LOJA[cat].itens.find((i) => i.id === v?.[cat]) || LOJA[cat].itens[0]

// o que vier de fora (outro aparelho, armazenamento) só passa se existir na loja
export const limpo = (v) => Object.fromEntries(Object.keys(LOJA).map((c) => [c, item(c, v).id]))

const CHAVE = 'quiz-casal:visual', CHAVE_MEUS = 'quiz-casal:comprados'
const ler = (k) => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
let meu = limpo(ler(CHAVE)), comprados = new Set(ler(CHAVE_MEUS) || [])
export const meuVisual = () => meu
export const tenho = (cat, id) => id === LOJA[cat].itens[0].id || comprados.has(`${cat}.${id}`)
export function pegar(cat, id) {
  comprados.add(`${cat}.${id}`)
  meu = limpo({ ...meu, [cat]: id })
  try { localStorage.setItem(CHAVE, JSON.stringify(meu)); localStorage.setItem(CHAVE_MEUS, JSON.stringify([...comprados])) } catch {}
  vestirPagina()
}
// cartas e navios são desenhados pelo CSS
export function vestirPagina() { document.documentElement.dataset.cartas = meu.cartas; document.documentElement.dataset.frota = meu.frota }

// ---------- formas usadas em mais de um lugar (caixa de 100 x 100)
export const FORMAS = {
  coracao: 'M50 86C14 60 8 42 14 28 22 11 42 12 50 30 58 12 78 11 86 28 92 42 86 60 50 86Z',
  estrela: 'M50 10L61.8 36.8 91 39.9 69 59.4 75.3 88 50 73.2 24.7 88 31 59.4 9 39.9 38.2 36.8Z',
  pata: 'M50 48C66 48 78 64 74 76 70 88 58 82 50 82 42 82 30 88 26 76 22 64 34 48 50 48ZM22 36a9 12 0 1 0 .1 0ZM41 14a9 13 0 1 0 .1 0ZM60 14a9 13 0 1 0 .1 0ZM79 36a9 12 0 1 0 .1 0Z',
  flor: 'M50 36C40 4 74 8 62 38 92 24 96 58 65 56 88 80 56 96 51 66 46 96 13 82 36 57 4 58 10 24 39 38 28 10 60 4 50 36Z',
  raio: 'M58 8L22 56H46L38 92 78 40H53Z',
  coroa: 'M12 78L16 30 34 50 50 20 66 50 84 30 88 78Z',
  lua: 'M62 12A40 40 0 1 0 88 66 33 33 0 0 1 62 12Z',
}
export const FORMA_DA_FESTA = { coracoes: 'coracao', estrelas: 'estrela', flores: 'flor', raios: 'raio' }
const prontas = {}
export function forma(g, q, x, y, tam, cor, gira = 0) {
  g.save(); g.translate(x, y); if (gira) g.rotate(gira); g.scale(tam / 100, tam / 100); g.translate(-50, -50); g.fillStyle = cor; g.fill((prontas[q] ||= new Path2D(FORMAS[q]))); g.restore()
}
export const marcaSvg = (q) => `<path class="cheia" d="${FORMAS[q]}"/>`

// ---------- rastro: um pedacinho por vez, `p` vai de 0 (nasceu) a 1 (sumiu)
const IRIS = ['#ff5964', '#ff9d3c', '#ffe066', '#5fd38d', '#4fb3ff', '#a07bff']
export function pedaco(g, q, n, x, y, tam, p) {
  const a = 1 - p; g.globalAlpha = a
  if (q === 'estrelas') forma(g, 'estrela', x, y, tam * 2.1 * (1 - p * 0.5), n % 2 ? '#ffe066' : '#fff', n + p * 3)
  if (q === 'coracoes') forma(g, 'coracao', x, y, tam * 1.9 * (0.6 + p * 0.6), n % 2 ? '#ff6b8f' : '#ffb1c5', Math.sin(n) * 0.4)
  if (q === 'flores') forma(g, 'flor', x, y, tam * 2 * (1 - p * 0.3), ['#ff9fc6', '#fff', '#ffd166'][n % 3], n + p * 2)
  if (q === 'bolhas') { g.strokeStyle = '#d9f4ff'; g.lineWidth = Math.max(1, tam * 0.14); g.fillStyle = 'rgb(200 240 255 / 0.25)'; g.beginPath(); g.arc(x, y, tam * (0.35 + p * 0.6), 0, 7); g.fill(); g.stroke() }
  if (q === 'fogo') { g.fillStyle = p < 0.25 ? '#fff3b0' : p < 0.55 ? '#ffb02e' : '#f0532d'; g.beginPath(); g.arc(x, y, tam * 0.95 * (1 - p * 0.75), 0, 7); g.fill() }
  if (q === 'arco') { g.fillStyle = IRIS[n % 6]; g.beginPath(); g.arc(x, y, tam * 0.8 * (1 - p * 0.5), 0, 7); g.fill() }
  g.globalAlpha = 1
}

// ---------- o visual do outro, que chega pela sala
let doOutro = PADRAO
export const chegouVisual = (v) => { doOutro = v ? limpo(v) : PADRAO }
export const visuais = (eu) => ({ [eu]: meu, [eu === 1 ? 2 : 1]: doOutro })
