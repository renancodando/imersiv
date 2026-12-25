import { cupons } from '../dados/atendimento.ts'
import { ehDemonstracao, gravarDemonstracao, lerDemonstracao } from './demonstracao.ts'
import { comServidor } from './modo.ts'
import type { Encomenda, Pedido } from './pedidos.ts'
import type { Cupom } from './tipos.ts'

const fila = 'rncweb-pedidos-na-fila'

const pendentes = (): Encomenda[] => {
  try {
    return JSON.parse(localStorage.getItem(fila) ?? '[]') as Encomenda[]
  } catch {
    return []
  }
}
const guardar = (lista: Encomenda[]) => {
  try {
    localStorage.setItem(fila, JSON.stringify(lista.slice(-5)))
  } catch {
    // sem espaço ou aba anônima: o WhatsApp já levou o pedido, o painel só perde a cópia
  }
}

async function entregar(e: Encomenda) {
  try {
    const { status } = await fetch('/api/pedir', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify(e) })
    // 4xx é recusa de verdade, insistir não adianta. Queda de rede e 5xx voltam pra fila
    if (status < 500 && status !== 429) guardar(pendentes().filter((x) => x.id !== e.id))
  } catch {
    // tenta de novo na próxima visita
  }
}

// o WhatsApp abre na hora e o painel recebe por trás. Metrô sem sinal não pode custar uma venda
export function registrarPedido(e: Encomenda, pedido: Pedido) {
  if (comServidor) {
    guardar([...pendentes(), e])
    return void entregar(e)
  }
  if (!ehDemonstracao()) return
  const d = lerDemonstracao() ?? { conteudo: {}, pedidos: [], fichas: [], mudancas: [] }
  try {
    gravarDemonstracao({ ...d, pedidos: [pedido, ...d.pedidos] })
  } catch {
    // navegador cheio de foto de teste. Não é motivo pra travar a compra
  }
}

export const reenviarPendentes = () => comServidor && pendentes().forEach((e) => void entregar(e))

export async function acharCupom(codigo: string): Promise<Cupom | null> {
  if (!comServidor) return cupons.find((c) => c.codigo === codigo) ?? null
  const resposta = await fetch(`/api/cupom?codigo=${encodeURIComponent(codigo)}`)
  return resposta.ok ? ((await resposta.json()) as Cupom) : null
}

// RNCWEB
