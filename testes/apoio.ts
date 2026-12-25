import { novoCodigo, type Encomenda } from '../src/nucleo/pedidos.ts'

export const encomenda = (mais: Partial<Encomenda> = {}): Encomenda => ({
  id: crypto.randomUUID(), codigo: novoCodigo(), comprador: { nome: 'João', telefone: '(11) 98888-7777' }, recebedor: { nome: 'Ana', telefone: '' }, surpresa: false, retirada: false,
  data: '2026-06-10', periodo: 'Tarde, das 13h às 19h', endereco: { cep: '01310-100', rua: 'Rua A, Centro', numero: '10', complemento: '' },
  itens: [{ produto: 'rosas-no-kraft', tamanho: 'foto', quantidade: 1 }], extras: [], recado: '', pagamento: 'Pix', cupom: '', ...mais,
})

// RNCWEB
