// Tela inicial: uma decisão por vez. Primeiro com quem se joga (ou se já tem código), depois o apelido.
import { jogosDoModo } from './jogos.js'
import { JOGOS_ROBO, escolhaDeNivel } from './robo.js'
import { vitrine } from './loja.js'
import { JOGOS_GRUPO } from './grupo/catalogo.js'
import { LUGARES } from './grupo/base.js'

export const MODOS = {
  casal: { nome: 'Casal', com: 'em casal', frase: 'Memórias, manias e um pouco de ciúme.' },
  amigos: { nome: 'Dois amigos', com: 'entre amigos', frase: 'Zoeira, disputa e um pouco de treta.' },
}
const ARTE = {
  casal: '<circle cx="24" cy="32" r="17"/><circle cx="40" cy="32" r="17"/><path class="cheio" d="M32 17a17 17 0 0 1 0 30 17 17 0 0 1 0-30z"/>',
  amigos: '<path d="M8 12h30v22H22l-8 8v-8H8z"/><path class="cheio" d="M44 24h12v22h-5v8l-8-8H28v-6h16z"/>',
}
ARTE.robo = '<path d="M32 16V8M12 18h40v32H12zM6 28v12M58 28v12"/><circle class="cheio" cx="32" cy="7" r="3"/><circle class="cheio" cx="24" cy="31" r="4"/><circle class="cheio" cx="40" cy="31" r="4"/><path d="M23 42h18"/>'
ARTE.grupo = '<circle cx="32" cy="18" r="8"/><path d="M18 46c0-20 28-20 28 0"/><circle class="cheio" cx="11" cy="28" r="6"/><path d="M2 50c0-14 14-15 17-7"/><circle class="cheio" cx="53" cy="28" r="6"/><path d="M62 50c0-14-14-15-17-7M18 54h28"/>'
export const arteModo = (m) => `<svg class="arte" viewBox="0 0 64 64" aria-hidden="true">${ARTE[m]}</svg>`

// passo: '' | 'casal' | 'amigos' | 'entrar'
export function telaEntrada(passo, { esc, cod, modoConvite, apelido, ultima, modoLocal }) {
  const campoNome = `<label>Apelido<input name="nome" maxlength="30" autocomplete="nickname" value="${esc(apelido)}" required></label>`
  const erro = '<p class="erro" role="alert"></p>'

  if (MODOS[passo]) return `
    <section class="tela inicio">
      <div class="cartao-modo m-${passo}">${arteModo(passo)}<div><b>${MODOS[passo].nome}</b><small>${jogosDoModo(passo).length} jogos pra duas pessoas</small></div></div>
      <h1>Qual é o seu apelido?</h1>
      <form data-form="criar">
        <input type="hidden" name="modo" value="${passo}">
        ${campoNome}${erro}
        <button class="btn largo">Criar sala</button>
      </form>
      <p class="contexto depois">Você recebe um código de 4 letras pra mandar pra outra pessoa.</p>
    </section>`

  if (passo === 'grupo') return `
    <section class="tela inicio">
      <div class="cartao-modo m-grupo">${arteModo('grupo')}<div><b>Em grupo</b><small>${Object.keys(JOGOS_GRUPO).length} jogos, de 2 a ${LUGARES} pessoas</small></div></div>
      <h1>Qual é o seu apelido?</h1>
      <form data-form="criar">
        <input type="hidden" name="modo" value="grupo">
        ${campoNome}${erro}
        <button class="btn largo">Criar sala</button>
      </form>
      <p class="contexto depois">Depois é só mandar o link no grupo. Ninguém precisa de cadastro.</p>
    </section>`

  if (passo === 'robo') return `
    <section class="tela inicio">
      <div class="cartao-modo m-robo">${arteModo('robo')}<div><b>Contra o robô</b><small>${JOGOS_ROBO.length} jogos de disputa pra jogar sem esperar ninguém</small></div></div>
      <h1>Quão difícil?</h1>
      ${escolhaDeNivel()}
      <form data-form="criar">
        <input type="hidden" name="modo" value="robo">
        ${campoNome}${erro}
        <button class="btn largo">Escolher os jogos</button>
      </form>
      <p class="contexto depois">Funciona até sem internet depois que a página abriu. Dá pra mudar a dificuldade entre um jogo e outro.</p>
    </section>`

  const doConvite = modoConvite === 'grupo' ? { nome: 'Em grupo', com: 'com a turma' } : MODOS[modoConvite]
  if (passo === 'entrar') return `
    <section class="tela inicio">
      ${cod && modoConvite ? `<div class="cartao-modo m-${modoConvite}">${arteModo(modoConvite)}<div><b>${doConvite.nome}</b><small>Convite pra jogar ${doConvite.com}</small></div></div>` : ''}
      <h1>${cod ? 'Chamaram você pra jogar' : 'Digite o código da sala'}</h1>
      <form data-form="entrar">
        <label>Código<input name="codigo" maxlength="4" autocapitalize="characters" autocomplete="off" placeholder="LUA7" value="${esc(cod)}" required class="codigo-input"></label>
        ${campoNome}${erro}
        <button class="btn largo">Entrar na sala</button>
      </form>
    </section>`

  return `
    <section class="tela inicio">
      <div class="abre">
      <h1 class="valendo" aria-label="Valendo"><svg viewBox="13 13 38 38" aria-hidden="true"><path d="M13 13h11l12 38H26z" fill="var(--azul)"/><path d="M51 13H40L28 51h10z" fill="var(--vinho)"/><path d="M32 38.3L36 51h-8z" fill="var(--tinta)"/></svg><span aria-hidden="true">alendo</span></h1>
      <p class="lead">Jogos ao vivo pra duas pessoas ou pra turma toda, cada um no seu celular ou computador.</p>
      <ol class="como"><li>Crie a sala</li><li>Mande o código</li><li>Escolham os jogos</li></ol>
      <button class="link" data-acao="som">Música e sons</button>
      ${modoLocal ? '<p class="aviso">Modo de teste: sem Supabase configurado, a partida só funciona entre abas deste navegador.</p>' : ''}
      </div>
      <div class="escolhe">
      ${ultima ? `<button class="volta-sala" data-acao="voltar-sala"><span><b>Voltar pra sala ${esc(ultima.codigo)}</b><small>Com ${esc(ultima.com)}${MODOS[ultima.modo] ? `, no modo ${ultima.modo}` : ''}</small></span></button>` : ''}
      <h2>Com quem você vai jogar?</h2>
      <div class="cartoes">
        ${Object.keys(MODOS).map((m) => `<button class="cartao-modo m-${m}" data-acao="ir" data-ir="${m}">${arteModo(m)}<div><b>${MODOS[m].nome}</b><small>${MODOS[m].frase}</small></div></button>`).join('')}
        <button class="cartao-modo m-grupo" data-acao="ir" data-ir="grupo">${arteModo('grupo')}<div><b>Em grupo</b><small>De 2 a ${LUGARES} pessoas na mesma sala.</small></div></button>
        <button class="cartao-modo m-robo" data-acao="ir" data-ir="robo">${arteModo('robo')}<div><b>Contra o robô</b><small>Treine sem esperar ninguém.</small></div></button>
      </div>
      <button class="btn largo fantasma" data-acao="ir" data-ir="entrar">Já tenho um código</button>
      ${vitrine}
      ${erro}
      </div>
    </section>`
}
