import { loja } from '../dados/loja.ts'
import { comServidor } from '../nucleo/modo.ts'
import { personalizar } from '../nucleo/personaliza.ts'
import { transicionar } from '../nucleo/util.ts'
import { eventos } from './cofre.ts'
import { podeSair } from './formulario.ts'
import { avisar, busca, buscaTodos, campo, icone, limpar, ocupar } from './pecas.ts'
import { aoMudarMesa, atualizarMesa, cofre, ehGerente, sessao, som, tocarSino, vigiar } from './sessao.ts'
import { telaAjustes } from './telas/ajustes.ts'
import { telaClientes } from './telas/clientes.ts'
import { telaFlores, verNoSite } from './telas/flores.ts'
import { telaHoje } from './telas/hoje.ts'
import { telaNumeros } from './telas/numeros.ts'
import { telaPedidos } from './telas/pedidos.ts'
import { telaVitrine } from './telas/vitrine.ts'

type Largar = void | (() => void)
interface Rota {
  nome: string
  icone: Parameters<typeof icone>[0]
  abrir: (raiz: HTMLElement, resto: string[]) => Promise<Largar>
  gerente?: boolean
  // no celular a barra de baixo tem cinco lugares. O resto mora no Mais
  mais?: boolean
}

const rotas: Record<string, Rota> = {
  hoje: { nome: 'Hoje', icone: 'sol', abrir: telaHoje },
  pedidos: { nome: 'Pedidos', icone: 'comanda', abrir: telaPedidos },
  flores: { nome: 'Flores', icone: 'flor', abrir: telaFlores },
  clientes: { nome: 'Clientes', icone: 'pessoas', abrir: telaClientes },
  vitrine: { nome: 'Vitrine', icone: 'vitrine', abrir: telaVitrine, mais: true },
  numeros: { nome: 'Números', icone: 'barras', abrir: telaNumeros, gerente: true, mais: true },
  ajustes: { nome: 'Ajustes', icone: 'ajuste', abrir: telaAjustes, mais: true },
}

const raiz = busca('#painel')!
let largarTela: Largar
let largarVigia: (() => void) | undefined
let rotaAtual = ''

const podem = () => Object.entries(rotas).filter(([, r]) => !r.gerente || ehGerente())
const ligacao = ([id, r]: [string, Rota]) => `<a href="#/${id}" data-rota="${id}">${icone(r.icone)}<span>${r.nome}</span>${id === 'pedidos' ? '<b class="bolinha" data-novos hidden></b>' : ''}</a>`

function moldura() {
  const lista = podem()
  raiz.innerHTML = `
    <a class="pular" href="#tela">Pular para o conteúdo</a>
    ${comServidor ? '' : '<aside class="faixa-demo" aria-label="Aviso">Demonstração com pedidos inventados. Tudo fica só neste navegador.</aside>'}
    <header class="topo-painel">
      <a class="topo-painel__nome" href="#/hoje">${limpar(loja.nome)}</a>
      <nav class="menu-painel" aria-label="Painel">${lista.map(ligacao).join('')}</nav>
      <div class="topo-painel__lado">
        <button type="button" data-sino></button>
        <a target="_blank" data-ver-site href="/" aria-label="Ver o site" title="Ver o site">${icone('abrir')}</a>
        ${comServidor ? `<button type="button" data-sair aria-label="Sair" title="Sair">${icone('sair')}</button>` : ''}
      </div>
    </header>
    <main class="tela" id="tela" tabindex="-1"></main>
    <nav class="barra-baixo" aria-label="Painel">${lista.filter(([, r]) => !r.mais).map(ligacao).join('')}<button type="button" popovertarget="mais" data-mais>${icone('menu')}<span>Mais</span></button></nav>
    <div class="mais" id="mais" popover>${lista.filter(([, r]) => r.mais).map(ligacao).join('')}<a target="_blank" data-ver-site href="/">${icone('abrir')}<span>Ver o site</span></a>${comServidor ? `<button type="button" data-sair>${icone('sair')}<span>Sair</span></button>` : ''}</div>`
  desenharSino()
  contarNovos()
}

const desenharSino = () => {
  const botao = busca('[data-sino]', raiz)
  if (!botao) return
  botao.innerHTML = icone(som.ligado ? 'sino' : 'mudo')
  botao.ariaPressed = String(som.ligado)
  botao.ariaLabel = botao.title = som.ligado ? 'Som de pedido novo ligado' : 'Som de pedido novo desligado'
}
const contarNovos = () => {
  const novos = sessao.abertos.filter((p) => p.situacao === 'novo').length
  for (const b of buscaTodos('[data-novos]', raiz)) {
    b.hidden = !novos
    b.innerHTML = `${novos}<span class="oculto"> esperando resposta</span>`
  }
}

