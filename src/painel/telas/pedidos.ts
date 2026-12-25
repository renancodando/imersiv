import { loja } from '../../dados/loja.ts'
import { somarDias } from '../../nucleo/entrega.ts'
import { nomeDaSituacao, origens, situacoes, type Pedido, type Situacao } from '../../nucleo/pedidos.ts'
import { transicionar } from '../../nucleo/util.ts'
import { abas, baixar, busca, buscaTodos, dataCurta, dataInteira, icone, limpar, opcoes, planilha, plural, quando, reais, repintar, tentar, vazio } from '../pecas.ts'
import { andar, aoMudarMesa, cofre, hoje, noPedido, sessao } from '../sessao.ts'
import { atrasado, fotoDoPedido, htmlComanda, resumoDosItens, selo } from './comanda.ts'
import { abrirPedido, editarPedido } from './pedido.ts'

const colunas = situacoes.filter((s) => s.id !== 'entregue' && s.id !== 'cancelado')
const vazios: Record<string, string> = {
  novo: 'Pedido do site cai aqui sozinho.', confirmado: 'Confirmou, vem para cá.', montando: 'O que está sendo montado agora.', pronto: 'Pronto, esperando a foto ser aprovada.', entregando: 'Saiu com o entregador.',
}
const turno = (p: Pedido) => (p.periodo.startsWith('Manhã') ? 0 : 1)
export const naOrdem = (a: Pedido, b: Pedido) => a.data.localeCompare(b.data) || turno(a) - turno(b) || a.criadoEm.localeCompare(b.criadoEm)

const cabeca = (atual: string) => `
  <header class="tela__cabeca tela__cabeca--trilho">
    <h1>Pedidos</h1>
    ${abas('Ver pedidos como', [['pedidos', 'Quadro'], ['pedidos/lista', 'Todos']], atual)}
    <button class="botao" type="button" data-novo-pedido>${icone('mais')} Novo pedido</button>
  </header>`

export async function telaPedidos(raiz: HTMLElement, [modo]: string[]) {
  raiz.addEventListener('click', (e) => (e.target as HTMLElement).closest('[data-novo-pedido]') && editarPedido())
  return modo === 'lista' ? lista(raiz) : quadro(raiz)
}

