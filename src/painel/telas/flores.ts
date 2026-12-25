import { retrato } from '../../dados/conteudo.ts'
import { fotoDaFlor } from '../../componentes/flor.ts'
import { ocasioes, tipos } from '../../dados/ocasioes.ts'
import { produtos } from '../../dados/produtos.ts'
import type { Foto, Produto } from '../../nucleo/tipos.ts'
import { comServidor } from '../../nucleo/modo.ts'
import { buscaDaProposta } from '../../nucleo/personaliza.ts'
import { prepararFoto } from '../fotos.ts'
import { abrirGaveta, avisar, busca, buscaTodos, campo, emDinheiro, escolha, icone, lerDinheiro, limpar, novoId, ocupar, opcoes, perguntar, plural, reais, repintar, semAcento, tentar, vazio } from '../pecas.ts'
import { cofre } from '../sessao.ts'

const situacoesDaFlor: [string, string][] = [['', 'À venda'], ['esgotada', 'Esgotada'], ['oculta', 'Escondida']]
const salvar = (lista: Produto[], certo = '') => tentar(async () => (await cofre.salvar('produtos', lista), true), certo)
// aba nova não herda a sessão, então o nome da floricultura da proposta vai no endereço
export const verNoSite = (id = '') => `/${id && `flores/${id}`}${comServidor ? `?v=${Date.now()}` : buscaDaProposta()}`

