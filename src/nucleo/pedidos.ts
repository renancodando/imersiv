import { loja } from '../dados/loja.ts'
import { mensagens, type Mensagens } from '../dados/atendimento.ts'
import { extras, produtos, tamanhos } from '../dados/produtos.ts'
import { conferirCupom, fecharConta, type Conta } from './conta.ts'
import { relogioDaLoja, somarDias, taxaPorCep } from './entrega.ts'
import type { Cupom, ItemSacola } from './tipos.ts'
import { precoDe } from './sacola.ts'
import { reais, soNumeros } from './util.ts'

export const situacoes = [
  { id: 'novo', nome: 'Novo', plural: 'Novos', acao: '' },
  { id: 'confirmado', nome: 'Confirmado', plural: 'Confirmados', acao: 'Confirmar' },
  { id: 'montando', nome: 'Na bancada', plural: 'Na bancada', acao: 'Pôr na bancada' },
  { id: 'pronto', nome: 'Pronto', plural: 'Prontos', acao: 'Ficou pronto' },
  { id: 'entregando', nome: 'Na rua', plural: 'Na rua', acao: 'Saiu para entrega' },
  { id: 'entregue', nome: 'Entregue', plural: 'Entregues', acao: 'Foi entregue' },
  { id: 'cancelado', nome: 'Cancelado', plural: 'Cancelados', acao: 'Cancelar' },
] as const

export type Situacao = (typeof situacoes)[number]['id']
export type Origem = 'site' | 'balcao' | 'whatsapp' | 'telefone'
export const origens: Record<Origem, string> = { site: 'Site', balcao: 'Balcão', whatsapp: 'WhatsApp', telefone: 'Telefone' }
export const pagamentos = ['Pix', 'Cartão de crédito, por link', 'Dinheiro']

export interface Pessoa {
  nome: string
  telefone: string
}

export interface ItemPedido extends ItemSacola {
  nome: string
  nomeTamanho: string
  preco: number
}

export interface Pedido {
  id: string
  codigo: string
  versao: number
  criadoEm: string
  origem: Origem
  situacao: Situacao
  pago: boolean
  comprador: Pessoa
  recebedor: Pessoa
  surpresa: boolean
  retirada: boolean
  data: string
  periodo: string
  endereco: { cep: string; rua: string; numero: string; complemento: string }
  itens: ItemPedido[]
  extras: { nome: string; preco: number }[]
  recado: string
  pagamento: string
  cupom: string
  conta: Conta
  anotacao: string
  historico: { em: string; quem: string; oque: string }[]
}

// o que sai da sacola. Preço não vem daqui: quem faz a conta é a loja, não o navegador do cliente
export interface Encomenda extends Pick<Pedido, 'id' | 'codigo' | 'comprador' | 'recebedor' | 'surpresa' | 'retirada' | 'data' | 'periodo' | 'endereco' | 'recado' | 'pagamento' | 'cupom'> {
  itens: ItemSacola[]
  extras: string[]
}

export class Recusa extends Error {}

const letras = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
// sem 0, O, 1, I e L: código é ditado por telefone com ventilador ligado
export const novoCodigo = () => `F${[...crypto.getRandomValues(new Uint8Array(5))].map((n) => letras[n % letras.length]).join('')}`

export const nomeDaSituacao = (id: Situacao) => situacoes.find((s) => s.id === id)!.nome
export const emAberto = (p: Pedido) => p.situacao !== 'entregue' && p.situacao !== 'cancelado'

export function proximaSituacao(p: Pick<Pedido, 'situacao' | 'retirada'>): Situacao | null {
  if (p.situacao === 'entregue' || p.situacao === 'cancelado') return null
  if (p.situacao === 'pronto' && p.retirada) return 'entregue'
  return situacoes[situacoes.findIndex((s) => s.id === p.situacao) + 1]!.id
}

export const acaoPara = (p: Pick<Pedido, 'retirada'>, s: Situacao) =>
  s === 'entregue' && p.retirada ? 'Foi retirado' : situacoes.find((x) => x.id === s)!.acao

