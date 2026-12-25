// eram listas fechadas. Com painel, quem inventa categoria é a florista, não o TypeScript
export type IdOcasiao = string
export type IdTipo = string

export interface Ocasiao {
  id: IdOcasiao
  nome: string
  titulo: string
  recados: string[]
}

export interface Tipo {
  id: IdTipo
  nome: string
  // id da flor que empresta a foto pro balde
  foto: string
  // largura, topo e lado da foto, em % do balde. O que passa da borda some lá dentro
  encaixe: [largura: number, topo: number, lado: number]
}

export interface Produto {
  id: string
  nome: string
  composicao: string
  descricao: string
  cuidado: string
  preco: number
  tipos: IdTipo[]
  ocasioes: IdOcasiao[]
  // braço que vem de fora do quadro precisa encostar na borda, senão fica amputado no meio do card
  ancora?: 'esquerda' | 'direita' | 'baixo'
  // esgotada continua na vitrine sem botão de comprar. Oculta some do site e fica só no painel
  situacao?: 'esgotada' | 'oculta'
  // sem isto, usa public/fotos/<id>.webp
  foto?: Foto
}

export interface Foto {
  grande: string
  pequena: string
  // fundo transparente flutua no quadro. Foto com cenário preenche ele inteiro
  recortada: boolean
}

export type IdTamanho = string

export interface Tamanho {
  id: IdTamanho
  nome: string
  detalhe: string
  fator: number
}

export interface Adicional {
  id: string
  nome: string
  preco: number
}

export interface Cupom {
  codigo: string
  tipo: 'porcento' | 'valor' | 'entrega'
  valor: number
  minimo: number
  // último dia que vale. Vazio não vence
  ate: string
  ativo: boolean
}

export interface ItemSacola {
  produto: string
  tamanho: IdTamanho
  quantidade: number
}

// RNCWEB
export interface Zona {
  nome: string
  de: string
  ate: string
  taxa: number
}

export interface HorarioDia {
  abre: number
  fecha: number
  corte: number
}
