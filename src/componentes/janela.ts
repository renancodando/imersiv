import { tamanhos } from '../dados/produtos.ts'
import { acharProduto, adicionar, precoDe } from '../nucleo/sacola.ts'
import type { IdTamanho } from '../nucleo/tipos.ts'
import { busca, limpar, reais } from '../nucleo/util.ts'
import { icone } from './icones.ts'

export const htmlJanela = () => `<dialog class="janela" data-janela aria-labelledby="janela-nome"></dialog>`

export function iniciarJanela(aoLevar: (origem: Element | null) => void) {
  const janela = busca<HTMLDialogElement>('[data-janela]')!

  function abrir(id: string) {
    const p = acharProduto(id)
    if (!p) return
    janela.innerHTML = `
      <button class="fechar" type="button" data-fechar aria-label="Fechar">${icone('fechar')}</button>
      <div class="janela__foto" data-seda="${p.seda}" data-ancora="${p.ancora ?? ''}"><img src="/fotos/${p.id}.webp" alt="${limpar(p.nome)}" /></div>
      <form class="janela__ficha" method="dialog">
        <h2 id="janela-nome">${limpar(p.nome)}</h2>
        <p class="janela__descricao">${limpar(p.descricao)}</p>
        <p>${limpar(p.composicao)}.</p>
        <fieldset class="tamanhos">
          <legend>Tamanho</legend>
          ${tamanhos.map((t, i) => `
          <label><input type="radio" name="tamanho" value="${t.id}" ${i ? '' : 'checked'} />
            <span><strong>${t.nome}</strong><small>${t.detalhe}</small></span><span>${reais(precoDe(p.id, t.id))}</span></label>`).join('')}
        </fieldset>
        <button class="botao botao--largo" type="submit" data-confirmar>Colocar na sacola</button>
        <p class="miudo">Se faltar alguma flor no dia, trocamos por outra do mesmo tom e valor e avisamos antes.</p>
      </form>`
    janela.dataset.id = id
    janela.showModal()
  }

  janela.addEventListener('submit', (evento) => {
    const tamanho = new FormData(evento.target as HTMLFormElement).get('tamanho') as IdTamanho
    aoLevar(busca('.janela__foto img', janela))
    adicionar(janela.dataset.id!, tamanho)
  })

  // clique no fundo fecha. O closedby="any" faz isso sozinho, mas o Safari ainda enrola
  janela.addEventListener('click', (evento) => {
    if (evento.target === janela || (evento.target as Element).closest('[data-fechar]')) janela.close()
  })

  return abrir
}

// RNCWEB