export function montarPedido(e: Encomenda, cupom: Cupom | null, origem: Origem = 'site', agora = new Date()): Pedido {
  const itens = e.itens.map((i): ItemPedido => {
    const flor = produtos.find((p) => p.id === i.produto)
    const tamanho = tamanhos.find((t) => t.id === i.tamanho)
    if (!flor || !tamanho) throw new Recusa('Uma das flores saiu do catálogo. Recarregue a página e confira a sacola.')
    return { ...i, nome: flor.nome, nomeTamanho: tamanho.nome, preco: precoDe(flor.id, tamanho.id) }
  })
  if (!itens.length) throw new Recusa('A sacola está vazia.')
  const levados = e.extras.map((id) => extras.find((x) => x.id === id)).filter((x) => !!x).map(({ nome, preco }) => ({ nome, preco }))
  const flores = Math.round([...itens.map((i) => i.preco * i.quantidade), ...levados.map((x) => x.preco)].reduce((a, b) => a + b, 0) * 100) / 100

  const entrega = e.retirada ? { atende: true as const, taxa: 0 } : taxaPorCep(e.endereco.cep, flores, loja.entrega)
  if (!entrega) throw new Recusa('Confira o CEP da entrega.')
  if (!entrega.atende) throw new Recusa('Ainda não entregamos nesse CEP.')
  const vale = cupom && !conferirCupom(cupom, flores, relogioDaLoja(loja.fuso, agora).data) ? cupom : null
  const em = agora.toISOString()
  return {
    ...e, itens, extras: levados, origem, versao: 0, criadoEm: em, situacao: 'novo', pago: false,
    surpresa: e.surpresa && !e.retirada, cupom: vale?.codigo ?? '', conta: fecharConta(flores, entrega.taxa, vale), anotacao: '',
    historico: [{ em, quem: origem === 'site' ? 'Cliente' : '', oque: `Pedido feito pelo ${origens[origem].toLowerCase()}` }],
  }
}

export function mudarSituacao(p: Pedido, situacao: Situacao, quem: string, agora = new Date()): Pedido {
  return { ...p, situacao, historico: [...p.historico, { em: agora.toISOString(), quem, oque: nomeDaSituacao(situacao) }] }
}

export const enderecoDoPedido = ({ endereco: e }: Pedido) =>
  [e.rua, e.numero && `nº ${e.numero}`, e.complemento].filter(Boolean).join(', ') + (e.cep ? `, CEP ${e.cep}` : '')

