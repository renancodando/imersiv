import { loja } from '../../dados/loja.ts'
import type { Cliente } from '../../nucleo/pedidos.ts'
import { abrirGaveta, baixar, busca, campo, dataCurta, dataInteira, haQuanto, icone, limpar, ocupar, opcoes, perguntar, planilha, plural, reais, repintar, semAcento, tentar, vazio } from '../pecas.ts'
import { cofre, conversaCom, ehGerente, hoje } from '../sessao.ts'
import { abrirPedido, editarPedido } from './pedido.ts'
import { resumoDosItens, selo } from './comanda.ts'
import { listaEditavel } from '../lista.ts'

const telefoneBonito = (t: string) => t.replace(/^55/, '').replace(/^(\d\d)(\d{4,5})(\d{4})$/, '($1) $2-$3')

const ordens: Record<string, [string, (a: Cliente, b: Cliente) => number]> = {
  ultimo: ['Compraram há pouco', (a, b) => b.ultimo.localeCompare(a.ultimo)],
  gasto: ['Mais gastaram', (a, b) => b.gasto - a.gasto],
  pedidos: ['Mais pedidos', (a, b) => b.pedidos - a.pedidos],
  sumidos: ['Sumidos há mais tempo', (a, b) => (a.ultimo || '9').localeCompare(b.ultimo || '9')],
  nome: ['Ordem alfabética', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')],
}

export async function telaClientes(raiz: HTMLElement) {
  let clientes = (await tentar(() => cofre.clientes())) ?? []
  raiz.innerHTML = `
    <header class="tela__cabeca"><h1>Clientes</h1>
      <button class="botao botao--claro" type="button" data-baixar>${icone('baixar')} Planilha</button>
      <button class="botao" type="button" data-novo>${icone('mais')} Novo cliente</button></header>
    <form class="filtros" role="search">
      <label class="campo filtros__busca"><span>Buscar</span><input type="search" name="busca" autocomplete="off" placeholder="Nome, telefone ou anotação" /></label>
      <label class="campo"><span>Ordem</span><select name="ordem">${opcoes(Object.entries(ordens).map(([v, [n]]) => [v, n]), 'ultimo')}</select></label>
    </form>
    <p class="miudo" data-resumo role="status"></p><div data-lista></div>`
  const filtros = busca<HTMLFormElement>('.filtros', raiz)!

  const desenhar = () => {
    const f = Object.fromEntries(new FormData(filtros)) as Record<string, string>
    const termo = semAcento(f.busca!)
    const numero = termo.replace(/\D/g, '')
    const achados = clientes.filter((c) => !termo || semAcento(`${c.nome} ${c.anotacao}`).includes(termo) || (numero.length > 3 && c.telefone.includes(numero))).sort(ordens[f.ordem!]![1])
    const voltaram = clientes.filter((c) => c.pedidos > 1).length
    busca('[data-resumo]', raiz)!.textContent = termo ? plural(achados.length, 'cliente encontrado', 'clientes encontrados') : `${plural(clientes.length, 'cliente', 'clientes')}, ${plural(voltaram, 'já voltou', 'já voltaram')} a comprar.`
    repintar(busca('[data-lista]', raiz)!, achados.length ? `<table class="tabela"><thead><tr><th>Cliente</th><th>Último pedido</th><th class="direita">Pedidos</th><th class="direita">Já gastou</th></tr></thead><tbody>${achados.slice(0, 300).map((c) => `
      <tr data-cliente="${c.telefone}"><td data-nome="Cliente"><button class="tabela__principal" type="button" data-foco="${c.telefone}"><span><b>${limpar(c.nome)}</b><small>${telefoneBonito(c.telefone)}${c.datas.length ? `, ${plural(c.datas.length, 'data guardada', 'datas guardadas')}` : ''}</small></span></button></td>
      <td data-nome="Último pedido">${c.ultimo ? haQuanto(c.ultimo) : 'Nenhum'}</td><td data-nome="Pedidos" class="direita">${c.pedidos}</td><td data-nome="Já gastou" class="direita">${reais(c.gasto)}</td></tr>`).join('')}</tbody></table>`
      : vazio(termo ? 'Ninguém com esse nome' : 'Nenhum cliente ainda', termo ? 'Tente só o primeiro nome ou o final do telefone.' : 'Quem compra entra aqui sozinho.'))
  }
  desenhar()
  const recarregar = async () => {
    clientes = (await tentar(() => cofre.clientes())) ?? clientes
    if (raiz.isConnected) desenhar()
  }

  filtros.addEventListener('input', desenhar)
  filtros.addEventListener('submit', (e) => e.preventDefault())
  raiz.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement
    const linha = alvo.closest<HTMLElement>('[data-cliente]')
    if (linha) abrirCliente(clientes.find((c) => c.telefone === linha.dataset.cliente)!, recarregar)
    if (alvo.closest('[data-novo]')) abrirCliente({ telefone: '', nome: '', anotacao: '', datas: [], pedidos: 0, gasto: 0, ultimo: '' }, recarregar)
    if (alvo.closest('[data-baixar]')) baixar(`clientes-${hoje()}.csv`, planilha(['Nome', 'WhatsApp', 'Pedidos', 'Já gastou', 'Último pedido', 'Anotação', 'Datas'], clientes.map((c) => [c.nome, telefoneBonito(c.telefone), c.pedidos, c.gasto, c.ultimo && dataInteira(c.ultimo), c.anotacao, c.datas.map((d) => `${d.nome} ${dataCurta(d.dia.padStart(10, '0000-'))}`).join(', ')])))
  })
}

