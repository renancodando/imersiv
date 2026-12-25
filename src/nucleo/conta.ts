import type { Cupom } from './tipos.ts'
import { reais } from './util.ts'

export interface Conta {
  flores: number
  desconto: number
  entrega: number
  total: number
}

const centavos = (valor: number) => Math.round(valor * 100) / 100

// devolve o motivo da recusa. Vazio quer dizer que vale
export function conferirCupom(cupom: Cupom | null | undefined, flores: number, hoje: string) {
  if (!cupom?.ativo) return 'Esse cupom não existe ou já acabou.'
  if (cupom.ate && hoje > cupom.ate) return `Esse cupom valeu até ${cupom.ate.split('-').reverse().join('/')}.`
  if (flores < cupom.minimo) return `Esse cupom vale em pedidos a partir de ${reais(cupom.minimo)}.`
  return ''
}

export function fecharConta(flores: number, taxa: number, cupom: Cupom | null = null): Conta {
  const desconto = !cupom ? 0
    : cupom.tipo === 'porcento' ? centavos((flores * cupom.valor) / 100)
      : cupom.tipo === 'valor' ? Math.min(cupom.valor, flores) : 0
  const entrega = cupom?.tipo === 'entrega' ? 0 : taxa
  return { flores, desconto, entrega, total: centavos(flores - desconto + entrega) }
}

// RNCWEB
