// Tudo que fala com o Supabase: conta, perfis, fotos, e o canal "cv-geral"
// (quem está online e os toques de ligação). A call em si não passa por aqui.
import { createClient } from '@supabase/supabase-js'

const env = import.meta.env
export const temServidor = !!(env.VITE_CISCO_URL && env.VITE_CISCO_KEY)

export const sb = temServidor
  ? createClient(env.VITE_CISCO_URL, env.VITE_CISCO_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
      // worker: mantém o canal vivo com a janela escondida na bandeja, para o toque chegar
      realtime: { worker: true },
    })
  : null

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
  if (situacao === 'cheio') falha('As contas deste Cisco Voice já foram criadas. Use "Já tenho conta".')
  if (situacao === 'usado') falha('Esse nome de usuário já está em uso. Escolha outro.')
  const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome, usuario } } })
  if (error) {
    if (error.code === 'user_already_exists') falha('Já existe uma conta com esse e-mail. Use "Já tenho conta".')
    if (error.code === 'weak_password') falha('Senha fraca. Use pelo menos 6 caracteres.')
    falha('Não deu para criar a conta: ' + error.message)
  }
  if (!data.session) falha('Conta criada. Falta confirmar pelo link que chegou no seu e-mail e depois entrar.')
  return data.user
}

export const sairDaConta = () => sb.auth.signOut({ scope: 'local' })

export async function trocarSenha(senha) {
  const { error } = await sb.auth.updateUser({ password: senha })
  if (error) falha(error.code === 'same_password' ? 'Essa já é a sua senha atual.' : 'Não deu para trocar a senha: ' + error.message)
}

export async function perfis() {
  const { data, error } = await sb.from('cv_perfis').select('*').order('nome')
  if (error) falha('Não consegui carregar os perfis.')
  return data
}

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

// ---------------------------------------------------------------- canal geral
export function canalGeral(eu, { onOnline, onMsg, onLigado }) {
  let canal = null
  let morto = false
  let espera = null
  const abrir = async () => {
    await sb.realtime.setAuth()
    if (morto) return
    const c = (canal = sb.channel('cv-geral', { config: { private: true, broadcast: { self: false }, presence: { key: eu } } }))
    c.on('presence', { event: 'sync' }, () => onOnline(new Set(Object.keys(c.presenceState()))))
      .on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload))
      .subscribe((s) => {
        if (morto || c !== canal) return
        onLigado(s === 'SUBSCRIBED')
        if (s === 'SUBSCRIBED') c.track({ em: Date.now() })
        if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') {
          clearTimeout(espera)
          espera = setTimeout(async () => {
            canal = null
            await sb.removeChannel(c)
            if (!morto) abrir()
          }, 4000)
        }
      })
  }
  abrir()
  return {
    enviar: (m) => canal?.send({ type: 'broadcast', event: 'm', payload: { ...m, de: eu } }),
    sair() {
      morto = true
      clearTimeout(espera)
      if (canal) sb.removeChannel(canal)
    },
  }
}
