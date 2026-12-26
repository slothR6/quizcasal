// Caminho de apoio da ligação do Cisco Voice (cisco-app/src/rota.js). Quando a internet de um dos dois não deixa o caminho
// direto abrir, a ligação passa pelo servidor TURN da Cloudflare, que só repassa pacotes já cifrados de ponta a ponta.
// Devolve um acesso de dois dias, e só para quem tem conta: a franquia (1.000 GB grátis por mês) é de quem criou a chave.
// Precisa de TURN_KEY_ID e TURN_KEY_SECRET nas variáveis da Vercel. Sem elas, a ligação tenta só o caminho direto.
// Aberto sem login, diz só se o serviço está de pé: {"estado":"ok"}.
const BANCO = 'https://icehsqcgettmbeatszgp.supabase.co'
const CHAVE = 'sb_publishable_Fgk1zC_dQSD5ZhmwPVmwiw_TAkfXdDE' // pública, a mesma que vai dentro do programa
const ORIGENS = /^(https?:\/\/tauri\.localhost|https:\/\/(ciscovoice|quizcasal)\.vercel\.app|http:\/\/localhost(:\d+)?)$/
const URLS = ['turn:turn.cloudflare.com:3478?transport=udp', 'turns:turn.cloudflare.com:443?transport=tcp'] // a segunda é para redes que bloqueiam UDP

async function acesso(ttl) {
  const { TURN_KEY_ID: id, TURN_KEY_SECRET: segredo } = process.env
  if (!id || !segredo) return { estado: 'sem-chave' }
  const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id.trim()}/credentials/generate-ice-servers`, {
    method: 'POST',
    headers: { authorization: 'Bearer ' + segredo.trim(), 'content-type': 'application/json' },
    body: JSON.stringify({ ttl }),
    signal: AbortSignal.timeout(5000),
  })
  if (!r.ok) {
    // O bastante para saber qual das duas foi colada errada, sem mostrar nenhuma: o ID tem 32 letras e o segredo, 64
    const texto = (await r.text()).replaceAll(id.trim(), 'ID').replaceAll(segredo.trim(), 'SEGREDO').slice(0, 120)
    return { estado: `cloudflare-${r.status}, ID com ${id.trim().length} letras, segredo com ${segredo.trim().length}: ${texto}` }
  }
  const { username, credential } = (await r.json()).iceServers.find((s) => s.username)
  return { estado: 'ok', apoio: [{ urls: URLS, username, credential }] }
}

function cabecalhos(pedido) {
  const origem = pedido.headers.get('origin') ?? ''
  return {
    Vary: 'Origin',
    'Cache-Control': 'no-store',
    ...(ORIGENS.test(origem) && { 'Access-Control-Allow-Origin': origem, 'Access-Control-Allow-Headers': 'authorization', 'Access-Control-Max-Age': '86400' }),
  }
}

export const OPTIONS = (pedido) => new Response(null, { status: 204, headers: cabecalhos(pedido) })

export async function GET(pedido) {
  const headers = cabecalhos(pedido)
  const authorization = pedido.headers.get('authorization')
  try {
    if (!authorization) {
      const { estado } = await acesso(60)
      return Response.json({ estado }, { headers: { ...headers, 'Cache-Control': 'public, s-maxage=60' } })
    }
    const conta = await fetch(BANCO + '/auth/v1/user', { headers: { apikey: CHAVE, authorization }, signal: AbortSignal.timeout(5000) })
    if (!conta.ok) return Response.json({ estado: 'sem-conta' }, { status: 401, headers })
    return Response.json(await acesso(172800), { headers })
  } catch {
    return Response.json({ estado: 'fora' }, { headers })
  }
}
