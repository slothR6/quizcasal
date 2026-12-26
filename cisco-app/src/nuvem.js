// Tudo que fala com o Supabase: conta, perfis, fotos, e o canal "cv-geral"
// (quem está online e os toques de ligação). A call em si não passa por aqui.
import { createClient } from '@supabase/supabase-js'
import { ler, gravar, apagarSalvos } from './util.js'
import { noApp } from './nativo.js'

const env = import.meta.env
export const temServidor = !!(env.VITE_CISCO_URL && env.VITE_CISCO_KEY)

export const sb = temServidor
  ? createClient(env.VITE_CISCO_URL, env.VITE_CISCO_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      // worker: mantém o canal vivo com a janela escondida na bandeja, para o toque chegar
      realtime: { worker: true },
    })
  : null
// Com a janela escondida a biblioteca para de renovar a entrada na conta, e depois de uma hora as ligações não chegariam mais
if (noApp) sb?.auth.initialize().then(() => sb.auth.startAutoRefresh())

const falha = (msg) => {
  throw new Error(msg)
}

export async function sessaoAtual() {
  const { data } = await sb.auth.getSession()
  return data.session?.user ?? null
}

export async function entrar(email, senha) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password: senha })
  if (error) {
    if (error.code === 'invalid_credentials') falha('E-mail ou senha não conferem.')
    if (error.code === 'email_not_confirmed') falha('Essa conta ainda não foi confirmada. Abra o link que chegou no e-mail.')
    falha(error.name === 'AuthRetryableFetchError' ? 'Sem conexão com o servidor. Confira a internet e tente de novo.' : 'Não deu para entrar: ' + error.message)
  }
  return data.user
}

export async function criarConta({ email, senha, nome, usuario }) {
  const { data: situacao, error: e1 } = await sb.rpc('cv_cadastro_situacao', { p_usuario: usuario })
  if (e1) falha('Sem conexão com o servidor. Confira a internet e tente de novo.')
  if (situacao === 'cheio') falha('O Cisco Voice chegou no limite de contas por enquanto. Fale com quem te convidou.')
  if (situacao === 'usado') falha('Esse nome de usuário já está em uso. Escolha outro.')
  const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome, usuario } } })
  if (error) {
    if (error.code === 'user_already_exists') falha('Já existe uma conta com esse e-mail. Use "Já tenho conta".')
    if (error.code === 'weak_password') falha('Senha fraca. Use pelo menos 10 caracteres.')
    falha('Não deu para criar a conta: ' + error.message)
  }
  if (!data.session) falha('Conta criada. Falta confirmar pelo link que chegou no seu e-mail e depois entrar.')
  return data.user
}

// Não deixa neste computador nada da conta que saiu: endereços de anexos e datas de ligações
export async function sairDaConta() {
  await sb.auth.signOut({ scope: 'local' })
  apagarSalvos(/^(urls|ligacoes-)/)
}
export async function sairDosOutros() {
  const { error } = await sb.auth.signOut({ scope: 'others' })
  if (error) falha('Não deu certo agora. Confira a internet e tente de novo.')
}
export const SENHA_MIN = 10

// Pede a senha atual: quem pega o computador aberto não toma a conta
export async function trocarSenha(atual, senha) {
  const { data } = await sb.auth.getUser()
  const { error: e1 } = await sb.auth.signInWithPassword({ email: data.user?.email ?? '', password: atual })
  if (e1) falha(e1.code === 'invalid_credentials' ? 'A senha atual não confere.' : 'Não deu para conferir a senha atual. Tente de novo.')
  const { error } = await sb.auth.updateUser({ password: senha })
  if (error) falha(error.code === 'same_password' ? 'Essa já é a sua senha atual.' : 'Não deu para trocar a senha: ' + error.message)
  await sb.auth.signOut({ scope: 'others' })
}

// Eu, os amigos e os pedidos. laco: 'amigo' | 'recebido' (falta eu aceitar) | 'enviado' (falta a pessoa)
export async function pessoas(eu) {
  const [p, a] = await Promise.all([sb.from('cv_perfis').select('*').order('nome'), sb.from('cv_amizades').select('*')])
  if (p.error || a.error) falha('Não consegui carregar os seus amigos.')
  const laco = new Map(a.data.map((m) => [m.a === eu ? m.b : m.a, { laco: m.aceita ? 'amigo' : m.pediu === eu ? 'enviado' : 'recebido', desde: m.criada }]))
  return p.data.map((x) => ({ ...x, ...(x.id === eu ? { laco: 'eu' } : laco.get(x.id)) })).filter((x) => x.laco)
}

export async function pedirAmizade(usuario) {
  const { data, error } = await sb.rpc('cv_pedir_amizade', { p_quem: usuario })
  if (error) falha('Não consegui enviar o pedido. Confira a internet e tente de novo.')
  return data
}
const mudarAmizade = (funcao) => async (id) => {
  const { error } = await sb.rpc(funcao, { p_outro: id })
  if (error) falha('Não deu certo agora. Confira a internet e tente de novo.')
}
export const aceitarAmizade = mudarAmizade('cv_aceitar_amizade')
export const removerAmizade = mudarAmizade('cv_remover_amizade')

