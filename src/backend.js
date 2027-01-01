// Linhas especiais em quiz_respostas (passo negativo) guardam o "pronto", os avanços do jogo e o pedido de recomeçar.
// Duas formas de guardar a partida:
// - Supabase (tempo real entre dois celulares) quando as variáveis de ambiente existem
// - Local (duas abas do mesmo navegador) para testar sem configurar nada
import { createClient } from '@supabase/supabase-js'

const env = import.meta.env
const URL = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL
const KEY = env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_PUBLISHABLE_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY

export const modoLocal = !URL || !KEY

const ROBO = 'ROBO-' // começo do código das salas contra o robô; um código digitado nunca tem isso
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
  throw new Error('Essa sala é pra dois e já está cheia. Se você é um deles, use o mesmo apelido. Pra jogar com mais gente, criem uma sala em grupo.')
}

// Mensagens do chat ficam na mesma tabela, com passo abaixo deste número
const P_CHAT = -200000000
export const P_PING = -1000000 // acerta o relógio do celular com o do servidor
export const passoDeChat = () => P_CHAT - Math.floor(Math.random() * 1.8e9)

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
        sb.from('quiz_respostas').select('passo, jogador, valor, criada_em').eq('sala', codigo).gt('passo', P_PING),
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

    // Três caminhos pro celular do outro ficar sabendo de uma mudança:
    //   1. transmissão direta, sem passar pelo banco (a mais rápida)
    //   2. aviso do banco, com a linha pronta
    //   3. conferência de tempos em tempos (celular bloqueado, rede ruim)
    assinar(codigo, { aoMudar, aoLinha, aoTraco, aoVivo, aoCorrida }) {
      let vivo = false
      let desde = 0 // desde quando a ligação está de pé
      const canal = sb
        .channel('sala-' + codigo, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'linha' }, ({ payload }) => aoLinha(payload))
        .on('broadcast', { event: 'traco' }, ({ payload }) => aoTraco(payload))
        .on('broadcast', { event: 'vivo' }, ({ payload }) => aoVivo(payload))
        .on('broadcast', { event: 'corrida' }, ({ payload }) => aoCorrida(payload))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_respostas', filter: 'sala=eq.' + codigo }, (p) => {
          if (p.new?.passo <= P_CHAT || p.new?.passo <= P_PING) return
          if (p.new?.valor) aoLinha(p.new)
          else aoMudar()
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'quiz_salas', filter: 'codigo=eq.' + codigo }, () => aoMudar())
        .subscribe((s) => { vivo = s === 'SUBSCRIBED'; desde = vivo ? desde || Date.now() : 0; if (vivo) aoMudar() })
      const timer = setInterval(aoMudar, 2500)
      return {
        parar() { clearInterval(timer); sb.removeChannel(canal) },
        desde: () => desde,
        transmitir(evento, dados) { if (vivo) canal.send({ type: 'broadcast', event: evento, payload: dados }) },
      }
    },

    // ---------- sala em grupo: as linhas usam faixas de `passo` (ver grupo/motor.js), então dá pra pedir só o que importa
    async olharSala(codigo) {
      const { data, error } = await sb.from('quiz_salas').select('*').eq('codigo', codigo).maybeSingle()
      if (error) throw new Error(error.message)
      return data
    },
    async faixas(codigo, lista) {
      const { data, error } = await sb.from('quiz_respostas').select('passo, valor, criada_em').eq('sala', codigo)
        .or(lista.map(([a, b]) => `and(passo.gte.${a},passo.lt.${b})`).join(',')).order('passo').limit(1000)
      if (error) throw new Error(error.message)
      return data || []
    },
    // só transmissão direta e conferência de tempos em tempos: com muita gente, o aviso do banco dobraria as mensagens
    assinarGrupo(codigo, eventos) {
      let vivo = false, desde = 0
      const canal = sb.channel('grupo-' + codigo, { config: { broadcast: { self: false } } })
      for (const ev of ['linha', 'vivo', 'traco', 'corrida']) canal.on('broadcast', { event: ev }, ({ payload }) => eventos[ev]?.(payload))
      canal.subscribe((s) => { const era = vivo; vivo = s === 'SUBSCRIBED'; desde = vivo ? desde || Date.now() : 0; if (vivo && !era) eventos.ligou?.() })
      return {
        parar() { sb.removeChannel(canal) },
        desde: () => desde,
        transmitir(evento, dados) { if (vivo) canal.send({ type: 'broadcast', event: evento, payload: dados }) },
      }
    },

    async mensagens(codigo) {
      const { data, error } = await sb.from('quiz_respostas').select('passo, jogador, valor, criada_em')
        .eq('sala', codigo).lte('passo', P_CHAT).order('criada_em', { ascending: false }).limit(200)
      if (error) throw new Error(error.message)
      return data.reverse()
    },
    async mandarMensagem(codigo, m) {
      const { error } = await sb.from('quiz_respostas').insert({ sala: codigo, passo: m.passo, jogador: m.jogador, valor: m.valor })
      if (error && error.code !== '23505') throw new Error(error.message)
    },
    assinarChat(codigo, { aoMudar, aoMensagem, grupo }) {
      let vivo = false
      const canal = sb
        .channel('chat-' + codigo, { config: { broadcast: { self: false } } })
        .on('broadcast', { event: 'msg' }, ({ payload }) => aoMensagem(payload))
      // no grupo o aviso do banco traria também cada jogada de cada pessoa
      if (!grupo) canal.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'quiz_respostas', filter: 'sala=eq.' + codigo }, (p) => { if (p.new?.passo <= P_CHAT) aoMensagem(p.new) })
      canal.subscribe((s) => { vivo = s === 'SUBSCRIBED'; if (vivo) aoMudar() })
      const timer = setInterval(aoMudar, 8000)
      return {
        parar() { clearInterval(timer); sb.removeChannel(canal) },
        transmitir(m) { if (vivo) canal.send({ type: 'broadcast', event: 'msg', payload: m }) },
      }
    },
  }
}

