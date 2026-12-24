// Criptografia de ponta a ponta. O servidor guarda e entrega os pacotes, mas não tem como abrir nenhum.
//
// - Cada aparelho cria dois pares de chaves (P-256): um para combinar segredos (ECDH), outro para assinar (ECDSA).
//   As privadas ficam no IndexedDB marcadas como não exportáveis: nem este código consegue ler ou mandar para fora.
// - Cada mensagem tem uma chave sorteada (AES-256-GCM). Essa chave vai fechada, uma vez para cada aparelho de confiança
//   dos dois, com o segredo entre o aparelho que mandou e o que recebe: só abre quem deve, e só pode ter vindo de quem diz.
// - Confiança: o primeiro aparelho visto de cada amigo vale. Depois disso, um aparelho novo só entra se outro já
//   confiável da mesma conta assinar por ele (a pessoa compara um número nas duas telas), ou se a pessoa mandar confiar. É o que impede o servidor de enfiar um falso.
import { sb } from './nuvem.js'
import { naWeb } from './nativo.js'

const { subtle } = crypto
const EC = { name: 'ECDH', namedCurve: 'P-256' }
const DSA = { name: 'ECDSA', namedCurve: 'P-256' }
const SHA = { name: 'ECDSA', hash: 'SHA-256' }
const bytes = (t) => new TextEncoder().encode(t)
const b64 = (b) => {
  const u = new Uint8Array(b)
  let s = ''
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192))
  return btoa(s)
}
const de64 = (t) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0))
const sorteio = (n) => crypto.getRandomValues(new Uint8Array(n))
const falha = (msg) => {
  throw new Error(msg)
}

// ---------------------------------------------------------------- guardado neste aparelho
let banco = null
const guardado = (modo, f) => {
  banco ??= new Promise((ok, ruim) => {
    const p = indexedDB.open('cv-cofre', 1)
    p.onupgradeneeded = () => p.result.createObjectStore('c')
    p.onsuccess = () => ok(p.result)
    p.onerror = () => ruim(p.error)
  })
  return banco.then((b) => new Promise((ok, ruim) => {
    const t = b.transaction('c', modo)
    const r = f(t.objectStore('c'))
    t.oncomplete = () => ok(r?.result)
    t.onerror = t.onabort = () => ruim(t.error)
  }))
}
const lerCofre = (k) => guardado('readonly', (s) => s.get(k))
const porCofre = (k, v) => guardado('readwrite', (s) => void s.put(v, k))

// ---------------------------------------------------------------- estado
let eu = null // id da conta
let meu = null // { id, acordo, assina (pares de CryptoKey), a, s (públicas em base64) }
let confia = {} // { conta: { aparelho: { a, s } } }
let conferidos = {} // { amigo: código que os dois compararam }
let garantido = false // um aparelho meu, que eu confirmei aqui, assinou por este
let linhas = [] // o que o servidor diz que existe
const segredos = new Map() // aparelho -> segredo combinado com ele

