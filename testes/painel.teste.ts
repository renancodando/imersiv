import assert from 'node:assert/strict'
import { test } from 'node:test'
import { encomenda } from './apoio.ts'
import { aplicarConteudo, original, retrato, soPublico } from '../src/dados/conteudo.ts'
import { loja } from '../src/dados/loja.ts'
import { produtos } from '../src/dados/produtos.ts'
import { conferirCupom, fecharConta } from '../src/nucleo/conta.ts'
import { clientesDe, datasChegando, montarPedido, mudarSituacao, proximaSituacao, Recusa, relatorio, zapDe, type Ficha } from '../src/nucleo/pedidos.ts'
import { validarEncomenda, validarFicha, validarPedido, validarSecao } from '../src/nucleo/validar.ts'
import type { Cupom } from '../src/nucleo/tipos.ts'
import { lerDinheiro, novoId, planilha } from '../src/painel/pecas.ts'
import { pedidosDeExemplo } from '../src/painel/exemplos.ts'

const dez: Cupom = { codigo: 'DEZ', tipo: 'porcento', valor: 10, minimo: 100, ate: '2026-06-30', ativo: true }

test('cupom respeita validade, mínimo e tipo', () => {
  assert.equal(conferirCupom(dez, 150, '2026-06-30'), '')
  assert.match(conferirCupom(dez, 150, '2026-07-01'), /valeu até 30\/06\/2026/)
  assert.match(conferirCupom(dez, 99, '2026-06-01'), /a partir de R\$ 100,00/)
  assert.match(conferirCupom({ ...dez, ativo: false }, 150, '2026-06-01'), /não existe/)
  assert.deepEqual(fecharConta(189.9, 15, dez), { flores: 189.9, desconto: 18.99, entrega: 15, total: 185.91 })
  assert.equal(fecharConta(30, 15, { ...dez, tipo: 'valor', valor: 50 }).total, 15)
  assert.equal(fecharConta(189.9, 15, { ...dez, tipo: 'entrega' }).total, 189.9)
})

test('quem faz a conta é a loja: preço mandado pelo navegador é ignorado', () => {
  const p = montarPedido({ ...encomenda(), itens: [{ produto: 'rosas-no-kraft', tamanho: 'foto', quantidade: 2, preco: 0.01 } as never] }, dez, 'site', new Date('2026-06-10T15:00:00Z'))
  assert.equal(p.itens[0]!.preco, 189.9)
  assert.equal(p.conta.flores, 379.8)
  assert.equal(p.conta.desconto, 37.98)
  assert.equal(p.cupom, 'DEZ')
})

test('pedido com flor que saiu do catálogo ou CEP fora da área é recusado', () => {
  assert.throws(() => montarPedido(encomenda({ itens: [{ produto: 'sumiu', tamanho: 'foto', quantidade: 1 }] }), null), Recusa)
  loja.entrega.zonas = [{ nome: 'Sul', de: '04000000', ate: '04999999', taxa: 20 }]
  assert.throws(() => montarPedido(encomenda(), null), /não entregamos/)
  assert.equal(montarPedido(encomenda({ retirada: true }), null).conta.entrega, 0)
  loja.entrega.zonas = []
})

test('retirada pula a etapa da rua, e pedido fechado não tem próxima', () => {
  assert.equal(proximaSituacao({ situacao: 'pronto', retirada: true }), 'entregue')
  assert.equal(proximaSituacao({ situacao: 'pronto', retirada: false }), 'entregando')
  assert.equal(proximaSituacao({ situacao: 'entregue', retirada: false }), null)
  assert.equal(proximaSituacao({ situacao: 'cancelado', retirada: false }), null)
})

test('números contam venda confirmada, no dia da loja e não no de Londres', () => {
  const novo = montarPedido(encomenda(), null, 'site', new Date('2026-06-11T01:30:00Z'))
  const feito = mudarSituacao(novo, 'confirmado', 'Ana')
  const cancelado = mudarSituacao(novo, 'cancelado', 'Ana')
  const r = relatorio([novo, feito, cancelado], '2026-06-10', '2026-06-11')
  assert.equal(r.quantidade, 1)
  assert.equal(r.total, 204.9)
  assert.equal(r.aReceber, 204.9)
  assert.equal(r.cancelados, 1)
  assert.deepEqual(r.porDia, [{ dia: '2026-06-10', valor: 204.9 }, { dia: '2026-06-11', valor: 0 }])
  assert.deepEqual(r.entregas, [{ nome: 'Centro', total: 1 }])
})

