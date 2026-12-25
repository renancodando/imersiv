export type IdOcasiao = 'amor' | 'aniversario' | 'mae' | 'agradecer' | 'casa' | 'homenagem'

export type Seda = 'rosa' | 'manteiga' | 'lilas' | 'menta' | 'pessego' | 'neve'

export interface Ocasiao {
  id: IdOcasiao
  frase: string
  curto: string
  seda: Seda
  vitrine: string
  recados: string[]
}

export interface Produto {
  id: string
  nome: string
  composicao: string
  descricao: string
  preco: number
  seda: Seda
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

// RNCWEB
