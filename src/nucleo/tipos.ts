export type IdOcasiao = 'amor' | 'aniversario' | 'mae' | 'agradecer' | 'casa' | 'homenagem'

export type IdTipo = 'buques' | 'rosas' | 'arranjos' | 'girassois' | 'orquideas' | 'secas'

export interface Ocasiao {
  id: IdOcasiao
  nome: string
  titulo: string
  recados: string[]
}

export interface Tipo {
  id: IdTipo
  nome: string
  // foto que enche o balde na entrada da loja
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
}

export type IdTamanho = 'foto' | 'caprichado' | 'exagerado'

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
