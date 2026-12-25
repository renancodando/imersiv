import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import type { Pedido } from '../src/nucleo/pedidos.ts'
import type { Conteudo } from '../src/dados/conteudo.ts'
import { usarBanco } from '../src/servidor/banco.ts'
import { atender } from '../src/servidor/rotas.ts'
import { encomenda } from './apoio.ts'

process.env.PAINEL_SENHA = 'flor-de-laranjeira'
delete process.env.VERCEL_PROJECT_PRODUCTION_URL
let fechar = async () => {}

// com BANCO_DE_TESTE roda num Postgres de verdade. Sem ele, num Postgres que cabe na memória
before(async () => {
  if (process.env.BANCO_DE_TESTE) {
    process.env.DATABASE_URL = process.env.BANCO_DE_TESTE
    return
  }
  const { PGlite } = await import('@electric-sql/pglite')
  const banco = new PGlite()
  usarBanco({ consultar: async <T>(sql: string, valores?: unknown[]) => (await banco.query<T>(sql, valores)).rows, executar: (sql) => banco.exec(sql) })
  fechar = () => banco.close()
})
after(async () => {
  await fechar()
  if (process.env.BANCO_DE_TESTE) setTimeout(() => process.exit(), 100)
})

const molde = '<html><head><!--cabeca--></head><body><div id="site"><!--pagina--></div></body></html>'
let cookie = ''
async function pedir(metodo: string, caminho: string, corpo?: unknown, { origem = 'https://loja.teste', ip = '1.1.1.1', com = cookie } = {}) {
  const formulario = corpo instanceof FormData
  const r = await atender(new Request(`https://loja.teste${caminho}`, {
    method: metodo, body: corpo === undefined ? null : formulario ? corpo : JSON.stringify(corpo),
    headers: { host: 'loja.teste', ...(metodo !== 'GET' && origem && { origin: origem }), ...(com && { cookie: com }) },
  }), ip, molde)
  const texto = await r.clone().text()
  let valor: unknown = texto
  try {
    valor = JSON.parse(texto)
  } catch {
    // página, não dado
  }
  return { status: r.status, cabecalhos: r.headers, texto, valor: valor as never }
}
const entrar = async (usuario: string, senha: string, ip = '1.1.1.1') => {
  const r = await pedir('POST', '/api/entrar', { usuario, senha }, { ip, com: '' })
  return { ...r, com: r.cabecalhos.get('set-cookie')?.split(';')[0] ?? '' }
}

test('sem entrar ninguém lê nem escreve', async () => {
  for (const [m, c] of [['GET', 'pedidos'], ['GET', 'conteudo'], ['PUT', 'conteudo/loja'], ['GET', 'clientes'], ['GET', 'equipe'], ['GET', 'copia'], ['POST', 'fotos'], ['GET', 'relatorio']] as const) {
    assert.equal((await pedir(m, `/api/${c}`, m === 'GET' ? undefined : {})).status, 401, c)
  }
})

test('entra com a senha inicial, erra com outra e recebe cookie trancado', async () => {
  assert.equal((await entrar('loja', 'errada-mesmo')).status, 422)
  assert.equal((await entrar('ninguem', 'flor-de-laranjeira')).status, 422)
  const r = await entrar('loja', 'flor-de-laranjeira')
  assert.equal(r.status, 200)
  assert.match(r.cabecalhos.get('set-cookie')!, /^__Host-painel=[\w-]{43}; Path=\/; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict$/)
  cookie = r.com
  assert.equal((await pedir('GET', '/api/eu')).status, 200)
})

test('formulário de outro site é barrado mesmo com a pessoa logada', async () => {
  assert.equal((await pedir('POST', '/api/sair', {}, { origem: 'https://golpe.teste' })).status, 403)
  assert.equal((await pedir('POST', '/api/sair', {}, { origem: '' })).status, 403)
  assert.equal((await pedir('POST', '/api/pedir', encomenda(), { origem: 'null' })).status, 403)
})

test('força bruta trava depois de dez tentativas', async () => {
  for (let i = 0; i < 10; i++) await entrar('loja', `chute-${i}`, '6.6.6.6')
  const r = await entrar('loja', 'flor-de-laranjeira', '6.6.6.6')
  assert.match(r.texto, /Muitas tentativas/)
  assert.equal((await entrar('loja', 'flor-de-laranjeira', '7.7.7.7')).status, 200)
})

