import { loja } from '../../dados/loja.ts'
import { expediente, proximasDatas, proximaDataEspecial, relogioDaLoja, somarDias } from '../../nucleo/entrega.ts'
import { acaoPara, avisoAoCliente, datasChegando, diaPorExtenso, emAberto, enderecoNoMapa, proximaSituacao, type Ficha, type Pedido, type Situacao } from '../../nucleo/pedidos.ts'
import { maiuscula } from '../../nucleo/util.ts'
import { imprimir } from '../imprimir.ts'
import { dataCurta, haQuanto, icone, limpar, plural, reais, repintar, tentar, vazio } from '../pecas.ts'
import { andar, aoMudarMesa, cofre, conversaCom, hoje, sessao } from '../sessao.ts'
import { atrasado, bairroDe, fotoDoPedido, resumoDosItens, selo } from './comanda.ts'
import { abrirPedido, editarPedido } from './pedido.ts'
import { naOrdem } from './pedidos.ts'

const cumprimento = () => {
  const { minutos } = relogioDaLoja(loja.fuso)
  return minutos < 720 ? 'Bom dia' : minutos < 1080 ? 'Boa tarde' : 'Boa noite'
}

// dez paradas é o limite do link do Google Maps. O resto vira segunda viagem mesmo
function rotas(pedidos: Pedido[]) {
  const paradas = pedidos.filter((p) => !p.retirada && emAberto(p) && p.endereco.rua).map(enderecoNoMapa)
  const saida = `${loja.endereco}, ${loja.cidade}`
  const grupos: string[][] = []
  for (let i = 0; i < paradas.length; i += 10) grupos.push(paradas.slice(i, i + 10))
  return grupos.map((g) => `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', travelmode: 'driving', origin: saida, destination: g.at(-1)!, ...(g.length > 1 && { waypoints: g.slice(0, -1).join('|') }) })}`)
}

function flores(pedidos: Pedido[]) {
  const soma = new Map<string, number>()
  for (const p of pedidos.filter((x) => ['novo', 'confirmado', 'montando'].includes(x.situacao))) {
    for (const i of p.itens) soma.set(`${i.nome}|${i.nomeTamanho}`, (soma.get(`${i.nome}|${i.nomeTamanho}`) ?? 0) + i.quantidade)
    for (const x of p.extras) soma.set(`${x.nome}|`, (soma.get(`${x.nome}|`) ?? 0) + 1)
  }
  return [...soma].map(([chave, n]) => ({ nome: chave.split('|')[0]!, tamanho: chave.split('|')[1]!, n })).sort((a, b) => b.n - a.n)
}

const htmlEntrega = (p: Pedido) => {
  const proxima = proximaSituacao(p)
  return `<li class="entrega ${emAberto(p) ? '' : 'entrega--feita'}">
    <button class="entrega__abrir" type="button" data-abrir="${p.id}" data-foco="abrir-${p.id}">
      <span class="entrega__foto">${fotoDoPedido(p)}</span>
      <span class="entrega__texto"><b>${limpar(p.recebedor.nome || p.comprador.nome)}</b><span>${limpar(bairroDe(p))}</span><small>${resumoDosItens(p)}</small></span>
      <span class="entrega__lado">${selo(p)}${p.pago || p.situacao === 'cancelado' ? '' : `<small>Receber ${reais(p.conta.total)}</small>`}</span>
    </button>
    ${proxima ? `<button class="botao botao--claro" type="button" data-andar="${proxima}" data-de="${p.id}" data-foco="andar-${p.id}">${acaoPara(p, proxima)}</button>` : ''}
  </li>`
}