export async function telaFlores(raiz: HTMLElement) {
  raiz.innerHTML = `
    <header class="tela__cabeca"><h1>Flores</h1>
      <button class="botao botao--claro" type="button" data-reajuste>Reajustar preços</button>
      <button class="botao" type="button" data-nova>${icone('mais')} Nova flor</button></header>
    <form class="filtros" role="search">
      <label class="campo filtros__busca"><span>Buscar</span><input type="search" name="busca" autocomplete="off" placeholder="Nome ou composição" /></label>
      <label class="campo"><span>Categoria</span><select name="tipo">${opcoes([['', 'Todas'], ...tipos.map((t): [string, string] => [t.id, t.nome])], '')}</select></label>
      <label class="campo"><span>Situação</span><select name="situacao">${opcoes([['todas', 'Todas'], ...situacoesDaFlor], 'todas')}</select></label>
    </form>
    <p class="miudo" data-resumo role="status"></p>
    <div data-lista></div>`
  const filtros = busca<HTMLFormElement>('.filtros', raiz)!
  const lista = busca('[data-lista]', raiz)!

  const desenhar = () => {
    const f = Object.fromEntries(new FormData(filtros)) as Record<string, string>
    const termo = semAcento(f.busca!)
    const filtrando = !!termo || !!f.tipo || f.situacao !== 'todas'
    const achadas = produtos.filter((p) => (!termo || semAcento(`${p.nome} ${p.composicao}`).includes(termo)) && (!f.tipo || p.tipos.includes(f.tipo)) && (f.situacao === 'todas' || (p.situacao ?? '') === f.situacao))
    busca('[data-resumo]', raiz)!.textContent = filtrando ? plural(achadas.length, 'flor encontrada', 'flores encontradas') : 'Esta é a ordem da vitrine. Arraste ou use as setas, a primeira é a que mais aparece.'
    repintar(lista, achadas.length ? `<ol class="canteiro">${achadas.map((p) => {
      const i = produtos.indexOf(p)
      return `
      <li class="muda ${p.situacao ? `muda--${p.situacao}` : ''}" data-flor="${p.id}" ${filtrando ? '' : 'draggable="true"'}>
        ${filtrando ? '' : `<span class="muda__ordem"><button type="button" data-mover="-1" data-foco="subir-${p.id}" aria-label="Subir ${limpar(p.nome)}" ${i ? '' : 'disabled'}>${icone('subir')}</button><button type="button" data-mover="1" data-foco="descer-${p.id}" aria-label="Descer ${limpar(p.nome)}" ${i < produtos.length - 1 ? '' : 'disabled'}>${icone('descer')}</button></span>`}
        <button class="muda__abrir" type="button" data-editar data-foco="${p.id}"><span class="muda__foto"><img src="${fotoDaFlor(p.id).pequena}" alt="" loading="lazy" ${fotoDaFlor(p.id).recortada ? '' : 'data-cena'} /></span><span><b>${limpar(p.nome)}</b><small>${limpar(p.tipos.map((t) => tipos.find((x) => x.id === t)?.nome).filter(Boolean).join(', '))}</small></span></button>
        <label class="muda__preco campo campo--dinheiro"><span class="oculto">Preço de ${limpar(p.nome)}</span><input inputmode="decimal" data-preco data-foco="preco-${p.id}" value="${emDinheiro(p.preco)}" /></label>
        <label class="muda__situacao campo"><span class="oculto">Situação de ${limpar(p.nome)}</span><select data-situacao data-foco="situacao-${p.id}">${opcoes(situacoesDaFlor, p.situacao ?? '')}</select></label>
      </li>`
    }).join('')}</ol>` : vazio('Nenhuma flor com esse filtro', 'Limpe a busca ou crie uma flor nova.'))
  }
  desenhar()

  const daLinha = (e: Event) => (e.target as HTMLElement).closest<HTMLElement>('[data-flor]')?.dataset.flor
  async function mover(id: string, para: number) {
    const nova = retrato().produtos
    const de = nova.findIndex((p) => p.id === id)
    if (de === para || para < 0) return
    nova.splice(para, 0, ...nova.splice(de, 1))
    await salvar(nova)
    desenhar()
  }

  filtros.addEventListener('input', desenhar)
  filtros.addEventListener('submit', (e) => e.preventDefault())
  lista.addEventListener('change', async (e) => {
    const alvo = e.target as HTMLInputElement
    const id = daLinha(e)
    if (!id) return
    const nova = retrato().produtos
    const flor = nova.find((p) => p.id === id)!
    if ('preco' in alvo.dataset) {
      flor.preco = lerDinheiro(alvo.value)
      await salvar(nova, `${flor.nome} agora custa ${reais(flor.preco)}.`)
    } else {
      if (alvo.value) flor.situacao = alvo.value as 'esgotada'
      else delete flor.situacao
      await salvar(nova, `${flor.nome}: ${situacoesDaFlor.find(([v]) => v === alvo.value)![1].toLowerCase()}.`)
    }
    desenhar()
  })
  raiz.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo) return
    const id = daLinha(e)
    if ('nova' in alvo.dataset) editarFlor(null, desenhar)
    else if ('reajuste' in alvo.dataset) reajustar(desenhar)
    else if (id && 'editar' in alvo.dataset) editarFlor(produtos.find((p) => p.id === id)!, desenhar)
    else if (id && alvo.dataset.mover) void mover(id, produtos.findIndex((p) => p.id === id) + Number(alvo.dataset.mover))
  })

  let levando: HTMLElement | null = null
  lista.addEventListener('dragstart', (e) => {
    levando = (e.target as HTMLElement).closest<HTMLElement>('[data-flor]')
    e.dataTransfer?.setData('text/plain', levando?.dataset.flor ?? '')
    requestAnimationFrame(() => levando?.classList.add('muda--saindo'))
  })
  lista.addEventListener('dragover', (e) => {
    const sobre = (e.target as HTMLElement).closest<HTMLElement>('[data-flor]')
    if (!levando) return
    e.preventDefault()
    if (!sobre || sobre === levando) return
    const { top, height } = sobre.getBoundingClientRect()
    sobre[e.clientY > top + height / 2 ? 'after' : 'before'](levando)
  })
  lista.addEventListener('drop', (e) => e.preventDefault())
  lista.addEventListener('dragend', () => {
    const id = levando?.dataset.flor
    levando = null
    if (id) void mover(id, buscaTodos('[data-flor]', lista).findIndex((l) => l.dataset.flor === id)).then(desenhar)
  })
}