const nomeDoAparelho = () => (!naWeb ? 'PC' : /iPhone|iPad/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Navegador')

export async function abrirCofre(conta) {
  eu = conta
  segredos.clear()
  confia = (await lerCofre('confia-' + eu)) ?? {}
  conferidos = (await lerCofre('conferidos-' + eu)) ?? {}
  meu = await lerCofre('eu-' + eu)
  if (!meu) {
    const acordo = await subtle.generateKey(EC, false, ['deriveBits'])
    const assina = await subtle.generateKey(DSA, false, ['sign', 'verify'])
    meu = { id: crypto.randomUUID(), acordo, assina, a: b64(await subtle.exportKey('raw', acordo.publicKey)), s: b64(await subtle.exportKey('raw', assina.publicKey)) }
    await porCofre('eu-' + eu, meu)
    confia[eu] = {} // chaves da minha conta vistas por um aparelho que não existe mais
    navigator.storage?.persist?.().catch(() => {}) // pede para o navegador do celular não limpar
  }
  const { data, error } = await sb.rpc('cv_aparelho_entrar', { p_id: meu.id, p_acordo: meu.a, p_assina: meu.s, p_nome: nomeDoAparelho() })
  if (error) falha('Não consegui preparar as chaves deste aparelho.')
  if (!data) return false // tiraram este aparelho da conta
  confia[eu] = { ...confia[eu], [meu.id]: { a: meu.a, s: meu.s } }
  await atualizarCofre()
  return true
}
export const meuAparelho = () => meu?.id

// Sair da conta apaga as chaves: as conversas deste aparelho deixam de abrir
export async function esquecerCofre() {
  if (!meu) return
  await sb.rpc('cv_aparelho_sair', { p_ids: [meu.id] }).then(() => {}, () => {})
  await guardado('readwrite', (s) => void s.delete('eu-' + eu)).catch(() => {})
}

// ---------------------------------------------------------------- em quem confiar
const dizer = (x) => bytes(['cv1-aval', x.dono, x.id, x.acordo, x.assina].join('|'))
const assinou = async (chave, sig, dados) => {
  try {
    return await subtle.verify(SHA, await subtle.importKey('raw', de64(chave), DSA, false, ['verify']), de64(sig), dados)
  } catch {
    return false
  }
}
const igual = (c, x) => c.a === x.acordo && c.s === x.assina

async function avaliar(dono) {
  const c = { ...confia[dono] }
  const dele = linhas.filter((x) => x.dono === dono).sort((p, q) => (p.criado < q.criado ? -1 : 1))
  // na minha conta não vale o primeiro que aparecer: aparelho meu só entra se eu confirmar
  if (dono !== eu && !Object.keys(c).length) {
    const raiz = dele.find((x) => !x.saiu)
    if (raiz) c[raiz.id] = { a: raiz.acordo, s: raiz.assina }
  }
  for (let mudou = true; mudou; ) {
    mudou = false
    for (const x of dele) {
      const fiador = c[x.aval?.por]
      const saida = linhas.find((y) => y.id === x.aval?.por)?.saiu
      if (c[x.id] || !fiador || (saida && x.criado > saida) || !(await assinou(fiador.s, x.aval.sig, dizer(x)))) continue
      c[x.id] = { a: x.acordo, s: x.assina }
      mudou = true
    }
  }
  if (Object.keys(c).length) confia[dono] = { ...confia[dono], ...c }
  if (dono !== eu) return
  const este = dele.find((x) => x.id === meu.id)
  const fiador = confia[eu][este?.aval?.por]
  garantido = !!fiador && (await assinou(fiador.s, este.aval.sig, dizer(este)))
}

let lendo = null
let deNovo = false
export function atualizarCofre() {
  // um pedido por vez; se chegar outro no meio, repete uma vez no fim
  if (lendo) return (deNovo = true), lendo
  lendo = (async () => {
    do {
      deNovo = false
      const { data, error } = await sb.from('cv_aparelhos').select('*')
      if (error) falha('Não consegui conferir os aparelhos.')
      linhas = data
      for (const dono of new Set([eu, ...linhas.map((x) => x.dono)])) await avaliar(dono)
      await porCofre('confia-' + eu, confia)
    } while (deNovo)
  })().finally(() => (lendo = null))
  return lendo
}

const deConfianca = (dono) => linhas.filter((x) => x.dono === dono && !x.saiu && confia[dono]?.[x.id] && igual(confia[dono][x.id], x))
export const pendentes = (dono) => linhas.filter((x) => x.dono === dono && !x.saiu && !(confia[dono]?.[x.id] && igual(confia[dono][x.id], x)))
export const aparelhosDe = (dono) => deConfianca(dono).map((x) => ({ id: x.id, nome: x.nome, criado: x.criado, este: x.id === meu.id }))
export const confiavel = (dono, aparelho) => deConfianca(dono).some((x) => x.id === aparelho)
export const tiraramDaConta = () => linhas.some((x) => x.id === meu?.id && x.saiu)
// Este aparelho é novo numa conta que já tinha outros: falta confirmar nos dois lados. Devolve os antigos; vazio, não falta nada.
export function faltaAval() {
  const este = linhas.find((x) => x.id === meu.id)
  if (!este || garantido) return []
  return linhas.filter((x) => x.dono === eu && !x.saiu && x.criado < este.criado).map((x) => ({ ...x, falta: confiavel(eu, x.id) ? 'la' : 'aqui' }))
}
const grupos = (h, n) => Array.from({ length: n }, (_, i) => String(h.subarray(i * 5, i * 5 + 5).reduce((s, x) => s * 256 + x, 0) % 1e5).padStart(5, '0')).join(' ')
// O número que aparece nos dois aparelhos na hora de confirmar: metade é das chaves de um, metade das do outro. Se o servidor
// trocar uma chave, não bate. São poucos dígitos, então cada tentativa de achar uma chave que imite o número sai cara (PBKDF2).
const marca = async (id, a, s) => {
  const k = await subtle.importKey('raw', bytes([id, a, s].join('|')), 'PBKDF2', false, ['deriveBits'])
  return grupos(new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes('cv1-aparelho'), iterations: 200000 }, k, 256)), 3)
}
export const numeroCom = async (x) => (await Promise.all([marca(x.id, x.acordo, x.assina), marca(meu.id, meu.a, meu.s)])).sort().join(' ')

