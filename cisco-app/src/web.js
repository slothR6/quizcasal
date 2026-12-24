// Entrada da versão web (celular): é o mesmo programa, sem a parte do Windows.
// A chave publicável do Supabase fica visível nesta página, como em todo site que usa o Supabase:
// quem protege os dados são as regras do banco (supabase/*.sql). Nada além dela pode entrar aqui.
import './style.css' // antes, para o web.css valer por cima
import './ferramentas.css'
import './web.css'

if (!navigator.mediaDevices?.getDisplayMedia) document.documentElement.classList.add('sem-tela')
import('./main.js')
