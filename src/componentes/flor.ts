import { loja } from '../dados/loja.ts'
import { acharProduto, linkWhatsapp, parcelar } from '../nucleo/sacola.ts'
import type { Foto, Produto } from '../nucleo/tipos.ts'
import { limpar, reais } from '../nucleo/util.ts'

export const fotoDaFlor = (id: string): Foto => acharProduto(id)?.foto ?? { grande: `/fotos/${id}.webp`, pequena: `/fotos/${id}-p.webp`, recortada: true }

export function fotoDe(id: string, tamanhos: string, extra = '') {
  const { grande, pequena, recortada } = fotoDaFlor(id)
  return `<img src="${pequena}" srcset="${pequena} 620w, ${grande} 1200w" sizes="${tamanhos}" decoding="async" ${recortada ? '' : 'data-cena'} ${extra} />`
}

export function textoDaParcela(valor: number) {
  const conta = parcelar(valor)
  return conta ? `${conta.vezes}x de ${reais(conta.parcela)} sem juros` : 'no Pix ou no cartão'
}

// RNCWEB: "chega" nasce vazio no HTML. Quem sabe que horas são é o navegador, não o build de terça passada
export const htmlFlor = (p: Produto) => `
  <li class="flor" data-produto="${p.id}">
    <a class="flor__ver" href="/flores/${p.id}">
      <span class="flor__quadro" data-ancora="${p.ancora ?? ''}">${fotoDe(p.id, '(width < 760px) 48vw, 24vw', 'loading="lazy" alt=""')}</span>
      <h3>${limpar(p.nome)}</h3>
    </a>
    <p class="flor__preco"><strong>${reais(p.preco)}</strong><small>${textoDaParcela(p.preco)}</small></p>
    ${p.situacao === 'esgotada'
      ? `<p class="flor__chega flor__chega--falta">Esgotada hoje</p>
    <a class="botao botao--claro botao--largo" target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, `Oi! Quando volta a ter: ${p.nome}?`)}">Perguntar quando volta</a>`
      : `<p class="flor__chega" data-chega></p>
    <button class="botao botao--largo" type="button" data-levar="${p.id}" aria-label="Comprar ${limpar(p.nome)}">Comprar</button>`}
  </li>`
