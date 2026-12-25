import type { Conteudo, Secao } from '../dados/conteudo.ts'
import { Recusa, situacoes, type Encomenda, type Ficha, type Pedido } from './pedidos.ts'

// porteiro único: o painel usa pra avisar, o servidor usa pra barrar. O que não está na lista não entra
type Leitor<T> = (valor: unknown, onde: string) => T

const recusar = (onde: string, motivo: string): never => {
  throw new Recusa(`${onde}: ${motivo}`)
}

const texto = (max: number, obrigatorio = false): Leitor<string> => (v, onde) => {
  const t = typeof v === 'string' ? v.trim() : ''
  if (obrigatorio && !t) recusar(onde, 'falta preencher.')
  if (t.length > max) recusar(onde, `passou de ${max} letras.`)
  return t
}
const formato = (regra: RegExp, motivo: string, vazio = false): Leitor<string> => (v, onde) => {
  const t = typeof v === 'string' ? v.trim() : ''
  if (!(vazio && !t) && !regra.test(t)) recusar(onde, motivo)
  return t
}
const numero = (min: number, max: number): Leitor<number> => (v, onde) => {
  const n = typeof v === 'number' ? v : NaN
  if (!(n >= min && n <= max)) recusar(onde, `use um número de ${min} a ${max}.`)
  return Math.round(n * 100) / 100
}
const marcado: Leitor<boolean> = (v) => v === true
const um = <const T extends string>(...opcoes: T[]): Leitor<T> => (v, onde) => (opcoes.includes(v as T) ? (v as T) : recusar(onde, 'opção desconhecida.'))
const talvez = <T>(ler: Leitor<T>): Leitor<T | undefined> => (v, onde) => (v === undefined || v === null || v === '' ? undefined : ler(v, onde))
const nulo = <T>(ler: Leitor<T>): Leitor<T | null> => (v, onde) => (v === null ? null : ler(v, onde))
const lista = <T>(ler: Leitor<T>, max: number, min = 0): Leitor<T[]> => (v, onde) => {
  if (!Array.isArray(v) || v.length > max || v.length < min) recusar(onde, `precisa ter de ${min} a ${max} itens.`)
  return (v as unknown[]).map((x, i) => ler(x, `${onde} ${i + 1}`))
}
const objeto = <T extends object>(campos: { [K in keyof T]-?: Leitor<T[K]> }): Leitor<T> => (v, onde) => {
  if (typeof v !== 'object' || !v) recusar(onde, 'veio vazio.')
  const saida: Record<string, unknown> = {}
  for (const [chave, ler] of Object.entries(campos) as [string, Leitor<unknown>][]) {
    const valor = ler((v as Record<string, unknown>)[chave], `${onde}, ${rotulos[chave] ?? chave}`)
    if (valor !== undefined) saida[chave] = valor
  }
  return saida as T
}

const rotulos: Record<string, string> = {
  preco: 'preço', composicao: 'composição', descricao: 'descrição', titulo: 'título', horarios: 'horário', endereco: 'endereço', codigo: 'código',
  avaliacoes: 'avaliações', situacao: 'situação', minimo: 'pedido mínimo', ate: 'até', de: 'de', gratisAcimaDe: 'grátis acima de', taxaPadrao: 'taxa padrão',
  recebedor: 'quem recebe', comprador: 'quem compra', ocasioes: 'ocasiões',
}