// ---------------------------------------------------------------- Local
// ?lento=800 atrasa o "banco" em 800 ms, pra ver como o jogo se comporta com internet ruim
// `solo`: sala contra o robô. Fica só neste aparelho, sem banco e sem internet; o robô já entra como jogador 2.
function backendLocal(solo = false) {
  const lento = Number(new URLSearchParams(location.search).get('lento')) || 0
  const demora = () => (lento ? new Promise((ok) => setTimeout(ok, lento)) : null)
  const k = (c) => 'quizlocal:' + c
  const ler = (c) => JSON.parse(localStorage.getItem(k(c)) || 'null')
  const bc = !solo && 'BroadcastChannel' in window ? new BroadcastChannel('quiz-casal-local') : null
  const gravar = (c, v) => { localStorage.setItem(k(c), JSON.stringify(v)); bc?.postMessage({ codigo: c }) }

  const comTrava = (c, f) => (navigator.locks ? navigator.locks.request(k(c), f) : f())

  function escutar(codigo, aoMudar, eventos, aoTransmitir) {
    if (solo) return { desde: () => 0, parar() {}, transmitir: (evento, dados) => aoTransmitir?.(evento, dados) }
    const f = ({ data }) => { if (data?.codigo === codigo) data.evento ? eventos[data.evento]?.(data.dados) : aoMudar() }
    bc?.addEventListener('message', f)
    const timer = setInterval(aoMudar, 2500)
    const desde = Date.now()
    return {
      desde: () => desde,
      parar() { bc?.removeEventListener('message', f); clearInterval(timer) },
      transmitir: (evento, dados) => bc?.postMessage({ codigo, evento, dados }),
    }
  }

  // partidas antigas contra o robô não precisam ocupar espaço
  function limparVelhas() {
    for (const c of Object.keys(localStorage)) if (c.startsWith(k(ROBO)) && Date.now() - (JSON.parse(localStorage.getItem(c))?.em || 0) > 3600e3) localStorage.removeItem(c)
  }

  return {
    async criarSala(nome, perguntas) {
      await demora()
      let codigo
      do codigo = (solo ? ROBO : '') + gerarCodigo(); while (ler(codigo))
      if (solo) limparVelhas()
      gravar(codigo, { sala: { codigo, jogador1: nome, jogador2: solo ? 'Robô' : null, perguntas }, respostas: [], em: Date.now() })
      return { codigo, jogador: 1 }
    },
    async entrarSala(codigo, nome) {
      await demora()
      const d = ler(codigo)
      const jogador = decidirEntrada(d?.sala, nome)
      if (jogador === 2 && !d.sala.jogador2) { d.sala.jogador2 = nome; gravar(codigo, d) }
      return { codigo, jogador }
    },
    async carregar(codigo) {
      await demora()
      const d = ler(codigo)
      return d ? { sala: d.sala, respostas: d.respostas.filter((r) => r.passo > P_PING) } : { sala: null, respostas: [] }
    },
    async responder(codigo, passo, jogador, valor) {
      await demora()
      return comTrava(codigo, () => { // várias abas ao mesmo tempo não podem apagar a linha uma da outra
        const d = ler(codigo)
        const ja = d.respostas.find((r) => r.passo === passo && r.jogador === jogador)
        if (ja) ja.valor = valor
        else d.respostas.push({ passo, jogador, valor, criada_em: new Date().toISOString() })
        gravar(codigo, d)
      })
    },
    async inserir(codigo, passo, jogador, valor) {
      await demora()
      // uma aba por vez, como a chave única faz no banco de verdade
      return comTrava(codigo, async () => {
        const d = ler(codigo)
        if (d.respostas.some((r) => r.passo === passo && r.jogador === jogador)) return { ok: false }
        const criada_em = new Date().toISOString()
        d.respostas.push({ passo, jogador, valor, criada_em })
        gravar(codigo, d)
        await new Promise((ok) => setTimeout(ok, 30)) // tempo da outra aba enxergar
        return { ok: true, criada_em }
      })
    },
    assinar(codigo, { aoMudar, aoLinha, aoTraco, aoVivo, aoCorrida, aoTransmitir }) { return escutar(codigo, aoMudar, { linha: aoLinha, traco: aoTraco, vivo: aoVivo, corrida: aoCorrida }, aoTransmitir) },
    async olharSala(codigo) { await demora(); return ler(codigo)?.sala || null },
    async faixas(codigo, lista) {
      await demora()
      return (ler(codigo)?.respostas || []).filter((r) => lista.some(([a, b]) => r.passo >= a && r.passo < b)).sort((a, b) => a.passo - b.passo)
    },
    assinarGrupo(codigo, eventos) {
      const e = escutar(codigo, () => {}, eventos, null)
      setTimeout(() => eventos.ligou?.(), 20)
      return e
    },
    async mensagens(codigo) {
      await demora()
      return (ler(codigo)?.respostas || []).filter((r) => r.passo <= P_CHAT)
    },
    async mandarMensagem(codigo, m) {
      await demora()
      return comTrava(codigo, () => {
        const d = ler(codigo)
        d.respostas.push({ ...m, criada_em: new Date().toISOString() })
        gravar(codigo, d)
      })
    },
    assinarChat(codigo, { aoMudar, aoMensagem }) {
      const e = escutar(codigo, aoMudar, { msg: aoMensagem })
      return { parar: e.parar, transmitir: (m) => e.transmitir('msg', m) }
    },
  }
}

const banco = modoLocal ? backendLocal() : backendSupabase(), solo = backendLocal(true)
export const ehRobo = (codigo) => String(codigo || '').startsWith(ROBO)
export const backend = Object.fromEntries(Object.keys(banco).map((m) => [m, (x, ...resto) => ((m === 'criarSala' ? resto[0]?.robo : ehRobo(x)) ? solo : banco)[m](x, ...resto)]))
