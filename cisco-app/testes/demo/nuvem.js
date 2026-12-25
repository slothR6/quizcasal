// Servidor de mentira para ver o programa sem o Supabase: npx vite --config testes/demo/vite.demo.config.js
// Só para prévias de tela. ?vazio mostra a conta sem amigos.
const vazio = location.search.includes('vazio')
const agora = Date.now()
const min = 60000
const perfil = (id, nome, usuario, visual, extra = {}) => ({ id, nome, usuario, visual, avatar: null, capa: null, frase: '', bio: '', pronomes: '', ...extra })
const EU = 'eu'
let lista = [
  { ...perfil(EU, 'Theo', 'theo', { moldura: 'fone', cor1: '#4f6d8a', cor2: '#9fd14a', efeito: 'patinhas', colecao: [] }, { frase: 'perdi a ranked mas ganhei um gato', pronomes: 'ele/dele' }), laco: 'eu' },
  ...(vazio ? [] : [
    { ...perfil('lua', 'Lua', 'lua', { moldura: 'orelhas', cor1: '#c9a46a', cor2: '#4a6a8a' }, { frase: 'jogando Valorant' }), laco: 'amigo', desde: '2026-12-20' },
    { ...perfil('nina', 'Nina', 'nina', { moldura: 'ondas', cor1: '#5f9e93', cor2: '#6a5a8a' }, { frase: 'ouvindo lo-fi' }), laco: 'amigo', desde: '2026-12-21' },
    { ...perfil('rafa', 'Rafa', 'rafa', { moldura: 'nenhuma', cor1: '#8a8f9a', cor2: '#3a3e48' }), laco: 'amigo', desde: '2026-12-22' },
    { ...perfil('bia', 'Bia', 'bia', { moldura: 'nenhuma', cor1: '#a07ab8', cor2: '#3a3e48' }), laco: 'recebido' },
  ]),
]
const msgs = vazio ? [] : [
  { id: 'm1', n: 1, de: 'lua', para: EU, texto: 'acabei de sair do trabalho, que dia', criada: new Date(agora - 50 * min).toISOString() },
  { id: 'm2', n: 2, de: EU, para: 'lua', texto: 'kkkkk o Cisco dormiu em cima do teclado de novo, apertou 40 vezes a letra J', criada: new Date(agora - 48 * min).toISOString() },
  { id: 'm3', n: 3, de: 'lua', para: EU, texto: 'KKKKKK ele é muito folgado', criada: new Date(agora - 40 * min).toISOString() },
  { id: 'm4', n: 4, de: EU, para: 'lua', texto: 'sexta tem filme?', criada: new Date(agora - 30 * min).toISOString() },
  { id: 'm5', n: 5, de: 'lua', para: EU, texto: 'sim!! e bora uma ranked às 21h? chama a Nina também', criada: new Date(agora - 12 * min).toISOString(), responde: 'm4' },
  { id: 'm6', n: 6, de: 'lua', para: EU, texto: '😂', criada: new Date(agora - 11 * min).toISOString() },
  { id: 'm7', n: 7, de: 'nina', para: EU, texto: 'mandei a música que falei', criada: new Date(agora - 70 * min).toISOString() },
]
export const temServidor = true
export const sb = null
export const SENHA_MIN = 10
export const MAX_ANEXO = 25 * 1024 * 1024
export const sessaoAtual = async () => ({ id: EU })
export const entrar = async () => ({})
export const criarConta = async () => ({})
export const sairDaConta = async () => {}
export const sairDosOutros = async () => {}
export const trocarSenha = async () => {}
export const pessoas = async () => structuredClone(lista)
export const pedirAmizade = async () => 'enviado'
export const aceitarAmizade = async (id) => { lista = lista.map((p) => (p.id === id ? { ...p, laco: 'amigo', desde: new Date().toISOString() } : p)) }
export const removerAmizade = async (id) => { lista = lista.filter((p) => p.id !== id) }
export const salvarPerfil = async (id, dados) => { lista = lista.map((p) => (p.id === id ? { ...p, ...dados } : p)); return { ...lista.find((p) => p.id === id) } }
export const lerTema = async () => { const t = new URLSearchParams(location.search).get('tema'); return t ? { base: t } : null }
export const salvarTema = async () => {}
export const anotarLigacao = async () => true
export const estatisticas = async () => (vazio ? {} : { lua: { segundos: 18200, ligacoes: 9, dias: 5, maior: 5400, tela_eu: 3600, tela_outro: 1200, musicas: 14, semana: 5, hora: 21 } })
export const urlArquivo = () => null
export const enviarArquivo = async () => null
export const apagarArquivo = () => {}
export async function conversas() {
  const r = {}
  for (const m of msgs) {
    const com = m.de === EU ? m.para : m.de
    if (!r[com] || r[com].m.n < m.n) r[com] = { m, novas: 0 }
  }
  if (r.lua) r.lua.novas = 2
  return r
}
export const enviarMensagem = async ({ p_id, p_para, p_responde }) => { const m = { id: p_id, n: msgs.length + 1, de: EU, para: p_para, texto: '', responde: p_responde, criada: new Date().toISOString() }; msgs.push(m); return m }
export const editarMensagem = async () => {}
export const apagarMensagem = async () => {}
export const fixarMensagem = async () => {}
export const marcarLida = async () => {}
export const buscarMensagens = async () => []
export async function mensagens(eu, com, { antes, depois, ids, fixadas } = {}) {
  let l = msgs.filter((m) => (m.de === eu && m.para === com) || (m.de === com && m.para === eu))
  if (ids) l = l.filter((m) => ids.includes(m.id))
  if (fixadas) l = l.filter((m) => m.fixada)
  if (antes) l = l.filter((m) => m.n < antes)
  if (depois) l = l.filter((m) => m.n > depois)
  return structuredClone(l)
}
export const enviarAnexo = async () => 'x/y'
export const apagarAnexo = () => {}
export const urlAnexo = async () => ''
export const urlBaixar = async () => ''
export const par = (x, y) => [x, y].sort().join('-')
export function conectar(eu, { onOnline, onMsg, onLigado }) {
  setTimeout(() => { onLigado?.(true); onOnline(new Set(vazio || location.search.includes('sozinho') ? [] : ['lua', 'nina'])) }, 50)
  return {
    sincronizar() {},
    // quem é chamado na prévia atende sozinho
    enviar(m) { if (m.tipo === 'ligar') setTimeout(() => onMsg({ tipo: 'aceitar', id: m.id, de: m.para, para: eu }), 600) },
    enviarATodos() {},
    sair() {},
  }
}
export const limparAnexosAbertos = async () => {}