export async function telaHoje(raiz: HTMLElement) {
  let dia = expediente(loja, hoje()) ? hoje() : sessao.abertos.some((p) => p.data === hoje()) ? hoje() : (proximasDatas(loja, relogioDaLoja(loja.fuso), 1)[0]?.data ?? hoje())
  let doDia: Pedido[] = []
  let fichas: Ficha[] = []

  const desenhar = () => {
    const novos = sessao.abertos.filter((p) => p.situacao === 'novo').sort(naOrdem)
    const atrasados = sessao.abertos.filter((p) => atrasado(p) && p.situacao !== 'novo')
    const entregas = doDia.filter((p) => p.situacao !== 'cancelado').sort(naOrdem)
    const faltam = entregas.filter(emAberto)
    const separar = flores(entregas)
    const datas = datasChegando(fichas, hoje())
    const festa = proximaDataEspecial(hoje())
    const turnos = [...new Set(entregas.map((p) => p.periodo))]
    const nomeDoDia = maiuscula(diaPorExtenso(dia, hoje()).replace(/ \(.*/, ''))
    const mapa = rotas(entregas)
    repintar(raiz, `
      <header class="tela__cabeca">
        <h1>${cumprimento()}${sessao.eu!.id === 'demo' ? '' : `, ${limpar(sessao.eu!.nome.split(' ')[0]!)}`}. ${novos.length ? `${plural(novos.length, 'pedido espera', 'pedidos esperam')} você` : 'Tudo respondido'}</h1>
        <button class="botao" type="button" data-novo-pedido>${icone('mais')} Novo pedido</button>
      </header>
      ${expediente(loja, hoje()) ? '' : `<p class="faixa">Hoje a loja está fechada. ${dia === hoje() ? '' : `Mostrando o próximo dia de trabalho.`}</p>`}
      <div class="hoje">
        <section class="hoje__entregas" aria-labelledby="titulo-dia">
          <header>
            <h2 id="titulo-dia">${nomeDoDia}, ${dataCurta(dia)}</h2>
            <div class="hoje__dias"><button type="button" data-dia="-1" data-foco="antes" aria-label="Dia anterior">${icone('voltar')}</button><input type="date" value="${dia}" aria-label="Escolher o dia" data-foco="dia" /><button type="button" data-dia="1" data-foco="depois" aria-label="Próximo dia">${icone('voltar')}</button></div>
          </header>
          ${entregas.length ? `
            <p class="hoje__resumo">${faltam.length ? `${faltam.length === entregas.length ? plural(entregas.length, 'entrega', 'entregas') : `Faltam ${faltam.length} de ${entregas.length}`}` : 'Todas as entregas do dia foram feitas'}.</p>
            <div class="hoje__ferramentas">
              ${mapa.map((href, i) => `<a class="botao botao--claro" target="_blank" rel="noopener" href="${limpar(href)}">${icone('lugar')} Rota no mapa${mapa.length > 1 ? ` ${i + 1}` : ''}</a>`).join('')}
              <button class="botao botao--claro" type="button" data-comandas>${icone('imprimir')} Imprimir comandas</button>
            </div>
            ${turnos.map((t) => `<h3>${limpar(t)}</h3><ul class="entregas">${entregas.filter((p) => p.periodo === t).map(htmlEntrega).join('')}</ul>`).join('')}`
            : vazio('Nenhuma entrega nesse dia', 'Os pedidos do site aparecem aqui sozinhos. Os do balcão você anota em Novo pedido.')}
        </section>
        <aside class="hoje__lado">
          ${atrasados.length ? `<section class="quadro quadro--atraso"><h2>Ficou para trás</h2><ul>${atrasados.map((p) => `<li><button type="button" data-abrir="${p.id}"><b>${limpar(p.recebedor.nome || p.comprador.nome)}</b><small>era para ${dataCurta(p.data)}, ${selo(p)}</small></button></li>`).join('')}</ul></section>` : ''}
          ${novos.length ? `<section class="quadro"><h2>Esperando resposta</h2><ul>${novos.map((p) => `<li class="espera"><button type="button" data-abrir="${p.id}"><b>${limpar(p.comprador.nome)}</b><small>${haQuanto(p.criadoEm)}, ${reais(p.conta.total)}</small></button><button class="botao" type="button" data-andar="confirmado" data-de="${p.id}">Confirmar</button></li>`).join('')}</ul></section>` : ''}
          ${separar.length ? `<section class="quadro"><h2>Para montar nesse dia</h2><ul class="separar">${separar.map((f) => `<li><b>${f.n}</b><span>${limpar(f.nome)}${f.tamanho && f.tamanho !== 'Como na foto' ? `<small>${limpar(f.tamanho)}</small>` : ''}</span></li>`).join('')}</ul></section>` : ''}
          ${datas.length || festa ? `<section class="quadro"><h2>Datas chegando</h2><ul>
            ${festa ? `<li class="espera"><span><b>${festa.nome}</b><small>${diaPorExtenso(festa.data, hoje())}, hora de reforçar o estoque</small></span></li>` : ''}
            ${datas.map((d) => `<li class="espera"><span><b>${limpar(d.nome)}</b><small>${limpar(d.ficha.nome)}, ${limpar(diaPorExtenso(d.data, hoje()))}</small></span><a class="botao botao--claro" target="_blank" rel="noopener" href="${limpar(conversaCom(d.ficha.telefone, lembrete(d.ficha, d.nome)))}" aria-label="Lembrar ${limpar(d.ficha.nome)} no WhatsApp">${icone('whatsapp')}</a></li>`).join('')}</ul></section>` : ''}
        </aside>
      </div>`)
  }
  const buscarDia = async () => {
    const lista = await tentar(() => cofre.pedidos({ de: dia, ate: dia }))
    if (lista) doDia = lista
    desenhar()
  }

  raiz.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo) return
    const { abrir, andar: para, de, dia: passo } = alvo.dataset
    const pedido = [...sessao.abertos, ...doDia].find((p) => p.id === (abrir ?? de))
    if ('novoPedido' in alvo.dataset) editarPedido({ data: dia >= hoje() ? dia : hoje() })
    else if ('comandas' in alvo.dataset) imprimir('comanda', doDia.filter(emAberto).sort(naOrdem))
    else if (passo) {
      dia = somarDias(dia, Number(passo))
      void buscarDia()
    } else if (pedido && abrir) abrirPedido(pedido)
    else if (pedido) void andar(pedido, para as Situacao)
  })
  raiz.addEventListener('change', (e) => {
    const alvo = e.target as HTMLInputElement
    if (alvo.type !== 'date' || !alvo.value) return
    dia = alvo.value
    void buscarDia()
  })

  let viva = true
  await buscarDia()
  const olharClientes = () => cofre.clientes().then((c) => {
    fichas = c
    if (viva) desenhar()
  }).catch(() => {})
  void olharClientes()
  const largar = aoMudarMesa(() => {
    // o que mudou na mesa já aparece, sem esperar a segunda viagem ao servidor
    doDia = [...doDia.map((p) => sessao.abertos.find((x) => x.id === p.id) ?? p), ...sessao.abertos.filter((p) => p.data === dia && !doDia.some((x) => x.id === p.id))].filter((p) => p.data === dia)
    desenhar()
  })
  return () => {
    viva = false
    largar()
  }
}

export const lembrete = (f: Ficha, data: string) =>
  avisoAoCliente({ comprador: { nome: f.nome, telefone: f.telefone }, recebedor: { nome: '', telefone: '' }, codigo: '', data: hoje() } as Pedido, 'lembrete', hoje()).replace('{data}', data)

// RNCWEB
