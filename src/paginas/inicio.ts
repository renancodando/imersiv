import { htmlCatalogo } from '../componentes/catalogo.ts'
import { htmlGaveta } from '../componentes/gaveta.ts'
import { icone } from '../componentes/icones.ts'
import { htmlJanela } from '../componentes/janela.ts'
import { htmlVitrine } from '../componentes/vitrine.ts'
import type { Loja } from '../dados/loja.ts'
import { ocasioes } from '../dados/ocasioes.ts'
import { produtos } from '../dados/produtos.ts'
import { linkWhatsapp } from '../nucleo/sacola.ts'
import { limpar } from '../nucleo/util.ts'

const semana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const exemplos = [
  { nome: 'Cliente de aniversário', texto: 'Pedi às 15h, mandaram foto antes de sair e às 17h minha irmã já estava chorando no telefone.' },
  { nome: 'Cliente de Dia das Mães', texto: 'O cartão foi escrito à mão, com uma letra linda. Minha mãe guardou o cartão, não só as flores.' },
  { nome: 'Cliente de toda semana', texto: 'Escolho pelo celular em dois minutos. Nunca chegou uma flor murcha.' },
]

export const tituloDaPagina = (loja: Loja) => `${loja.nome}: flores com entrega no mesmo dia em ${loja.cidade}`

export function cabecaDaPagina(loja: Loja) {
  const titulo = limpar(tituloDaPagina(loja))
  const descricao = limpar(`Buquês, arranjos e orquídeas da ${loja.nome}, em ${loja.cidade}. Escolha a ocasião, escreva o cartão e peça pelo WhatsApp.`)
  const dados = {
    '@context': 'https://schema.org',
    '@type': 'Florist',
    name: loja.nome,
    ...(loja.site && { url: loja.site, image: `${loja.site}/fotos/jardim-rosado.webp` }),
    ...(loja.whatsapp && { telephone: `+${loja.whatsapp}` }),
    address: { '@type': 'PostalAddress', streetAddress: loja.endereco, addressLocality: loja.cidade, addressRegion: loja.estado, addressCountry: 'BR' },
    openingHoursSpecification: loja.horarios.flatMap((h, i) =>
      h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][i], opens: `${String(h.abre).padStart(2, '0')}:00`, closes: `${h.fecha}:00` }] : [],
    ),
    makesOffer: produtos.map((p) => ({ '@type': 'Offer', price: p.preco, priceCurrency: 'BRL', itemOffered: { '@type': 'Product', name: p.nome, description: p.composicao } })),
  }
  return `<title>${titulo}</title>
    <meta name="description" content="${descricao}" />
    <meta name="theme-color" content="#14392b" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:title" content="${titulo}" />
    <meta property="og:description" content="${descricao}" />
    ${loja.site ? `<meta property="og:image" content="${loja.site}/fotos/compartilhar.jpg" />` : ''}
    ${loja.demonstracao ? '<meta name="robots" content="noindex" />' : ''}
    ${loja.site ? `<link rel="canonical" href="${loja.site}/" />` : ''}
    <script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`
}

const htmlTopo = (loja: Loja) => `
  <a class="pular" href="#buques">Ir direto para os buquês</a>
  <aside class="aviso" aria-label="Prazo de entrega"><span data-promessa>Entrega no mesmo dia em ${limpar(loja.cidade)}</span><span class="aviso__extra" data-data-especial></span></aside>
  <header class="topo">
    <a class="marca" href="#inicio">${limpar(loja.nome)}</a>
    <nav class="menu" aria-label="Principal">
      <a href="#buques">Buquês</a><a href="#cartao">Cartão</a><a href="#entrega">Entrega</a><a href="#eventos">Eventos</a><a href="#loja">A loja</a>
    </nav>
    <button class="botao-sacola" type="button" data-abrir-sacola>
      ${icone('sacola')}<span>Sacola</span><span class="botao-sacola__conta" data-conta hidden></span>
    </button>
  </header>`

const htmlCartao = () => `
  <section class="recado" id="cartao" aria-labelledby="titulo-cartao">
    <div class="recado__texto">
      <h2 id="titulo-cartao">A flor abre a porta. O cartão é o que fica.</h2>
      <p>Escreva aqui e a gente passa para o papel, à mão, e prende no laço.</p>
      <label class="campo" for="campo-recado">Seu recado
        <textarea id="campo-recado" data-recado maxlength="180" rows="3" placeholder="Escreva com as suas palavras"></textarea>
      </label>
      <p class="recado__conta"><span data-restam>180</span> letras sobrando</p>
      <p class="recado__ajuda">Travou? Pegue uma ideia e mude do seu jeito:</p>
      <ul class="ideias" data-ideias>${ocasioes[0]!.recados.map((r) => `<li><button type="button" data-ideia>${limpar(r)}</button></li>`).join('')}</ul>
    </div>
    <div class="recado__mesa" aria-hidden="true">
      <div class="papelzinho"><p class="papelzinho__letra" data-letra>${limpar(ocasioes[0]!.recados[0]!)}</p></div>
    </div>
  </section>`