test('cliente junta pelo telefone, e cancelado não conta', () => {
  const a = mudarSituacao(montarPedido(encomenda(), null), 'entregue', '')
  const b = mudarSituacao(montarPedido(encomenda({ comprador: { nome: 'João S.', telefone: '11988887777' } }), null), 'cancelado', '')
  const lista = clientesDe([a, b], [{ telefone: '5511988887777', nome: 'João Silva', anotacao: 'gosta de lírio', datas: [] }])
  assert.equal(lista.length, 1)
  assert.deepEqual([lista[0]!.nome, lista[0]!.pedidos, lista[0]!.gasto], ['João Silva', 1, a.conta.total])
  assert.equal(zapDe('11 98888-7777'), '5511988887777')
})

test('data chegando atravessa a virada do ano', () => {
  const ficha: Ficha = { telefone: '5511988887777', nome: 'Rui', anotacao: '', datas: [{ nome: 'Casamento', dia: '01-02' }, { nome: 'Longe', dia: '06-01' }] }
  assert.deepEqual(datasChegando([ficha], '2026-12-28').map((d) => d.data), ['2027-01-02'])
})

test('porteiro barra o que não presta e descarta campo estranho', () => {
  const { produtos: flores, loja: l } = retrato()
  assert.throws(() => validarSecao('produtos', [{ ...flores[0], preco: -1 }]), /Flor 1, preço/)
  assert.throws(() => validarSecao('produtos', [flores[0], flores[0]]), /duas vezes/)
  assert.throws(() => validarSecao('produtos', []), Recusa)
  assert.throws(() => validarSecao('produtos', [{ ...flores[0], foto: { grande: 'javascript:alert(1)', pequena: '/foto/x', recortada: true } }]), /foto/)
  assert.throws(() => validarSecao('loja', { ...l, google: { nota: 5, total: 1, link: 'javascript:alert(1)' } }), /https/)
  assert.throws(() => validarSecao('loja', { ...l, horarios: [...l.horarios.slice(0, 6), { abre: 18, fecha: 8, corte: 9 }] }), /abrir antes/)
  assert.throws(() => validarSecao('cupons', [{ ...dez, valor: 150 }]), /100%/)
  assert.throws(() => validarEncomenda({ ...encomenda(), itens: [] }), Recusa)
  assert.throws(() => validarEncomenda({ ...encomenda(), id: "1' or 1=1" }), Recusa)
  assert.throws(() => validarFicha({ telefone: '123', nome: 'A', anotacao: '', datas: [] }), /DDD/)
  assert.equal('veneno' in validarSecao('loja', { ...l, veneno: 1 }), false)
  assert.equal('preco' in validarEncomenda({ ...encomenda(), preco: 1 }), false)
})

test('todo conteúdo de fábrica e todo pedido de exemplo passam no porteiro', () => {
  for (const [secao, valor] of Object.entries(original)) assert.deepEqual(validarSecao(secao as 'loja', valor), valor)
  const { pedidos, fichas } = pedidosDeExemplo(new Date('2026-12-25T15:00:00Z'))
  assert.ok(pedidos.length > 60)
  for (const p of pedidos) assert.deepEqual(validarPedido(p), p)
  for (const f of fichas) validarFicha(f)
  assert.equal(new Set(pedidos.map((p) => p.id)).size, pedidos.length)
})

test('conteúdo novo troca o miolo, esconde a oculta do público e não deixa categoria órfã', () => {
  const c = retrato()
  c.produtos[0]!.situacao = 'oculta'
  c.produtos[1]!.tipos = ['nao-existe']
  c.cupons = [dez]
  const publico = soPublico(c)
  assert.equal('cupons' in publico || 'mensagens' in publico, false)
  aplicarConteudo(publico)
  assert.equal(produtos.length, original.produtos.length - 1)
  assert.deepEqual(produtos[0]!.tipos, [original.tipos[0]!.id])
  aplicarConteudo(original)
  assert.equal(produtos.length, original.produtos.length)
})

test('dinheiro digitado de qualquer jeito vira o mesmo número', () => {
  for (const [texto, valor] of [['1.234,50', 1234.5], ['1234.5', 1234.5], ['R$ 1.234', 1234], ['189,9', 189.9], ['15', 15], ['', 0], ['1.234.567,89', 1234567.89]] as const) assert.equal(lerDinheiro(texto), valor, texto)
})

test('id nasce do nome sem repetir, e planilha não vira fórmula', () => {
  assert.equal(novoId('Buquê de Ação!', []), 'buque-de-acao')
  assert.equal(novoId('Rosas', ['rosas', 'rosas-2']), 'rosas-3')
  assert.equal(novoId('🌹', []), 'item')
  assert.ok(planilha(['a'], [['=1+1']]).includes(`"'=1+1"`))
  assert.ok(planilha(['a'], [[12.5]]).includes('12,50'))
})

// RNCWEB