// ---------- ficha da flor ----------
function editarFlor(original: Produto | null, aoSalvar: () => void) {
  const p: Produto = original ? structuredClone(original) : { id: '', nome: '', composicao: '', descricao: '', cuidado: 'Corte dois dedos do cabo na diagonal, troque a água todo dia e deixe longe do sol forte e das frutas.', preco: 0, tipos: [tipos[0]!.id], ocasioes: [] }
  let foto: Foto | undefined = original ? fotoDaFlor(original.id) : undefined
  let mexeu = false
  const marcas = (nome: string, lista: { id: string; nome: string }[], tem: string[]) => `<fieldset class="marcas"><legend>${nome === 'tipos' ? 'Categorias' : 'Ocasiões'}</legend>${lista.map((x) => `<label><input type="checkbox" name="${nome}" value="${x.id}" ${tem.includes(x.id) ? 'checked' : ''} />${limpar(x.nome)}</label>`).join('')}</fieldset>`

  const { miolo, fechar } = abrirGaveta(original ? 'Editar flor' : 'Nova flor', `
    <form class="formulario" novalidate>
      <label class="solta-foto" data-solta-foto><input class="oculto" type="file" accept="image/*" data-arquivo /><span data-foto></span></label>
      ${campo('Nome', 'nome', p.nome, { extra: 'required maxlength="80"' })}
      <div class="dupla">${campo('Preço', 'preco', p.preco || '', { tipo: 'dinheiro', extra: 'required' })}${escolha('Situação', 'situacao', situacoesDaFlor, p.situacao ?? '')}</div>
      ${campo('O que vai nela', 'composicao', p.composicao, { tipo: 'area', extra: 'rows="2" maxlength="200"', dica: 'Flores, folhagens e embalagem. É o que mais tira dúvida do cliente.' })}
      ${campo('Descrição', 'descricao', p.descricao, { tipo: 'area', extra: 'rows="3" maxlength="600"' })}
      ${marcas('tipos', tipos, p.tipos)}
      ${marcas('ocasioes', ocasioes, p.ocasioes)}
      ${campo('Como cuidar', 'cuidado', p.cuidado, { tipo: 'area', extra: 'rows="3" maxlength="400"' })}
      ${original ? `<div class="detalhe__mais"><a class="botao botao--claro" target="_blank" href="${verNoSite(p.id)}">${icone('abrir')} Ver no site</a><button class="botao botao--claro" type="button" data-duplicar>${icone('copiar')} Duplicar</button></div><button class="ligacao ligacao--grave" type="button" data-apagar>Apagar esta flor</button>` : ''}
      <footer class="formulario__pe"><p class="recusa" data-recusa role="alert"></p><button class="botao" type="submit">${original ? 'Salvar flor' : 'Pôr na vitrine'}</button></footer>
    </form>`, { antesDeFechar: async () => !mexeu || perguntar('Sair sem salvar a flor?', { sim: 'Sair sem salvar', nao: 'Continuar editando', grave: true }) })

  const formulario = busca<HTMLFormElement>('form', miolo)!
  const quadro = busca('[data-solta-foto]', miolo)!
  const mostrarFoto = () => (busca('[data-foto]', miolo)!.innerHTML = foto
    ? `<img src="${foto.grande}" alt="Foto atual" ${foto.recortada ? '' : 'data-cena'} /><b>${icone('foto')} Trocar foto</b>`
    : `<b>${icone('foto')} Escolher a foto</b><small>Ou arraste para cá. Foto em pé, com luz do dia, vende mais.</small>`)
  mostrarFoto()

  async function receber(arquivo?: File) {
    if (!arquivo) return
    quadro.ariaBusy = 'true'
    const nova = await tentar(() => prepararFoto(arquivo))
    quadro.ariaBusy = null
    if (!nova) return
    foto = nova
    p.foto = nova
    delete p.ancora
    mexeu = true
    mostrarFoto()
  }
  busca<HTMLInputElement>('[data-arquivo]', miolo)!.addEventListener('change', (e) => void receber((e.target as HTMLInputElement).files?.[0]))
  quadro.addEventListener('dragover', (e) => e.preventDefault())
  quadro.addEventListener('drop', (e) => {
    e.preventDefault()
    void receber(e.dataTransfer?.files[0])
  })
  formulario.addEventListener('input', () => void (mexeu = true))
  formulario.addEventListener('change', (e) => {
    const alvo = e.target as HTMLInputElement
    if ('dinheiro' in alvo.dataset) alvo.value = emDinheiro(lerDinheiro(alvo.value))
  })

  const ler = () => {
    const d = new FormData(formulario)
    const texto = (nome: string) => String(d.get(nome) ?? '').trim()
    Object.assign(p, { nome: texto('nome'), composicao: texto('composicao'), descricao: texto('descricao'), cuidado: texto('cuidado'), preco: lerDinheiro(texto('preco')), tipos: d.getAll('tipos'), ocasioes: d.getAll('ocasioes') })
    if (texto('situacao')) p.situacao = texto('situacao') as 'oculta'
    else delete p.situacao
    return p
  }
  const conferir = () => (!p.nome ? 'Falta o nome da flor.' : p.preco < 1 ? 'Falta o preço.' : !p.tipos.length ? 'Marque pelo menos uma categoria.' : !foto ? 'Falta a foto. Flor sem foto não vende.' : '')

  formulario.addEventListener('submit', (e) => {
    e.preventDefault()
    ler()
    const motivo = conferir()
    busca('[data-recusa]', miolo)!.textContent = motivo
    if (motivo) return
    void ocupar(busca('[type=submit]', formulario), async () => {
      const lista = retrato().produtos
      if (!p.id) lista.unshift({ ...p, id: novoId(p.nome, lista.map((x) => x.id)) })
      else lista[lista.findIndex((x) => x.id === p.id)] = p
      if (!(await salvar(lista, original ? `${p.nome} salva.` : `${p.nome} já está na vitrine.`))) return
      mexeu = false
      fechar()
      aoSalvar()
    })
  })
  miolo.addEventListener('click', async (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo || !original) return
    const lista = retrato().produtos
    const i = lista.findIndex((x) => x.id === p.id)
    if ('duplicar' in alvo.dataset) {
      const copia: Produto = { ...ler(), nome: `${p.nome} (cópia)`.slice(0, 80), id: novoId(p.nome, lista.map((x) => x.id)), situacao: 'oculta', foto: foto! }
      lista.splice(i + 1, 0, copia)
      if (!(await salvar(lista, 'Cópia criada, escondida até você ajustar.'))) return
      mexeu = false
      fechar()
      aoSalvar()
      editarFlor(produtos.find((x) => x.id === copia.id)!, aoSalvar)
    }
    if ('apagar' in alvo.dataset) {
      if (lista.length < 2) return avisar('A loja precisa de pelo menos uma flor.', { erro: true })
      if (!(await perguntar(`Apagar ${p.nome}?`, { detalhe: 'Ela sai do site e o link antigo passa a avisar que saiu do catálogo. Se vai voltar, prefira esconder.', sim: 'Apagar flor', grave: true }))) return
      const [tirada] = lista.splice(i, 1) as [Produto]
      if (!(await salvar(lista))) return
      mexeu = false
      fechar()
      aoSalvar()
      avisar(`${tirada.nome} apagada.`, { desfazer: () => {
        const volta = retrato().produtos
        volta.splice(i, 0, tirada)
        void salvar(volta, `${tirada.nome} voltou.`).then(aoSalvar)
      } })
    }
  })
}

