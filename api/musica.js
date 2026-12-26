// Busca de música do Cisco Voice (cisco-app/src/musica.js). Só devolve título, canal e duração; quem toca é o tocador oficial do YouTube.
//   ?q=texto    busca (precisa de YOUTUBE_KEY nas variáveis da Vercel; 100 buscas novas por dia na cota grátis)
//   ?v=ID       dados de um vídeo      (sem chave)
//   ?lista=ID   itens de uma playlist  (até 200 com a chave, os 15 primeiros sem ela)
//   ?spotify=ID uma música do Spotify: lê nome e artista na página pública dela e procura no YouTube (gasta uma busca)
//   ?playlist=ID, ?album=ID do Spotify: só os nomes, na ordem. Quem procura no YouTube é o programa, uma por vez, quando vai tocar
// A Vercel guarda as respostas, então repetir uma busca não gasta cota.
const API = 'https://www.googleapis.com/youtube/v3/'
const ORIGENS = /^(https?:\/\/tauri\.localhost|https:\/\/(ciscovoice|quizcasal)\.vercel\.app|http:\/\/localhost(:\d+)?)$/

const entidades = (t) => t.replace(/&(amp|lt|gt|quot|#39);/g, (_, e) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e])
// "Artista - Nome (Official Music Video) [HD]" vira "Artista - Nome"
const limpar = (t) =>
  t.replace(/\s*[([][^)\]]*\b(official|oficial|video ?clipe?|clipe|lyrics?|legendado|audio|áudio|visualizer|hd|4k)\b[^)\]]*[)\]]/gi, '').trim() || t
const canal = (c = '') => c.replace(/ - Topic$/, '')
const segundos = (iso = '') => {
  const [, h = 0, m = 0, s = 0] = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/) ?? []
  return +h * 3600 + +m * 60 + +s
}

async function pegar(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw Object.assign(new Error('youtube ' + r.status), { status: r.status })
  return r
}
const google = async (recurso, params) => (await pegar(API + recurso + '?' + new URLSearchParams({ ...params, key: process.env.YOUTUBE_KEY }))).json()

// Título e duração de vários vídeos de uma vez, na ordem pedida; some com os que não tocam fora do YouTube
async function detalhes(ids) {
  if (!ids.length) return []
  const { items } = await google('videos', { part: 'snippet,contentDetails,status', id: ids.join(',') })
  const por = new Map(items.map((v) => [v.id, v]))
  return ids
    .map((id) => por.get(id))
    .filter((v) => v?.status.embeddable)
    .map((v) => ({ id: v.id, titulo: limpar(v.snippet.title), canal: canal(v.snippet.channelTitle), dur: segundos(v.contentDetails.duration) }))
}

async function buscar(q) {
  const { items } = await google('search', { part: 'id', type: 'video', videoEmbeddable: 'true', videoCategoryId: '10', regionCode: 'BR', relevanceLanguage: 'pt', maxResults: '10', q })
  return detalhes(items.map((i) => i.id.videoId))
}

async function video(id) {
  const d = await (await pegar('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id))).json()
  return [{ id, titulo: limpar(d.title), canal: canal(d.author_name), dur: 0 }]
}

async function lista(id) {
  if (process.env.YOUTUBE_KEY) {
    const partes = []
    let pagina = ''
    do {
      const r = await google('playlistItems', { part: 'contentDetails', maxResults: '50', playlistId: id, ...(pagina && { pageToken: pagina }) })
      partes.push(detalhes(r.items.map((i) => i.contentDetails.videoId)))
      pagina = r.nextPageToken
    } while (pagina && partes.length < 4)
    return (await Promise.all(partes)).flat()
  }
  const xml = await (await pegar('https://www.youtube.com/feeds/videos.xml?playlist_id=' + id)).text()
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const campo = (c) => entidades(e.match(new RegExp(`<${c}>([^<]*)</${c}>`))?.[1] ?? '')
    return { id: campo('yt:videoId'), titulo: limpar(campo('title')), canal: canal(campo('name')), dur: 0 }
  })
}

