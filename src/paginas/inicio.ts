import { htmlCalcada } from '../componentes/calcada.ts'
import { htmlCatalogo } from '../componentes/catalogo.ts'
import { icone } from '../componentes/icones.ts'
import type { Loja } from '../dados/loja.ts'
import { produtos } from '../dados/produtos.ts'
import { linkWhatsapp } from '../nucleo/sacola.ts'
import { limpar } from '../nucleo/util.ts'
import { enderecoDaLoja, metas, moldura } from './pecas.ts'

const semana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const exemplos = [
  { nome: 'Cliente de aniversário', texto: 'Pedi às 15h, mandaram foto antes de sair e às 17h minha irmã já estava chorando no telefone.' },
  { nome: 'Cliente de Dia das Mães', texto: 'O cartão foi escrito à mão, com uma letra linda. Minha mãe guardou o cartão, não só as flores.' },
  { nome: 'Cliente de toda semana', texto: 'Escolho pelo celular em dois minutos. Nunca chegou uma flor murcha.' },
]

export const tituloInicial = (loja: Loja) => `${loja.nome}: floricultura em ${loja.cidade} com entrega no mesmo dia`

export const cabecaInicial = (loja: Loja) => metas(loja, {
  titulo: tituloInicial(loja),
  descricao: `Buquês, rosas, girassóis e orquídeas com entrega em ${loja.cidade}. Escolha a flor, o dia e escreva o cartão. Pedido pelo WhatsApp.`,
  caminho: '/',
  imagem: '/fotos/compartilhar.jpg',
  dados: {
    '@context': 'https://schema.org',
    '@type': 'Florist',
    name: loja.nome,
    ...(loja.site && { url: loja.site, image: `${loja.site}/fotos/compartilhar.jpg` }),
    ...(loja.whatsapp && { telephone: `+${loja.whatsapp}` }),
    address: { '@type': 'PostalAddress', streetAddress: loja.endereco, addressLocality: loja.cidade, addressRegion: loja.estado, addressCountry: 'BR' },
    openingHoursSpecification: loja.horarios.flatMap((h, i) =>
      h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], opens: `${String(h.abre).padStart(2, '0')}:00`, closes: `${h.fecha}:00` }] : [],
    ),
    makesOffer: produtos.map((p) => ({ '@type': 'Offer', price: p.preco, priceCurrency: 'BRL', itemOffered: { '@type': 'Product', name: p.nome, description: p.composicao } })),
  },
})

const htmlCombinados = (loja: Loja) => `
  <ul class="combinados" aria-label="Como a loja trabalha">
    <li>${icone('relogio')}<p><strong data-combinado-prazo>Entrega no mesmo dia</strong> pedindo dentro do horário</p></li>
    <li>${icone('foto')}<p><strong>Foto antes de sair</strong> no seu WhatsApp, para aprovar</p></li>
    <li>${icone('cartao')}<p><strong>Cartão escrito à mão</strong> com o seu recado, sem custo</p></li>
    <li>${icone('pagar')}<p><strong>Pix ou cartão</strong>${loja.parcelas.maximo > 1 ? ` em até ${loja.parcelas.maximo}x sem juros` : ' de crédito'}</p></li>
  </ul>`

const htmlEncomendas = (loja: Loja) => {
  const pedido = (texto: string) => linkWhatsapp(loja.whatsapp, texto)
  return `
  <section class="encomendas" id="encomendas" aria-labelledby="titulo-encomendas">
    <img src="/fotos/casamento.webp" width="1100" height="1650" loading="lazy" alt="Noiva segurando um buquê de copos-de-leite" />
    <div>
      <h2 id="titulo-encomendas">Coroas, casamentos e empresas</h2>
      <p>Esses pedidos têm preço combinado. Conte o que precisa e a florista responde com valor e foto de referência.</p>
      <ul>
        <li><a target="_blank" rel="noopener" href="${pedido('Oi! Preciso de uma coroa de flores. O velório é em ')}"><strong>Coroa de flores</strong><span>Com faixa e entrega direto no velório</span>${icone('whatsapp')}</a></li>
        <li><a target="_blank" rel="noopener" href="${pedido('Oi! Quero um orçamento de flores para casamento. A data é ')}"><strong>Casamento e festa</strong><span>Buquê, mesa, altar e lapela</span>${icone('whatsapp')}</a></li>
        <li><a target="_blank" rel="noopener" href="${pedido('Oi! Quero flores para a minha empresa. É para ')}"><strong>Empresa</strong><span>Recepção, brinde e data comemorativa</span>${icone('whatsapp')}</a></li>
      </ul>
    </div>
  </section>`
}