async function navegar() {
  const [id = '', ...resto] = location.hash.replace(/^#\//, '').split('/').map(decodeURIComponent)
  if (location.hash === rotaAtual && busca('#tela', raiz)?.childElementCount) return
  // clique em "pular para o conteúdo" também mexe no hash e não é troca de tela
  if (location.hash === '#tela') return
  if (rotaAtual && !(await podeSair())) return void history.replaceState(null, '', rotaAtual)
  const escolhida = podem().find(([r]) => r === id)
  if (!escolhida) return location.replace('#/hoje')
  const mudouDeTela = rotaAtual.split('/')[1] !== id
  rotaAtual = location.hash
  largarTela?.()
  largarTela = undefined
  busca<HTMLElement>('#mais', raiz)?.hidePopover?.()
  buscaTodos('dialog[open]').forEach((d) => (d as HTMLDialogElement).close())
  for (const a of buscaTodos('[data-rota]', raiz)) a.toggleAttribute('data-aqui', a.dataset.rota === id), a.dataset.rota === id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
  busca('[data-mais]', raiz)!.toggleAttribute('data-aqui', !!escolhida[1].mais)

  const minha = rotaAtual
  const nova = document.createElement('main')
  nova.className = `tela tela--${id}`
  nova.id = 'tela'
  nova.tabIndex = -1
  const pronta = escolhida[1].abrir(nova, resto)
  const largar = await pronta
  // trocou de tela enquanto esta carregava? Então esta já nasceu velha
  if (minha !== rotaAtual) return void largar?.()
  largarTela = largar
  const trocar = () => {
    busca('#tela', raiz)!.replaceWith(nova)
    const aba = busca('.abas [aria-current]', nova)
    if (aba) aba.parentElement!.scrollLeft = aba.offsetLeft - innerWidth / 3
    if (mudouDeTela) scrollTo(0, 0)
  }
  if (mudouDeTela) transicionar(trocar)
  else trocar()
}

function telaEntrar() {
  largarVigia?.()
  largarVigia = undefined
  largarTela?.()
  largarTela = undefined
  rotaAtual = ''
  buscaTodos('dialog[open]').forEach((d) => d.remove())
  document.title = 'Entrar no painel'
  raiz.innerHTML = `<main class="entrar"><form class="formulario"><h1>Painel da loja</h1>
    ${campo('Usuário', 'usuario', '', { extra: 'required autocomplete="username" autocapitalize="off" autofocus' })}
    ${campo('Senha', 'senha', '', { tipo: 'password', extra: 'required autocomplete="current-password"' })}
    <p class="recusa" data-recusa role="alert"></p><button class="botao" type="submit">Entrar</button>
    <p class="miudo">Esqueceu a senha? Quem cuida da loja troca em Ajustes, Equipe.</p></form>
    <img src="/fotos/jardim-rosado.webp" alt="" /></main>`
  const formulario = busca<HTMLFormElement>('form', raiz)!
  formulario.addEventListener('submit', (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(formulario)) as Record<string, string>
    void ocupar(busca('[type=submit]', formulario), async () => {
      try {
        sessao.eu = await cofre.entrar(f.usuario!, f.senha!)
        await abrir()
      } catch (erro) {
        busca('[data-recusa]', raiz)!.textContent = (erro as Error).message
      }
    })
  })
}

async function abrir() {
  await cofre.carregar()
  if (!comServidor) personalizar(loja)
  await atualizarMesa()
  moldura()
  largarVigia = vigiar()
  await navegar()
}

raiz.addEventListener('click', async (e) => {
  const alvo = (e.target as HTMLElement).closest<HTMLElement>('[data-sino], [data-sair], [data-ver-site]')
  if (!alvo) return
  // cada clique leva um endereço novo, senão a pessoa vê a página guardada e acha que não salvou
  if ('verSite' in alvo.dataset) (alvo as HTMLAnchorElement).href = verNoSite()
  if ('sino' in alvo.dataset) {
    som.ligado = !som.ligado
    localStorage.setItem('rncweb-sino', som.ligado ? 'ligado' : 'mudo')
    desenharSino()
    if (!som.ligado) return
    tocarSino()
    if ('Notification' in window && Notification.permission === 'default') await Notification.requestPermission().catch(() => {})
  }
  if ('sair' in alvo.dataset && (await podeSair())) {
    await cofre.sair().catch(() => {})
    sessao.eu = null
    telaEntrar()
  }
})
aoMudarMesa(contarNovos)
window.addEventListener('hashchange', () => sessao.eu && void navegar())
eventos.addEventListener('saiu', () => {
  if (!sessao.eu) return
  sessao.eu = null
  telaEntrar()
  avisar('Sua entrada venceu. Entre de novo para continuar.', { erro: true })
})

try {
  sessao.eu = await cofre.eu()
  if (sessao.eu) await abrir()
  else telaEntrar()
} catch (erro) {
  raiz.innerHTML = `<main class="entrar entrar--erro"><div><h1>O painel não abriu</h1><p>${limpar((erro as Error).message)}</p><button class="botao" type="button" onclick="location.reload()">Tentar de novo</button></div></main>`
}

// RNCWEB
