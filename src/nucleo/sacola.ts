import { extras, produtos, tamanhos } from '../dados/produtos.ts'
import { loja } from '../dados/loja.ts'
import type { IdTamanho, ItemSacola } from './tipos.ts'

export interface Estado {
  itens: ItemSacola[]
  extras: string[]
  recado: string
  data: string
  cep: string
  lugar: string
  cupom: string
}

const inicial: Estado = { itens: [], extras: [], recado: '', data: '', cep: '', lugar: '', cupom: '' }
const gaveta = 'rncweb-floricultura'

export const estado: Estado = { ...inicial }

const ouvintes = new Set<() => void>()
export const aoMudar = (ouvinte: () => void) => void ouvintes.add(ouvinte)

export function mudar(parte: Partial<Estado>) {
  Object.assign(estado, parte)
  try {
    localStorage.setItem(gaveta, JSON.stringify(estado))
  } catch {
    // aba anônima do Safari às vezes recusa. A sacola vive só até fechar a página
  }
  ouvintes.forEach((ouvinte) => ouvinte())
}

export function recuperar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(gaveta) ?? '{}') as Partial<Estado>
    Object.assign(estado, inicial, salvo)
    // produto que saiu do catálogo não pode voltar assombrando a sacola
    estado.itens = (salvo.itens ?? []).filter((i) => {
      const flor = acharProduto(i.produto)
      return flor && !flor.situacao && tamanhos.some((t) => t.id === i.tamanho) && i.quantidade > 0
    })
    estado.extras = (salvo.extras ?? []).filter((id) => extras.some((e) => e.id === id))
  } catch {
    Object.assign(estado, inicial)
  }
}

export const acharProduto = (id: string) => produtos.find((p) => p.id === id)

export function precoDe(idProduto: string, idTamanho: IdTamanho) {
  const base = acharProduto(idProduto)?.preco ?? 0
  const fator = tamanhos.find((t) => t.id === idTamanho)?.fator ?? 1
  return precoNoTamanho(base, fator)
}

// fecha em 9,90. Abaixo de 20 reais esse arredondamento come o preço inteiro, então fica no centavo
export function precoNoTamanho(base: number, fator: number) {
  const cheio = base * fator
  return fator === 1 || cheio < 20 ? Math.round(cheio * 100) / 100 : Math.round(cheio / 10) * 10 - 0.1
}

export const quantidadeTotal = (e: Estado = estado) => e.itens.reduce((soma, i) => soma + i.quantidade, 0)

export function subtotal(e: Estado = estado) {
  const flores = e.itens.reduce((soma, i) => soma + precoDe(i.produto, i.tamanho) * i.quantidade, 0)
  const mimos = e.extras.reduce((soma, id) => soma + (extras.find((x) => x.id === id)?.preco ?? 0), 0)
  return Math.round((flores + mimos) * 100) / 100
}

// a sacola como fica com mais essa flor. A página cota a entrega e o botão compra pela mesma conta
export function comMais(produto: string, tamanho: IdTamanho = tamanhos[0]!.id, mimos?: string[], e: Estado = estado): Estado {
  const igual = e.itens.find((i) => i.produto === produto && i.tamanho === tamanho)
  return {
    ...e,
    extras: mimos ?? e.extras,
    itens: igual
      ? e.itens.map((i) => (i === igual ? { ...i, quantidade: i.quantidade + 1 } : i))
      : [...e.itens, { produto, tamanho, quantidade: 1 }],
  }
}

export const adicionar = (produto: string, tamanho?: IdTamanho, mimos?: string[]) => mudar(comMais(produto, tamanho, mimos))

export function ajustar(posicao: number, passo: number) {
  const itens = estado.itens
    .map((i, n) => (n === posicao ? { ...i, quantidade: i.quantidade + passo } : i))
    .filter((i) => i.quantidade > 0)
  mudar({ itens, extras: itens.length ? estado.extras : [] })
}

export function parcelar(valor: number, regra = loja.parcelas) {
  const vezes = Math.min(regra.maximo, Math.floor(valor / regra.minima))
  return vezes > 1 ? { vezes, parcela: Math.ceil((valor * 100) / vezes) / 100 } : null
}

export const linkWhatsapp = (numero: string, texto: string) => `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`

// RNCWEB
