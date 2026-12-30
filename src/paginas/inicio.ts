import { htmlCalcada } from '../componentes/calcada.ts'
import { htmlCatalogo } from '../componentes/catalogo.ts'
import { icone } from '../componentes/icones.ts'
import type { Loja } from '../dados/loja.ts'
import { linkWhatsapp } from '../nucleo/sacola.ts'
import { limpar } from '../nucleo/util.ts'
import { enderecoDaLoja, metas, moldura } from './pecas.ts'

export const tituloInicial = (loja: Loja) => `${loja.nome} | Floricultura e paisagismo em ${loja.cidade}, RS`

export const cabecaInicial = (loja: Loja) => metas(loja, {
  titulo: tituloInicial(loja),
  descricao: `Plantas ornamentais, vasos, gramas e projetos de paisagismo em ${loja.cidade}. Consulte a Toque Especial pelo WhatsApp.`,
  caminho: '/',
  imagem: '/fotos/compartilhar.jpg',
  dados: {
    '@context': 'https://schema.org',
    '@type': 'Florist',
    name: loja.nome,
    ...(loja.site && { url: loja.site, image: `${loja.site}/fotos/compartilhar.jpg` }),
    ...(loja.whatsapp && { telephone: `+${loja.whatsapp}` }),
    address: { '@type': 'PostalAddress', streetAddress: loja.endereco, addressLocality: loja.cidade, addressRegion: loja.estado, addressCountry: 'BR' },
  },
})

const htmlEncomendas = (loja: Loja) => {
  const pedido = (texto: string) => linkWhatsapp(loja.whatsapp, texto)
  return `
  <section class="encomendas" id="encomendas" aria-labelledby="titulo-encomendas">
    <img src="/fotos/orquidea-no-vaso.webp" width="1100" height="1650" loading="lazy" alt="Orquídea em vaso, imagem ilustrativa" />
    <div>
      <h2 id="titulo-encomendas">O que você quer cultivar?</h2>
      <p>Conte quantas horas de sol o espaço recebe. Se puder, envie uma foto pelo WhatsApp para ajudar na escolha.</p>
      <ul>
        <li><a target="_blank" rel="noopener" href="${pedido('Olá, Toque Especial! Quero planejar um jardim. Posso enviar uma foto e as medidas?')}"><strong>Paisagismo</strong><span>Projetos para casas e empresas</span>${icone('whatsapp')}</a></li>
        <li><a target="_blank" rel="noopener" href="${pedido('Olá, Toque Especial! Quais plantas e vasos vocês indicam para o meu espaço?')}"><strong>Plantas e vasos</strong><span>Ornamentais, jabuticabeiras e vasos de cerâmica</span>${icone('whatsapp')}</a></li>
        <li><a target="_blank" rel="noopener" href="${pedido('Olá, Toque Especial! Quero consultar variedades de grama e preços. A área tem cerca de ')}"><strong>Gramas</strong><span>Coreana, esmeralda, sempre-verde e preta</span>${icone('whatsapp')}</a></li>
      </ul>
    </div>
  </section>`
}

const htmlLoja = (loja: Loja) => {
  const local = enderecoDaLoja(loja)
  return `
  <section class="casa" id="loja" aria-labelledby="titulo-loja">
    <figure class="casa__foto casa__foto--grande"><img src="/fotos/loja-baldes.webp" width="1100" height="733" loading="lazy" alt="Baldes de zinco cheios de flores frescas na entrada da loja" /></figure>
    <div class="casa__texto">
      <h2 id="titulo-loja">Visite a Toque Especial</h2>
      <p>Há mais de 25 anos em Lajeado, ajudamos a escolher plantas para dentro e fora de casa e a planejar jardins.</p>
      <address>${limpar(local)}<br /><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${loja.nome}, ${local}`)}" target="_blank" rel="noopener">Abrir no mapa</a></address>
      <a href="${linkWhatsapp(loja.whatsapp, 'Olá! Qual o horário de atendimento hoje?')}">Consultar horários · (51) 98328-0136</a>
    </div>
    <figure class="casa__foto casa__foto--pequena"><img src="/fotos/loja-embrulho.webp" width="1200" height="803" loading="lazy" alt="Buquê sendo embrulhado em papel com barbante" /></figure>
  </section>`
}

// RNCWEB: página inteira numa string só. Serve pro build e pra revestir a demonstração no navegador
export const paginaInicial = (loja: Loja) => moldura(loja, `
  <main id="conteudo" data-pagina>
    ${htmlCalcada(loja)}
    ${htmlCatalogo(loja)}
    ${htmlEncomendas(loja)}
    ${htmlLoja(loja)}
  </main>`)