const htmlElogios = (loja: Loja) => {
  const avaliacoes = loja.avaliacoes.length ? loja.avaliacoes : loja.demonstracao ? exemplos : []
  return avaliacoes.length ? `
  <section class="elogios" aria-labelledby="titulo-elogios">
    <h2 id="titulo-elogios">Quem já mandou flores</h2>
    ${loja.google.nota ? `<p class="elogios__google"><strong>${loja.google.nota.toLocaleString('pt-BR')} de 5</strong> em <a target="_blank" rel="noopener" href="${limpar(loja.google.link)}">${loja.google.total} avaliações no Google</a></p>` : ''}
    <div>${avaliacoes.map((a) => `<blockquote><p>${limpar(a.texto)}</p><footer>${limpar(a.nome)}</footer></blockquote>`).join('')}</div>
    ${loja.avaliacoes.length ? '' : '<p class="miudo">Textos de exemplo. No site da loja entram as avaliações reais do Google.</p>'}
  </section>` : ''
}

const htmlLoja = (loja: Loja) => {
  const local = enderecoDaLoja(loja)
  return `
  <section class="casa" id="loja" aria-labelledby="titulo-loja">
    <figure class="casa__foto casa__foto--grande"><img src="/fotos/loja-baldes.webp" width="1100" height="733" loading="lazy" alt="Baldes de zinco cheios de flores frescas na entrada da loja" /></figure>
    <div class="casa__texto">
      <h2 id="titulo-loja">Tem gente de verdade atrás do balcão</h2>
      <p>As flores chegam cedo, passam pela água e só depois vão para a bancada. Quem monta seu buquê é a mesma pessoa que responde a sua mensagem.</p>
      <address>${limpar(local)}<br /><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${loja.nome}, ${local}`)}" target="_blank" rel="noopener">Abrir no mapa</a></address>
      <table class="horarios">
        <caption>Horário da loja</caption>
        <tbody>${loja.horarios.map((h, i) => `<tr data-dia="${i}"><th scope="row">${semana[i]}</th><td>${h ? `${h.abre}h às ${h.fecha}h` : 'Fechado'}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <figure class="casa__foto casa__foto--pequena"><img src="/fotos/loja-embrulho.webp" width="1200" height="803" loading="lazy" alt="Buquê sendo embrulhado em papel com barbante" /></figure>
  </section>`
}

const htmlDuvidas = (loja: Loja) => `
  <section class="duvidas" id="duvidas" aria-labelledby="titulo-duvidas">
    <h2 id="titulo-duvidas">Antes de pedir</h2>
    <div>
      <details name="duvida" open><summary>Como eu pago?</summary><p>Você monta o pedido aqui e ele abre pronto no WhatsApp. Confirmamos as flores do dia e enviamos o Pix ou o link do cartão. O site não cobra nada sozinho.</p></details>
      <details name="duvida"><summary>Quanto custa a entrega?</summary><p>A taxa aparece assim que você informa o CEP.${loja.entrega.gratisAcimaDe ? ` Em pedidos a partir de R$ ${loja.entrega.gratisAcimaDe}, a entrega é grátis.` : ''}</p></details>
      <details name="duvida"><summary>O buquê chega igual à foto?</summary><p>Chega no mesmo tamanho, no mesmo estilo e nas mesmas cores. Flor muda com a estação, então uma ou outra pode ser trocada por parecida, sempre com aviso.</p></details>
      <details name="duvida"><summary>E se for surpresa?</summary><p>Marque a opção no pedido e ninguém liga para quem vai receber. Qualquer dúvida, falamos com você.</p></details>
      <details name="duvida"><summary>E se não tiver ninguém em casa?</summary><p>O entregador fala com você antes de sair do endereço. Dá para deixar com o porteiro, com um vizinho ou combinar outro horário.</p></details>
      <details name="duvida"><summary>Posso marcar para outro dia?</summary><p>Pode. Escolha o dia no começo da página, na página da flor ou na hora de fechar. Para datas concorridas, quanto antes melhor.</p></details>
      <details name="duvida"><summary>Como faço a flor durar mais?</summary><p>Corte dois dedos do cabo na diagonal, troque a água todo dia e deixe longe do sol forte e das frutas.</p></details>
    </div>
  </section>`

// RNCWEB: página inteira numa string só. Serve pro build e pra revestir a demonstração no navegador
export const paginaInicial = (loja: Loja) => moldura(loja, `
  <main id="conteudo" data-pagina>
    ${htmlCalcada(loja)}
    ${htmlCombinados(loja)}
    ${htmlCatalogo(loja)}
    ${htmlEncomendas(loja)}
    ${htmlElogios(loja)}
    ${htmlLoja(loja)}
    ${htmlDuvidas(loja)}
  </main>`)
