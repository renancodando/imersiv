import { retrato, type Conteudo, type Secao } from '../../dados/conteudo.ts'
import { produtos } from '../../dados/produtos.ts'
import { fotoDaFlor } from '../../componentes/flor.ts'
import type { Cupom, Tamanho, Tipo } from '../../nucleo/tipos.ts'
import { precoNoTamanho } from '../../nucleo/sacola.ts'
import { telaDeFormulario } from '../formulario.ts'
import { listaEditavel, type CampoDaLista } from '../lista.ts'
import { abas, icone, limpar, novoId, reais } from '../pecas.ts'
import { ehGerente } from '../sessao.ts'
import { verNoSite } from './flores.ts'

const previaDoBalde = (t: Tipo) => `<div class="balde" style="--vez:0;--largura:${t.encaixe[0]}%;--topo:${t.encaixe[1]}%;--lado:${t.encaixe[2]}%"><a><span class="balde__flores"><img src="${fotoDaFlor(t.foto).pequena}" alt="" /></span><span class="balde__corpo"><strong>${limpar(t.nome || 'Sem nome')}</strong></span></a></div>`

// o encaixe é uma trinca de números. Na tela vira três controles com nome de gente
type BaldeAberto = Omit<Tipo, 'encaixe'> & { largura: number; topo: number; lado: number; encaixe: Tipo['encaixe'] }

interface Parte<S extends Secao> {
  nome: string
  secao: S
  explica: string
  adicionar: string
  semNada: string
  minimo?: number
  campos: () => CampoDaLista[]
  abrir?: (c: Conteudo) => object[]
  fechar?: (itens: never[], c: Conteudo) => Conteudo[S]
  novo: () => object
  previa?: (item: never) => string
  gerente?: boolean
}

const fechado = <S extends Secao>(p: Parte<S>) => p as unknown as Parte<Secao>
const regua = 'min="-60" max="200" step="1"'

const partes: Record<string, Parte<Secao>> = {
  categorias: fechado({
    nome: 'Categorias', secao: 'tipos', explica: 'São os baldes da entrada do site. Os seis primeiros que têm flor aparecem.', adicionar: 'Nova categoria', semNada: '', minimo: 1,
    campos: () => [
      { chave: 'nome', rotulo: 'Nome', extra: 'maxlength="24" required' },
      { chave: 'foto', rotulo: 'Foto do balde', tipo: 'escolha', opcoes: produtos.map((p) => [p.id, p.nome]) },
      { chave: 'largura', rotulo: 'Tamanho da foto', tipo: 'numero', extra: regua },
      { chave: 'topo', rotulo: 'Altura', tipo: 'numero', extra: regua },
      { chave: 'lado', rotulo: 'Lado', tipo: 'numero', extra: regua },
    ],
    abrir: (c) => c.tipos.map((t) => ({ ...t, largura: t.encaixe[0], topo: t.encaixe[1], lado: t.encaixe[2] })),
    fechar: (itens: BaldeAberto[]) => itens.map(({ id, nome, foto, largura, topo, lado }) => ({ id, nome, foto, encaixe: [largura, topo, lado] as Tipo['encaixe'] })),
    novo: () => ({ id: '', nome: '', foto: produtos[0]!.id, largura: 112, topo: 2, lado: 0, encaixe: [112, 2, 0] }),
    previa: (t: BaldeAberto) => previaDoBalde({ ...t, encaixe: [t.largura, t.topo, t.lado] }),
  } as Parte<'tipos'>),
  ocasioes: fechado({
    nome: 'Ocasiões e recados', secao: 'ocasioes', explica: 'O cliente filtra por ocasião e ganha sugestões de recado prontas para o cartão.', adicionar: 'Nova ocasião', semNada: '', minimo: 1,
    campos: () => [
      { chave: 'nome', rotulo: 'Nome no filtro', extra: 'maxlength="24" required' },
      { chave: 'titulo', rotulo: 'Título da lista', extra: 'maxlength="60" required' },
      { chave: 'recados', rotulo: 'Recados prontos, um por linha', tipo: 'linhas', extra: 'rows="4"' },
    ],
    novo: () => ({ id: '', nome: '', titulo: 'Flores para ', recados: [] }),
  } as Parte<'ocasioes'>),
  tamanhos: fechado({
    nome: 'Tamanhos', secao: 'tamanhos', explica: 'O preço da flor é multiplicado por este número. 1 é o preço cheio, 1,35 é um terço a mais.', adicionar: 'Novo tamanho', semNada: '', minimo: 1,
    campos: () => [
      { chave: 'nome', rotulo: 'Nome', extra: 'maxlength="24" required' },
      { chave: 'detalhe', rotulo: 'Explicação', extra: 'maxlength="60"' },
      { chave: 'fator', rotulo: 'Multiplica por', tipo: 'numero', extra: 'min="0.3" max="10" step="0.05"' },
    ],
    novo: () => ({ id: '', nome: '', detalhe: '', fator: 1.2 }),
    previa: (t: Tamanho) => `<p class="conta-rapida"><small>Flor de ${reais(produtos[0]!.preco)}</small><b>${reais(precoNoTamanho(produtos[0]!.preco, t.fator))}</b></p>`,
  } as Parte<'tamanhos'>),
  adicionais: fechado({
    nome: 'Adicionais', secao: 'extras', explica: 'Bombom, vaso, vela. Aparecem na página da flor e antes de fechar o pedido.', adicionar: 'Novo adicional', semNada: 'Nenhum adicional. É o jeito mais fácil de aumentar o valor do pedido.',
    campos: () => [{ chave: 'nome', rotulo: 'Nome', extra: 'maxlength="40" required' }, { chave: 'preco', rotulo: 'Preço', tipo: 'dinheiro' }],
    novo: () => ({ id: '', nome: '', preco: 0 }),
  } as Parte<'extras'>),
  cupons: fechado({
    nome: 'Cupons', secao: 'cupons', gerente: true, explica: 'O cliente digita o código na sacola. Não aparece em lugar nenhum do site, só sabe quem você contar.', adicionar: 'Novo cupom', semNada: 'Nenhum cupom criado ainda.',
    campos: () => [
      { chave: 'codigo', rotulo: 'Código', extra: 'maxlength="20" required autocapitalize="characters" style="text-transform:uppercase"' },
      { chave: 'tipo', rotulo: 'Desconto', tipo: 'escolha', opcoes: [['porcento', 'Porcentagem'], ['valor', 'Valor em reais'], ['entrega', 'Entrega grátis']] },
      { chave: 'valor', rotulo: 'Quanto', tipo: 'numero', extra: 'min="0" step="0.5"', so: (c) => c.tipo !== 'entrega' },
      { chave: 'minimo', rotulo: 'Pedido mínimo', tipo: 'dinheiro' },
      { chave: 'ate', rotulo: 'Vale até', tipo: 'date' },
      { chave: 'ativo', rotulo: 'Ligado', tipo: 'liga' },
    ],
    fechar: (itens: Cupom[]) => itens.map((c) => ({ ...c, codigo: c.codigo.trim().toUpperCase() })),
    novo: () => ({ codigo: '', tipo: 'porcento', valor: 10, minimo: 0, ate: '', ativo: true }),
  } as Parte<'cupons'>),
  avaliacoes: fechado({
    nome: 'Avaliações', secao: 'loja', gerente: true, explica: 'Só elogio de verdade, com o nome de quem escreveu. Copie do Google ou do WhatsApp, com permissão.', adicionar: 'Nova avaliação', semNada: 'Sem avaliações. Enquanto isso, a demonstração mostra textos marcados como exemplo.',
    campos: () => [{ chave: 'nome', rotulo: 'Quem escreveu', extra: 'maxlength="60" required' }, { chave: 'texto', rotulo: 'O que escreveu', tipo: 'area', extra: 'rows="3" maxlength="400" required' }],
    abrir: (c) => c.loja.avaliacoes,
    fechar: (itens: Conteudo['loja']['avaliacoes'], c) => ({ ...c.loja, avaliacoes: itens }),
    novo: () => ({ nome: '', texto: '' }),
  } as Parte<'loja'>),
}