export async function salvarPerfil(id, dados) {
  const { data, error } = await sb.from('cv_perfis').update({ ...dados, atualizado: new Date().toISOString() }).eq('id', id).select().single()
  if (error) falha('Não consegui salvar o perfil: ' + error.message)
  return data
}

export async function lerTema(id) {
  const { data } = await sb.from('cv_temas').select('tema').eq('id', id).maybeSingle()
  return data?.tema ?? null
}
export async function salvarTema(id, tema) {
  const { error } = await sb.from('cv_temas').upsert({ id, tema })
  if (error) falha('Não consegui salvar o tema na conta.')
}

// ---------------------------------------------------------------- estatísticas da dupla (só números)
export const anotarLigacao = (id, com, { segundos, tela, musicas }) => sb.rpc('cv_anotar_ligacao', { p_id: id, p_com: com, p_segundos: segundos, p_tela: tela, p_musicas: musicas }).then(({ error }) => !error, () => false)
export async function estatisticas() {
  const { data, error } = await sb.rpc('cv_estatisticas', { p_fuso: Intl.DateTimeFormat().resolvedOptions().timeZone })
  return error ? null : data
}

// ---------------------------------------------------------------- arquivos
export const urlArquivo = (caminho) => (caminho && /^[\w-]+\/[\w.-]+$/.test(caminho) ? sb.storage.from('cv-perfis').getPublicUrl(caminho).data.publicUrl : null)

export async function enviarArquivo(id, tipo, blob) {
  const ext = { 'image/gif': 'gif', 'image/webp': 'webp', 'image/png': 'png', 'image/jpeg': 'jpg' }[blob.type]
  const caminho = `${id}/${tipo}-${Date.now()}.${ext}`
  const { error } = await sb.storage.from('cv-perfis').upload(caminho, blob, { contentType: blob.type, cacheControl: '31536000' })
  if (error) falha('Não consegui enviar a imagem: ' + error.message)
  return caminho
}
export const apagarArquivo = (caminho) => caminho && sb.storage.from('cv-perfis').remove([caminho]).catch(() => {})

// ---------------------------------------------------------------- conversas
const rpc = (funcao, erro) => async (dados) => {
  const { data, error } = await sb.rpc(funcao, dados)
  if (error) falha(error.message === 'nao_amigos' ? 'Vocês não são mais amigos, então a mensagem não foi.' : error.message === 'muito_rapido' ? 'Muitas mensagens de uma vez. Espere alguns segundos.' : erro)
  return data
}
const naoFoi = 'Não deu certo agora. Confira a internet e tente de novo.'
export const conversas = rpc('cv_conversas', naoFoi)
// p_cifra, p_chaves e p_aparelho vêm do cofre.js: daqui para a frente ninguém consegue ler
export const enviarMensagem = rpc('cv_enviar', 'A mensagem não foi. Confira a internet.')
export const editarMensagem = rpc('cv_editar', naoFoi)
export const apagarMensagem = rpc('cv_apagar', naoFoi)
export const fixarMensagem = rpc('cv_fixar', naoFoi)
export const marcarLida = (com, ate) => sb.rpc('cv_ler', { p_com: com, p_ate: ate }).then(() => {}, () => {})
// Mensagens em ordem, ainda cifradas. antes/depois: a partir de um n. Sem nenhum: as últimas.
export async function mensagens(eu, com, { antes, depois, quantas = 40, ids, fixadas } = {}) {
  let q = sb.from('cv_mensagens').select('*').or(`and(de.eq.${eu},para.eq.${com}),and(de.eq.${com},para.eq.${eu})`)
  if (ids) q = q.in('id', ids)
  if (fixadas) q = q.not('fixada', 'is', null)
  if (antes) q = q.lt('n', antes)
  if (depois) q = q.gt('n', depois)
  const { data, error } = await q.order('n', { ascending: !!depois }).limit(quantas)
  if (error) falha('Não consegui carregar a conversa.')
  return depois ? data : data.reverse()
}

