import { fotoDaFlor } from '../../componentes/flor.ts'
import { acaoPara, diaPorExtenso, emAberto, nomeDaSituacao, proximaSituacao, type Pedido } from '../../nucleo/pedidos.ts'
import { icone, limpar, plural, reais } from '../pecas.ts'
import { hoje } from '../sessao.ts'

export const fotoDoPedido = (p: Pedido) => {
  const id = p.itens[0]!.produto
  return id ? `<img src="${fotoDaFlor(id).pequena}" alt="" loading="lazy" onerror="this.remove()" />` : ''
}

export const bairroDe = (p: Pedido) => (p.retirada ? 'Retira na loja' : p.endereco.rua.split(',').slice(1).join(',').trim() || p.endereco.rua || 'Sem endereço')
export const periodoCurto = (p: Pedido) => p.periodo.split(',')[0]!
export const atrasado = (p: Pedido) => emAberto(p) && p.data < hoje()

const diaCurto = (p: Pedido) => {
  const dia = diaPorExtenso(p.data, hoje())
  return atrasado(p) ? `Atrasado, era ${dia.replace(/.*\(|\)/g, '')}` : `${dia.replace(/ \(.*\)|-feira/g, '').replace(/^./, (c) => c.toUpperCase())}${/hoje|amanhã/.test(dia) ? '' : ` ${dia.match(/\((.*)\)/)![1]}`}`
}

export const resumoDosItens = (p: Pedido) => {
  const [um, ...resto] = p.itens as [Pedido['itens'][number], ...Pedido['itens']]
  return `${um.quantidade > 1 ? `${um.quantidade}x ` : ''}${limpar(um.nome)}${resto.length ? ` e mais ${plural(resto.length, 'flor', 'flores')}` : ''}`
}

export const htmlComanda = (p: Pedido) => {
  const proxima = proximaSituacao(p)
  return `
  <li class="comanda" data-pedido="${p.id}" draggable="true" style="view-transition-name:p-${p.codigo}">
    <button class="comanda__abrir" type="button" data-abrir="${p.id}" data-foco="abrir-${p.id}">
      <span class="comanda__quando ${atrasado(p) ? 'comanda__quando--atraso' : ''}">${diaCurto(p)}, ${periodoCurto(p).toLowerCase()}</span>
      <span class="comanda__flor"><span class="comanda__foto">${fotoDoPedido(p)}</span><strong>${resumoDosItens(p)}</strong></span>
      <span class="comanda__quem">Para ${limpar(p.recebedor.nome || p.comprador.nome)}<br />${limpar(bairroDe(p))}</span>
      <span class="comanda__pe"><span>${p.codigo}</span><span>${p.pago ? `${icone('certo')} Pago` : 'A receber'} ${reais(p.conta.total)}</span></span>
      ${p.surpresa || p.anotacao ? `<span class="comanda__nota">${[p.surpresa && 'É surpresa', p.anotacao && limpar(p.anotacao)].filter(Boolean).join('. ')}</span>` : ''}
    </button>
    ${proxima ? `<button class="comanda__acao" type="button" data-andar="${proxima}" data-de="${p.id}" data-foco="andar-${p.id}">${acaoPara(p, proxima)}</button>` : ''}
  </li>`
}

export const selo = (p: Pedido) => `<span class="selo selo--${p.situacao}">${nomeDaSituacao(p.situacao)}</span>`

// RNCWEB
