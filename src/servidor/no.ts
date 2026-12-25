import type { IncomingMessage, ServerResponse } from 'node:http'
import { atender } from './rotas.ts'

// a Vercel e o Vite falam a língua antiga do Node, as rotas falam Request e Response. Aqui é só tradução
export async function responder(req: IncomingMessage, res: ServerResponse, molde: string) {
  const cabecalhos = new Headers()
  for (const [nome, valor] of Object.entries(req.headers)) if (valor) cabecalhos.set(nome, Array.isArray(valor) ? valor.join(', ') : valor)
  const pedacos: Buffer[] = []
  for await (const pedaco of req) {
    pedacos.push(pedaco as Buffer)
    if (pedacos.reduce((soma, p) => soma + p.length, 0) > 7_000_000) return void res.writeHead(413).end()
  }
  const metodo = req.method ?? 'GET'
  const ip = cabecalhos.get('x-real-ip') ?? req.socket.remoteAddress ?? ''
  const pedido = new Request(`https://${cabecalhos.get('host') ?? 'loja'}${req.url}`, { method: metodo, headers: cabecalhos, body: metodo === 'GET' || metodo === 'HEAD' ? undefined : Buffer.concat(pedacos) })
  const resposta = await atender(pedido, ip, molde)
  res.writeHead(resposta.status, Object.fromEntries(resposta.headers))
  res.end(metodo === 'HEAD' ? undefined : Buffer.from(await resposta.arrayBuffer()))
}

// RNCWEB
