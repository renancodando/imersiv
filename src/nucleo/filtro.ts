import { loja } from '../dados/loja.ts'
import { ocasioes, tipos } from '../dados/ocasioes.ts'
import { produtos } from '../dados/produtos.ts'
import type { IdOcasiao, IdTipo, Produto } from './tipos.ts'

export type Ordem = 'pedidos' | 'menor' | 'maior'

export interface Filtro {
  tipo: IdTipo | ''
  ocasiao: IdOcasiao | ''
  ate: number
  busca: string
  ordem: Ordem
}

export const semFiltro: Filtro = { tipo: '', ocasiao: '', ate: 0, busca: '', ordem: 'pedidos' }

// o filtro mora no endereço da página: dá pra mandar "/?tipo=rosas" no grupo da família e o voltar funciona
export function lerFiltro(endereco: string): Filtro {
  const p = new URLSearchParams(endereco)
  const ate = Number(p.get('ate'))
  const ordem = p.get('ordem')
  return {
    tipo: tipos.find((t) => t.id === p.get('tipo'))?.id ?? '',
    ocasiao: ocasioes.find((o) => o.id === p.get('ocasiao'))?.id ?? '',
    ate: loja.faixas.includes(ate) ? ate : 0,
    busca: (p.get('busca') ?? '').trim().slice(0, 60),
    ordem: ordem === 'menor' || ordem === 'maior' ? ordem : 'pedidos',
  }
}

export function escreverFiltro(filtro: Partial<Filtro>) {
  const p = new URLSearchParams()
  for (const [chave, valor] of Object.entries({ ...semFiltro, ...filtro })) {
    if (valor && valor !== semFiltro[chave as keyof Filtro]) p.set(chave, String(valor))
  }
  return p.size ? `/?${p}` : '/'
}

// "Girassóis", "girassol" e "GIRASSOL " são a mesma vontade de comprar girassol
const raizes = (texto: string) =>
  texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length > 2)
    .map((p) => p.replace(/ois$/, 'ol').replace(/s$/, ''))

const ficha = (p: Produto) => [
  p.nome, p.composicao,
  ...p.tipos.map((id) => tipos.find((t) => t.id === id)!.nome),
  ...p.ocasioes.map((id) => ocasioes.find((o) => o.id === id)!.nome),
].join(' ')

// RNCWEB
export function aplicar(filtro: Filtro): Produto[] {
  const palavras = raizes(filtro.busca)
  const lista = produtos.filter((p) => {
    if (filtro.tipo && !p.tipos.includes(filtro.tipo)) return false
    if (filtro.ocasiao && !p.ocasioes.includes(filtro.ocasiao)) return false
    if (filtro.ate && p.preco > filtro.ate) return false
    const termos = palavras.length ? raizes(ficha(p)) : []
    return palavras.every((palavra) => termos.some((t) => t.startsWith(palavra)))
  })
  if (filtro.ordem === 'pedidos') return lista
  return lista.sort((a, b) => (filtro.ordem === 'menor' ? a.preco - b.preco : b.preco - a.preco))
}

export function tituloDoFiltro(filtro: Filtro) {
  const base = filtro.busca
    ? `Resultado para “${filtro.busca}”`
    : ocasioes.find((o) => o.id === filtro.ocasiao)?.titulo ?? tipos.find((t) => t.id === filtro.tipo)?.nome ?? 'Mais pedidos'
  return filtro.ate ? `${base} até R$ ${filtro.ate}` : base
}

export const menorPreco = (tipo: IdTipo) => Math.min(...produtos.filter((p) => p.tipos.includes(tipo)).map((p) => p.preco))