// "Sou eu" num aparelho meu: assina por ele, e os amigos passam a confiar sozinhos. Num amigo: só confia aqui.
export async function confiarEm(dono, ids) {
  const este = linhas.find((x) => x.id === meu.id)
  for (const x of pendentes(dono).filter((x) => ids.includes(x.id))) {
    // só o mais antigo assina pelo mais novo, para um não virar fiador do outro em círculo
    if (dono === eu && x.criado > este.criado) {
      const sig = b64(await subtle.sign(SHA, meu.assina.privateKey, dizer(x)))
      const { error } = await sb.rpc('cv_aparelho_avalizar', { p_id: x.id, p_por: meu.id, p_sig: sig })
      if (error) falha('Não deu certo agora. Confira a internet e tente de novo.') // continua pendente: dá para tentar outra vez
    }
    confia[dono] = { ...confia[dono], [x.id]: { a: x.acordo, s: x.assina } }
    segredos.delete(x.id)
  }
  await porCofre('confia-' + eu, confia)
  await atualizarCofre()
}
export async function tirarAparelhos(ids = linhas.filter((x) => x.dono === eu && !x.saiu && x.id !== meu.id).map((x) => x.id)) {
  if (!ids.length) return
  const { error } = await sb.rpc('cv_aparelho_sair', { p_ids: ids })
  if (error) falha('Não deu certo agora. Confira a internet e tente de novo.')
  await atualizarCofre()
}

// Um número de cada pessoa, feito das chaves dos aparelhos dela. Os dois lados mostram os mesmos dois, na mesma ordem.
export async function codigoCom(amigo) {
  const l = [eu, amigo].sort().map(async (d) => {
    const chaves = deConfianca(d).map((x) => [d, x.id, x.acordo, x.assina].join('|')).sort().join('\n')
    return grupos(new Uint8Array(await subtle.digest('SHA-256', bytes('cv1-codigo\n' + chaves))), 6)
  })
  return (await Promise.all(l)).join('\n')
}
export const conferido = async (amigo) => !!conferidos[amigo] && conferidos[amigo] === (await codigoCom(amigo))
export async function conferir(amigo, sim) {
  conferidos = { ...conferidos, [amigo]: sim ? await codigoCom(amigo) : null }
  await porCofre('conferidos-' + eu, conferidos)
}

// ---------------------------------------------------------------- lacrar e abrir
async function segredoCom(aparelho, publica) {
  if (!segredos.has(aparelho)) {
    segredos.set(aparelho, (async () => {
      const bits = await subtle.deriveBits({ name: 'ECDH', public: await subtle.importKey('raw', de64(publica), EC, false, []) }, meu.acordo.privateKey, 256)
      return subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey'])
    })())
  }
  return segredos.get(aparelho)
}
const chaveDoPar = async (outro, publica, id, de, para, uso) =>
  subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: bytes(id), info: bytes(`cv1|${de}|${para}`) }, await segredoCom(outro, publica), { name: 'AES-GCM', length: 256 }, false, [uso])
async function cifrar(chave, dados, junto) {
  const iv = sorteio(12)
  const c = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: junto }, chave, dados))
  const tudo = new Uint8Array(12 + c.length)
  tudo.set(iv)
  tudo.set(c, 12)
  return tudo
}
const decifrar = (chave, tudo, junto) => subtle.decrypt({ name: 'AES-GCM', iv: tudo.subarray(0, 12), additionalData: junto }, chave, tudo.subarray(12))
const aes = (k, uso) => subtle.importKey('raw', k, 'AES-GCM', false, [uso])
const contexto = (m) => ['cv1', m.id, m.de, m.para, m.aparelho].join('|')
const resumo = async (cifra) => b64(await subtle.digest('SHA-256', bytes(cifra)))

