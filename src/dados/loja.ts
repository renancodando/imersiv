import type { HorarioDia, Zona } from '../nucleo/tipos.ts'

// Tudo que muda de uma floricultura pra outra mora aqui. Assinado: RNCWEB.
export const loja = {
  // false quando virar site de cliente: some o aviso de demonstração e o Google passa a indexar
  demonstracao: true,
  nome: 'Toque Especial',
  cidade: 'Lajeado',
  estado: 'RS',
  endereco: 'BR-386, km 340, 7920, Conventos',
  site: '',
  // só números, com 55 e DDD. Vazio, o pedido abre no WhatsApp de quem está testando
  whatsapp: '5551983280136',
  instagram: '',
  // sai no rodapé. Loja sem CNPJ à vista perde cliente desconfiado
  cnpj: '',
  fuso: 'America/Sao_Paulo',

  // domingo a sábado. null é dia fechado
  horarios: [
    { abre: 8, fecha: 13, corte: 11 },
    { abre: 8, fecha: 19, corte: 17 },
    { abre: 8, fecha: 19, corte: 17 },
    { abre: 8, fecha: 19, corte: 17 },
    { abre: 8, fecha: 19, corte: 17 },
    { abre: 8, fecha: 19, corte: 17 },
    { abre: 8, fecha: 18, corte: 16 },
  ] as (HorarioDia | null)[],
  // mês-dia repete todo ano. Pra folga avulsa, ponha o ano: '2027-02-09'
  folgas: ['12-25', '01-01'],

  entrega: {
    // sem zonas, vale a taxa padrão pra qualquer CEP
    zonas: [] as Zona[],
    taxaPadrao: 15,
    gratisAcimaDe: 300,
  },

  // degraus do filtro de preço no catálogo
  faixas: [150, 250, 350],

  // sem juros. Com maximo 1 o site para de falar em parcela
  parcelas: { maximo: 3, minima: 50 },

  // com a chave preenchida, o fim do pedido mostra QR Code e copia e cola com o valor exato
  pix: { chave: '', titular: '', cidade: '' },

  // nota do perfil da loja no Google, só com número de verdade. Zerado, não aparece
  google: { nota: 0, total: 0, link: '' },

  // vazio, a demonstração mostra textos de exemplo identificados como exemplo
  avaliacoes: [] as { nome: string; texto: string }[],
}

export type Loja = typeof loja