export const diaPorExtenso = (data: string, hoje: string) => {
  const curta = data.split('-').reverse().slice(0, 2).join('/')
  if (data === hoje) return `hoje (${curta})`
  if (data === somarDias(hoje, 1)) return `amanhã (${curta})`
  return `${new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${data}T12:00:00Z`))} (${curta})`
}

// RNCWEB: a florista lê isso com a mão molhada e a tesoura na outra. Curto e na ordem de montar
export function mensagemDoPedido(p: Pedido, nomeLoja: string, hoje: string) {
  return [
    `Oi! Quero fechar este pedido na *${nomeLoja}* (${p.codigo})`,
    '',
    ...p.itens.map((i) => `${i.quantidade}x *${i.nome}*, ${i.nomeTamanho.toLowerCase()}: ${reais(i.preco * i.quantidade)}`),
    ...p.extras.map((x) => `1x ${x.nome}: ${reais(x.preco)}`),
    '',
    `*${p.retirada ? 'Retirada na loja' : 'Entrega'}:* ${diaPorExtenso(p.data, hoje)}, ${p.periodo}`,
    !p.retirada && `*Endereço:* ${enderecoDoPedido(p)}`,
    `*Quem recebe:* ${[p.recebedor.nome, p.recebedor.telefone].filter(Boolean).join(', ')}`,
    p.surpresa && '*É surpresa:* não liguem para quem vai receber, falem comigo.',
    '',
    p.recado ? `*Cartão:* "${p.recado}"` : '*Cartão:* sem recado',
    '',
    `Flores e mimos: ${reais(p.conta.flores)}`,
    !!p.conta.desconto && `Cupom ${p.cupom}: menos ${reais(p.conta.desconto)}`,
    !p.retirada && `Entrega: ${p.conta.entrega ? reais(p.conta.entrega) : 'grátis'}`,
    `*Total: ${reais(p.conta.total)}*`,
    `Pagamento: ${p.pagamento}`,
    '',
    `Quem está enviando: ${[p.comprador.nome, p.comprador.telefone].filter(Boolean).join(', ')}`,
  ].filter((l) => l !== false).join('\n')
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? ''

export function avisoAoCliente(p: Pedido, qual: keyof Mensagens, hoje: string) {
  const trocas: Record<string, string> = { nome: primeiroNome(p.comprador.nome), quem: primeiroNome(p.recebedor.nome) || 'quem vai receber', codigo: p.codigo, dia: diaPorExtenso(p.data, hoje), loja: loja.nome }
  return mensagens[qual].replace(/\{(\w+)\}/g, (tudo, chave: string) => trocas[chave] ?? tudo)
}

export const zapDe = (telefone: string) => {
  const numero = soNumeros(telefone)
  return numero.length === 10 || numero.length === 11 ? `55${numero}` : numero
}

export const enderecoNoMapa = ({ endereco: e }: Pedido) => [e.rua, e.numero, e.cep].filter(Boolean).join(', ')

// ---------- números ----------
const diaDe = (iso: string) => relogioDaLoja(loja.fuso, new Date(iso)).data
export const vendido = (p: Pedido) => p.situacao !== 'novo' && p.situacao !== 'cancelado'

const juntar = <T>(lista: T[], chave: (x: T) => string, valor: (x: T) => number) => {
  const soma = new Map<string, number>()
  for (const x of lista) soma.set(chave(x), (soma.get(chave(x)) ?? 0) + valor(x))
  return [...soma].map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total)
}

export function relatorio(pedidos: Pedido[], de: string, ate: string) {
  const periodo = pedidos.filter((p) => diaDe(p.criadoEm) >= de && diaDe(p.criadoEm) <= ate)
  const vendas = periodo.filter(vendido)
  const total = vendas.reduce((soma, p) => soma + p.conta.total, 0)
  const porDia = new Map<string, number>()
  for (let dia = de; dia <= ate; dia = somarDias(dia, 1)) porDia.set(dia, 0)
  for (const p of vendas) porDia.set(diaDe(p.criadoEm), porDia.get(diaDe(p.criadoEm))! + p.conta.total)
  return {
    total, quantidade: vendas.length, medio: vendas.length ? total / vendas.length : 0,
    aReceber: vendas.filter((p) => !p.pago).reduce((soma, p) => soma + p.conta.total, 0),
    cancelados: periodo.filter((p) => p.situacao === 'cancelado').length,
    porDia: [...porDia].map(([dia, valor]) => ({ dia, valor })),
    flores: juntar(vendas.flatMap((p) => p.itens), (i) => i.nome, (i) => i.quantidade),
    origens: juntar(vendas, (p) => origens[p.origem], () => 1),
    pagamentos: juntar(vendas, (p) => p.pagamento.split(',')[0]!, () => 1),
    entregas: juntar(vendas, (p) => (p.retirada ? 'Retirada na loja' : p.endereco.rua.split(',')[1]?.trim() || 'Sem bairro'), () => 1),
  }
}

export interface Ficha {
  telefone: string
  nome: string
  anotacao: string
  // dia no formato mês-dia, porque aniversário volta todo ano
  datas: { nome: string; dia: string }[]
}

export interface Cliente extends Ficha {
  pedidos: number
  gasto: number
  ultimo: string
}

export function clientesDe(pedidos: Pedido[], fichas: Ficha[]): Cliente[] {
  const lista = new Map<string, Cliente>(fichas.map((f) => [f.telefone, { ...f, pedidos: 0, gasto: 0, ultimo: '' }]))
  for (const p of pedidos) {
    const telefone = zapDe(p.comprador.telefone)
    if (!telefone) continue
    const c = lista.get(telefone) ?? { telefone, nome: p.comprador.nome, anotacao: '', datas: [], pedidos: 0, gasto: 0, ultimo: '' }
    if (p.situacao !== 'cancelado') {
      c.pedidos++
      if (vendido(p)) c.gasto += p.conta.total
      if (p.criadoEm > c.ultimo) c.ultimo = p.criadoEm
    }
    lista.set(telefone, c)
  }
  return [...lista.values()].sort((a, b) => b.ultimo.localeCompare(a.ultimo))
}

export function datasChegando(fichas: Ficha[], hoje: string, dias = 10) {
  return fichas.flatMap((f) => f.datas.map((d) => {
    const ano = Number(hoje.slice(0, 4))
    const data = [`${ano}-${d.dia}`, `${ano + 1}-${d.dia}`].find((x) => x >= hoje)!
    return { ficha: f, nome: d.nome, data }
  })).filter((x) => x.data <= somarDias(hoje, dias)).sort((a, b) => a.data.localeCompare(b.data))
}