export const MAX_ANEXO = 25 * 1024 * 1024 - 1024 // a sobra é da criptografia
const pastaDe = (eu, com) => [eu, com].sort().join('_') + '/' + eu
// blob já cifrado. Por XMLHttpRequest, porque o fetch não conta quanto já subiu
export async function enviarAnexo(eu, com, blob, andou) {
  const caminho = `${pastaDe(eu, com)}/${crypto.randomUUID()}.bin`
  const { data } = await sb.auth.getSession()
  await new Promise((ok, ruim) => {
    const x = new XMLHttpRequest()
    x.open('POST', `${env.VITE_CISCO_URL}/storage/v1/object/cv-anexos/${caminho}`)
    x.setRequestHeader('apikey', env.VITE_CISCO_KEY)
    x.setRequestHeader('authorization', 'Bearer ' + data.session.access_token)
    x.setRequestHeader('content-type', blob.type || 'application/octet-stream')
    x.setRequestHeader('cache-control', 'max-age=31536000')
    x.upload.onprogress = (e) => e.lengthComputable && andou?.(e.loaded / e.total)
    x.onload = () => (x.status < 300 ? ok() : ruim(new Error(/row-level|policy/i.test(x.responseText) ? 'O espaço para arquivos do Cisco Voice encheu. Apague anexos antigos para liberar.' : 'Não consegui enviar o arquivo.')))
    x.onerror = () => ruim(new Error('O arquivo não foi. Confira a internet.'))
    x.send(blob)
  })
  return caminho
}
export const apagarAnexo = (caminho) => sb.storage.from('cv-anexos').remove([caminho]).catch(() => {})
// Os arquivos que mandei antes da criptografia estão abertos no servidor, e a mensagem que levava até eles já não existe
export async function limparAnexosAbertos(eu, com) {
  const pasta = sb.storage.from('cv-anexos')
  const { data } = await pasta.list(pastaDe(eu, com), { limit: 1000 })
  const abertos = (data ?? []).filter((x) => !x.name.endsWith('.bin') || x.metadata?.mimetype !== 'application/octet-stream')
  if (abertos.length) await pasta.remove(abertos.map((x) => `${pastaDe(eu, com)}/${x.name}`))
}

// Os anexos são privados: cada um precisa de um endereço assinado, que vale um dia.
// Guardar o endereço faz o mesmo arquivo sair do cache, sem gastar o tráfego do plano grátis.
const DIA = 864e5
let urls = null
let pedidos = null
export async function urlAnexo(caminho) {
  urls ??= Object.fromEntries(Object.entries(ler('urls', {})).filter(([, [, ate]]) => ate > Date.now()))
  if (urls[caminho]?.[1] > Date.now()) return urls[caminho][0]
  pedidos ??= { lista: new Set(), pronto: new Promise((r) => setTimeout(r, 30)).then(async () => {
    const lista = [...pedidos.lista]
    pedidos = null
    const { data } = await sb.storage.from('cv-anexos').createSignedUrls(lista, DIA / 1000)
    for (const d of data ?? []) if (d.signedUrl) urls[d.path] = [d.signedUrl, Date.now() + DIA - 36e5]
    gravar('urls', Object.fromEntries(Object.entries(urls).slice(-400)))
  }) }
  pedidos.lista.add(caminho)
  await pedidos.pronto
  return urls[caminho]?.[0] ?? null
}
// ---------------------------------------------------------------- canais ao vivo
// O nome do canal dos dois é igual para os dois lados
export const par = (x, y) => [x, y].sort().join('-')

// Canal que se refaz sozinho quando a internet cai
function canalVivo(topico, { chave, onOnline, onMsg, onLigado }) {
  let canal = null
  let morto = false
  let espera = null
  const abrir = async () => {
    await sb.realtime.setAuth()
    if (morto) return
    const c = (canal = sb.channel(topico, { config: { private: true, broadcast: { self: false }, presence: { key: chave ?? '' } } }))
    if (onOnline) c.on('presence', { event: 'sync' }, () => onOnline(Object.keys(c.presenceState())))
    c.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload)).subscribe((s) => {
      if (morto || c !== canal) return
      onLigado?.(s === 'SUBSCRIBED')
      if (s === 'SUBSCRIBED') {
        if (onOnline) c.track({ em: Date.now() })
        return
      }
      onOnline?.([])
      clearTimeout(espera)
      espera = setTimeout(async () => {
        canal = null
        await sb.removeChannel(c)
        if (!morto) abrir()
      }, 4000)
    })
  }
  abrir()
  return {
    enviar: (payload) => canal?.send({ type: 'broadcast', event: 'm', payload }),
    sair() {
      morto = true
      clearTimeout(espera)
      if (canal) sb.removeChannel(canal)
    },
  }
}

// Um canal só meu, para avisos de amizade, e um com cada amigo, para presença e toques
export function conectar(eu, { onOnline, onMsg, onLigado, onAmizades }) {
  const online = new Set()
  const amigos = new Map()
  const meu = canalVivo('cv-u-' + eu, { onMsg: onAmizades, onLigado })
  return {
    sincronizar(ids) {
      for (const [id, c] of amigos) {
        if (ids.includes(id)) continue
        c.sair()
        amigos.delete(id)
        online.delete(id)
      }
      for (const id of ids) {
        if (amigos.has(id)) continue
        amigos.set(id, canalVivo('cv-par-' + par(eu, id), {
          chave: eu,
          onOnline(chaves) {
            const antes = online.has(id)
            if (chaves.includes(id)) online.add(id)
            else online.delete(id)
            if (antes !== online.has(id)) onOnline(online)
          },
          onMsg: (m) => (m.de === id || m.de === eu) && onMsg(m),
        }))
      }
    },
    enviar: (m) => amigos.get(m.para)?.enviar({ ...m, de: eu }),
    enviarATodos: (m) => amigos.forEach((c, id) => c.enviar({ ...m, de: eu, para: id })),
    sair() {
      meu.sair()
      amigos.forEach((c) => c.sair())
    },
  }
}
