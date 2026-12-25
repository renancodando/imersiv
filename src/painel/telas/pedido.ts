import { fotoDaFlor } from '../../componentes/flor.ts'
import { loja } from '../../dados/loja.ts'
import { extras, produtos, tamanhos } from '../../dados/produtos.ts'
import { buscarCep, expediente, periodos, proximasDatas, relogioDaLoja, taxaPorCep } from '../../nucleo/entrega.ts'
import { acaoPara, diaPorExtenso, emAberto, enderecoDoPedido, enderecoNoMapa, novoCodigo, origens, pagamentos, proximaSituacao, situacoes, type ItemPedido, type Pedido } from '../../nucleo/pedidos.ts'
import { precoDe } from '../../nucleo/sacola.ts'
import { imprimir } from '../imprimir.ts'
import { abrirGaveta, avisar, busca, campo, chaveLiga, emDinheiro, escolha, icone, lerDinheiro, limpar, ocupar, perguntar, quando, reais, tentar } from '../pecas.ts'
import { andar, aoMudarMesa, avisoPronto, cofre, conversaCom, ehGerente, guardar, hoje, noPedido, sessao, tirarDaMesa } from '../sessao.ts'
import { selo } from './comanda.ts'

const linhaDoTempo = situacoes.filter((s) => s.id !== 'cancelado')