// "Nome - song and lyrics by Artista | Spotify" ou, se a página mudar, o título do oEmbed
async function spotify(id) {
  const url = 'https://open.spotify.com/track/' + id
  let nome = ''
  try {
    const html = await (await pegar(url)).text()
    const t = entidades(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '')
    const m = t.match(/^(.*?) - (?:song(?: and lyrics)?|música(?: e letra)?) (?:by|de) (.*?) \| Spotify/i)
    nome = m ? `${m[1]} ${m[2]}` : ''
  } catch {}
  if (!nome) nome = (await (await pegar('https://open.spotify.com/oembed?url=' + encodeURIComponent(url))).json()).title ?? ''
  if (!nome) throw Object.assign(new Error('spotify'), { status: 404 })
  return buscar(nome.slice(0, 100))
}

// A página de incorporar do Spotify traz a lista num JSON, com nome, artista e duração de cada música, na ordem da playlist
export function faixasDoSpotify(html) {
  const json = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  const procurar = (o) => {
    if (!o || typeof o !== 'object') return null
    if (Array.isArray(o.trackList)) return o.trackList
    for (const v of Object.values(o)) {
      const achou = procurar(v)
      if (achou) return achou
    }
    return null
  }
  const faixas = json ? procurar(JSON.parse(json)) : null
  return (faixas ?? [])
    .filter((f) => f?.title && (!f.uri || /:track:/.test(f.uri)))
    .slice(0, 200)
    .map((f) => ({ id: '', titulo: String(f.title), canal: String(f.subtitle ?? '').replace(/\u00a0/g, ' '), dur: Math.round((f.duration || 0) / 1000) }))
}
async function listaDoSpotify(tipo, id) {
  const itens = faixasDoSpotify(await (await pegar(`https://open.spotify.com/embed/${tipo}/${id}`)).text())
  if (!itens.length) throw Object.assign(new Error('spotify'), { status: 404 })
  return itens
}

export async function GET(pedido) {
  const p = new URL(pedido.url, 'http://x').searchParams
  const origem = pedido.headers.get('origin') ?? ''
  const cab = { Vary: 'Origin', ...(ORIGENS.test(origem) && { 'Access-Control-Allow-Origin': origem }) }
  const responder = (corpo, status = 200, guardar = 0) =>
    Response.json(corpo, { status, headers: { ...cab, 'Cache-Control': guardar ? `public, s-maxage=${guardar}` : 'no-store' } })
  try {
    const q = p.get('q')?.trim().toLowerCase().slice(0, 100)
    if (q) return process.env.YOUTUBE_KEY ? responder({ itens: await buscar(q) }, 200, 604800) : responder({ erro: 'sem-chave' })
    if (/^[\w-]{11}$/.test(p.get('v') ?? '')) return responder({ itens: await video(p.get('v')) }, 200, 604800)
    if (/^[A-Za-z0-9]{22}$/.test(p.get('spotify') ?? '')) return process.env.YOUTUBE_KEY ? responder({ itens: await spotify(p.get('spotify')) }, 200, 604800) : responder({ erro: 'sem-chave' })
    for (const tipo of ['playlist', 'album']) if (/^[A-Za-z0-9]{22}$/.test(p.get(tipo) ?? '')) return responder({ itens: await listaDoSpotify(tipo, p.get(tipo)) }, 200, 3600)
    if (/^[\w-]{10,60}$/.test(p.get('lista') ?? '')) return responder({ itens: await lista(p.get('lista')) }, 200, 3600)
    return responder({ erro: 'pedido' }, 400)
  } catch (e) {
    return responder({ erro: e.status === 403 || e.status === 429 ? 'cota' : [400, 401, 404].includes(e.status) ? 'nao-achei' : 'fora' })
  }
}
