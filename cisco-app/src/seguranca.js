// A janela do cadeado, e a pergunta quando um aparelho novo entra na minha conta.
import * as cofre from './cofre.js'
import { $, esc, svg, toast } from './util.js'
import { janela } from './dialogos.js'
import { dia } from './inicio.js'

// 30 dígitos em duas linhas de três grupos
const numero = (t) => t.replace(/((?:\d{5} ){2}\d{5}) /g, '$1\n')

export async function verSeguranca(amigo, { eu, aoMudar }) {
  const codigo = await cofre.codigoCom(amigo.id)
  const ja = await cofre.conferido(amigo.id)
  const lista = (dono) => cofre.aparelhosDe(dono).map((x) => `<li><b>${esc(x.nome)}</b> ${x.este ? 'este aparelho' : `desde ${dia(x.criado)}`}</li>`).join('') || '<li>Nenhum ainda</li>'
  const j = janela('pequena seguranca', `<h2>${svg('cadeado')} Só vocês dois leem</h2>
    <p class="sub">Mensagens, fotos, áudios e ligações saem criptografados do aparelho. Nem quem cuida do servidor consegue abrir.</p>
    <p>Para ter certeza de que ninguém entrou no meio, compare estes números com o que aparece para ${esc(amigo.nome)}. Façam isso pessoalmente ou por outro aplicativo.</p>
    <p class="codigo">${codigo.split('\n').map(numero).join('\n\n')}</p>
    <div class="dois"><div><h3>${esc(eu.nome)}</h3><ul>${lista(eu.id)}</ul></div><div><h3>${esc(amigo.nome)}</h3><ul>${lista(amigo.id)}</ul></div></div>
    <div class="botoes"><button class="bt" data-f>Fechar</button><button class="bt ${ja ? '' : 'cheio'}" data-ok ${cofre.aparelhosDe(amigo.id).length ? '' : 'disabled'}>${ja ? 'Desmarcar' : 'Os números são iguais'}</button></div>`)
  $('[data-f]', j.el).onclick = j.fechar
  $('[data-ok]', j.el).onclick = async () => {
    await cofre.conferir(amigo.id, !ja)
    if (!ja) toast('Conferido. Se alguma chave mudar, o escudo volta a ser um cadeado.')
    j.fechar()
    aoMudar()
  }
}

// Um de cada vez. Só some quando a pessoa responde.
let aberta = false
export async function perguntarAparelhos(eu, aoMudar) {
  if (cofre.faltaAval().length) return // antes, este aqui é que precisa ser confirmado
  const [x] = cofre.pendentes(eu)
  if (!x || aberta) return
  aberta = true
  const j = janela('pequena seguranca', `<h2>Um aparelho novo entrou na sua conta</h2>
    <p class="sub">${esc(x.nome)}, ${dia(x.criado)}. Ele só abre as suas conversas se você confirmar.</p>
    <p>Abra uma conversa nele, veja se aparece este número e confirme lá também:</p>
    <p class="codigo">${numero(await cofre.numeroCom(x))}</p>
    <div class="botoes"><button class="bt perigo" data-nao>Não fui eu</button><button class="bt cheio" data-sim>Sou eu, e o número é igual</button></div>`, { aoFechar: () => (aberta = false) })
  const fazer = async (f, depois) => {
    try {
      await f()
      j.fechar()
      toast(depois, 9000)
      aoMudar()
    } catch (e) {
      toast(e.message)
    }
  }
  $('[data-sim]', j.el).onclick = () => fazer(() => cofre.confiarEm(eu, [x.id]), 'Pronto. As próximas mensagens já abrem nos dois aparelhos.')
  $('[data-nao]', j.el).onclick = () => fazer(() => cofre.tirarAparelhos([x.id]), 'Tirei esse aparelho da conta. Troque a sua senha agora, em Configurações, Aplicativo.')
}
