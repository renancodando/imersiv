import type { Loja } from '../dados/loja.ts'
import { ocasioes } from '../dados/ocasioes.ts'
import { produtos } from '../dados/produtos.ts'
import { estado, filtrar, linkWhatsapp, mudar } from '../nucleo/sacola.ts'
import type { IdOcasiao, Produto } from '../nucleo/tipos.ts'
import { busca, buscaTodos, limpar, reais, transicionar } from '../nucleo/util.ts'
import { icone } from './icones.ts'

const htmlBuque = (p: Produto) => `
  <li class="buque" data-produto="${p.id}" data-seda="${p.seda}" style="view-transition-name:b-${p.id}">
    <button class="buque__quadro" type="button" data-abrir="${p.id}" data-ancora="${p.ancora ?? ''}" aria-label="Ver ${limpar(p.nome)}">
      <img src="/fotos/${p.id}-p.webp" srcset="/fotos/${p.id}-p.webp 620w, /fotos/${p.id}.webp 1200w" sizes="(width < 760px) 50vw, 25vw" loading="lazy" decoding="async" alt="" />
    </button>
    <div class="buque__ficha">
      <h3>${limpar(p.nome)}</h3>
      <p class="buque__preco">${reais(p.preco)}</p>
      <p class="buque__composicao">${limpar(p.composicao)}</p>
      <button class="buque__levar" type="button" data-levar="${p.id}" aria-label="Colocar ${limpar(p.nome)} na sacola">${icone('mais')}</button>
    </div>
  </li>`

// RNCWEB · chips repetem a escolha da frase de propósito: quem rolou a página não volta lá em cima pra filtrar
export const htmlCatalogo = (loja: Loja) => `
  <section class="catalogo" id="buques" aria-labelledby="titulo-buques">
    <div class="catalogo__topo">
      <h2 id="titulo-buques" data-titulo-catalogo>Para meu amor</h2>
      <div class="filtros" role="group" aria-label="Filtrar por ocasião">
        ${ocasioes.map((o) => `<button type="button" data-filtro="${o.id}" data-seda="${o.seda}" aria-pressed="${o.id === 'amor'}">${o.curto}</button>`).join('')}
        <button type="button" data-filtro="todas" data-seda="neve" aria-pressed="false">Tudo</button>
      </div>
    </div>
    <p class="catalogo__vazio" data-vazio hidden></p>
    <ul class="buques" data-buques style="--total:${produtos.length}">
      ${produtos.map(htmlBuque).join('')}
      <li class="sob-medida">
        <div>
          <h3>Quer de outro jeito?</h3>
          <p data-texto-medida>Diga a cor, o valor e para quem é. A gente monta e manda foto.</p>
          <a class="botao botao--claro" target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, 'Oi! Quero um buquê sob medida. As cores são ')}">${icone('whatsapp')} Montar comigo</a>
        </div>
      </li>
    </ul>
  </section>`

export function iniciarCatalogo() {
  const raiz = busca('#buques')!
  const grade = busca('[data-buques]', raiz)!
  const vazio = busca('[data-vazio]', raiz)!
  let anterior = ''

  raiz.addEventListener('click', (evento) => {
    const alvo = evento.target as HTMLElement
    const filtro = alvo.closest<HTMLElement>('[data-filtro]')
    if (filtro) mudar({ ocasiao: filtro.dataset.filtro as IdOcasiao | 'todas' })
    if (alvo.closest('[data-sem-teto]')) mudar({ faixa: 0 })
  })

  function desenhar() {
    const ocasiao = ocasioes.find((o) => o.id === estado.ocasiao)
    const visiveis = new Set(filtrar(estado.ocasiao, estado.faixa).map((p) => p.id))
    for (const item of buscaTodos('[data-produto]', grade)) item.hidden = !visiveis.has(item.dataset.produto!)
    for (const b of buscaTodos('[data-filtro]', raiz)) b.setAttribute('aria-pressed', String(b.dataset.filtro === estado.ocasiao))
    grade.style.setProperty('--total', String(visiveis.size))

    const teto = estado.faixa ? `, até R$ ${estado.faixa}` : ''
    busca('[data-titulo-catalogo]', raiz)!.textContent = (ocasiao ? `Para ${ocasiao.frase}` : 'Todos os buquês') + teto
    busca('[data-texto-medida]', raiz)!.textContent =
      ocasiao?.id === 'homenagem'
        ? 'Coroas e arranjos para velório são feitos por encomenda, com faixa. Chame que a gente cuida de tudo.'
        : 'Diga a cor, o valor e para quem é. A gente monta e manda foto.'

    vazio.hidden = visiveis.size > 0
    if (!visiveis.size) {
      const menor = Math.min(...filtrar(estado.ocasiao, 0).map((p) => p.preco))
      vazio.innerHTML = `Nessa ocasião os buquês começam em ${reais(menor)}. <button type="button" class="ligacao" data-sem-teto>Mostrar sem limite de valor</button>`
    }
  }

  return () => {
    const agora = `${estado.ocasiao}|${estado.faixa}`
    if (agora === anterior) return
    const primeira = !anterior
    anterior = agora
    // fora da tela não tem plateia: troca direto e deixa o quadro livre pro papel de seda
    const { top, bottom } = grade.getBoundingClientRect()
    if (primeira || top > innerHeight || bottom < 0) desenhar()
    else transicionar(desenhar)
  }
}
