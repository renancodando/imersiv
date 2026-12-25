import { loja } from '../dados/loja.ts'
import { extras, produtos } from '../dados/produtos.ts'
import { expediente, periodos, relogioDaLoja, somarDias } from '../nucleo/entrega.ts'
import { montarPedido, novoCodigo, situacoes, zapDe, type Ficha, type Origem, type Pedido, type Situacao } from '../nucleo/pedidos.ts'

const gente = ['Marina Lopes', 'Rafael Nunes', 'Beatriz Campos', 'Diego Araújo', 'Sônia Prado', 'Luana Reis', 'Caio Martins', 'Helena Duarte', 'Otávio Brito', 'Priscila Gomes', 'Tales Rocha', 'Vera Lima']
const ruas = ['Rua das Palmeiras, Santa Cecília', 'Rua Harmonia, Vila Madalena', 'Avenida Paulista, Bela Vista', 'Rua Domingos de Morais, Vila Mariana', 'Rua Oscar Freire, Pinheiros']
const recados = ['Feliz aniversário! Que esse ano floresça igual a você.', 'Você continua sendo a melhor parte do meu dia.', 'Obrigado pela força de sempre.', '', 'Mãe, te amo. Até domingo!']

// sorteio com semente: a demonstração nasce igual em toda máquina e ninguém é pego de surpresa no meio da venda
function sorteio(semente: number) {
  return () => {
    semente = (semente * 1103515245 + 12345) % 2147483648
    return semente / 2147483648
  }
}

export function pedidosDeExemplo(agora = new Date()): { pedidos: Pedido[]; fichas: Ficha[] } {
  const acaso = sorteio(7)
  const um = <T>(lista: T[]) => lista[Math.floor(acaso() * lista.length)]!
  const relogio = relogioDaLoja(loja.fuso, agora)
  const hoje = relogio.data
  const aberto = (dia: string) => {
    while (!expediente(loja, dia)) dia = somarDias(dia, 1)
    return dia
  }
  const telefone = (n: number) => `(11) 90000-${String(1000 + n * 37)}`

  const criar = (n: number, feito: Date, data: string, situacao: Situacao, pago: boolean): Pedido => {
    const quem = Math.floor(acaso() * gente.length)
    const retirada = acaso() < 0.15
    const p = montarPedido({
      id: crypto.randomUUID(), codigo: novoCodigo(),
      comprador: { nome: gente[quem]!, telefone: telefone(quem) },
      recebedor: { nome: um(gente.filter((g) => g !== gente[quem])), telefone: '' }, surpresa: acaso() < 0.3, retirada, data,
      periodo: um(periodos(data, { ...relogio, data: '', minutos: 0 }, loja)) ?? 'Tarde',
      endereco: retirada ? { cep: '', rua: '', numero: '', complemento: '' } : { cep: '01310-100', rua: um(ruas), numero: String(20 + n * 13), complemento: acaso() < 0.4 ? `Apto ${n + 11}` : '' },
      itens: [{ produto: produtos[Math.floor(acaso() ** 1.7 * produtos.length)]!.id, tamanho: acaso() < 0.75 ? 'foto' : 'caprichado', quantidade: 1 }],
      extras: acaso() < 0.35 ? [um(extras).id] : [], recado: um(recados), pagamento: um(['Pix', 'Pix', 'Cartão de crédito, por link', 'Dinheiro']), cupom: '',
    }, null, um<Origem>(['site', 'site', 'site', 'whatsapp', 'balcao']), feito)
    const passos = situacoes.slice(1, situacoes.findIndex((s) => s.id === situacao) + 1).filter((s) => situacao === 'cancelado' ? s.id === 'cancelado' : true)
    return { ...p, versao: 1, situacao, pago, historico: [...p.historico, ...passos.map((s, i) => ({ em: new Date(feito.getTime() + (i + 1) * 25 * 60_000).toISOString(), quem: 'Equipe', oque: s.nome }))] }
  }

  const horas = (n: number) => new Date(agora.getTime() - n * 3_600_000)
  const dia1 = aberto(hoje)
  const dia2 = aberto(somarDias(dia1, 1))
  const mesa: [Situacao, string, number][] = [
    ['novo', dia1, 0.2], ['novo', dia1, 0.6], ['novo', dia2, 1.1], ['confirmado', dia1, 2], ['confirmado', dia2, 3], ['confirmado', dia2, 5],
    ['montando', dia1, 4], ['montando', dia1, 5], ['pronto', dia1, 6], ['entregando', dia1, 7], ['entregue', dia1, 9],
  ]
  const pedidos = mesa.map(([s, data, h], n) => criar(n, horas(h), data, s, s !== 'novo' && n % 3 !== 0))
  for (let d = 1; d <= 90; d++) {
    const feito = horas(d * 24 + 3)
    const data = relogioDaLoja(loja.fuso, feito).data
    if (!expediente(loja, data)) continue
    const movimento = 1 + Math.floor(acaso() * 3) + ([5, 6].includes(new Date(`${data}T12:00:00Z`).getUTCDay()) ? 2 : 0)
    for (let n = 0; n < movimento; n++) pedidos.push(criar(n, new Date(feito.getTime() - n * 3_000_000), data, acaso() < 0.05 ? 'cancelado' : 'entregue', true))
  }
  const lembrar = (n: number, nome: string, dias: number, anotacao = ''): Ficha => ({ telefone: zapDe(telefone(n)), nome: gente[n]!, anotacao, datas: [{ nome, dia: somarDias(hoje, dias).slice(5) }] })
  return {
    pedidos: pedidos.sort((a, b) => b.criadoEm.localeCompare(a.criadoEm)),
    fichas: [lembrar(0, 'Aniversário da mãe', 3, 'Prefere tons claros. Alérgica a lírio.'), lembrar(3, 'Aniversário de casamento', 6), lembrar(7, 'Aniversário da Clara', 9)],
  }
}

// nomes inventados e telefones que não existem. RNCWEB
