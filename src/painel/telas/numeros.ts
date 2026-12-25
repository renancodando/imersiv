import { somarDias } from '../../nucleo/entrega.ts'
import { relatorio, type Pedido } from '../../nucleo/pedidos.ts'
import { baixar, busca, buscaTodos, dataCurta, dataInteira, icone, limpar, planilha, plural, reais, tentar, vazio } from '../pecas.ts'
import { cofre, ehGerente, hoje } from '../sessao.ts'

const curto = (n: number) => (n >= 1000 ? `${(n / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil` : String(Math.round(n)))

// topo redondo do eixo: 1, 2 ou 5 vezes dez. Régua marcando 1.387 ninguém lê
function topoDoEixo(maior: number) {
  const base = 10 ** Math.floor(Math.log10(maior || 1))
  return [1, 2, 4, 5, 10].map((n) => n * base).find((n) => n >= maior)!
}

interface Barra {
  nome: string
  detalhe: string
  valor: number
}

// passou de sete semanas, cada barra vira uma semana. Noventa palitos lado a lado não dizem nada
function juntarDias(dias: { dia: string; valor: number }[]): Barra[] {
  if (dias.length <= 49) return dias.map((d) => ({ nome: dataCurta(d.dia), detalhe: dataInteira(d.dia), valor: d.valor }))
  const semanas: Barra[] = []
  for (let i = dias.length; i > 0; i -= 7) {
    const parte = dias.slice(Math.max(0, i - 7), i)
    semanas.unshift({ nome: dataCurta(parte[0]!.dia), detalhe: `${dataCurta(parte[0]!.dia)} a ${dataCurta(parte.at(-1)!.dia)}`, valor: parte.reduce((s, d) => s + d.valor, 0) })
  }
  return semanas
}

function htmlGrafico(barras: Barra[], semanal: boolean) {
  const topo = topoDoEixo(Math.max(...barras.map((b) => b.valor)))
  const maior = barras.reduce((a, b) => (b.valor > a.valor ? b : a))
  const pulo = Math.ceil(barras.length / 8)
  return `<figure class="grafico"><figcaption>Vendas por ${semanal ? 'semana' : 'dia'}, em reais</figcaption>
    <div class="grafico__area" role="img" aria-label="Maior ${semanal ? 'semana' : 'dia'}: ${maior.detalhe}, com ${reais(maior.valor)}. Os valores estão na tabela abaixo.">
      ${[1, 0.5, 0].map((n) => `<span class="grafico__linha" style="--altura:${n * 100}%"><i>${curto(topo * n)}</i></span>`).join('')}
      <div class="grafico__barras">${barras.map((b, i) => `<span class="grafico__barra ${b === maior ? 'grafico__barra--maior' : ''}" data-barra="${i}" style="--valor:${(b.valor / topo) * 100}%"><i></i>${b === maior ? `<b>${curto(b.valor)}</b>` : ''}</span>`).join('')}</div>
      <output class="grafico__dica" hidden></output>
    </div>
    <div class="grafico__datas" aria-hidden="true">${barras.map((b, i) => `<span>${(barras.length - 1 - i) % pulo ? '' : b.nome}</span>`).join('')}</div>
    <details><summary>Ver em tabela</summary><table class="tabela tabela--simples"><thead><tr><th>${semanal ? 'Semana' : 'Dia'}</th><th class="direita">Vendas</th></tr></thead><tbody>${barras.map((b) => `<tr><td>${b.detalhe}</td><td class="direita">${reais(b.valor)}</td></tr>`).join('')}</tbody></table></details></figure>`
}

const ranking = (titulo: string, lista: { nome: string; total: number }[], unidade: [string, string]) => {
  const maior = lista[0]?.total ?? 1
  return `<section class="quadro"><h2>${titulo}</h2>${lista.length ? `<ol class="ranking">${lista.slice(0, 8).map((x) => `<li><span>${limpar(x.nome)}</span><b>${plural(x.total, ...unidade)}</b><i style="--valor:${(x.total / maior) * 100}%"></i></li>`).join('')}</ol>` : '<p class="miudo">Nada nesse período.</p>'}</section>`
}