// o: qualquer objeto. Devolve { cifra, chaves, aparelho } para o servidor guardar ou entregar.
export async function lacrar(id, amigo, o, nome = 'Seu amigo') {
  if (faltaAval().length) falha('Falta confirmar este aparelho no outro em que você já usa o Cisco Voice.')
  const destino = deConfianca(amigo)
  if (!destino.length) falha(pendentes(amigo).length ? `Confirme o aparelho novo de ${nome} antes de mandar.` : `${nome} precisa abrir a versão nova do Cisco Voice uma vez.`)
  const ctx = contexto({ id, de: eu, para: amigo, aparelho: meu.id })
  const k = sorteio(32)
  const cifra = b64(await cifrar(await aes(k, 'encrypt'), bytes(JSON.stringify(o)), bytes(ctx)))
  const junto = bytes(ctx + '|' + (await resumo(cifra)))
  const chaves = {}
  for (const x of [...destino, ...deConfianca(eu)]) chaves[x.id] = b64(await cifrar(await chaveDoPar(x.id, x.acordo, id, meu.id, x.id, 'encrypt'), k, junto))
  return { cifra, chaves, aparelho: meu.id }
}

// m: { id, de, para, cifra, chaves, aparelho }. Devolve { o } ou { fechada: por quê }
export async function abrir(m) {
  if (!m.chaves?.[meu.id]) return { fechada: 'antes' }
  if (!confia[m.de]?.[m.aparelho]) {
    if (!linhas.some((x) => x.id === m.aparelho)) await atualizarCofre().catch(() => {})
    if (!confia[m.de]?.[m.aparelho]) return { fechada: 'aparelho' }
  }
  try {
    const ctx = contexto(m)
    const k = await decifrar(await chaveDoPar(m.aparelho, confia[m.de][m.aparelho].a, m.id, m.aparelho, meu.id, 'decrypt'), de64(m.chaves[meu.id]), bytes(ctx + '|' + (await resumo(m.cifra))))
    return { o: JSON.parse(new TextDecoder().decode(await decifrar(await aes(k, 'decrypt'), de64(m.cifra), bytes(ctx)))) }
  } catch {
    return { fechada: 'mexida' }
  }
}

// ---------------------------------------------------------------- mensagens
// O que veio do servidor vira mensagem de ler: { ...linha, texto, anexo } ou { ...linha, fechada }
const limpo = (a) => (a && typeof a === 'object' && typeof a.caminho === 'string' ? { ...a, nome: String(a.nome ?? 'arquivo').slice(0, 200), tipo: String(a.tipo ?? '') } : null)
export async function abrirMensagem(m) {
  const { o, fechada } = await abrir(m)
  const { cifra, chaves, ...resto } = m
  if (!o) return { ...resto, texto: '', anexo: null, fechada }
  return { ...resto, texto: String(o.t ?? '').slice(0, 4000), anexo: limpo(o.a), responde: m.responde && o.r === m.responde ? m.responde : null }
}
export const abrirTodas = (l) => Promise.all(l.map(abrirMensagem))
export const lacrarMensagem = (m, nome) => lacrar(m.id, m.para, { t: m.texto, a: m.anexo ?? undefined, r: m.responde ?? undefined }, nome)

// ---------------------------------------------------------------- arquivos
export async function lacrarArquivo(blob) {
  const k = sorteio(32)
  const c = await cifrar(await aes(k, 'encrypt'), await blob.arrayBuffer(), bytes('cv1-arquivo'))
  return { blob: new Blob([c], { type: 'application/octet-stream' }), k: b64(k) }
}
const MOSTRA = /^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm|quicktime)|audio\/[\w.+-]+)$/
export async function abrirArquivo(url, a) {
  const r = await fetch(url)
  if (!r.ok) falha('Não consegui baixar o arquivo.')
  const claro = await decifrar(await aes(de64(a.k), 'decrypt'), new Uint8Array(await r.arrayBuffer()), bytes('cv1-arquivo')).catch(() => falha('Este arquivo chegou alterado e não foi aberto.'))
  return new Blob([claro], { type: MOSTRA.test(a.tipo) ? a.tipo : 'application/octet-stream' })
}
