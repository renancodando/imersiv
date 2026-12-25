import { htmlConsultaCep } from '../componentes/cep.ts'
import { fotoDaFlor, fotoDe, htmlFlor, textoDaParcela } from '../componentes/flor.ts'
import { icone } from '../componentes/icones.ts'
import type { Loja } from '../dados/loja.ts'
import { ocasioes, tipos } from '../dados/ocasioes.ts'
import { extras, produtos, tamanhos } from '../dados/produtos.ts'
import { linkWhatsapp, precoDe } from '../nucleo/sacola.ts'
import type { Produto } from '../nucleo/tipos.ts'
import { limpar, reais } from '../nucleo/util.ts'
import { metas, moldura } from './pecas.ts'

export const tituloProduto = (loja: Loja, p: Produto) => `${p.nome} em ${loja.cidade} | ${loja.nome}`

export const cabecaProduto = (loja: Loja, p: Produto) => metas(loja, {
  titulo: tituloProduto(loja, p),
  descricao: `${p.composicao}, por ${reais(p.preco)}. Entrega em ${loja.cidade}, com cartão escrito à mão.`,
  caminho: `/flores/${p.id}`,
  imagem: fotoDaFlor(p.id).grande,
  dados: {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.nome,
    description: `${p.composicao}. ${p.descricao}`,
    ...(loja.site && { image: loja.site + fotoDaFlor(p.id).grande }),
    offers: { '@type': 'Offer', price: p.preco, priceCurrency: 'BRL', availability: `https://schema.org/${p.situacao === 'esgotada' ? 'OutOfStock' : 'InStock'}`, ...(loja.site && { url: `${loja.site}/flores/${p.id}` }) },
  },
})

// parecido de verdade: soma ocasião e tipo em comum. Sortear "relacionados" é empurrar orquídea pra quem quer rosa
function parecidos(p: Produto) {
  const pontos = (q: Produto) => q.tipos.filter((t) => p.tipos.includes(t)).length * 2 + q.ocasioes.filter((o) => p.ocasioes.includes(o)).length
  return produtos.filter((q) => q !== p && !q.situacao).sort((a, b) => pontos(b) - pontos(a)).slice(0, 4)
}

// endereço velho de flor que saiu do catálogo ainda circula em conversa de WhatsApp. Não pode dar de cara com erro
export const paginaAusente = (loja: Loja) => moldura(loja, `
  <main class="ausente" id="conteudo" data-pagina>
    <h1>Essa flor saiu do catálogo</h1>
    <p>Flor muda com a estação. Veja o que tem agora ou peça parecido no WhatsApp.</p>
    <p><a class="botao" href="/#flores">Ver as flores de hoje</a></p>
  </main>
  <section class="catalogo catalogo--parecidos" aria-labelledby="titulo-parecidos">
    <h2 id="titulo-parecidos">Mais pedidos</h2>
    <ul class="flores">${produtos.filter((p) => !p.situacao).slice(0, 4).map(htmlFlor).join('')}</ul>
  </section>`)

export const cabecaAusente = (loja: Loja) => metas(loja, { titulo: `Flor fora do catálogo | ${loja.nome}`, descricao: 'Essa flor saiu do catálogo.', caminho: '/', imagem: '/fotos/compartilhar.jpg', dados: {}, fora: true })

export function paginaProduto(loja: Loja, p: Produto) {
  const tipo = tipos.find((t) => t.id === p.tipos.at(-1))!
  const esgotada = p.situacao === 'esgotada'
  const recados = ocasioes.filter((o) => p.ocasioes.includes(o.id)).flatMap((o) => o.recados.slice(0, 1)).slice(0, 3)
  return moldura(loja, `
  <main class="produto" id="conteudo" data-pagina data-flor="${p.id}">
    <nav class="trilha" aria-label="Você está em"><a href="/">Início</a><a href="/?tipo=${tipo.id}#flores">${limpar(tipo.nome)}</a></nav>
    <div class="produto__foto" data-ancora="${p.ancora ?? ''}">${fotoDe(p.id, '(width < 860px) 100vw, 50vw', `alt="${limpar(p.nome)}" fetchpriority="high"`)}</div>
    <form class="produto__ficha" data-compra>
      <header>
        <h1>${limpar(p.nome)}</h1>
        <p>${limpar(p.composicao)}.</p>
        <p class="produto__preco"><strong data-preco>${reais(p.preco)}</strong><span data-parcela>${textoDaParcela(p.preco)}</span></p>
      </header>
      <fieldset class="opcoes opcoes--tamanho">
        <legend>Tamanho</legend>
        ${tamanhos.map((t, i) => `<label><input type="radio" name="tamanho" value="${t.id}" ${i ? '' : 'checked'} /><strong>${limpar(t.nome)}</strong><span>${reais(precoDe(p.id, t.id))}</span><small>${limpar(t.detalhe)}</small></label>`).join('')}
      </fieldset>
      <fieldset class="opcoes opcoes--dia">
        <legend>Dia da entrega</legend>
        <div data-dias></div>
      </fieldset>
      ${htmlConsultaCep('produto')}
      <div class="bilhete">
        <label for="recado">Recado do cartão <small><span data-restam>180</span> letras</small></label>
        <textarea id="recado" name="recado" rows="4" maxlength="180" placeholder="Escreva aqui. A gente passa à mão para o papel."></textarea>
        <ul>${recados.map((r) => `<li><button type="button" data-ideia>${limpar(r)}</button></li>`).join('')}</ul>
      </div>
      <fieldset class="mimos mimos--duplo">
        <legend>Levar junto</legend>
        ${extras.map((x) => `<label><input type="checkbox" name="extra" value="${x.id}" /><span>${limpar(x.nome)}</span><span>${reais(x.preco)}</span></label>`).join('')}
      </fieldset>
      <div class="produto__fecho" data-fecho>
        <p>Total sem a entrega <strong data-total>${reais(p.preco)}</strong></p>
        <button class="botao botao--largo" type="submit" ${esgotada ? 'disabled' : ''}>${esgotada ? 'Esgotada hoje' : 'Comprar'}</button>
        <a class="botao botao--claro botao--largo" data-zap-produto target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, `Oi! Tenho uma dúvida sobre: ${p.nome}.`)}">${icone('whatsapp')} Tirar uma dúvida</a>
      </div>
    </form>
    <div class="produto__detalhes">
      <details open><summary>Sobre esta flor</summary><p>${limpar(p.descricao)}</p></details>
      <details><summary>Como cuidar</summary><p>${limpar(p.cuidado)}</p></details>
      <details><summary>E se faltar alguma flor?</summary><p>Trocamos por outra do mesmo tom e valor, e avisamos antes de montar. Você recebe a foto e aprova.</p></details>
    </div>
  </main>
  <section class="catalogo catalogo--parecidos" aria-labelledby="titulo-parecidos">
    <h2 id="titulo-parecidos">Flores parecidas</h2>
    <ul class="flores">${parecidos(p).map(htmlFlor).join('')}</ul>
  </section>
  ${esgotada ? '' : `<div class="barra" role="region" aria-label="Comprar" data-barra hidden><p><small>${limpar(p.nome)}</small><strong data-total>${reais(p.preco)}</strong></p><button class="botao" type="button" data-comprar-barra>Comprar</button></div>`}`, `Oi! Tenho uma dúvida sobre: ${p.nome}.`)
}

// RNCWEB
