import type { Cupom } from '../nucleo/tipos.ts'

export const cupons: Cupom[] = []

// vai para o WhatsApp de quem comprou quando o pedido anda. {nome}, {quem}, {codigo}, {dia} e {loja} são trocados na hora
export const mensagens = {
  confirmado: 'Oi, {nome}! Aqui é da {loja}. Seu pedido {codigo} está confirmado para {dia}. Antes de sair eu mando a foto.',
  pronto: 'Oi, {nome}! As flores de {quem} ficaram prontas. Vou mandar a foto aqui para você aprovar.',
  entregando: 'As flores de {quem} acabaram de sair da {loja}. Aviso assim que chegarem.',
  entregue: 'Entregue! {quem} já está com as flores. Obrigada por escolher a {loja}, {nome}.',
  cancelado: 'Oi, {nome}. O pedido {codigo} foi cancelado. Se quiser remarcar ou trocar a flor, é só responder aqui.',
  lembrete: 'Oi, {nome}! Aqui é da {loja}. {data} está chegando. Quer que eu já separe umas flores?',
}

export type Mensagens = typeof mensagens

// RNCWEB
