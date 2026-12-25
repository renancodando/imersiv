import { htmlFormulariosCep, htmlPerguntaCep } from '../componentes/cep.ts'
import { htmlGaveta } from '../componentes/gaveta.ts'
import { icone } from '../componentes/icones.ts'
import type { Loja } from '../dados/loja.ts'
import { ocasioes, tipos } from '../dados/ocasioes.ts'
import { linkWhatsapp } from '../nucleo/sacola.ts'
import { limpar } from '../nucleo/util.ts'

export const enderecoDaLoja = (loja: Loja) => `${loja.endereco}, ${loja.cidade}${loja.estado ? ` ${loja.estado}` : ''}`

const linkDeFiltro = (consulta: string, nome: string) => `<a href="/?${consulta}#flores" data-filtro-link>${limpar(nome)}</a>`

const htmlTopo = (loja: Loja) => `
  <a class="pular" href="#conteudo">Pular o menu</a>
  <aside class="aviso" aria-label="Prazo de entrega"><p data-promessa>Entrega no mesmo dia em ${limpar(loja.cidade)}</p><p class="aviso__extra" data-data-especial></p></aside>
  <header class="topo">
    <button class="topo__menu" type="button" popovertarget="menu" aria-label="Abrir menu">${icone('menu')}</button>
    <a class="marca" href="/">${limpar(loja.nome)}</a>
    <button class="topo__cep" type="button" data-abrir-cep>${icone('lugar')}<span><small>Entregar em</small><strong data-lugar>Informe o CEP</strong></span></button>
    <button class="topo__sacola" type="button" data-abrir-sacola>${icone('sacola')}<span>Sacola</span><span class="topo__conta" data-conta hidden></span></button>
    <form class="procura" role="search" action="/" data-busca>
      <input type="search" name="busca" aria-label="Buscar flores" placeholder="Busque por rosas, aniversário, girassol" maxlength="60" required />
      <button type="submit" aria-label="Buscar">${icone('busca')}</button>
    </form>
  </header>
  <nav class="menu" id="menu" popover aria-label="Principal">
    <button class="fechar menu__fechar" type="button" popovertarget="menu" popovertargetaction="hide" aria-label="Fechar menu">${icone('fechar')}</button>
    <div>${tipos.map((t) => linkDeFiltro(`tipo=${t.id}`, t.nome)).join('')}</div>
    <div>${ocasioes.map((o) => linkDeFiltro(`ocasiao=${o.id}`, o.nome)).join('')}</div>
    <div><a href="/#encomendas">Coroas e eventos</a><a href="/#loja">A loja</a></div>
  </nav>`

const htmlRodape = (loja: Loja, assunto: string) => `
  <footer class="rodape">
    <div class="rodape__loja">
      <p class="rodape__nome">${limpar(loja.nome)}</p>
      <p>${limpar(enderecoDaLoja(loja))}</p>
      ${loja.cnpj ? `<p>CNPJ ${limpar(loja.cnpj)}</p>` : ''}
    </div>
    <nav aria-label="Flores"><h2>Flores</h2>${tipos.map((t) => linkDeFiltro(`tipo=${t.id}`, t.nome)).join('')}</nav>
    <nav aria-label="Atendimento"><h2>Atendimento</h2>
      <a target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, 'Oi! Vim pelo site e queria uma ajuda.')}">WhatsApp</a>
      ${loja.instagram ? `<a target="_blank" rel="noopener" href="https://instagram.com/${limpar(loja.instagram)}">Instagram</a>` : ''}
      <a href="/#duvidas">Dúvidas</a><a href="/#loja">Endereço e horários</a>
    </nav>
    <div><h2>Pagamento</h2><p>Pix, cartão de crédito${loja.parcelas.maximo > 1 ? ` em até ${loja.parcelas.maximo}x sem juros` : ''} e dinheiro. Você só paga depois que a loja confirma o pedido.</p></div>
    <a class="zap" target="_blank" rel="noopener" href="${linkWhatsapp(loja.whatsapp, assunto)}" aria-label="Falar com a florista no WhatsApp">${icone('whatsapp')}</a>
    <p class="assinatura">${loja.demonstracao ? 'Demonstração criada pela' : 'Site criado pela'} <strong>RNC<span>WEB</span></strong>${loja.demonstracao ? ' <a href="/painel">Ver o painel da loja</a>' : ''}</p>
  </footer>`

// moldura das duas páginas. O miolo entra no meio e o resto não se repete
export const moldura = (loja: Loja, miolo: string, assunto = 'Oi! Vim pelo site e queria ajuda para escolher.') => `
  ${htmlTopo(loja)}
  ${miolo}
  ${htmlRodape(loja, assunto)}
  ${htmlFormulariosCep()}
  ${htmlPerguntaCep()}
  ${htmlGaveta(loja)}
  <p class="oculto" aria-live="polite" data-voz></p>`

export const metas = (loja: Loja, { titulo, descricao, caminho, imagem, dados, fora }: { titulo: string; descricao: string; caminho: string; imagem: string; dados: object; fora?: boolean }) => `<title>${limpar(titulo)}</title>
    <meta name="description" content="${limpar(descricao)}" />
    <meta name="theme-color" content="#12233f" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:title" content="${limpar(titulo)}" />
    <meta property="og:description" content="${limpar(descricao)}" />
    ${loja.site ? `<meta property="og:image" content="${loja.site}${imagem}" />\n    <link rel="canonical" href="${loja.site}${caminho}" />` : ''}
    ${loja.demonstracao || fora ? '<meta name="robots" content="noindex" />' : ''}
    <script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`

// RNCWEB
