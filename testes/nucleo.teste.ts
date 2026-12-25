import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loja } from '../src/dados/loja.ts'
import { ocasioes } from '../src/dados/ocasioes.ts'
import { produtos } from '../src/dados/produtos.ts'
import { chegaHoje, periodos, promessa, proximaDataEspecial, proximasDatas, relogioDaLoja, taxaPorCep } from '../src/nucleo/entrega.ts'
import { lerProposta } from '../src/nucleo/personaliza.ts'
import { crc16, pixCopiaECola } from '../src/nucleo/pix.ts'
import { filtrar, mensagemDoPedido, precoDe, subtotal, type Estado } from '../src/nucleo/sacola.ts'

const em = (iso: string) => relogioDaLoja('America/Sao_Paulo', new Date(iso))

test('corte respeita o fuso da loja, não o do cliente', () => {
  assert.deepEqual(em('2026-06-10T19:59:00Z'), { data: '2026-06-10', diaSemana: 3, minutos: 16 * 60 + 59 })
  assert.equal(chegaHoje(loja, em('2026-06-10T19:59:00Z')), true)
  assert.equal(chegaHoje(loja, em('2026-06-10T20:00:00Z')), false)
  assert.equal(em('2026-06-11T02:30:00Z').data, '2026-06-10')
})

test('promessa conta o que falta e muda depois do corte', () => {
  assert.deepEqual(promessa(loja, em('2026-06-10T17:46:00Z')), { hoje: true, texto: 'Peça até 17h e chega hoje', resta: '2h 14min' })
  assert.equal(promessa(loja, em('2026-06-10T21:00:00Z')).texto, 'Pedindo agora, chega amanhã')
})

test('datas pulam dia fechado', () => {
  const semDomingo = loja.horarios.map((d, i) => (i === 0 ? null : d))
  const datas = proximasDatas({ horarios: semDomingo, folgas: [] }, em('2026-06-13T22:00:00Z'), 2)
  assert.deepEqual(datas.map((d) => d.data), ['2026-06-15', '2026-06-16'])
  assert.deepEqual(proximasDatas({ horarios: loja.horarios.map(() => null), folgas: [] }, em('2026-06-13T22:00:00Z')), [])
})

test('folga vence o horário da semana', () => {
  const natal = em('2026-12-25T13:00:00Z')
  assert.equal(chegaHoje(loja, natal), false)
  assert.equal(promessa(loja, natal).texto, 'Pedindo agora, chega amanhã')
  assert.deepEqual(periodos('2026-12-25', natal, loja), [])
  assert.equal(proximasDatas({ ...loja, folgas: ['2026-06-11'] }, em('2026-06-10T21:00:00Z'), 1)[0]?.data, '2026-06-12')
})

test('período do dia some quando não dá mais tempo', () => {
  assert.equal(periodos('2026-06-10', em('2026-06-10T11:30:00Z'), loja).length, 2)
  assert.deepEqual(periodos('2026-06-10', em('2026-06-10T15:00:00Z'), loja), ['Tarde, das 13h às 19h'])
  assert.deepEqual(periodos('2026-06-14', em('2026-06-14T13:30:00Z'), loja), ['Até as 13h'])
})

test('datas especiais móveis', () => {
  assert.deepEqual(proximaDataEspecial('2027-04-20'), { nome: 'Dia das Mães', data: '2027-05-09' })
  assert.deepEqual(proximaDataEspecial('2026-07-20'), { nome: 'Dia dos Pais', data: '2026-08-09' })
  assert.equal(proximaDataEspecial('2026-12-26'), null)
})

test('taxa por CEP', () => {
  const entrega = { zonas: [{ nome: 'Centro', de: '01000000', ate: '01999999', taxa: 12 }], taxaPadrao: 15, gratisAcimaDe: 300 }
  assert.equal(taxaPorCep('0131', 0, entrega), null)
  assert.deepEqual(taxaPorCep('01310-100', 100, entrega), { atende: true, zona: 'Centro', taxa: 12 })
  assert.deepEqual(taxaPorCep('01310-100', 300, entrega), { atende: true, zona: 'Centro', taxa: 0 })
  assert.deepEqual(taxaPorCep('20040-020', 100, entrega), { atende: false })
})

test('CRC do Pix bate com o valor de referência do CRC-16/CCITT-FALSE', () => {
  assert.equal(crc16('123456789'), '29B1')
})

test('Pix copia e cola tem estrutura, valor e CRC corretos', () => {
  const codigo = pixCopiaECola({ chave: 'loja@exemplo.com', titular: 'Floricultura São João da Boa Vista', cidade: 'São Paulo', valor: 204.9, pedido: 'RNC-1234' })
  assert.match(codigo, /^00020126380014br\.gov\.bcb\.pix0116loja@exemplo\.com/)
  assert.match(codigo, /5406204\.905802BR5925Floricultura Sao Joao da 6009Sao Paulo62110507RNC12346304[0-9A-F]{4}$/)
  assert.equal(codigo.slice(-4), crc16(codigo.slice(0, -4)))
})

const pedido: Estado = {
  itens: [{ produto: 'rosas-no-kraft', tamanho: 'foto', quantidade: 2 }, { produto: 'punhado-de-sol', tamanho: 'caprichado', quantidade: 1 }],
  extras: ['bombons'], recado: 'Te amo', ocasiao: 'amor', faixa: 0, data: '', cep: '',
}

test('conta da sacola', () => {
  assert.equal(precoDe('punhado-de-sol', 'caprichado'), 159.9)
  assert.equal(subtotal(pedido), 579.6)
})

test('mensagem leva tudo que a florista precisa', () => {
  const texto = mensagemDoPedido({
    codigo: 'F-1', comprador: 'João', recebedor: 'Ana', telefoneRecebedor: '', retirada: false, data: 'hoje', periodo: 'Tarde',
    endereco: 'Rua A, 10', taxa: 15, surpresa: true, recado: 'Te amo', pagamento: 'Pix',
  }, 'Flor da Ana', pedido)
  for (const trecho of ['2x *Rosas no kraft*', 'R$ 379,80', 'Caixa de bombons', 'Rua A, 10', 'É surpresa', '"Te amo"', '*Total: R$ 594,60*']) {
    assert.ok(texto.includes(trecho), trecho)
  }
})

test('catálogo coerente: toda ocasião tem buquê e vitrine existente', () => {
  for (const o of ocasioes) {
    assert.ok(filtrar(o.id, 0).length >= 3, o.id)
    assert.ok(produtos.find((p) => p.id === o.vitrine)?.ocasioes.includes(o.id), o.vitrine)
  }
})

test('link de proposta valida o WhatsApp', () => {
  assert.equal(lerProposta(new URLSearchParams('loja=Flor&whats=(19) 99999-9999')).whatsapp, '5519999999999')
  assert.equal(lerProposta(new URLSearchParams('loja=Flor&whats=123')).whatsapp, '')
})

// RNCWEB
