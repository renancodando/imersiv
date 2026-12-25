import { iniciarCalcada } from './componentes/calcada.ts'
import { iniciarCatalogo } from './componentes/catalogo.ts'
import { iniciarCep, primeiroDia } from './componentes/cep.ts'
import { iniciarCompra } from './componentes/compra.ts'
import { iniciarGaveta } from './componentes/gaveta.ts'
import { aplicarConteudo, soPublico, type Conteudo } from './dados/conteudo.ts'
import { loja } from './dados/loja.ts'
import { voarParaSacola } from './efeitos/voo.ts'
import { lerDemonstracao } from './nucleo/demonstracao.ts'
import { reenviarPendentes } from './nucleo/envio.ts'
import { expediente, promessa, proximaDataEspecial, relogioDaLoja } from './nucleo/entrega.ts'
import { personalizar } from './nucleo/personaliza.ts'
import { acharProduto, adicionar, aoMudar, recuperar } from './nucleo/sacola.ts'
import { busca, buscaTodos } from './nucleo/util.ts'
import { paginaInicial, tituloInicial } from './paginas/inicio.ts'
import { paginaAusente, paginaProduto, tituloProduto } from './paginas/produto.ts'

// com banco, o servidor manda junto o conteúdo com que escreveu a página. Na demonstração, vale o que foi mexido no painel
const servido = busca('#dados-da-loja')
if (servido) aplicarConteudo(JSON.parse(servido.textContent!) as Partial<Conteudo>)
const mexido = lerDemonstracao()?.conteudo
if (mexido) aplicarConteudo({ ...mexido, ...(mexido.produtos && { produtos: soPublico(mexido as Conteudo).produtos }) })

const pedida = /^\/flores\/([\w-]+)/.exec(location.pathname)?.[1]
const flor = pedida ? acharProduto(pedida) : undefined
if (personalizar(loja) || mexido) {
  busca('#site')!.innerHTML = flor ? paginaProduto(loja, flor) : pedida ? paginaAusente(loja) : paginaInicial(loja)
  document.title = flor ? tituloProduto(loja, flor) : tituloInicial(loja)
}
recuperar()
reenviarPendentes()

const gaveta = iniciarGaveta()
const filtrarPor = iniciarCatalogo()
const valorDaFlor = flor && iniciarCompra(flor.id, (foto) => {
  naSacola(foto, flor.nome)
  setTimeout(gaveta.abrir, 650)
})
const pinturas = [gaveta.pintar, iniciarCep(valorDaFlor), iniciarCalcada((ocasiao) => filtrarPor?.(ocasiao))]
const pintar = () => pinturas.forEach((p) => p())
aoMudar(pintar)
pintar()

function naSacola(foto: Element | null, nome: string) {
  voarParaSacola(foto)
  busca('[data-voz]')!.textContent = `${nome} na sacola`
}

function atualizarRelogio() {
  const relogio = relogioDaLoja(loja.fuso)
  const { hoje, texto, resta } = promessa(loja, relogio)
  busca('[data-promessa]')!.textContent = resta ? `${texto}. Faltam ${resta}` : texto
  const especial = proximaDataEspecial(relogio.data)
  busca('[data-data-especial]')!.textContent = especial
    ? `${especial.nome} é dia ${especial.data.split('-').reverse().slice(0, 2).join('/')}. Encomendas abertas`
    : ''

  const dia = primeiroDia()
  for (const alvo of buscaTodos('[data-chega]')) alvo.textContent = dia ? `Chega ${dia}` : 'Entrega a combinar'
  const quando = busca('[data-quando]')
  if (quando && dia) quando.textContent = dia.split(',')[0]!
  const prazo = busca('[data-combinado-prazo]')
  if (prazo && hoje) prazo.textContent = `Entrega hoje até ${expediente(loja, relogio.data)!.fecha}h`

  busca('[data-dia][aria-current]')?.removeAttribute('aria-current')
  const linha = busca(`[data-dia="${relogio.diaSemana}"]`)
  linha?.setAttribute('aria-current', 'date')
  if (linha && !expediente(loja, relogio.data)) linha.lastElementChild!.textContent = 'Fechado hoje'
}
atualizarRelogio()
setInterval(atualizarRelogio, 30_000)

// RNCWEB: um ouvinte pros botões espalhados pela página, em vez de um por card
document.addEventListener('click', (evento) => {
  const alvo = evento.target as Element
  if (alvo.closest('#menu a')) busca('#menu')!.hidePopover()
  if (alvo.closest('[data-abrir-sacola]')) return gaveta.abrir()
  if (alvo.closest('[data-abrir-cep]')) return busca<HTMLDialogElement>('[data-pergunta-cep]')!.showModal()

  const levar = alvo.closest<HTMLElement>('[data-levar]')
  if (levar) {
    const id = levar.dataset.levar!
    adicionar(id)
    return naSacola(busca('img', levar.closest('.flor')!), acharProduto(id)!.nome)
  }
  // a foto clicada vira a foto grande da página seguinte. Só uma por vez, senão o navegador se embola
  const ver = alvo.closest<HTMLElement>('.flor__ver')
  if (ver) {
    for (const item of buscaTodos('.flor, .produto__foto')) item.style.viewTransitionName = 'none'
    busca('.flor__quadro', ver)!.style.viewTransitionName = 'flor-aberta'
  }
})
