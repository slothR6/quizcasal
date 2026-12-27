// Entrada da versão web (celular): é o mesmo programa, sem a parte do Windows.
// A chave publicável do Supabase fica visível nesta página, como em todo site que usa o Supabase:
// quem protege os dados são as regras do banco (supabase/*.sql). Nada além dela pode entrar aqui.
import './style.css' // antes, para o web.css valer por cima
import './ferramentas.css'
import './conversa.css'
import './casa.css'
import './ligacao.css'
import './familiar.css'
import './web.css'

if (!navigator.mediaDevices?.getDisplayMedia) document.documentElement.classList.add('sem-tela')
// O teclado do iPhone cobre a página em vez de encolher: o programa sobe junto com ele
const vv = window.visualViewport
const teclado = () => {
  document.documentElement.style.setProperty('--teclado', Math.max(0, Math.round(innerHeight - vv.height)) + 'px')
  if (vv.scale === 1) scrollTo(0, 0)
}
vv?.addEventListener('resize', teclado)
import('./main.js')