function abrirCliente(c: Cliente, aoSalvar: () => void) {
  const novo = !c.telefone
  let mexeu = false
  // guardo só mês e dia. O campo pede ano, então mostra a próxima vez que a data cai (29 de fevereiro espera o bissexto)
  const ano = Number(hoje().slice(0, 4))
  const proxima = (dia: string) => Array.from({ length: 9 }, (_, i) => `${ano + i}-${dia}`).find((d) => d >= hoje() && new Date(`${d}T12:00:00Z`).toISOString().startsWith(d)) ?? ''
  const datas = c.datas.map((d) => ({ nome: d.nome, dia: proxima(d.dia) }))
  const { miolo, fechar } = abrirGaveta(novo ? 'Novo cliente' : c.nome, `
    ${novo ? '' : `<p class="cliente__resumo">${c.pedidos ? `<b>${plural(c.pedidos, 'pedido', 'pedidos')}</b> somando <b>${reais(c.gasto)}</b>` : 'Ainda não comprou.'}</p>
    <div class="detalhe__acoes"><a class="botao" target="_blank" rel="noopener" href="${limpar(conversaCom(c.telefone, `Oi, ${c.nome.split(' ')[0]}! Aqui é da ${loja.nome}.`))}">${icone('whatsapp')} Conversar</a><button class="botao botao--claro" type="button" data-pedir>${icone('mais')} Novo pedido</button></div>`}
    <form class="formulario" novalidate>
      ${campo('Nome', 'nome', c.nome, { extra: 'required maxlength="80" autocomplete="off"' })}
      ${campo('WhatsApp', 'telefone', telefoneBonito(c.telefone), { tipo: 'tel', extra: `required maxlength="20" autocomplete="off" ${novo ? '' : 'readonly'}`, dica: novo ? 'Com DDD' : 'O telefone identifica o cliente, por isso não muda.' })}
      ${campo('Anotação', 'anotacao', c.anotacao, { tipo: 'area', extra: 'rows="3" maxlength="1000"', dica: 'Flor preferida, alergia, onde deixar a entrega.' })}
      <section><h3>Datas para lembrar</h3><p class="miudo">Dez dias antes, a tela Hoje avisa com a mensagem pronta. O ano não importa.</p><div data-datas></div></section>
      <footer class="formulario__pe"><p class="recusa" data-recusa role="alert"></p><button class="botao" type="submit">Salvar cliente</button></footer>
    </form>
    ${novo ? '' : '<section><h3>Pedidos</h3><div data-pedidos><p class="miudo">Buscando.</p></div></section>'}
    ${!novo && ehGerente() ? '<button class="ligacao ligacao--grave" type="button" data-apagar>Apagar os dados deste cliente</button>' : ''}`,
    { antesDeFechar: async () => !mexeu || perguntar('Sair sem salvar?', { sim: 'Sair sem salvar', nao: 'Continuar editando', grave: true }) })
  const formulario = busca<HTMLFormElement>('form', miolo)!
  listaEditavel(busca('[data-datas]', miolo)!, {
    itens: datas, ordenar: false, adicionar: 'Guardar uma data', semNada: 'Nenhuma data guardada.', aoMudar: () => void (mexeu = true), novo: () => ({ nome: '', dia: '' }),
    campos: [{ chave: 'nome', rotulo: 'O que é', extra: 'maxlength="60" placeholder="Aniversário da Ana"' }, { chave: 'dia', rotulo: 'Dia', tipo: 'date' }],
  })
  formulario.addEventListener('input', () => void (mexeu = true))
  formulario.addEventListener('submit', (e) => {
    e.preventDefault()
    void ocupar(busca('[type=submit]', formulario), async () => {
      const f = Object.fromEntries(new FormData(formulario)) as Record<string, string>
      const numero = f.telefone!.replace(/\D/g, '')
      const recusa = busca('[data-recusa]', miolo)!
      recusa.textContent = !f.nome!.trim() ? 'Falta o nome.' : numero.length < 10 ? 'Confira o WhatsApp, com DDD.' : datas.some((d) => !d.nome.trim() || !d.dia) ? 'Tem data sem nome ou sem dia.' : ''
      if (recusa.textContent) return
      const telefone = novo ? (numero.length <= 11 ? `55${numero}` : numero) : c.telefone
      if (!(await tentar(async () => (await cofre.guardarFicha({ nome: f.nome!.trim(), telefone, anotacao: f.anotacao!.trim(), datas: datas.map((d) => ({ nome: d.nome.trim(), dia: d.dia.slice(5) })) }), true), 'Cliente salvo.'))) return
      mexeu = false
      fechar()
      aoSalvar()
    })
  })
  miolo.addEventListener('click', async (e) => {
    const alvo = (e.target as HTMLElement).closest('button')
    if (!alvo) return
    if ('pedir' in alvo.dataset) {
      fechar()
      editarPedido({ comprador: { nome: c.nome, telefone: telefoneBonito(c.telefone) }, origem: 'whatsapp', anotacao: c.anotacao }, aoSalvar)
    }
    if ('apagar' in alvo.dataset && (await perguntar(`Apagar os dados de ${c.nome}?`, { detalhe: 'Nome, telefone, endereços e recados somem. As vendas continuam nos números, sem dizer de quem foram. Não dá para desfazer.', sim: 'Apagar dados', grave: true }))) {
      if (!(await tentar(async () => (await cofre.apagarCliente(c.telefone), true), 'Dados apagados.'))) return
      mexeu = false
      fechar()
      aoSalvar()
    }
  })
  if (novo) return
  void tentar(() => cofre.pedidos({ busca: telefoneBonito(c.telefone).replace(/\D/g, '') })).then((todos) => {
    const lugar = busca('[data-pedidos]', miolo)
    if (!lugar) return
    const lista = (todos ?? []).filter((p) => p.comprador.telefone.replace(/\D/g, '').endsWith(c.telefone.slice(2)))
    lugar.innerHTML = lista.length ? `<ul class="quadro__lista">${lista.slice(0, 20).map((p) => `<li><button type="button" data-ver="${p.id}"><b>${resumoDosItens(p)}</b><small>${dataInteira(p.data)}, ${reais(p.conta.total)} ${selo(p)}</small></button></li>`).join('')}</ul>` : '<p class="miudo">Nenhum pedido.</p>'
    lugar.addEventListener('click', (e) => {
      const p = lista.find((x) => x.id === (e.target as HTMLElement).closest<HTMLElement>('[data-ver]')?.dataset.ver)
      if (p) abrirPedido(p)
    })
  })
}

// RNCWEB