test('pedido do site entra uma vez só, com preço da loja, e anda com versão', async () => {
  const e = encomenda({ recado: '<script>alert(1)</script>' })
  const mandado = { ...e, itens: [{ ...e.itens[0], preco: 0.01 }] }
  assert.equal((await pedir('POST', '/api/pedir', mandado, { com: '' })).status, 201)
  assert.equal((await pedir('POST', '/api/pedir', mandado, { com: '' })).status, 201)
  const abertos: Pedido[] = (await pedir('GET', '/api/pedidos?aberto=1')).valor
  assert.equal(abertos.length, 1)
  const p = abertos[0]!
  assert.equal(p.conta.total, 204.9)
  assert.equal(p.versao, 1)
  const andou = await pedir('PUT', `/api/pedidos/${p.id}`, { ...p, situacao: 'confirmado' })
  assert.equal((andou.valor as Pedido).versao, 2)
  assert.equal((await pedir('PUT', `/api/pedidos/${p.id}`, { ...p, situacao: 'cancelado' })).status, 409)
  assert.equal(((await pedir('GET', '/api/pedidos?busca=jo%C3%A3o')).valor as Pedido[]).length, 1)
  assert.equal(((await pedir('GET', '/api/pedidos?busca=8888-7777')).valor as Pedido[]).length, 1)
  assert.equal(((await pedir('GET', '/api/pedidos?busca=%25')).valor as Pedido[]).length, 0)
  assert.equal(((await pedir('GET', '/api/pedidos?de=2026-06-10&ate=2026-06-10')).valor as Pedido[]).length, 1)
  assert.equal(((await pedir('GET', '/api/pedidos?de=2026-06-11')).valor as Pedido[]).length, 0)
})

test('avalanche de pedidos do mesmo lugar é segurada', async () => {
  const respostas = []
  for (let i = 0; i < 17; i++) respostas.push((await pedir('POST', '/api/pedir', { lixo: i }, { ip: '9.9.9.9', com: '' })).status)
  assert.deepEqual([...new Set(respostas)], [422, 429])
})

test('mudança no painel sai no site, com histórico e sem atropelar quem salvou antes', async () => {
  const { conteudo }: { conteudo: Conteudo } = (await pedir('GET', '/api/conteudo')).valor
  const flores = structuredClone(conteudo.produtos)
  flores[0]!.nome = 'Rosas <b>da casa</b>'
  flores[1]!.situacao = 'oculta'
  flores[2]!.situacao = 'esgotada'
  assert.deepEqual((await pedir('PUT', '/api/conteudo/produtos', { valor: flores, versao: 0 })).valor, { versao: 1 })
  assert.equal((await pedir('PUT', '/api/conteudo/produtos', { valor: conteudo.produtos, versao: 0 })).status, 409)
  const inicio = await pedir('GET', '/')
  assert.equal(inicio.status, 200)
  assert.ok(inicio.texto.includes('Rosas &lt;b&gt;da casa&lt;/b&gt;'))
  assert.equal(inicio.texto.includes('Rosas <b>da casa</b>'), false)
  assert.equal(inicio.texto.includes(`/flores/${flores[1]!.id}"`), false)
  assert.ok(inicio.texto.includes('Esgotada hoje'))
  assert.equal((await pedir('GET', `/flores/${flores[1]!.id}`)).status, 404)
  assert.equal((await pedir('GET', `/flores/${flores[0]!.id}`)).status, 200)
  assert.equal((await pedir('PUT', '/api/conteudo/produtos', { valor: conteudo.produtos, versao: 1 })).status, 200)
  const mudancas: { secao: string; valor: { nome: string }[] }[] = (await pedir('GET', '/api/mudancas')).valor
  assert.equal(mudancas[0]!.valor[0]!.nome, 'Rosas <b>da casa</b>')
  assert.equal((await pedir('PUT', '/api/conteudo/senhas', { valor: [], versao: 0 })).status, 404)
})

test('cupom vale na conta e não vaza na página', async () => {
  const cupons = [{ codigo: 'SEGREDO10', tipo: 'porcento', valor: 10, minimo: 0, ate: '', ativo: true }]
  assert.equal((await pedir('PUT', '/api/conteudo/cupons', { valor: cupons, versao: 0 })).status, 200)
  assert.equal((await pedir('GET', '/')).texto.includes('SEGREDO10'), false)
  assert.equal((await pedir('GET', '/api/cupom?codigo=SEGREDO10', undefined, { com: '' })).status, 200)
  assert.equal((await pedir('GET', '/api/cupom?codigo=OUTRO', undefined, { com: '' })).status, 404)
  const e = encomenda({ cupom: 'SEGREDO10' })
  await pedir('POST', '/api/pedir', e, { com: '' })
  const p = ((await pedir('GET', '/api/pedidos?aberto=1')).valor as Pedido[]).find((x) => x.id === e.id)!
  assert.equal(p.conta.desconto, 18.99)
})

