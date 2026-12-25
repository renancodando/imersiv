import type { Adicional, Cupom, Ocasiao, Produto, Tamanho, Tipo } from '../nucleo/tipos.ts'
import { cupons, mensagens, type Mensagens } from './atendimento.ts'
import { loja, type Loja } from './loja.ts'
import { ocasioes, tipos } from './ocasioes.ts'
import { extras, produtos, tamanhos } from './produtos.ts'

// tudo que o painel edita. Os arquivos desta pasta são o ponto de partida, o banco guarda o que mudou
export interface Conteudo {
  loja: Loja
  produtos: Produto[]
  tipos: Tipo[]
  ocasioes: Ocasiao[]
  tamanhos: Tamanho[]
  extras: Adicional[]
  cupons: Cupom[]
  mensagens: Mensagens
}

export type Secao = keyof Conteudo

const vivo: Conteudo = { loja, produtos, tipos, ocasioes, tamanhos, extras, cupons, mensagens }
export const secoes = Object.keys(vivo) as Secao[]

export const retrato = (): Conteudo => structuredClone(vivo)
export const original = retrato()

// troca o miolo sem trocar o objeto: quem já importou produtos ou loja enxerga a novidade
export function aplicarConteudo(novo: Partial<Conteudo>) {
  for (const secao of secoes) {
    const valor = novo[secao]
    if (!valor) continue
    const alvo = vivo[secao]
    if (Array.isArray(alvo)) (alvo as unknown[]).splice(0, alvo.length, ...(valor as unknown[]))
    // o que foi salvo antes de um campo existir completa com o valor de fábrica
    else Object.assign(alvo, structuredClone(original[secao]), valor)
  }
  // categoria apagada no painel não pode deixar flor apontando pro vazio
  for (const p of produtos) {
    p.tipos = p.tipos.filter((id) => tipos.some((t) => t.id === id))
    if (!p.tipos.length) p.tipos = [tipos[0]!.id]
    p.ocasioes = p.ocasioes.filter((id) => ocasioes.some((o) => o.id === id))
  }
}

// RNCWEB: cupom e mensagem interna não viajam no HTML. Curioso com F12 não ganha desconto
export function soPublico(c: Conteudo): Partial<Conteudo> {
  const { cupons: _cupons, mensagens: _mensagens, ...resto } = c
  return { ...resto, produtos: c.produtos.filter((p) => p.situacao !== 'oculta') }
}