const id = formato(/^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/, 'use letras minúsculas, números e hífen.')
const dia = formato(/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'data inválida.')
const link = formato(/^https:\/\/[^\s"'<>]+$/, 'o endereço precisa começar com https://', true)
// data: só existe na demonstração, onde a foto mora no navegador
const foto = formato(/^(\/fotos\/[\w-]+\.webp|\/foto\/[\w-]+|data:image\/(webp|jpeg|png);base64,[\w+/=]+)$/, 'foto inválida.')
const preco = numero(0, 100_000)

const conteudo: { [S in Secao]: Leitor<Conteudo[S]> } = {
  loja: objeto<Conteudo['loja']>({
    demonstracao: marcado, nome: texto(60, true), cidade: texto(60, true), estado: texto(2), endereco: texto(140),
    site: link, whatsapp: formato(/^55\d{10,11}$/, 'use 55, DDD e número.', true), instagram: formato(/^[\w.]{1,30}$/, 'escreva só o nome do perfil.', true),
    cnpj: texto(20), fuso: formato(/^[A-Za-z]+\/[A-Za-z_/]+$/, 'fuso inválido.'),
    horarios: (v, onde) => {
      const semana = lista(nulo(objeto<NonNullable<Conteudo['loja']['horarios'][number]>>({ abre: numero(0, 23), fecha: numero(1, 24), corte: numero(0, 24) })), 7, 7)(v, onde)
      for (const h of semana) if (h && !(h.abre < h.fecha && h.corte > h.abre && h.corte <= h.fecha)) recusar(onde, 'a loja precisa abrir antes de fechar, e o último pedido cai entre os dois.')
      return semana
    },
    folgas: lista(formato(/^(\d{4}-)?\d{2}-\d{2}$/, 'data inválida.'), 60),
    entrega: objeto<Conteudo['loja']['entrega']>({
      zonas: lista(objeto<Conteudo['loja']['entrega']['zonas'][number]>({ nome: texto(60, true), de: formato(/^\d{8}$/, 'o CEP tem 8 números.'), ate: formato(/^\d{8}$/, 'o CEP tem 8 números.'), taxa: preco }), 200),
      taxaPadrao: preco, gratisAcimaDe: preco,
    }),
    faixas: (v, onde) => [...new Set(lista(numero(1, 100_000), 6)(v, onde))].sort((a, b) => a - b),
    parcelas: objeto<Conteudo['loja']['parcelas']>({ maximo: numero(1, 12), minima: preco }),
    pix: objeto<Conteudo['loja']['pix']>({ chave: texto(77), titular: texto(60), cidade: texto(40) }),
    google: objeto<Conteudo['loja']['google']>({ nota: numero(0, 5), total: numero(0, 1_000_000), link }),
    avaliacoes: lista(objeto<Conteudo['loja']['avaliacoes'][number]>({ nome: texto(60, true), texto: texto(400, true) }), 12),
  }),
  produtos: lista(objeto<Conteudo['produtos'][number]>({
    id, nome: texto(80, true), composicao: texto(200), descricao: texto(600), cuidado: texto(400), preco: numero(1, 100_000),
    tipos: lista(id, 20, 1), ocasioes: lista(id, 20),
    ancora: talvez(um('esquerda', 'direita', 'baixo')), situacao: talvez(um('esgotada', 'oculta')),
    foto: talvez(objeto<NonNullable<Conteudo['produtos'][number]['foto']>>({ grande: foto, pequena: foto, recortada: marcado })),
  }), 500, 1),
  tipos: lista(objeto<Conteudo['tipos'][number]>({
    id, nome: texto(24, true), foto: id, encaixe: (v, onde) => lista(numero(-60, 200), 3, 3)(v, onde) as [number, number, number],
  }), 12, 1),
  ocasioes: lista(objeto<Conteudo['ocasioes'][number]>({ id, nome: texto(24, true), titulo: texto(60, true), recados: lista(texto(180, true), 10) }), 12, 1),
  tamanhos: lista(objeto<Conteudo['tamanhos'][number]>({ id, nome: texto(24, true), detalhe: texto(60), fator: numero(0.3, 10) }), 5, 1),
  extras: lista(objeto<Conteudo['extras'][number]>({ id, nome: texto(40, true), preco }), 30),
  cupons: lista(objeto<Conteudo['cupons'][number]>({
    codigo: formato(/^[A-Z0-9]{3,20}$/, 'use de 3 a 20 letras e números, sem espaço.'), tipo: um('porcento', 'valor', 'entrega'),
    valor: preco, minimo: preco, ate: (v, onde) => (v ? dia(v, onde) : ''), ativo: marcado,
  }), 100),
  mensagens: objeto<Conteudo['mensagens']>({ confirmado: texto(500, true), pronto: texto(500, true), entregando: texto(500, true), entregue: texto(500, true), cancelado: texto(500, true), lembrete: texto(500, true) }),
}

const nomes: Record<Secao, string> = { loja: 'Loja', produtos: 'Flor', tipos: 'Categoria', ocasioes: 'Ocasião', tamanhos: 'Tamanho', extras: 'Adicional', cupons: 'Cupom', mensagens: 'Mensagens' }

export function validarSecao<S extends Secao>(secao: S, valor: unknown): Conteudo[S] {
  const limpo = conteudo[secao](valor, nomes[secao])
  if (Array.isArray(limpo)) {
    const chaves = limpo.map((x) => ('id' in x ? x.id : (x as { codigo: string }).codigo))
    const repetida = chaves.find((c, i) => chaves.indexOf(c) !== i)
    if (repetida) recusar(nomes[secao], `"${repetida}" aparece duas vezes.`)
  }
  if (secao === 'cupons') for (const c of limpo as Conteudo['cupons']) if (c.tipo === 'porcento' && c.valor > 100) recusar(`Cupom ${c.codigo}`, 'desconto acima de 100%.')
  return limpo
}

const uuid = formato(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/, 'inválido.')
const codigo = formato(/^F[0-9A-Z]{5}$/, 'inválido.')
const pessoa = (obrigatorio: boolean) => objeto<Pedido['comprador']>({ nome: texto(80, obrigatorio), telefone: texto(20) })
const quantidade: Leitor<number> = (v, onde) => Math.trunc(numero(1, 99)(v, onde))
const base = {
  id: uuid, codigo, comprador: pessoa(true), recebedor: pessoa(false), surpresa: marcado, retirada: marcado, data: dia, periodo: texto(60),
  endereco: objeto<Pedido['endereco']>({ cep: texto(9), rua: texto(180), numero: texto(12), complemento: texto(60) }),
  recado: texto(180), pagamento: texto(40), cupom: texto(20),
}

const encomenda = objeto<Encomenda>({
  ...base, extras: lista(id, 30),
  itens: lista(objeto<Encomenda['itens'][number]>({ produto: id, tamanho: id, quantidade }), 30, 1),
})
export const validarEncomenda = (v: unknown) => encomenda(v, 'Pedido')

const pedido = objeto<Pedido>({
  ...base, versao: numero(0, 1e6), criadoEm: formato(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/, 'data inválida.'), origem: um('site', 'balcao', 'whatsapp', 'telefone'),
  situacao: um(...situacoes.map((s) => s.id)), pago: marcado, anotacao: texto(1000),
  itens: lista(objeto<Pedido['itens'][number]>({ produto: texto(60), tamanho: texto(60), quantidade, nome: texto(80, true), nomeTamanho: texto(24), preco }), 30, 1),
  extras: lista(objeto<Pedido['extras'][number]>({ nome: texto(40, true), preco }), 30),
  conta: objeto<Pedido['conta']>({ flores: preco, desconto: preco, entrega: preco, total: preco }),
  historico: lista(objeto<Pedido['historico'][number]>({ em: texto(30, true), quem: texto(60), oque: texto(200, true) }), 200),
})
export const validarPedido = (v: unknown) => pedido(v, 'Pedido')

const ficha = objeto<Ficha>({
  telefone: formato(/^\d{10,13}$/, 'use DDD e número.'), nome: texto(80, true), anotacao: texto(1000),
  datas: lista(objeto<Ficha['datas'][number]>({ nome: texto(60, true), dia: formato(/^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/, 'data inválida.') }), 20),
})
export const validarFicha = (v: unknown) => ficha(v, 'Cliente')

// RNCWEB