test('equipe trabalha mas não vê dinheiro nem mexe em ajustes', async () => {
  assert.equal((await pedir('POST', '/api/equipe', { nome: 'Bia', usuario: 'bia', papel: 'equipe', senha: '1234' })).status, 422)
  assert.equal((await pedir('POST', '/api/equipe', { nome: 'Bia', usuario: 'bia', papel: 'equipe', senha: 'margarida-9' })).status, 200)
  const { com } = await entrar('bia', 'margarida-9', '2.2.2.2')
  for (const [m, c, ok] of [['GET', 'pedidos', 200], ['GET', 'clientes', 200], ['GET', 'relatorio', 403], ['GET', 'equipe', 403], ['GET', 'copia', 403], ['GET', 'mudancas', 403], ['PUT', 'conteudo/loja', 403], ['PUT', 'conteudo/cupons', 403], ['DELETE', 'clientes/5511988887777', 403], ['DELETE', `pedidos/${crypto.randomUUID()}`, 403]] as const) {
    assert.equal((await pedir(m, `/api/${c}`, m === 'PUT' ? {} : undefined, { com })).status, ok, `${m} ${c}`)
  }
  assert.equal((await pedir('PUT', '/api/senha', { antiga: 'errada', nova: 'girassol-10' }, { com })).status, 422)
  assert.equal((await pedir('PUT', '/api/senha', { antiga: 'margarida-9', nova: 'girassol-10' }, { com })).status, 200)
  assert.equal((await entrar('bia', 'margarida-9', '2.2.2.2')).status, 422)
  assert.equal((await entrar('bia', 'girassol-10', '2.2.2.2')).status, 200)
  const pessoas: { id: string; usuario: string }[] = (await pedir('GET', '/api/equipe')).valor
  assert.equal(JSON.stringify(pessoas).includes('senha'), false)
  const id = (u: string) => pessoas.find((p) => p.usuario === u)!.id
  assert.match((await pedir('DELETE', `/api/equipe/${id('loja')}`)).texto, /pelo menos uma pessoa/)
  assert.equal((await pedir('DELETE', `/api/equipe/${id('bia')}`)).status, 200)
  assert.equal((await pedir('GET', '/api/eu', undefined, { com })).status, 401)
})

test('foto: aceita imagem, recusa disfarce', async () => {
  const webp = new Uint8Array([...Buffer.from('RIFF\0\0\0\0WEBPVP8 '), 1, 2, 3])
  const envio = (bytes: Uint8Array<ArrayBuffer>) => {
    const f = new FormData()
    f.set('grande', new Blob([bytes]))
    f.set('pequena', new Blob([bytes]))
    return f
  }
  const certa = await pedir('POST', '/api/fotos', envio(webp))
  assert.equal(certa.status, 200)
  const { grande, pequena } = certa.valor as { grande: string; pequena: string }
  for (const c of [grande, pequena]) {
    const r = await pedir('GET', c, undefined, { com: '' })
    assert.deepEqual([r.status, r.cabecalhos.get('content-type'), r.cabecalhos.get('x-content-type-options')], [200, 'image/webp', 'nosniff'])
  }
  assert.equal((await pedir('POST', '/api/fotos', envio(new Uint8Array(Buffer.from('<svg onload=alert(1)>'))))).status, 422)
  assert.equal((await pedir('GET', '/foto/nada')).status, 404)
})

test('cliente apagado some dos pedidos, e a venda fica', async () => {
  assert.equal((await pedir('PUT', '/api/clientes', { telefone: '5511988887777', nome: 'João', anotacao: 'portão azul', datas: [{ nome: 'Aniversário', dia: '03-10' }] })).status, 200)
  const antes: Pedido[] = (await pedir('GET', '/api/relatorio')).valor
  assert.equal((await pedir('DELETE', '/api/clientes/5511988887777')).status, 200)
  const depois = await pedir('GET', '/api/relatorio')
  assert.equal((depois.valor as Pedido[]).length, antes.length)
  assert.equal(/João|98888|Rua A|portão azul/.test(depois.texto), false)
  assert.equal(((await pedir('GET', '/api/clientes')).valor as unknown[]).length, 0)
  // o pedido continua editável depois disso
  const p = (depois.valor as Pedido[])[0]!
  assert.equal((await pedir('PUT', `/api/pedidos/${p.id}`, { ...p, pago: true })).status, 200)
})

test('robots e página que não existe', async () => {
  assert.match((await pedir('GET', '/robots.txt')).texto, /Disallow: \/$/m)
  assert.equal((await pedir('GET', '/flores/inventada')).status, 404)
  assert.equal((await pedir('GET', '/api/inventada')).status, 404)
})

test('trocar PAINEL_SENHA redefine a chave da loja e derruba quem estava dentro', async () => {
  process.env.PAINEL_SENHA = 'outra-senha-boa'
  assert.equal((await entrar('loja', 'outra-senha-boa', '3.3.3.3')).status, 200)
  assert.equal((await pedir('GET', '/api/eu')).status, 401)
})

test('sair mata a sessão no servidor, não só no navegador', async () => {
  const { com } = await entrar('loja', 'outra-senha-boa', '4.4.4.4')
  assert.equal((await pedir('POST', '/api/sair', {}, { com })).status, 200)
  assert.equal((await pedir('GET', '/api/eu', undefined, { com })).status, 401)
})

// RNCWEB