// ---------- as comandas penduradas no trilho ----------
function quadro(raiz: HTMLElement) {
  raiz.innerHTML = `${cabeca('pedidos')}<div class="trilho" data-trilho></div>`
  const trilho = busca('[data-trilho]', raiz)!
  // no celular cabe uma coluna por vez. Começa na primeira que tem serviço
  let coluna: Situacao = colunas.find((c) => sessao.abertos.some((p) => p.situacao === c.id))?.id ?? 'novo'

  const desenhar = () => repintar(trilho, `
    <div class="trilho__barra" role="group" aria-label="Etapas">${colunas.map((c) => `<button type="button" data-coluna="${c.id}" data-foco="coluna-${c.id}" aria-pressed="${c.id === coluna}">${c.plural} <b>${sessao.abertos.filter((p) => p.situacao === c.id).length}</b></button>`).join('')}</div>
    <div class="trilho__colunas">${colunas.map((c) => {
      const pedidos = sessao.abertos.filter((p) => p.situacao === c.id).sort(naOrdem)
      return `<section class="coluna" data-solta="${c.id}" ${c.id === coluna ? 'data-aberta' : ''} aria-label="${c.plural}"><h2>${c.plural} <b>${pedidos.length}</b></h2>${pedidos.length ? `<ul>${pedidos.map(htmlComanda).join('')}</ul>` : `<p class="coluna__vazia">${vazios[c.id]}</p>`}</section>`
    }).join('')}</div>`)
  let desenho = ''
  let onde = new Map<string, string>()
  // comanda que chegou ou mudou de lugar balança no gancho, as outras ficam quietas
  const balancar = () => {
    const agora = new Map(sessao.abertos.map((p) => [p.id, p.situacao]))
    for (const c of buscaTodos('[data-pedido]', trilho)) if (onde.get(c.dataset.pedido!) !== agora.get(c.dataset.pedido!)) c.classList.add('comanda--balanca')
    onde = agora as Map<string, string>
  }
  const redesenhar = () => {
    const agora = sessao.abertos.map((p) => `${p.id}${p.versao}${p.situacao}`).join()
    if (agora === desenho) return
    const animar = !!desenho
    desenho = agora
    const trocar = () => {
      desenhar()
      balancar()
    }
    if (animar) transicionar(trocar)
    else trocar()
  }
  redesenhar()

  trilho.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo) return
    const { coluna: escolhida, abrir, andar: para, de } = alvo.dataset
    if (escolhida) {
      coluna = escolhida as Situacao
      for (const b of buscaTodos('[data-coluna]', trilho)) b.ariaPressed = String(b === alvo)
      for (const c of buscaTodos('[data-solta]', trilho)) c.toggleAttribute('data-aberta', c.dataset.solta === coluna)
    }
    const pedido = sessao.abertos.find((p) => p.id === (abrir ?? de))
    if (!pedido) return
    if (abrir) abrirPedido(pedido)
    else void andar(pedido, para as Situacao)
  })

  let levando = ''
  trilho.addEventListener('dragstart', (e) => {
    const comanda = (e.target as HTMLElement).closest<HTMLElement>('[data-pedido]')
    if (!comanda) return
    levando = comanda.dataset.pedido!
    e.dataTransfer!.effectAllowed = 'move'
    e.dataTransfer!.setData('text/plain', levando)
    requestAnimationFrame(() => comanda.classList.add('comanda--saindo'))
  })
  const destino = (e: DragEvent) => (levando ? (e.target as HTMLElement).closest<HTMLElement>('[data-solta]') : null)
  const marcar = (c: HTMLElement | null) => buscaTodos('[data-solta]', trilho).forEach((x) => x.classList.toggle('coluna--alvo', x === c))
  trilho.addEventListener('dragover', (e) => {
    const c = destino(e)
    if (c) e.preventDefault()
    marcar(c)
  })
  trilho.addEventListener('drop', (e) => {
    const c = destino(e)
    const pedido = sessao.abertos.find((p) => p.id === levando)
    if (!c || !pedido) return
    e.preventDefault()
    if (pedido.situacao !== c.dataset.solta) void andar(pedido, c.dataset.solta as Situacao)
  })
  trilho.addEventListener('dragend', () => {
    levando = ''
    marcar(null)
    buscaTodos('.comanda--saindo', trilho).forEach((c) => c.classList.remove('comanda--saindo'))
  })
  return aoMudarMesa(redesenhar)
}