function htmlDetalhe(p: Pedido) {
  const proxima = proximaSituacao(p)
  const aviso = avisoPronto(p)
  const passo = linhaDoTempo.findIndex((s) => s.id === p.situacao)
  const etapas = linhaDoTempo.filter((s) => !(p.retirada && s.id === 'entregando'))
  return `
    <div class="detalhe__situacao">${selo(p)}<span>${origens[p.origem]}, ${quando(p.criadoEm, loja.fuso)}</span></div>
    ${p.situacao === 'cancelado' ? '' : `<ol class="etapas" aria-label="Andamento">${etapas.map((s) => {
      const i = linhaDoTempo.indexOf(s)
      return `<li ${i === passo ? 'aria-current="step"' : ''} class="${i <= passo ? 'feita' : ''}">${s.nome}</li>`
    }).join('')}</ol>`}
    <div class="detalhe__acoes">
      ${proxima ? `<button class="botao" type="button" data-ir="${proxima}">${acaoPara(p, proxima)}</button>` : ''}
      ${aviso ? `<a class="botao botao--claro" target="_blank" rel="noopener" href="${limpar(aviso)}">${icone('whatsapp')} Avisar ${limpar(p.comprador.nome.split(' ')[0]!)}</a>` : ''}
    </div>

    <section><h3>Para montar</h3>
      <ul class="detalhe__itens">${p.itens.map((i) => `<li>${i.produto ? `<span class="detalhe__foto"><img src="${fotoDaFlor(i.produto).pequena}" alt="" onerror="this.remove()" /></span>` : ''}<span><b>${i.quantidade}x ${limpar(i.nome)}</b><small>${limpar(i.nomeTamanho)}</small></span><span>${reais(i.preco * i.quantidade)}</span></li>`).join('')}
      ${p.extras.map((x) => `<li><span><b>1x ${limpar(x.nome)}</b></span><span>${reais(x.preco)}</span></li>`).join('')}</ul>
      ${p.recado ? `<blockquote class="recado">${limpar(p.recado)}</blockquote>` : '<p class="miudo">Sem recado no cartão.</p>'}
    </section>

    <section><h3>${p.retirada ? 'Retirada' : 'Entrega'}</h3>
      <p><b>${limpar(diaPorExtenso(p.data, hoje()))}</b>, ${limpar(p.periodo.toLowerCase())}</p>
      ${p.recebedor.nome ? `<p>${limpar(p.recebedor.nome)}${p.recebedor.telefone ? `, ${limpar(p.recebedor.telefone)}` : ''}</p>` : ''}
      ${p.retirada ? '' : `<p>${limpar(enderecoDoPedido(p))}</p><a class="ligacao" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(enderecoNoMapa(p))}">${icone('lugar')} Ver no mapa</a>`}
      ${p.surpresa ? '<p class="alerta">É surpresa. Não ligue para quem vai receber, fale com quem comprou.</p>' : ''}
    </section>

    <section><h3>Quem comprou</h3>
      <p>${limpar(p.comprador.nome)}${p.comprador.telefone ? `, ${limpar(p.comprador.telefone)}` : ''}</p>
      ${p.comprador.telefone ? `<a class="ligacao" target="_blank" rel="noopener" href="${limpar(conversaCom(p.comprador.telefone, `Oi, ${p.comprador.nome.split(' ')[0]}! Aqui é da ${loja.nome}, sobre o pedido ${p.codigo}.`))}">${icone('whatsapp')} Conversar</a>` : ''}
    </section>

    <section><h3>Pagamento</h3>
      <dl class="conta">
        <div><dt>Flores e mimos</dt><dd>${reais(p.conta.flores)}</dd></div>
        ${p.conta.desconto ? `<div><dt>Desconto${p.cupom ? ` do cupom ${limpar(p.cupom)}` : ''}</dt><dd>menos ${reais(p.conta.desconto)}</dd></div>` : ''}
        ${p.retirada ? '' : `<div><dt>Entrega</dt><dd>${p.conta.entrega ? reais(p.conta.entrega) : 'Grátis'}</dd></div>`}
        <div class="conta__total"><dt>Total</dt><dd>${reais(p.conta.total)}</dd></div>
      </dl>
      ${chaveLiga(p.pago ? 'Pago' : 'Ainda não foi pago', 'pago', p.pago, limpar(p.pagamento))}
    </section>

    <section><label class="campo"><span>Anotação da equipe</span><textarea name="anotacao" rows="2" maxlength="1000" placeholder="Só a loja vê">${limpar(p.anotacao)}</textarea></label></section>

    <section class="detalhe__mais">
      <button class="botao botao--claro" type="button" data-imprimir="comanda">${icone('imprimir')} Comanda</button>
      ${p.recado ? `<button class="botao botao--claro" type="button" data-imprimir="cartao">${icone('imprimir')} Cartão</button>` : ''}
      <button class="botao botao--claro" type="button" data-editar>Editar</button>
      <button class="botao botao--claro" type="button" data-repetir>${icone('copiar')} Repetir</button>
    </section>

    <details class="historico"><summary>Histórico</summary><ol>${[...p.historico].reverse().map((h) => `<li><b>${limpar(h.oque)}</b><small>${quando(h.em, loja.fuso)}${h.quem ? `, ${limpar(h.quem)}` : ''}</small></li>`).join('')}</ol></details>
    <div class="detalhe__fim">
      ${p.situacao === 'cancelado' ? '<button class="ligacao" type="button" data-ir="novo">Reabrir pedido</button>' : `<button class="ligacao" type="button" data-cancelar>Cancelar pedido</button>`}
      ${ehGerente() ? '<button class="ligacao ligacao--grave" type="button" data-apagar>Apagar de vez</button>' : ''}
    </div>`
}

export function abrirPedido(p: Pedido) {
  const largar = aoMudarMesa(() => {
    const novo = sessao.abertos.find((x) => x.id === p.id)
    // digitando anotação? Então ninguém redesenha a tela embaixo da pessoa
    if (!novo || novo.versao <= p.versao || miolo.contains(document.activeElement) && document.activeElement!.matches('textarea')) return
    p = novo
    desenhar()
  })
  const { gaveta, miolo, fechar } = abrirGaveta(`Pedido ${p.codigo}`, '', { classe: 'detalhe', aoFechar: largar })
  const desenhar = () => {
    const aberto = busca<HTMLDetailsElement>('.historico', miolo)?.open
    miolo.innerHTML = htmlDetalhe(p)
    if (aberto) busca<HTMLDetailsElement>('.historico', miolo)!.open = true
  }
  const ficar = (salvo: Pedido | undefined) => {
    p = salvo ?? sessao.abertos.find((x) => x.id === p.id) ?? p
    desenhar()
  }
  desenhar()

  gaveta.addEventListener('change', async (e) => {
    const alvo = e.target as HTMLInputElement
    if (alvo.name === 'pago') {
      ficar(await guardar({ ...p, pago: alvo.checked, historico: [...p.historico, { em: new Date().toISOString(), quem: sessao.eu!.nome, oque: alvo.checked ? 'Pagamento recebido' : 'Marcado como não pago' }] }))
      busca('[name=pago]', miolo)?.focus()
    }
    if (alvo.name === 'anotacao') {
      const salvo = await guardar({ ...p, anotacao: alvo.value }, 'Anotação salva.')
      if (salvo) p = salvo
    }
  })
  gaveta.addEventListener('click', async (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo) return
    const { ir, imprimir: papel } = alvo.dataset
    if (ir) return ocupar(alvo, async () => {
      ficar(await andar(p, ir as Pedido['situacao']))
      busca('[data-ir]', miolo)?.focus()
    })
    if (papel) return imprimir(papel as 'comanda', [p])
    if ('editar' in alvo.dataset) {
      fechar()
      return editarPedido(p)
    }
    if ('repetir' in alvo.dataset) {
      fechar()
      return editarPedido({ ...rascunho(), comprador: p.comprador, recebedor: p.recebedor, endereco: p.endereco, itens: p.itens, extras: p.extras, retirada: p.retirada, pagamento: p.pagamento, origem: p.origem === 'site' ? 'whatsapp' : p.origem })
    }
    if ('cancelar' in alvo.dataset && (await perguntar(`Cancelar o pedido ${p.codigo}?`, { detalhe: p.pago ? 'Ele está marcado como pago. Lembre de devolver o dinheiro.' : 'Ele sai do quadro e continua no histórico.', sim: 'Cancelar pedido', grave: true }))) ficar(await andar(p, 'cancelado'))
    if ('apagar' in alvo.dataset && (await perguntar(`Apagar o pedido ${p.codigo} de vez?`, { detalhe: 'Some do histórico e dos números. Se foi só desistência, prefira cancelar.', sim: 'Apagar de vez', grave: true }))) {
      if ((await tentar(async () => (await cofre.apagarPedido(p.id), true), 'Pedido apagado.')) === undefined) return
      fechar()
      tirarDaMesa(p.id)
    }
  })
}

// ---------- pedido feito no balcão, no telefone ou corrigido depois ----------
const rascunho = (): Pedido => {
  const relogio = relogioDaLoja(loja.fuso)
  const data = proximasDatas(loja, relogio, 1)[0]?.data ?? relogio.data
  return {
    id: crypto.randomUUID(), codigo: novoCodigo(), versao: 0, criadoEm: new Date().toISOString(), origem: 'balcao', situacao: 'confirmado', pago: false,
    comprador: { nome: '', telefone: '' }, recebedor: { nome: '', telefone: '' }, surpresa: false, retirada: false, data, periodo: '',
    endereco: { cep: '', rua: '', numero: '', complemento: '' }, itens: [], extras: [], recado: '', pagamento: 'Pix', cupom: '',
    conta: { flores: 0, desconto: 0, entrega: 0, total: 0 }, anotacao: '', historico: [],
  }
}

const avulso = '*avulso'

export function editarPedido(inicial?: Partial<Pedido>, aoSalvar?: (p: Pedido) => void) {
  const p = structuredClone({ ...rascunho(), ...inicial }) as Pedido
  const novo = p.versao === 0
  if (!p.itens.length) p.itens = [itemDo(produtos.find((x) => !x.situacao)?.id ?? produtos[0]!.id)]
  let mexeu = false
  // taxa que a pessoa digitou na mão ganha da tabela. Senão o sistema desfaz o combinado
  let taxaNaMao = !novo

  function itemDo(id: string, tamanho = tamanhos[0]!.id): ItemPedido {
    if (id === avulso) return { produto: '', tamanho: '', quantidade: 1, nome: '', nomeTamanho: 'Sob medida', preco: 0 }
    return { produto: id, tamanho, quantidade: 1, nome: produtos.find((x) => x.id === id)!.nome, nomeTamanho: tamanhos.find((t) => t.id === tamanho)!.nome, preco: precoDe(id, tamanho) }
  }

  const htmlItem = (i: ItemPedido, n: number) => {
    const doCatalogo = produtos.some((x) => x.id === i.produto)
    return `
    <li class="item-pedido" data-linha="${n}">
      ${doCatalogo ? escolha('Flor', `flor-${n}`, [...produtos.map((x): [string, string] => [x.id, x.nome]), [avulso, 'Outra coisa, escrever']], i.produto, 'data-item-campo="flor"') : campo('O que é', `nome-${n}`, i.nome, { extra: 'data-item-campo="nome" maxlength="80" required' })}
      <div class="tres">
        ${doCatalogo ? escolha('Tamanho', `tamanho-${n}`, tamanhos.map((t) => [t.id, t.nome]), i.tamanho, 'data-item-campo="tamanho"') : campo('Tamanho', `tamanho-${n}`, i.nomeTamanho, { extra: 'data-item-campo="nomeTamanho" maxlength="24"' })}
        ${campo('Quantos', `quantidade-${n}`, i.quantidade, { tipo: 'number', extra: 'data-item-campo="quantidade" min="1" max="99" required' })}
        ${campo('Preço de cada', `preco-${n}`, i.preco, { tipo: 'dinheiro', extra: 'data-item-campo="preco"' })}
      </div>
      <button class="ligacao" type="button" data-tirar-item="${n}" ${p.itens.length < 2 ? 'hidden' : ''}>Tirar</button>
    </li>`
  }

  const html = `
    <form class="formulario" novalidate>
      <section><h3>Flores</h3>
        <ul data-itens></ul>
        <button class="botao botao--claro" type="button" data-mais-item>${icone('mais')} Mais uma flor</button>
        <fieldset class="marcas"><legend>Adicionais</legend>${extras.map((x) => `<label><input type="checkbox" name="extra" value="${x.id}" ${p.extras.some((e) => e.nome === x.nome) ? 'checked' : ''} />${limpar(x.nome)}, ${reais(x.preco)}</label>`).join('')}</fieldset>
        ${campo('Recado do cartão', 'recado', p.recado, { tipo: 'area', extra: 'rows="2" maxlength="180"' })}
      </section>
      <section><h3>Quem compra</h3>
        <div class="dupla">${campo('Nome', 'comprador.nome', p.comprador.nome, { extra: 'required maxlength="80" autocomplete="off" list="lista-clientes"' })}${campo('WhatsApp', 'comprador.telefone', p.comprador.telefone, { tipo: 'tel', extra: 'maxlength="20" autocomplete="off"' })}</div>
        <datalist id="lista-clientes"></datalist>
        ${escolha('Por onde pediu', 'origem', Object.entries(origens), p.origem)}
      </section>
      <section><h3>Entrega</h3>
        <div class="escolha-dupla" role="radiogroup" aria-label="Como vai"><label><input type="radio" name="modo" value="entrega" ${p.retirada ? '' : 'checked'} />Entregar</label><label><input type="radio" name="modo" value="retirada" ${p.retirada ? 'checked' : ''} />Retira na loja</label></div>
        <div class="dupla">${campo('Dia', 'data', p.data, { tipo: 'date', extra: 'required' })}${escolha('Período', 'periodo', [], '')}</div>
        <p class="miudo" data-aviso-dia role="status"></p>
        <div class="dupla">${campo('Quem recebe', 'recebedor.nome', p.recebedor.nome, { extra: 'maxlength="80" autocomplete="off"' })}${campo('Telefone de quem recebe', 'recebedor.telefone', p.recebedor.telefone, { tipo: 'tel', extra: 'maxlength="20" autocomplete="off"' })}</div>
        <div data-endereco>
          <div class="dupla">${campo('CEP', 'endereco.cep', p.endereco.cep, { extra: 'inputmode="numeric" maxlength="9" autocomplete="off"' })}${campo('Número', 'endereco.numero', p.endereco.numero, { extra: 'maxlength="12" autocomplete="off"' })}</div>
          ${campo('Rua e bairro', 'endereco.rua', p.endereco.rua, { extra: 'maxlength="180" autocomplete="off"' })}
          ${campo('Complemento', 'endereco.complemento', p.endereco.complemento, { extra: 'maxlength="60" autocomplete="off"' })}
          ${chaveLiga('É surpresa', 'surpresa', p.surpresa, 'Avisa a equipe para não ligar para quem recebe')}
        </div>
      </section>
      <section><h3>Pagamento</h3>
        <div class="dupla">${campo('Desconto', 'desconto', p.conta.desconto, { tipo: 'dinheiro' })}${campo('Taxa de entrega', 'entrega', p.conta.entrega, { tipo: 'dinheiro' })}</div>
        ${escolha('Forma', 'pagamento', [...new Set([...pagamentos, p.pagamento])].map((x) => [x, x]), p.pagamento)}
        ${chaveLiga('Já foi pago', 'pago', p.pago)}
        ${campo('Anotação da equipe', 'anotacao', p.anotacao, { tipo: 'area', extra: 'rows="2" maxlength="1000"' })}
      </section>
      <footer class="formulario__pe"><p class="recusa" data-recusa role="alert"></p><output data-total></output><button class="botao" type="submit">${novo ? 'Criar pedido' : 'Salvar pedido'}</button></footer>
    </form>`

  const { miolo, fechar } = abrirGaveta(novo ? 'Novo pedido' : `Editar ${p.codigo}`, html, {
    antesDeFechar: async () => !mexeu || perguntar('Sair sem salvar o pedido?', { sim: 'Sair sem salvar', nao: 'Continuar editando', grave: true }),
  })
  const formulario = busca<HTMLFormElement>('form', miolo)!
  const de = <T extends HTMLInputElement = HTMLInputElement>(nome: string) => formulario.elements.namedItem(nome) as T
  const relogio = relogioDaLoja(loja.fuso)

  const desenharItens = () => (busca('[data-itens]', miolo)!.innerHTML = p.itens.map(htmlItem).join(''))
  function desenharPeriodos() {
    const lista = periodos(p.data, novo ? relogio : { ...relogio, data: '' }, loja)
    const todos = [...new Set([...lista, ...(p.periodo ? [p.periodo] : []), 'Horário combinado'])]
    if (!p.periodo) p.periodo = todos[0]!
    ;(formulario.elements.namedItem('periodo') as unknown as HTMLSelectElement).innerHTML = todos.map((x) => `<option ${x === p.periodo ? 'selected' : ''}>${limpar(x)}</option>`).join('')
    busca('[data-aviso-dia]', miolo)!.textContent = !p.data || expediente(loja, p.data) ? '' : 'A loja está marcada como fechada nesse dia.'
  }
  function somar() {
    const flores = p.itens.reduce((s, i) => s + i.preco * i.quantidade, 0) + p.extras.reduce((s, x) => s + x.preco, 0)
    if (p.retirada) p.conta.entrega = 0
    else if (!taxaNaMao) {
      const zona = taxaPorCep(p.endereco.cep, flores, loja.entrega)
      // sem CEP ainda dá pra saber se passou do valor de entrega grátis
      const gratis = loja.entrega.gratisAcimaDe > 0 && flores >= loja.entrega.gratisAcimaDe
      p.conta.entrega = zona?.atende ? zona.taxa : gratis ? 0 : loja.entrega.taxaPadrao
      de('entrega').value = emDinheiro(p.conta.entrega)
    }
    const desconto = Math.min(p.conta.desconto, flores)
    p.conta = { flores: Math.round(flores * 100) / 100, desconto, entrega: p.conta.entrega, total: Math.round((flores - desconto + p.conta.entrega) * 100) / 100 }
    busca('[data-total]', miolo)!.innerHTML = `Total <b>${reais(p.conta.total)}</b>`
    busca('[data-endereco]', miolo)!.hidden = p.retirada
    de('entrega').closest('label')!.hidden = p.retirada
  }
  desenharItens()
  desenharPeriodos()
  somar()
  void cofre.clientes().then((lista) => {
    const conhecidos = lista.slice(0, 300)
    busca('#lista-clientes', miolo)!.innerHTML = conhecidos.map((c) => `<option value="${limpar(c.nome)}">`).join('')
    de('comprador.nome').addEventListener('change', (e) => {
      const achado = conhecidos.find((c) => c.nome === (e.target as HTMLInputElement).value)
      if (!achado || p.comprador.telefone) return
      p.comprador.telefone = achado.telefone.replace(/^55/, '')
      de('comprador.telefone').value = p.comprador.telefone
      if (achado.anotacao) avisar(`Sobre ${achado.nome}: ${achado.anotacao}`)
    })
  }).catch(() => {})

  formulario.addEventListener('input', (e) => {
    const alvo = e.target as HTMLInputElement
    const [parte, chave] = alvo.name.split('.') as [string, string?]
    mexeu = true
    const qual = alvo.dataset.itemCampo
    if (qual) {
      const n = Number(alvo.closest<HTMLElement>('[data-linha]')!.dataset.linha)
      const item = p.itens[n]!
      if (qual === 'flor' || qual === 'tamanho') {
        p.itens[n] = { ...itemDo(qual === 'flor' ? alvo.value : item.produto, qual === 'tamanho' ? alvo.value : item.tamanho || undefined), quantidade: item.quantidade }
        desenharItens()
        ;(busca(`[data-linha="${n}"] [data-item-campo="${alvo.value === avulso ? 'nome' : qual}"]`, miolo))?.focus()
      } else if (qual === 'quantidade') item.quantidade = Math.max(1, Math.trunc(Number(alvo.value)) || 1)
      else if (qual === 'preco') item.preco = lerDinheiro(alvo.value)
      else item[qual as 'nome'] = alvo.value
    } else if (alvo.name === 'extra') p.extras = extras.filter((x) => busca<HTMLInputElement>(`[name=extra][value="${x.id}"]`, miolo)!.checked).map(({ nome, preco }) => ({ nome, preco }))
    else if (alvo.name === 'modo') p.retirada = alvo.value === 'retirada'
    else if (alvo.name === 'surpresa' || alvo.name === 'pago') p[alvo.name] = alvo.checked
    else if (alvo.name === 'desconto') p.conta.desconto = lerDinheiro(alvo.value)
    else if (alvo.name === 'entrega') {
      taxaNaMao = true
      p.conta.entrega = lerDinheiro(alvo.value)
    } else if (chave) (p[parte as 'comprador'] as unknown as Record<string, string>)[chave] = alvo.value
    else (p as unknown as Record<string, string>)[parte] = alvo.value
    if (alvo.name === 'data') {
      p.periodo = ''
      desenharPeriodos()
    }
    if (alvo.name === 'endereco.cep' && alvo.value.replace(/\D/g, '').length === 8) void acharRua(alvo.value)
    somar()
  })
  async function acharRua(cep: string) {
    const achado = await buscarCep(cep)
    if (!achado || p.endereco.cep !== cep || p.endereco.rua) return
    p.endereco.rua = [achado.rua, achado.bairro].filter(Boolean).join(', ')
    de('endereco.rua').value = p.endereco.rua
  }
  miolo.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo) return
    if ('maisItem' in alvo.dataset) {
      p.itens.push(itemDo(produtos.find((x) => !x.situacao && !p.itens.some((i) => i.produto === x.id))?.id ?? produtos[0]!.id))
      desenharItens()
      busca(`[data-linha="${p.itens.length - 1}"] select`, miolo)!.focus()
    } else if (alvo.dataset.tirarItem) {
      p.itens.splice(Number(alvo.dataset.tirarItem), 1)
      desenharItens()
    } else return
    mexeu = true
    somar()
  })
  formulario.addEventListener('submit', (e) => {
    e.preventDefault()
    const recusa = busca('[data-recusa]', miolo)!
    const falta = [...formulario.elements].find((x) => x instanceof HTMLInputElement && !x.checkValidity()) as HTMLInputElement | undefined
    const semRua = !p.retirada && !p.endereco.rua.trim()
    if (falta || semRua) {
      const culpado = falta ?? de('endereco.rua')
      recusa.textContent = `Falta conferir: ${culpado.closest('label')!.querySelector('span')!.textContent!.toLowerCase()}.`
      culpado.focus()
      return
    }
    recusa.textContent = ''
    void ocupar(busca('[type=submit]', formulario), async () => {
      const em = new Date().toISOString()
      const quem = sessao.eu!.nome
      const pronto = novo ? { ...p, criadoEm: em, historico: [{ em, quem, oque: `Pedido anotado, veio pelo ${origens[p.origem].toLowerCase()}` }] } : { ...p, historico: [...p.historico, { em, quem, oque: 'Pedido editado' }] }
      const salvo = await tentar(() => cofre.guardarPedido(pronto), novo ? `Pedido ${p.codigo} criado.` : 'Pedido salvo.')
      if (!salvo) return
      mexeu = false
      fechar()
      if (emAberto(salvo) || !novo) noPedido(salvo)
      aoSalvar?.(salvo)
    })
  })
}

// RNCWEB
