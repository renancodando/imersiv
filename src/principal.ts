import { iniciarCatalogo } from './componentes/catalogo.ts'
import { iniciarConsultaCep, iniciarGaveta } from './componentes/gaveta.ts'
import { iniciarJanela } from './componentes/janela.ts'
import { iniciarRecado } from './componentes/recado.ts'
import { iniciarVitrine } from './componentes/vitrine.ts'
import { loja } from './dados/loja.ts'
import { iniciarSeda } from './efeitos/seda.ts'
import { voarParaSacola } from './efeitos/voo.ts'
import { expediente, promessa, proximaDataEspecial, relogioDaLoja } from './nucleo/entrega.ts'
import { personalizar } from './nucleo/personaliza.ts'
import { acharProduto, adicionar, aoMudar, recuperar } from './nucleo/sacola.ts'
import { busca } from './nucleo/util.ts'
import { paginaInicial, tituloDaPagina } from './paginas/inicio.ts'

if (personalizar(loja)) {
  busca('#site')!.innerHTML = paginaInicial(loja)
  document.title = tituloDaPagina(loja)
}
recuperar()

const seda = iniciarSeda(busca<HTMLCanvasElement>('.vitrine__seda')!)
const gaveta = iniciarGaveta()
const abrirProduto = iniciarJanela(voarParaSacola)
const pinturas = [iniciarVitrine(seda), iniciarCatalogo(), iniciarRecado(), gaveta.pintar]
const pintar = () => pinturas.forEach((p) => p())
aoMudar(pintar)
pintar()

function atualizarRelogio() {
  const relogio = relogioDaLoja(loja.fuso)
  const { texto, resta } = promessa(loja, relogio)
  busca('[data-promessa]')!.textContent = resta ? `${texto}. Faltam ${resta}` : texto
  const especial = proximaDataEspecial(relogio.data)
  busca('[data-data-especial]')!.textContent = especial
    ? `${especial.nome} é dia ${especial.data.split('-').reverse().slice(0, 2).join('/')}. Encomendas abertas`
    : ''
  busca('[data-dia][aria-current]')?.removeAttribute('aria-current')
  const hoje = busca(`[data-dia="${relogio.diaSemana}"]`)
  hoje?.setAttribute('aria-current', 'date')
  if (hoje && !expediente(loja, relogio.data)) hoje.lastElementChild!.textContent = 'Fechado hoje'
}
atualizarRelogio()
setInterval(atualizarRelogio, 30_000)

iniciarConsultaCep(() => {
  const { hoje, texto } = promessa(loja, relogioDaLoja(loja.fuso))
  return hoje ? 'chega hoje' : texto.replace('Pedindo agora, ', '')
})

// RNCWEB: um ouvinte pros botões espalhados pela página, em vez de um por card
document.addEventListener('click', (evento) => {
  const alvo = evento.target as Element
  const abrir = alvo.closest<HTMLElement>('[data-abrir]')
  if (abrir) return abrirProduto(abrir.dataset.abrir!)
  if (alvo.closest('[data-abrir-sacola]')) return gaveta.abrir()
  const levar = alvo.closest<HTMLElement>('[data-levar]')
  if (levar) {
    const id = levar.dataset.levar!
    voarParaSacola(busca('img', levar.closest('.buque')!))
    adicionar(id)
    busca('[data-voz]')!.textContent = `${acharProduto(id)!.nome} na sacola`
  }
})