const htmlEntrega = (loja: Loja) => `
  <section class="entrega" id="entrega" aria-labelledby="titulo-entrega">
    <div class="entrega__consulta">
      <h2 id="titulo-entrega">Será que chega aí?</h2>
      <p>Coloque o CEP de quem vai receber. A resposta sai na hora, com a taxa.</p>
      <form class="consulta" data-consulta-cep>
        <label for="consulta-cep">CEP da entrega</label>
        <div class="consulta__linha">
          <input id="consulta-cep" name="cep" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000" maxlength="9" required />
          <button class="botao" type="submit">Consultar</button>
        </div>
        <output class="consulta__resposta" data-resposta-cep for="consulta-cep"></output>
      </form>
    </div>
    <dl class="combinados">
      <div><dt>Foto antes de sair</dt><dd>Você recebe no WhatsApp a foto do buquê pronto. Só sai depois de ficar bonito.</dd></div>
      <div><dt>Surpresa é surpresa</dt><dd>Marque a opção no pedido e ninguém liga para quem vai receber. Qualquer dúvida, falamos com você.</dd></div>
      <div><dt>Entrega grátis</dt><dd>${loja.entrega.gratisAcimaDe ? `Em pedidos a partir de R$ ${loja.entrega.gratisAcimaDe}. Abaixo disso, a taxa aparece antes de você fechar.` : 'A taxa aparece antes de você fechar o pedido.'}</dd></div>
      <div><dt>Faltou alguma flor?</dt><dd>Trocamos por outra do mesmo tom e valor, e avisamos antes de montar.</dd></div>
    </dl>
  </section>`

const htmlLoja = (loja: Loja) => {
  const avaliacoes = loja.avaliacoes.length ? loja.avaliacoes : loja.demonstracao ? exemplos : []
  const local = `${loja.endereco}, ${loja.cidade}${loja.estado ? ` ${loja.estado}` : ''}`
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
    ${avaliacoes.length ? `
    <div class="elogios">
      ${avaliacoes.map((a) => `<blockquote><p>${limpar(a.texto)}</p><footer>${limpar(a.nome)}</footer></blockquote>`).join('')}
      ${loja.avaliacoes.length ? '' : '<p class="elogios__nota">Textos de exemplo. No site da loja entram as avaliações reais do Google.</p>'}
    </div>` : ''}
  </section>`
}

const htmlEventos = (loja: Loja) => `
  <section class="eventos" id="eventos" aria-labelledby="titulo-eventos">
    <img src="/fotos/casamento.webp" width="1100" height="1650" loading="lazy" alt="Noiva segurando um buquê de copos-de-leite" />
    <div>
      <h2 id="titulo-eventos">Casamento, festa, recepção da empresa</h2>
      <p>Conte a data, o lugar e quanto quer gastar. A gente devolve uma proposta com foto de referência e flor da estação, sem compromisso.</p>
      <a class="botao" target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, `Oi! Quero um orçamento de flores para um evento. A data é `)}">${icone('whatsapp')} Pedir orçamento</a>
    </div>
  </section>`

const htmlDuvidas = () => `
  <section class="duvidas" aria-labelledby="titulo-duvidas">
    <h2 id="titulo-duvidas">Antes de pedir</h2>
    <div>
      <details name="duvida" open><summary>Como eu pago?</summary><p>Você monta o pedido aqui e ele abre pronto no WhatsApp. Confirmamos as flores do dia e enviamos o Pix ou o link do cartão. O site não cobra nada sozinho.</p></details>
      <details name="duvida"><summary>O buquê chega igual à foto?</summary><p>Chega no mesmo tamanho, no mesmo estilo e nas mesmas cores. Flor muda com a estação, então uma ou outra pode ser trocada por parecida, sempre com aviso.</p></details>
      <details name="duvida"><summary>E se não tiver ninguém em casa?</summary><p>O entregador fala com você antes de sair do endereço. Dá para deixar com o porteiro, com um vizinho ou combinar outro horário.</p></details>
      <details name="duvida"><summary>Posso marcar para outro dia?</summary><p>Pode. Escolha a data na frase do começo da página ou na hora de fechar. Para datas concorridas, quanto antes melhor.</p></details>
      <details name="duvida"><summary>Como faço a flor durar mais?</summary><p>Corte dois dedos do cabo na diagonal, troque a água todo dia e deixe longe do sol forte e das frutas.</p></details>
    </div>
  </section>`

const htmlRodape = (loja: Loja) => `
  <footer class="rodape">
    <p class="rodape__nome">${limpar(loja.nome)}</p>
    <p>${limpar(loja.endereco)}, ${limpar(loja.cidade)}</p>
    <p class="rodape__links">
      <a target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, 'Oi! Vim pelo site e queria ajuda para escolher.')}">WhatsApp</a>
      ${loja.instagram ? `<a target="_blank" rel="noopener" href="https://instagram.com/${limpar(loja.instagram)}">Instagram</a>` : ''}
      <a href="#entrega">Entrega</a><a href="#eventos">Eventos</a>
    </p>
    <p class="assinatura">${loja.demonstracao ? 'Demonstração criada pela' : 'Site criado pela'} <strong>RNC<span>WEB</span></strong></p>
  </footer>`

// RNCWEB: página inteira numa string só. Serve pro build e pra revestir a demonstração no navegador
export const paginaInicial = (loja: Loja) => `
  ${htmlTopo(loja)}
  <main>
    ${htmlVitrine(loja)}
    ${htmlCatalogo(loja)}
    ${htmlCartao()}
    ${htmlEntrega(loja)}
    ${htmlLoja(loja)}
    ${htmlEventos(loja)}
    ${htmlDuvidas()}
  </main>
  ${htmlRodape(loja)}
  ${htmlJanela()}
  ${htmlGaveta(loja)}
  <p class="oculto" aria-live="polite" data-voz></p>`
