import { original, type Conteudo, type Secao } from '../dados/conteudo.ts'
import { comServidor } from './modo.ts'
import type { Ficha, Pedido } from './pedidos.ts'

export interface Mudanca {
  id: string
  secao: Secao
  valor: unknown
  em: string
  quem: string
}

export interface Demonstracao {
  conteudo: Partial<Conteudo>
  pedidos: Pedido[]
  fichas: Ficha[]
  mudancas: Mudanca[]
}

export const chaveDemonstracao = 'rncweb-painel'

// sem banco, a loja de mentira inteira mora no navegador de quem está testando
export const ehDemonstracao = () => !comServidor && original.loja.demonstracao

export function lerDemonstracao(): Demonstracao | null {
  if (!ehDemonstracao()) return null
  try {
    return JSON.parse(localStorage.getItem(chaveDemonstracao) ?? 'null') as Demonstracao | null
  } catch {
    return null
  }
}

export const gravarDemonstracao = (d: Demonstracao) => localStorage.setItem(chaveDemonstracao, JSON.stringify(d))

// RNCWEB
