import type { Loja } from '../dados/loja.ts'
import { ocasioes } from '../dados/ocasioes.ts'
import { produtos } from '../dados/produtos.ts'
import { aplicar, escreverFiltro, lerFiltro, semFiltro, tituloDoFiltro, type Filtro, type Ordem } from '../nucleo/filtro.ts'
import { linkWhatsapp } from '../nucleo/sacola.ts'
import type { IdOcasiao } from '../nucleo/tipos.ts'
import { busca, buscaTodos, limpar, transicionar } from '../nucleo/util.ts'
import { htmlFlor } from './flor.ts'
import { icone } from './icones.ts'

export const htmlCatalogo = (loja: Loja) => `
  <section class="catalogo" id="flores" aria-labelledby="titulo-flores">
    <div class="catalogo__topo">
      <h2 id="titulo-flores" data-titulo-catalogo tabindex="-1">Mais pedidos</h2>
      <p class="catalogo__conta" data-conta-flores>${produtos.length} opções</p>
      <div class="catalogo__ajustes">
        <label>Preço<select data-ate><option value="0">Qualquer valor</option>${loja.faixas.map((f) => `<option value="${f}">Até R$ ${f}</option>`).join('')}</select></label>
        <label>Ordem<select data-ordem><option value="pedidos">Mais pedidos</option><option value="menor">Menor preço</option><option value="maior">Maior preço</option></select></label>
      </div>
    </div>
    <div class="fichas" role="group" aria-label="Filtrar por ocasião">
      <button type="button" data-ocasiao="" aria-pressed="true">Todas</button>
      ${ocasioes.map((o) => `<button type="button" data-ocasiao="${o.id}" aria-pressed="false">${limpar(o.nome)}</button>`).join('')}
    </div>
    <p class="catalogo__vazio" data-vazio role="status" hidden></p>
    <ul class="flores" data-flores style="--total:${produtos.length}">
      ${produtos.map(htmlFlor).join('')}
      <li class="sob-medida" data-sob-medida>
        <h3>Não achou o que queria?</h3>
        <p>Diga a cor, o valor e para quem é. A gente monta e manda foto.</p>
        <a class="botao botao--claro" target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, 'Oi! Quero um buquê sob medida. As cores são ')}">${icone('whatsapp')} Montar pelo WhatsApp</a>
      </li>
    </ul>
  </section>`

export function iniciarCatalogo() {
  const raiz = busca('#flores')
  if (!raiz) return null
  const grade = busca('[data-flores]', raiz)!
  const vazio = busca('[data-vazio]', raiz)!
  const titulo = busca('[data-titulo-catalogo]', raiz)!
  const ate = busca<HTMLSelectElement>('[data-ate]', raiz)!
  const ordem = busca<HTMLSelectElement>('[data-ordem]', raiz)!
  let filtro = lerFiltro(location.search)

  function desenhar() {
    const lista = aplicar(filtro)
    const cartoes = new Map(buscaTodos('[data-produto]', grade).map((c) => [c.dataset.produto, c]))
    for (const cartao of cartoes.values()) cartao.hidden = true
    for (const p of lista) {
      const cartao = cartoes.get(p.id)!
      cartao.hidden = false
      grade.append(cartao)
    }
    grade.append(busca('[data-sob-medida]', grade)!)
    grade.style.setProperty('--total', String(lista.length))

    titulo.textContent = tituloDoFiltro(filtro)
    busca('[data-conta-flores]', raiz!)!.textContent = lista.length === 1 ? '1 opção' : `${lista.length} opções`
    ate.value = String(filtro.ate)
    ordem.value = filtro.ordem
    for (const b of buscaTodos('[data-ocasiao]', raiz!)) b.setAttribute('aria-pressed', String(b.dataset.ocasiao === filtro.ocasiao))
    for (const a of buscaTodos<HTMLAnchorElement>('[data-filtro-link]')) {
      const alvo = lerFiltro(new URL(a.href).search)
      const ativo = (alvo.tipo && alvo.tipo === filtro.tipo) || (alvo.ocasiao && alvo.ocasiao === filtro.ocasiao)
      if (ativo) a.setAttribute('aria-current', 'true')
      else a.removeAttribute('aria-current')
    }
    vazio.hidden = lista.length > 0
    vazio.innerHTML = lista.length ? '' : `${filtro.busca ? `Nada com “${limpar(filtro.busca)}”` : 'Nenhuma flor'} nesse filtro. <button class="ligacao" type="button" data-limpar>Mostrar todas as flores</button>`
  }

  function mudarFiltro(parte: Partial<Filtro>, descer = false) {
    filtro = { ...filtro, ...parte }
    history.pushState(null, '', escreverFiltro(filtro) + (descer ? '#flores' : ''))
    const { top, bottom } = grade.getBoundingClientRect()
    // fora da tela não tem plateia, então troca seco
    if (top > innerHeight || bottom < 0) desenhar()
    else transicionar(desenhar)
    if (!descer) return
    raiz!.scrollIntoView()
    titulo.focus({ preventScroll: true })
  }

  raiz.addEventListener('click', (evento) => {
    const alvo = evento.target as Element
    const ficha = alvo.closest<HTMLElement>('[data-ocasiao]')
    if (ficha) mudarFiltro({ ocasiao: ficha.dataset.ocasiao as IdOcasiao | '', busca: '' })
    if (alvo.closest('[data-limpar]')) mudarFiltro(semFiltro)
  })
  ate.addEventListener('change', () => mudarFiltro({ ate: Number(ate.value) }))
  ordem.addEventListener('change', () => mudarFiltro({ ordem: ordem.value as Ordem }))
  addEventListener('popstate', () => {
    filtro = lerFiltro(location.search)
    desenhar()
  })

  // RNCWEB: balde, menu e busca são links de verdade. Aqui dentro eles só economizam uma ida ao servidor
  document.addEventListener('click', (evento) => {
    const link = (evento.target as Element).closest<HTMLAnchorElement>('[data-filtro-link]')
    if (!link || evento.ctrlKey || evento.metaKey || evento.shiftKey) return
    evento.preventDefault()
    mudarFiltro({ ...semFiltro, ...lerFiltro(new URL(link.href).search) }, true)
  })
  for (const formulario of buscaTodos<HTMLFormElement>('[data-busca]')) {
    formulario.addEventListener('submit', (evento) => {
      evento.preventDefault()
      const campo = formulario.elements.namedItem('busca') as HTMLInputElement
      mudarFiltro({ ...semFiltro, busca: campo.value.trim() }, true)
      campo.blur()
    })
  }

  desenhar()
  if (location.search && escreverFiltro(filtro) !== '/') requestAnimationFrame(() => raiz.scrollIntoView({ behavior: 'instant' }))
  return (ocasiao: IdOcasiao | '') => mudarFiltro({ ...semFiltro, ocasiao }, true)
}
