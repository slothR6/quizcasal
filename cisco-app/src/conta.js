// Entrar e criar conta.
import * as nuvem from './nuvem.js'
import { $, $$, ler, gravar, svg, logo } from './util.js'
import { TEMAS, aplicarTema } from './visual.js'
import { cena } from './arte.js'

const VITRINE = ['cisco', 'ciscoDia', 'noite', 'lacinho', 'ceu', 'floresta', 'arcade']

export function telaConta(app, aoEntrar, modo = ler('jaEntrou', false) ? 'entrar' : 'criar') {
  app.innerHTML = `<main class="conta">${cena}
    <section class="lado-form"><div id="cartaoConta"></div>
      <div class="escolhe-tema" role="group" aria-label="Tema do programa">${VITRINE.map((k) => `<button type="button" data-t="${k}" title="${TEMAS[k].nome}" aria-label="Tema ${TEMAS[k].nome}" style="--a:${TEMAS[k].fundo};--b:${TEMAS[k].destaque}"></button>`).join('')}</div>
    </section></main>`
  const marcar = () => $$('[data-t]', app).forEach((b) => b.setAttribute('aria-pressed', b.dataset.t === (ler('tema', null)?.base ?? 'cisco')))
  $$('[data-t]', app).forEach((b) => (b.onclick = () => {
    gravar('tema', { base: b.dataset.t })
    aplicarTema({ base: b.dataset.t })
    marcar()
  }))
  marcar()
  formulario(modo)

  function formulario(modo) {
    const criar = modo === 'criar'
    $('#cartaoConta').innerHTML = `
      <form id="f" class="sobe" novalidate>
        <div class="marca">${logo}<b>Cisco Voice</b></div>
        <h1>${criar ? 'Crie sua conta' : 'Que bom te ver de novo'}</h1>
        <p class="sub">${criar ? 'Leva menos de um minuto.' : 'Entre para falar com seus amigos.'}</p>
        ${criar ? `
        <label>Como você quer ser chamado<input name="nome" maxlength="32" autocomplete="nickname"></label>
        <label>Nome de usuário<span class="com-arroba"><input name="usuario" maxlength="20" autocomplete="username" spellcheck="false" placeholder="seu.usuario"></span><small>É por ele que seus amigos te encontram.</small></label>` : ''}
        <label>E-mail<input name="email" type="email" autocomplete="email"></label>
        <label>Senha<span class="com-olho"><input name="senha" type="password" autocomplete="${criar ? 'new-password' : 'current-password'}"><button type="button" id="olho" aria-label="Mostrar a senha" title="Mostrar a senha">${svg('olho')}</button></span></label>
        <p class="erro" id="erro" role="alert"></p>
        <button class="bt cheio grande">${criar ? 'Criar conta' : 'Entrar'}</button>
        <p class="troca">${criar ? 'Já tem conta?' : 'Ainda não tem conta?'} <button type="button" id="troca">${criar ? 'Entrar' : 'Criar uma'}</button></p>
      </form>`
    $('#troca').onclick = () => formulario(criar ? 'entrar' : 'criar')
    $('#olho').onclick = () => {
      const i = $('[name=senha]')
      i.type = i.type === 'password' ? 'text' : 'password'
      $('#olho').classList.toggle('aberto', i.type === 'text')
    }
    $('#f input').focus()
    $('#f').onsubmit = async (e) => {
      e.preventDefault()
      const f = e.target
      const v = (n) => f.elements[n]?.value.trim() ?? ''
      const erro = (t, campo) => {
        $('#erro').textContent = t
        $$('[aria-invalid]', f).forEach((i) => i.removeAttribute('aria-invalid'))
        if (!campo) return
        f.elements[campo].setAttribute('aria-invalid', 'true')
        f.elements[campo].focus()
      }
      if (criar && !v('nome')) return erro('Escreva como você quer ser chamado.', 'nome')
      const usuario = v('usuario').toLowerCase().replace(/^@/, '')
      if (criar && !/^[a-z0-9_.]{2,20}$/.test(usuario)) return erro('Use de 2 a 20 letras sem acento, números, ponto ou _.', 'usuario')
      if (!/^\S+@\S+\.\S+$/.test(v('email'))) return erro('Confira o e-mail.', 'email')
      if (!f.elements.senha.value) return erro('Escreva a senha.', 'senha')
      if (criar && f.elements.senha.value.length < nuvem.SENHA_MIN) return erro(`A senha precisa de pelo menos ${nuvem.SENHA_MIN} caracteres. Três palavras juntas já servem.`, 'senha')
      const bt = $('.cheio', f)
      bt.disabled = true
      bt.classList.add('carregando')
      erro('')
      try {
        const dados = { email: v('email'), senha: f.elements.senha.value, nome: v('nome'), usuario }
        const u = criar ? await nuvem.criarConta(dados) : await nuvem.entrar(dados.email, dados.senha)
        gravar('jaEntrou', true)
        if (criar) await nuvem.salvarTema(u.id, ler('tema', { base: 'cisco' })).catch(() => {})
        await aoEntrar(u.id)
      } catch (err) {
        if ($('#erro')) erro(err.message)
        bt.disabled = false
        bt.classList.remove('carregando')
      }
    }
  }
}
