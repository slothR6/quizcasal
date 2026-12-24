// Linhas especiais em quiz_respostas (passo negativo) guardam o "pronto", os avanços do jogo e o pedido de recomeçar.
// Duas formas de guardar a partida:
// - Supabase (tempo real entre dois celulares) quando as variáveis de ambiente existem
// - Local (duas abas do mesmo navegador) para testar sem configurar nada
import { createClient } from '@supabase/supabase-js'

const env = import.meta.env
const URL = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const modoLocal = !URL || !KEY

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function gerarCodigo() {
  let c = ''
  for (let i = 0; i < 4; i++) c += LETRAS[Math.floor(Math.random() * LETRAS.length)]
  return c
}

const mesmoNome = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase()

function decidirEntrada(sala, nome) {
  if (!sala) throw new Error('Não achei nenhuma sala com esse código.')
  if (mesmoNome(sala.jogador1, nome)) return 1
  if (!sala.jogador2 || mesmoNome(sala.jogador2, nome)) return 2
  throw new Error('Essa sala já tem dois jogadores. Se você é um deles, use o mesmo apelido de antes.')
}

// Mensagens do chat ficam na mesma tabela, com passo abaixo deste número
const P_CHAT = -200000000
const passoDeChat = () => P_CHAT - Math.floor(Math.random() * 1.8e9)

// ---------------------------------------------------------------- Supabase
function backendSupabase() {
  const sb = createClient(URL, KEY)

  return {
    async criarSala(nome, perguntas) {
      for (let t = 0; t < 6; t++) {
        const codigo = gerarCodigo()
        const { error } = await sb.from('quiz_salas').insert({ codigo, jogador1: nome, perguntas })
        if (!error) return { codigo, jogador: 1 }
        if (error.code !== '23505') throw new Error('Não consegui criar a sala: ' + error.message)
      }
      throw new Error('Não consegui gerar um código livre. Tenta de novo.')
    },

    async entrarSala(codigo, nome) {
      const { data, error } = await sb.rpc('quiz_entrar', { p_codigo: codigo, p_nome: nome })
      if (error) throw new Error(error.message)
      const sala = Array.isArray(data) ? data[0] : data
      return { codigo, jogador: decidirEntrada(sala, nome) }
    },

    async carregar(codigo) {
      const [s, r] = await Promise.all([
        sb.from('quiz_salas').select('*').eq('codigo', codigo).maybeSingle(),
        sb.from('quiz_respostas').select('passo, jogador, valor, criada_em').eq('sala', codigo).gt('passo', P_CHAT),
      ])
      if (s.error) throw new Error(s.error.message)
      if (r.error) throw new Error(r.error.message)
      return { sala: s.data, respostas: r.data || [] }
    },

    async responder(codigo, passo, jogador, valor) {
      const { error } = await sb
        .from('quiz_respostas')
        .upsert({ sala: codigo, passo, jogador, valor }, { onConflict: 'sala,passo,jogador' })
      if (error) throw new Error(error.message)
    },

    // insere uma linha só se ainda não existir (serve de "trava": só um dos dois consegue)
    async inserir(codigo, passo, jogador, valor) {
      const { data, error } = await sb.from('quiz_respostas').insert({ sala: codigo, passo, jogador, valor }).select('criada_em').single()
      if (error) {
        if (error.code === '23505') return { ok: false }
        throw new Error(error.message)
      }
      return { ok: true, criada_em: data.criada_em }
    },

    assinar(codigo, aoMudar) {
      const canal = sb
        .channel('sala-' + codigo)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_respostas', filter: 'sala=eq.' + codigo }, (p) => { if (!(p.new?.passo <= P_CHAT)) aoMudar() })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_salas', filter: 'codigo=eq.' + codigo }, () => aoMudar())
        .subscribe()
      // rede de segurança: se o tempo real cair (celular bloqueado etc.), confere de tempos em tempos
      const timer = setInterval(aoMudar, 2500)
      return () => { clearInterval(timer); sb.removeChannel(canal) }
    },

    async mensagens(codigo) {
      const { data, error } = await sb.from('quiz_respostas').select('passo, jogador, valor, criada_em')
        .eq('sala', codigo).lte('passo', P_CHAT).order('criada_em', { ascending: false }).limit(200)
      if (error) throw new Error(error.message)
      return data.reverse()
    },
    async mandarMensagem(codigo, jogador, texto) {
      const { error } = await sb.from('quiz_respostas').insert({ sala: codigo, passo: passoDeChat(), jogador, valor: { m: texto } })
      if (error) throw new Error(error.message)
    },
    assinarChat(codigo, aoMudar) {
      const canal = sb
        .channel('chat-' + codigo)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'quiz_respostas', filter: 'sala=eq.' + codigo }, (p) => { if (p.new?.passo <= P_CHAT) aoMudar() })
        .subscribe()
      const timer = setInterval(aoMudar, 5000)
      return () => { clearInterval(timer); sb.removeChannel(canal) }
    },
  }
}

