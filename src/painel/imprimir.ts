import { loja } from '../dados/loja.ts'
import { diaPorExtenso, enderecoDoPedido, type Pedido } from '../nucleo/pedidos.ts'
import { busca, limpar, reais } from './pecas.ts'
import { hoje } from './sessao.ts'

const comanda = (p: Pedido) => `
  <article class="folha folha--comanda">
    <header><strong>${p.codigo}</strong><span>${limpar(diaPorExtenso(p.data, hoje()))}<br>${limpar(p.periodo)}</span></header>
    <ul>${p.itens.map((i) => `<li><b>${i.quantidade}x ${limpar(i.nome)}</b> ${limpar(i.nomeTamanho)}</li>`).join('')}${p.extras.map((x) => `<li>1x ${limpar(x.nome)}</li>`).join('')}</ul>
    <h3>${p.retirada ? 'Retira na loja' : 'Entregar para'}</h3>
    <p class="folha__quem">${limpar(p.recebedor.nome || p.comprador.nome)}${p.recebedor.telefone ? `, ${limpar(p.recebedor.telefone)}` : ''}</p>
    ${p.retirada ? '' : `<p>${limpar(enderecoDoPedido(p))}</p>`}
    ${p.surpresa ? '<p class="folha__alerta">É surpresa. Não ligue para quem recebe.</p>' : ''}
    <h3>Cartão</h3><p>${p.recado ? limpar(p.recado) : 'Sem recado'}</p>
    ${p.anotacao ? `<h3>Anotação</h3><p>${limpar(p.anotacao)}</p>` : ''}
    <footer><span>Pedido de ${limpar(p.comprador.nome)}, ${limpar(p.comprador.telefone)}</span><strong>${reais(p.conta.total)}, ${p.pago ? 'pago' : `receber em ${limpar(p.pagamento.split(',')[0]!.toLowerCase())}`}</strong></footer>
  </article>`

const cartao = (p: Pedido) => `
  <article class="folha folha--cartao">
    ${p.recebedor.nome ? `<p class="folha__para">${limpar(p.recebedor.nome.split(' ')[0]!)},</p>` : ''}
    <p class="folha__recado">${limpar(p.recado)}</p>
    <footer>${limpar(loja.nome)}</footer>
  </article>`

export function imprimir(tipo: 'comanda' | 'cartao', pedidos: Pedido[]) {
  const papel = busca('#papel')!
  // A6 não existe pro CSS, só de A5 pra cima. Por isso o cartão vai em milímetros
  // letra cursiva cheia fica ilegível em recado comprido, então o tamanho cai com o texto
  papel.innerHTML = `<style>@page { size: ${tipo === 'cartao' ? '148mm 105mm' : 'A5'}; margin: ${tipo === 'cartao' ? '0' : '10mm'}; }</style>${pedidos.map(tipo === 'cartao' ? cartao : comanda).join('')}`
  const recado = pedidos[0]?.recado.length ?? 0
  papel.style.setProperty('--recado', recado > 120 ? '14pt' : recado > 60 ? '17pt' : '21pt')
  void document.fonts.load('20px "Playwrite BR Variable"').finally(() => window.print())
}

// RNCWEB