// ---------- reajuste ----------
export function arredondar(valor: number, jeito: string) {
  if (jeito === '90') return Math.max(0.9, Math.round(valor + 0.1) - 0.1)
  if (jeito === 'inteiro') return Math.max(1, Math.round(valor))
  return Math.round(valor * 100) / 100
}

function reajustar(aoSalvar: () => void) {
  const { miolo, fechar } = abrirGaveta('Reajustar preços', `
    <form class="formulario" novalidate>
      <div class="dupla">${campo('Quanto muda, em %', 'porcento', '10', { tipo: 'number', extra: 'step="0.5" min="-90" max="500"', dica: 'Use menos na frente para baixar.' })}${escolha('Final do preço', 'jeito', [['90', 'Terminar em 90 centavos'], ['inteiro', 'Preço redondo'], ['', 'Valor exato']], '90')}</div>
      ${escolha('Quais flores', 'tipo', [['', 'Todas'], ...tipos.map((t): [string, string] => [t.id, t.nome])], '')}
      <table class="tabela tabela--simples"><thead><tr><th>Flor</th><th class="direita">Hoje</th><th class="direita">Vai para</th></tr></thead><tbody data-previa></tbody></table>
      <footer class="formulario__pe"><button class="botao" type="submit">Mudar os preços</button></footer>
    </form>`)
  const formulario = busca<HTMLFormElement>('form', miolo)!
  const calcular = () => {
    const f = Object.fromEntries(new FormData(formulario)) as Record<string, string>
    const lista = retrato().produtos
    const mudou = lista.filter((p) => !f.tipo || p.tipos.includes(f.tipo)).map((p) => {
      const antes = p.preco
      p.preco = Math.max(1, arredondar(p.preco * (1 + (Number(f.porcento) || 0) / 100), f.jeito!))
      return { p, antes }
    })
    return { lista, mudou }
  }
  const previa = () => (busca('[data-previa]', miolo)!.innerHTML = calcular().mudou.map(({ p, antes }) => `<tr><td>${limpar(p.nome)}</td><td class="direita">${reais(antes)}</td><td class="direita"><b>${reais(p.preco)}</b></td></tr>`).join(''))
  previa()
  formulario.addEventListener('input', previa)
  formulario.addEventListener('submit', async (e) => {
    e.preventDefault()
    const { lista, mudou } = calcular()
    if (!(await salvar(lista, `${plural(mudou.length, 'preço mudou', 'preços mudaram')}. Dá para voltar atrás em Ajustes.`))) return
    fechar()
    aoSalvar()
  })
}

// RNCWEB