export async function telaVitrine(raiz: HTMLElement, [aba = 'categorias']: string[]) {
  const podem = Object.entries(partes).filter(([, p]) => !p.gerente || ehGerente())
  const [id, parte] = podem.find(([chave]) => chave === aba) ?? podem[0]!
  raiz.innerHTML = `<header class="tela__cabeca"><h1>Vitrine</h1><a class="botao botao--claro" target="_blank" href="${verNoSite()}">${icone('abrir')} Ver o site</a></header>
    ${abas('Partes da vitrine', podem.map(([chave, p]) => [`vitrine/${chave}`, p.nome]), `vitrine/${id}`)}<div data-corpo></div>`
  const corpo = raiz.querySelector<HTMLElement>('[data-corpo]')!
  const montar = () => {
    const conteudo = retrato()
    const itens = parte.abrir ? parte.abrir(conteudo) : (conteudo[parte.secao] as object[])
    telaDeFormulario(corpo, {
      secao: parte.secao,
      html: `<p class="explica">${parte.explica}</p><div data-itens></div>`,
      aoMontar(formulario, mexeu) {
        listaEditavel(formulario.querySelector<HTMLElement>('[data-itens]')!, {
          itens, campos: parte.campos(), novo: parte.novo, adicionar: parte.adicionar, semNada: parte.semNada, aoMudar: mexeu,
          ...(parte.minimo && { minimo: parte.minimo }), ...(parte.previa && { previa: parte.previa as (item: object) => string }),
        })
      },
      ler() {
        const usados = itens.map((x) => (x as { id?: string }).id).filter((x): x is string => !!x)
        // id nasce do nome e nunca mais muda: é ele que está no link que o cliente salvou
        for (const x of itens as { id?: string; nome: string }[]) {
          if (x.id !== '') continue
          x.id = novoId(x.nome, usados)
          usados.push(x.id)
        }
        return parte.fechar ? parte.fechar(itens as never[], retrato()) : (itens as never)
      },
      refazer: montar,
    })
  }
  montar()
}

// RNCWEB
