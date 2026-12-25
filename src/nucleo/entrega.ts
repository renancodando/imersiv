import type { HorarioDia, Zona } from './tipos.ts'
import { soNumeros } from './util.ts'

export interface Relogio {
  data: string
  diaSemana: number
  minutos: number
}

// o corte é no horário da loja. Cliente pedindo de Lisboa não ganha quatro horas de brinde
export function relogioDaLoja(fuso: string, agora = new Date()): Relogio {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(agora).map((p) => [p.type, p.value]),
  )
  const data = `${partes.year}-${partes.month}-${partes.day}`
  return { data, diaSemana: diaDaSemana(data), minutos: Number(partes.hour) * 60 + Number(partes.minute) }
}

export const diaDaSemana = (data: string) => new Date(`${data}T12:00:00Z`).getUTCDay()

export function somarDias(data: string, dias: number) {
  const d = new Date(`${data}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + dias)
  return d.toISOString().slice(0, 10)
}

export interface Agenda {
  horarios: (HorarioDia | null)[]
  folgas: string[]
}

// prometer flor no Natal com a loja fechada é pedir pra devolver dinheiro no dia 26
export const expediente = ({ horarios, folgas }: Agenda, data: string) =>
  folgas.some((folga) => data.endsWith(folga)) ? null : (horarios[diaDaSemana(data)] ?? null)

export function chegaHoje(agenda: Agenda, relogio: Relogio) {
  const dia = expediente(agenda, relogio.data)
  return !!dia && relogio.minutos < dia.corte * 60
}

export interface OpcaoData {
  data: string
  frase: string
}

const semana = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

export function proximasDatas(agenda: Agenda, relogio: Relogio, quantas = 8): OpcaoData[] {
  const opcoes: OpcaoData[] = []
  for (let i = chegaHoje(agenda, relogio) ? 0 : 1; opcoes.length < quantas && i < 60; i++) {
    const data = somarDias(relogio.data, i)
    if (!expediente(agenda, data)) continue
    const [, mes, dia] = data.split('-')
    const nome = semana[diaDaSemana(data)]!
    opcoes.push({ data, frase: i === 0 ? 'hoje' : i === 1 ? 'amanhã' : `${nome}, ${dia}/${mes}` })
  }
  return opcoes
}

export function promessa(agenda: Agenda, relogio: Relogio) {
  const dia = expediente(agenda, relogio.data)
  if (dia && chegaHoje(agenda, relogio)) {
    const falta = dia.corte * 60 - relogio.minutos
    const horas = Math.floor(falta / 60)
    const minutos = falta % 60
    const tempo = [horas && `${horas}h`, minutos && `${minutos}min`].filter(Boolean).join(' ')
    // antes de abrir, contagem de 14 horas não dá pressa em ninguém
    return { hoje: true, texto: `Peça até ${dia.corte}h e chega hoje`, resta: horas < 6 ? tempo : '' }
  }
  const proxima = proximasDatas(agenda, relogio, 1)[0]
  return { hoje: false, texto: proxima ? `Pedindo agora, chega ${proxima.frase}` : 'Combine a entrega pelo WhatsApp', resta: '' }
}

export function periodos(data: string, relogio: Relogio, agenda: Agenda) {
  const dia = expediente(agenda, data)
  if (!dia) return []
  const lista = [{ nome: `Manhã, das ${dia.abre + 1}h às 12h`, limite: 10 * 60 }]
  if (dia.fecha > 14) lista.push({ nome: `Tarde, das 13h às ${dia.fecha}h`, limite: dia.corte * 60 })
  if (data !== relogio.data) return lista.map((p) => p.nome)
  const abertos = lista.filter((p) => relogio.minutos < p.limite)
  // domingo às 10h30 a manhã "fechou", mas o corte ainda não: entrega até fechar a loja
  return abertos.length ? abertos.map((p) => p.nome) : [`Até as ${dia.fecha}h`]
}

export interface ConfiguracaoEntrega {
  zonas: Zona[]
  taxaPadrao: number
  gratisAcimaDe: number
}

export function taxaPorCep(cep: string, subtotal: number, entrega: ConfiguracaoEntrega) {
  const numero = soNumeros(cep)
  if (numero.length !== 8) return null
  const zona = entrega.zonas.find((z) => numero >= z.de && numero <= z.ate)
  if (entrega.zonas.length && !zona) return { atende: false as const }
  const gratis = entrega.gratisAcimaDe > 0 && subtotal >= entrega.gratisAcimaDe
  return { atende: true as const, zona: zona?.nome ?? '', taxa: gratis ? 0 : (zona?.taxa ?? entrega.taxaPadrao) }
}

// RNCWEB · datas que enchem a floricultura. Mães e pais andam no calendário, então é conta
export function proximaDataEspecial(hoje: string, antecedencia = 40) {
  const ano = Number(hoje.slice(0, 4))
  const segundoDomingo = (a: number, mes: string) => somarDias(`${a}-${mes}-01`, ((7 - diaDaSemana(`${a}-${mes}-01`)) % 7) + 7)
  const lista = [ano, ano + 1].flatMap((a) => [
    { nome: 'Dia da Mulher', data: `${a}-03-08` },
    { nome: 'Dia das Mães', data: segundoDomingo(a, '05') },
    { nome: 'Dia dos Namorados', data: `${a}-06-12` },
    { nome: 'Dia dos Pais', data: segundoDomingo(a, '08') },
    { nome: 'Dia dos Professores', data: `${a}-10-15` },
    { nome: 'Natal', data: `${a}-12-25` },
  ])
  return lista.find((d) => d.data > hoje && d.data <= somarDias(hoje, antecedencia)) ?? null
}

export interface EnderecoCep {
  rua: string
  bairro: string
  cidade: string
}

export async function buscarCep(cep: string): Promise<EnderecoCep | null> {
  try {
    const resposta = await fetch(`https://viacep.com.br/ws/${soNumeros(cep)}/json/`, { signal: AbortSignal.timeout(5000) })
    const dados = await resposta.json()
    if (dados.erro) return null
    return { rua: dados.logradouro ?? '', bairro: dados.bairro ?? '', cidade: `${dados.localidade}/${dados.uf}` }
  } catch {
    // ViaCEP fora do ar não pode derrubar venda: a pessoa digita o endereço na mão
    return null
  }
}