// ---------------------------------------------------------------- Local
function backendLocal() {
  const k = (c) => 'quizlocal:' + c
  const ler = (c) => JSON.parse(localStorage.getItem(k(c)) || 'null')
  const bc = 'BroadcastChannel' in window ? new BroadcastChannel('quiz-casal-local') : null
  const gravar = (c, v) => { localStorage.setItem(k(c), JSON.stringify(v)); bc?.postMessage(c) }

  return {
    async criarSala(nome, perguntas) {
      let codigo
      do codigo = gerarCodigo(); while (ler(codigo))
      gravar(codigo, { sala: { codigo, jogador1: nome, jogador2: null, perguntas }, respostas: [] })
      return { codigo, jogador: 1 }
    },
    async entrarSala(codigo, nome) {
      const d = ler(codigo)
      const jogador = decidirEntrada(d?.sala, nome)
      if (jogador === 2 && !d.sala.jogador2) { d.sala.jogador2 = nome; gravar(codigo, d) }
      return { codigo, jogador }
    },
    async carregar(codigo) {
      const d = ler(codigo)
      return d ? { sala: d.sala, respostas: d.respostas.filter((r) => r.passo > P_CHAT) } : { sala: null, respostas: [] }
    },
    async responder(codigo, passo, jogador, valor) {
      const d = ler(codigo)
      d.respostas = d.respostas.filter((r) => !(r.passo === passo && r.jogador === jogador))
      d.respostas.push({ passo, jogador, valor, criada_em: new Date().toISOString() })
      gravar(codigo, d)
    },
    async inserir(codigo, passo, jogador, valor) {
      const d = ler(codigo)
      if (d.respostas.some((r) => r.passo === passo && r.jogador === jogador)) return { ok: false }
      const criada_em = new Date().toISOString()
      d.respostas.push({ passo, jogador, valor, criada_em })
      gravar(codigo, d)
      return { ok: true, criada_em }
    },
    assinar(codigo, aoMudar) {
      const f = (e) => { if (!e.data || e.data === codigo) aoMudar() }
      const s = (e) => { if (e.key === k(codigo)) aoMudar() }
      bc?.addEventListener('message', f)
      window.addEventListener('storage', s)
      return () => { bc?.removeEventListener('message', f); window.removeEventListener('storage', s) }
    },
    async mensagens(codigo) {
      return (ler(codigo)?.respostas || []).filter((r) => r.passo <= P_CHAT)
    },
    async mandarMensagem(codigo, jogador, texto) {
      const d = ler(codigo)
      d.respostas.push({ passo: passoDeChat(), jogador, valor: { m: texto }, criada_em: new Date().toISOString() })
      gravar(codigo, d)
    },
    assinarChat(codigo, aoMudar) { return this.assinar(codigo, aoMudar) },
  }
}

export const backend = modoLocal ? backendLocal() : backendSupabase()
