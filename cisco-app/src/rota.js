// Por onde a voz e a tela passam. O caminho preferido é sempre o direto, de um aparelho para o outro. Quando a internet
// de um dos dois não deixa, elas passam por um servidor da Cloudflare, que só repassa os pacotes já cifrados.
// O acesso a ele vem de ../../api/rota.js e vale dois dias.
import { sb } from './nuvem.js'
import { SITE } from './util.js'

const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }
const TROCAR = 12 * 36e5 // com sobra: uma ligação que passe a noite não perde o acesso no meio
let apoio = []
let desde = 0
let pedido = null

export const rotas = () => [STUN, ...apoio]
export const temApoio = () => apoio.length > 0

async function buscar() {
  try {
    const { data } = await sb.auth.getSession()
    const r = await fetch(SITE + '/api/rota', { headers: { authorization: 'Bearer ' + data.session.access_token }, signal: AbortSignal.timeout(8000) })
    const novo = (await r.json()).apoio
    if (!novo?.length) return
    apoio = novo
    desde = Date.now()
  } catch {} // fica com o acesso anterior, ou só com o caminho direto
  finally {
    pedido = null
  }
}

// Chamar antes de precisar: ao entrar na conta e quando o telefone toca. "denovo" troca até um acesso recente
export function prepararRotas(denovo) {
  if (!denovo && Date.now() - desde < TROCAR) return Promise.resolve()
  return (pedido ??= buscar())
}