// ---------- todos, com busca ----------
function lista(raiz: HTMLElement) {
  const h = hoje()
  raiz.innerHTML = `${cabeca('pedidos/lista')}
    <form class="filtros" role="search">
      <label class="campo filtros__busca"><span>Buscar</span><input type="search" name="busca" placeholder="Nome, telefone ou código" autocomplete="off" /></label>
      <label class="campo"><span>Entrega de</span><input type="date" name="de" value="${somarDias(h, -30)}" /></label>
      <label class="campo"><span>até</span><input type="date" name="ate" value="${somarDias(h, 60)}" /></label>
      <label class="campo"><span>Situação</span><select name="situacao">${opcoes([['', 'Todas'], ...situacoes.map((s): [string, string] => [s.id, s.nome])], '')}</select></label>
      <button class="botao botao--claro" type="button" data-baixar>${icone('baixar')} Planilha</button>
    </form>
    <p class="miudo" data-resumo role="status"></p>
    <div data-lista></div>`
  const filtros = busca<HTMLFormElement>('.filtros', raiz)!
  let achados: Pedido[] = []
  let vez = 0
  let espera = 0

  async function procurar() {
    const minha = ++vez
    const f = Object.fromEntries(new FormData(filtros)) as Record<string, string>
    const todos = await tentar(() => cofre.pedidos({ ...(f.busca ? { busca: f.busca } : { de: f.de!, ate: f.ate! }) }))
    if (!todos || minha !== vez) return
    achados = todos.filter((p) => !f.situacao || p.situacao === f.situacao)
    desenhar(!!f.busca)
  }
  function desenhar(buscando = false) {
    const validos = achados.filter((p) => p.situacao !== 'cancelado')
    busca('[data-resumo]', raiz)!.textContent = achados.length ? `${plural(achados.length, 'pedido', 'pedidos')}${buscando ? ' em qualquer data' : ''}, somando ${reais(validos.reduce((s, p) => s + p.conta.total, 0))}.` : ''
    repintar(busca('[data-lista]', raiz)!, achados.length ? `
      <table class="tabela"><thead><tr><th>Pedido</th><th>Entrega</th><th>Cliente</th><th>Situação</th><th class="direita">Total</th></tr></thead>
      <tbody>${achados.slice(0, 300).map((p) => `<tr data-abrir="${p.id}">
        <td data-nome="Pedido"><button type="button" class="tabela__principal" data-foco="${p.id}"><span class="tabela__foto">${fotoDoPedido(p)}</span><span><b>${resumoDosItens(p)}</b><small>${p.codigo}, ${origens[p.origem]}</small></span></button></td>
        <td data-nome="Entrega" class="${atrasado(p) ? 'atraso' : ''}">${dataCurta(p.data)}<small>${limpar(p.periodo.split(',')[0]!)}</small></td>
        <td data-nome="Cliente">${limpar(p.comprador.nome)}<small>${p.recebedor.nome ? `para ${limpar(p.recebedor.nome)}` : ''}</small></td>
        <td data-nome="Situação">${selo(p)}</td>
        <td data-nome="Total" class="direita">${reais(p.conta.total)}<small>${p.pago ? 'pago' : p.situacao === 'cancelado' ? '' : 'a receber'}</small></td></tr>`).join('')}</tbody></table>
      ${achados.length > 300 ? '<p class="miudo">Mostrando os 300 mais recentes. Use a busca ou as datas para achar os outros.</p>' : ''}`
      : vazio('Nenhum pedido por aqui', 'Mude as datas ou procure pelo nome, telefone ou código.'))
  }
  filtros.addEventListener('input', () => {
    clearTimeout(espera)
    espera = window.setTimeout(procurar, 250)
  })
  filtros.addEventListener('submit', (e) => e.preventDefault())
  raiz.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement
    const linha = alvo.closest<HTMLElement>('[data-abrir]')
    const pedido = linha && achados.find((p) => p.id === linha.dataset.abrir)
    if (pedido) {
      if (!sessao.abertos.some((p) => p.id === pedido.id)) noPedido(pedido)
      abrirPedido(pedido)
    }
    if (alvo.closest('[data-baixar]')) baixar(`pedidos-${h}.csv`, planilha(['Código', 'Feito em', 'Entrega', 'Período', 'Situação', 'Origem', 'Cliente', 'WhatsApp', 'Recebe', 'Itens', 'Flores', 'Desconto', 'Entrega (R$)', 'Total', 'Pagamento', 'Pago'],
      achados.map((p) => [p.codigo, quando(p.criadoEm, loja.fuso), dataInteira(p.data), p.periodo, nomeDaSituacao(p.situacao), origens[p.origem], p.comprador.nome, p.comprador.telefone, p.recebedor.nome, [...p.itens.map((i) => `${i.quantidade}x ${i.nome}`), ...p.extras.map((x) => x.nome)].join(', '), p.conta.flores, p.conta.desconto, p.conta.entrega, p.conta.total, p.pagamento, p.pago ? 'Sim' : 'Não'])))
  })
  void procurar()
  return aoMudarMesa(() => void procurar())
}

// RNCWEB
