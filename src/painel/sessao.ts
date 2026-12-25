import { loja } from '../dados/loja.ts'
import { relogioDaLoja } from '../nucleo/entrega.ts'
import { comServidor } from '../nucleo/modo.ts'
import { avisoAoCliente, mudarSituacao, nomeDaSituacao, zapDe, type Pedido, type Situacao } from '../nucleo/pedidos.ts'
import { linkWhatsapp } from '../nucleo/sacola.ts'
import type { Mensagens } from '../dados/atendimento.ts'
import { abrirCofre, type Eu, type Falha } from './cofre.ts'
import { avisar, tentar } from './pecas.ts'

export const cofre = abrirCofre(comServidor)
export const sessao = { eu: null as Eu | null, abertos: [] as Pedido[] }
export const ehGerente = () => sessao.eu?.papel === 'gerente'
export const hoje = () => relogioDaLoja(loja.fuso).data

const ouvintes = new Set<() => void>()
export function aoMudarMesa(ouvinte: () => void) {
  ouvintes.add(ouvinte)
  return () => void ouvintes.delete(ouvinte)
}
const espalhar = () => ouvintes.forEach((o) => o())

// ---------- pedido novo faz barulho ----------
let vistos: Set<string> | null = null
export const som = { ligado: localStorage.getItem('rncweb-sino') !== 'mudo' }

let audio: AudioContext | undefined
export function tocarSino() {
  audio ??= new AudioContext()
  void audio.resume()
  const agora = audio.currentTime
  // duas notas de sineta de porta. Bip de caixa de supermercado cansa no segundo dia
  for (const [nota, atraso] of [[1318, 0], [1760, 0.16]] as const) {
    const onda = audio.createOscillator()
    const volume = audio.createGain()
    onda.frequency.value = nota
    volume.gain.setValueAtTime(0.0001, agora + atraso)
    volume.gain.exponentialRampToValueAtTime(0.35, agora + atraso + 0.01)
    volume.gain.exponentialRampToValueAtTime(0.0001, agora + atraso + 1.1)
    onda.connect(volume).connect(audio.destination)
    onda.start(agora + atraso)
    onda.stop(agora + atraso + 1.2)
  }
}

export async function atualizarMesa() {
  const antes = vistos
  const cara = () => sessao.abertos.map((p) => p.id + p.versao).join()
  const como = cara()
  sessao.abertos = await cofre.pedidos({ aberto: true, de: hoje() })
  vistos = new Set(sessao.abertos.map((p) => p.id))
  const chegaram = antes ? sessao.abertos.filter((p) => p.situacao === 'novo' && p.origem === 'site' && !antes.has(p.id)) : []
  if (chegaram.length) {
    const [p] = chegaram as [Pedido]
    const texto = chegaram.length === 1 ? `Pedido novo de ${p.comprador.nome}` : `${chegaram.length} pedidos novos`
    avisar(texto)
    if (som.ligado) tocarSino()
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(texto, { body: p.itens.map((i) => i.nome).join(', '), icon: '/icone.svg', tag: p.id })
      } catch {
        // Chrome no Android só notifica por service worker. O sino e o título já avisam
      }
    }
  }
  const novos = sessao.abertos.filter((p) => p.situacao === 'novo').length
  document.title = `${novos ? `(${novos}) ` : ''}Painel ${loja.nome}`
  if (cara() !== como) espalhar()
}

export function vigiar() {
  const olhar = () => void atualizarMesa().catch((erro: Falha) => erro.status === 401 || console.warn(erro.message))
  const relogio = setInterval(olhar, comServidor ? 20_000 : 60_000)
  const voltar = () => document.hidden || olhar()
  document.addEventListener('visibilitychange', voltar)
  // na demonstração, o pedido feito na aba do site cai aqui na mesma hora
  window.addEventListener('storage', olhar)
  return () => {
    clearInterval(relogio)
    vistos = null
    document.removeEventListener('visibilitychange', voltar)
    window.removeEventListener('storage', olhar)
  }
}

// ---------- mexer em pedido ----------
export const noPedido = (p: Pedido) => {
  const i = sessao.abertos.findIndex((x) => x.id === p.id)
  if (i >= 0) sessao.abertos[i] = p
  else sessao.abertos.unshift(p)
  vistos?.add(p.id)
  espalhar()
}

export function tirarDaMesa(id: string) {
  sessao.abertos = sessao.abertos.filter((p) => p.id !== id)
  espalhar()
}

export async function guardar(p: Pedido, certo = '') {
  const salvo = await tentar(() => cofre.guardarPedido(p), certo)
  // recusou? Busca a versão que valeu, senão a pessoa insiste em cima de dado velho
  if (salvo) noPedido(salvo)
  else await atualizarMesa().catch(() => {})
  return salvo
}

export const conversaCom = (telefone: string, texto: string) => linkWhatsapp(zapDe(telefone), texto)

const avisoDe: Partial<Record<Situacao, keyof Mensagens>> = { confirmado: 'confirmado', pronto: 'pronto', entregando: 'entregando', entregue: 'entregue', cancelado: 'cancelado' }
export const avisoPronto = (p: Pedido) => {
  const qual = p.retirada && (p.situacao === 'entregando' || p.situacao === 'entregue') ? undefined : avisoDe[p.situacao]
  return qual && zapDe(p.comprador.telefone) ? conversaCom(p.comprador.telefone, avisoAoCliente(p, qual, hoje())) : ''
}

export async function andar(p: Pedido, situacao: Situacao) {
  const novo = mudarSituacao(p, situacao, sessao.eu!.nome)
  // a tela anda antes da resposta: no 4G do balcão, esperar o servidor parece travado
  noPedido({ ...novo, versao: p.versao })
  const salvo = await guardar(novo)
  if (!salvo) return undefined
  const href = avisoPronto(salvo)
  avisar(`${salvo.codigo}: ${nomeDaSituacao(situacao).toLowerCase()}`, {
    ...(href && { ligacao: { nome: `Avisar ${salvo.comprador.nome.split(' ')[0]}`, href } }),
    desfazer: () => {
      const volta = { ...mudarSituacao(salvo, p.situacao, sessao.eu!.nome) }
      void guardar(volta)
    },
  })
  return salvo
}

// RNCWEB