export async function telaNumeros(raiz: HTMLElement) {
  if (!ehGerente()) return void (raiz.innerHTML = vazio('Só a gerência vê os números', 'Peça o acesso para quem cuida da loja.'))
  const pedidos: Pedido[] = (await tentar(() => cofre.relatorio())) ?? []
  const h = hoje()
  const atalhos: [string, string, string][] = [['7 dias', somarDias(h, -6), h], ['30 dias', somarDias(h, -29), h], ['Este mês', `${h.slice(0, 7)}-01`, h], ['90 dias', somarDias(h, -89), h]]
  let [, de, ate] = atalhos[1]!
  raiz.innerHTML = `<header class="tela__cabeca"><h1>Números</h1><button class="botao botao--claro" type="button" data-baixar>${icone('baixar')} Planilha</button></header>
    <div class="filtros"><div class="atalhos" role="group" aria-label="Período">${atalhos.map(([nome], i) => `<button type="button" data-atalho="${i}">${nome}</button>`).join('')}</div>
      <label class="campo"><span>De</span><input type="date" data-de max="${h}" /></label><label class="campo"><span>até</span><input type="date" data-ate max="${h}" /></label></div>
    <div data-corpo></div>`
  const corpo = busca('[data-corpo]', raiz)!

  const desenhar = () => {
    busca<HTMLInputElement>('[data-de]', raiz)!.value = de
    busca<HTMLInputElement>('[data-ate]', raiz)!.value = ate
    buscaTodos('[data-atalho]', raiz).forEach((b, i) => (b.ariaPressed = String(atalhos[i]![1] === de && atalhos[i]![2] === ate)))
    const r = relatorio(pedidos, de, ate)
    const dias = r.porDia.length
    const antes = relatorio(pedidos, somarDias(de, -dias), somarDias(de, -1))
    const primeiro = pedidos.at(-1)?.criadoEm.slice(0, 10) ?? h
    // comparar com um tempo em que a loja nem usava o painel dá 400% de crescimento de mentira
    const muda = antes.total && primeiro <= somarDias(de, -dias) ? Math.round((r.total / antes.total - 1) * 100) : null
    const barras = juntarDias(r.porDia)
    corpo.innerHTML = r.quantidade ? `
      <section class="placar" aria-label="Resumo">
        <div class="placar__maior"><span>Vendas</span><b>${reais(r.total)}</b>${muda === null ? '' : `<small>${muda === 0 ? 'Igual aos' : `${Math.abs(muda)}% ${muda > 0 ? 'a mais' : 'a menos'} que nos`} ${dias} dias anteriores</small>`}</div>
        <div><span>Pedidos</span><b>${r.quantidade}</b>${r.cancelados ? `<small>${plural(r.cancelados, 'cancelado', 'cancelados')}</small>` : ''}</div>
        <div><span>Valor médio</span><b>${reais(r.medio)}</b></div>
        <div><span>Falta receber</span><b>${reais(r.aReceber)}</b></div>
      </section>
      ${htmlGrafico(barras, barras.length !== dias)}
      <div class="rankings">${ranking('Flores que mais saíram', r.flores, ['vendida', 'vendidas'])}${ranking('Bairros', r.entregas, ['pedido', 'pedidos'])}${ranking('Por onde pediram', r.origens, ['pedido', 'pedidos'])}${ranking('Como pagaram', r.pagamentos, ['pedido', 'pedidos'])}</div>
      <p class="miudo">Conta o pedido pelo dia em que foi feito, a partir da confirmação. Pedido novo e cancelado ficam de fora.</p>`
      : vazio('Nenhuma venda nesse período', 'Escolha outras datas acima.')

    const area = busca('.grafico__area', corpo)
    const dica = busca<HTMLOutputElement>('.grafico__dica', corpo)!
    area?.addEventListener('pointermove', (e) => {
      const alvo = buscaTodos('[data-barra]', area).find((b) => e.clientX < b.getBoundingClientRect().right) ?? buscaTodos('[data-barra]', area).at(-1)!
      const b = barras[Number(alvo.dataset.barra)]!
      const caixa = area.getBoundingClientRect()
      const { left, width } = alvo.getBoundingClientRect()
      dica.hidden = false
      dica.innerHTML = `<b>${reais(b.valor)}</b> ${b.detalhe}`
      dica.style.left = `${Math.min(caixa.width - dica.offsetWidth / 2, Math.max(dica.offsetWidth / 2, left + width / 2 - caixa.left))}px`
      buscaTodos('[data-barra]', area).forEach((x) => x.classList.toggle('grafico__barra--olhando', x === alvo))
    })
    area?.addEventListener('pointerleave', () => {
      dica.hidden = true
      buscaTodos('.grafico__barra--olhando', area).forEach((x) => x.classList.remove('grafico__barra--olhando'))
    })
  }
  desenhar()
  raiz.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (alvo?.dataset.atalho) {
      ;[, de, ate] = atalhos[Number(alvo.dataset.atalho)]!
      desenhar()
    }
    if (alvo && 'baixar' in alvo.dataset) {
      const r = relatorio(pedidos, de, ate)
      baixar(`vendas-${de}-a-${ate}.csv`, planilha(['Dia', 'Vendas (R$)'], [...r.porDia.map((d): [string, number] => [dataInteira(d.dia), d.valor]), ['Total', r.total]]))
    }
  })
  raiz.addEventListener('change', (e) => {
    const alvo = e.target as HTMLInputElement
    if (!alvo.value) return
    if ('de' in alvo.dataset) de = alvo.value
    else if ('ate' in alvo.dataset) ate = alvo.value
    else return
    if (de > ate) [de, ate] = [ate, de]
    desenhar()
  })
}

// RNCWEB
