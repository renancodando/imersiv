import { randomBytes } from 'node:crypto'
import { aplicarConteudo, original, secoes, soPublico, type Conteudo, type Secao } from '../dados/conteudo.ts'
import { loja } from '../dados/loja.ts'
import { produtos } from '../dados/produtos.ts'
import { clientesDe, montarPedido, Recusa, zapDe, type Ficha, type Pedido } from '../nucleo/pedidos.ts'
import { validarEncomenda, validarFicha, validarPedido, validarSecao } from '../nucleo/validar.ts'
import { cabecaInicial, paginaInicial } from '../paginas/inicio.ts'
import { cabecaAusente, cabecaProduto, paginaAusente, paginaProduto } from '../paginas/produto.ts'
import { cifrar, conferirSenhaNova, cookieVazio, dentroDoLimite, entrar, quemE, sair, trocarSenha, type Usuario } from './acesso.ts'
import { consultar } from './banco.ts'

const json = (corpo: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra } })
const feito = () => json({ certo: true })

class Barrado extends Error {
  status: number
  constructor(status: number, motivo: string) {
    super(motivo)
    this.status = status
  }
}

async function corpo(req: Request, limite = 600_000): Promise<Record<string, unknown>> {
  const texto = await req.text()
  if (texto.length > limite) throw new Barrado(413, 'Isso ficou grande demais para salvar.')
  try {
    const valor = JSON.parse(texto)
    if (valor && typeof valor === 'object') return valor
  } catch {
    // cai na recusa abaixo
  }
  throw new Barrado(400, 'O pedido chegou quebrado. Recarregue a página.')
}

async function carregar() {
  const linhas = await consultar<{ secao: Secao; valor: never; versao: number }>('select secao, valor, versao from conteudo')
  const conteudo: Partial<Conteudo> = Object.fromEntries(linhas.map((l) => [l.secao, l.valor]))
  const versoes: Partial<Record<Secao, number>> = Object.fromEntries(linhas.map((l) => [l.secao, l.versao]))
  return { conteudo: { ...original, ...conteudo } as Conteudo, versoes }
}

// ---------- páginas da loja ----------
const semCache = { 'cache-control': 'public, max-age=0, must-revalidate' }
// a Vercel segura a página por 10 segundos e renova por trás. Mudou preço no painel, em até um minuto está no ar
const cacheCurto = { ...semCache, 'cdn-cache-control': 'max-age=10, stale-while-revalidate=50, stale-if-error=86400' }

async function pagina(caminho: string, molde: string) {
  const { conteudo } = await carregar()
  // daqui até o fim não tem await: o conteúdo é compartilhado e ninguém pode entrar no meio
  const publico = soPublico(conteudo)
  aplicarConteudo(publico)
  const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (!loja.site && dominio) loja.site = `https://${dominio}`

  if (caminho === '/robots.txt') return new Response(`User-agent: *\n${loja.demonstracao ? 'Disallow: /' : `Disallow: /painel\nDisallow: /api/\n${loja.site ? `Sitemap: ${loja.site}/sitemap.xml` : ''}`}\n`, { headers: cacheCurto })
  if (caminho === '/sitemap.xml') {
    const enderecos = loja.site && !loja.demonstracao ? ['', ...produtos.map((p) => `flores/${p.id}`)] : []
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${enderecos.map((c) => `<url><loc>${loja.site}/${c}</loc></url>`).join('')}</urlset>`, { headers: { ...cacheCurto, 'content-type': 'application/xml; charset=utf-8' } })
  }
  const inicial = caminho === '/' || caminho === '/index.html'
  const flor = produtos.find((p) => caminho === `/flores/${p.id}`)
  const [cabeca, miolo] = inicial ? [cabecaInicial(loja), paginaInicial(loja)]
    : flor ? [cabecaProduto(loja, flor), paginaProduto(loja, flor)] : [cabecaAusente(loja), paginaAusente(loja)]
  const dados = `<script type="application/json" id="dados-da-loja">${JSON.stringify({ ...publico, loja }).replace(/</g, '\\u003c')}</script>`
  const html = molde.replace('<!--cabeca-->', () => cabeca).replace('<!--pagina-->', () => miolo).replace('</body>', () => `${dados}</body>`)
  return new Response(html, { status: inicial || flor ? 200 : 404, headers: { ...cacheCurto, 'content-type': 'text/html; charset=utf-8' } })
}

// ---------- fotos ----------
function tipoDaFoto(b: Uint8Array) {
  const letras = Buffer.from(b.subarray(0, 12)).toString('latin1')
  if (letras.startsWith('RIFF') && letras.endsWith('WEBP')) return 'image/webp'
  if (letras.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (letras.startsWith('\x89PNG')) return 'image/png'
  throw new Recusa('Esse arquivo não é uma foto que o site aceite.')
}

async function receberFoto(req: Request) {
  const partes = await req.formData().catch(() => null)
  const arquivos = await Promise.all(['grande', 'pequena'].map(async (nome) => {
    const arquivo = partes?.get(nome)
    if (!(arquivo instanceof Blob) || arquivo.size > 3_000_000) throw new Recusa('A foto não chegou inteira. Tente outra menor.')
    return new Uint8Array(await arquivo.arrayBuffer())
  }))
  const tipo = tipoDaFoto(arquivos[0]!)
  if (tipoDaFoto(arquivos[1]!) !== tipo) throw new Recusa('A foto não chegou inteira. Tente de novo.')
  const id = randomBytes(8).toString('hex')
  await consultar('insert into fotos (id, tipo, grande, pequena) values ($1, $2, $3, $4)', [id, tipo, ...arquivos.map((a) => Buffer.from(a))])
  return json({ grande: `/foto/${id}`, pequena: `/foto/${id}-p` })
}

async function mostrarFoto(nome: string) {
  const [, id, pequena] = /^([0-9a-f]{16})(-p)?$/.exec(nome) ?? []
  const [foto] = id ? await consultar<{ tipo: string; bytes: Uint8Array }>(`select tipo, ${pequena ? 'pequena' : 'grande'} as bytes from fotos where id = $1`, [id]) : []
  if (!foto) return new Response('Foto não encontrada', { status: 404 })
  return new Response(new Uint8Array(foto.bytes), { headers: { 'content-type': foto.tipo, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } })
}

// ---------- pedidos ----------
const telefoneDe = (p: Pedido) => zapDe(p.comprador.telefone)

async function receberDoSite(req: Request, ip: string) {
  if (!(await dentroDoLimite(`pedir:${ip}`, 15, 10))) throw new Barrado(429, 'Muitos pedidos seguidos. Espere um pouco.')
  const encomenda = validarEncomenda(await corpo(req, 20_000))
  const { conteudo } = await carregar()
  aplicarConteudo(soPublico(conteudo))
  const pedido = { ...montarPedido(encomenda, conteudo.cupons.find((c) => c.codigo === encomenda.cupom) ?? null), versao: 1 }
  // o navegador reenvia quando a rede cai. O mesmo id chega duas vezes e entra uma
  await inserir(pedido)
  return json({ codigo: pedido.codigo }, 201)
}

const inserir = (p: Pedido) => consultar<{ dados: Pedido }>(
  `insert into pedidos (id, codigo, criado_em, data, situacao, telefone, versao, dados) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing returning dados`,
  [p.id, p.codigo, p.criadoEm, p.data, p.situacao, telefoneDe(p), p.versao, JSON.stringify(p)])

async function guardarPedido(valor: unknown, id: string) {
  const pedido = validarPedido(valor)
  if (pedido.id !== id) throw new Recusa('Pedido trocado. Recarregue a página.')
  const novo = { ...pedido, versao: pedido.versao + 1 }
  const [linha] = pedido.versao === 0 ? await inserir(novo) : await consultar<{ dados: Pedido }>(
    `update pedidos set data = $3, situacao = $4, telefone = $5, versao = $6, dados = $7 where id = $1 and versao = $2 returning dados`,
    [id, pedido.versao, novo.data, novo.situacao, telefoneDe(novo), novo.versao, JSON.stringify(novo)])
  if (!linha) throw new Barrado(409, 'Alguém mexeu nesse pedido agora há pouco. Atualizei a tela, confira e tente de novo.')
  return json(linha.dados)
}

async function listarPedidos(busca: URLSearchParams) {
  const termo = (busca.get('busca') ?? '').trim().slice(0, 60)
  const dia = (nome: string) => (/^\d{4}-\d\d-\d\d$/.test(busca.get(nome) ?? '') ? busca.get(nome) : null)
  const linhas = await consultar<{ dados: Pedido }>(
    `select dados from pedidos where
       ($1::boolean and (situacao not in ('entregue', 'cancelado') or data = $2::date))
       or (not $1::boolean and ($2::date is null or data >= $2::date) and ($3::date is null or data <= $3::date)
         and ($4 = '' or codigo ilike '%' || $4 || '%' or dados->'comprador'->>'nome' ilike '%' || $4 || '%' or dados->'recebedor'->>'nome' ilike '%' || $4 || '%' or ($5 <> '' and telefone like '%' || $5 || '%')))
     order by criado_em desc limit 2000`,
    [busca.has('aberto'), dia('de'), dia('ate'), termo.replace(/[%_\\]/g, '\\$&'), termo.replace(/\D/g, '')])
  return json(linhas.map((l) => l.dados))
}

const pedidosDe = async (meses: number) => (await consultar<{ dados: Pedido }>('select dados from pedidos where criado_em > now() - make_interval(months => $1) order by criado_em desc', [meses])).map((l) => l.dados)

// ---------- conteúdo ----------
const daEquipe: Secao[] = ['produtos', 'tipos', 'ocasioes', 'tamanhos', 'extras']

async function salvarSecao(secao: string, req: Request, eu: Usuario) {
  if (!secoes.includes(secao as Secao)) throw new Barrado(404, 'Essa parte não existe.')
  if (eu.papel !== 'gerente' && !daEquipe.includes(secao as Secao)) throw new Barrado(403, 'Só a gerência muda isso.')
  const { valor, versao } = await corpo(req, 2_000_000)
  const limpo = JSON.stringify(validarSecao(secao as Secao, valor))
  const [linha] = await consultar<{ versao: number }>(
    `with antigo as (insert into mudancas (secao, valor, quem, em) select secao, valor, quem, em from conteudo where secao = $1 and versao = $4)
     insert into conteudo as c (secao, valor, versao, quem) select $1, $2::jsonb, 1, $3 where $4 = 0 or exists (select 1 from conteudo where secao = $1)
     on conflict (secao) do update set valor = excluded.valor, versao = c.versao + 1, quem = excluded.quem, em = now() where c.versao = $4
     returning versao`, [secao, limpo, eu.nome, Number(versao) || 0])
  if (!linha) throw new Barrado(409, 'Outra pessoa salvou essa parte antes. Recarregue para ver como ficou.')
  await consultar(`delete from mudancas where secao = $1 and id not in (select id from mudancas where secao = $1 order by em desc limit 20)`, [secao])
  return json({ versao: linha.versao })
}

// ---------- equipe ----------
async function guardarPessoa(id: string | undefined, req: Request) {
  const { nome, usuario, papel, senha } = await corpo(req, 5_000)
  const n = typeof nome === 'string' ? nome.trim().slice(0, 60) : ''
  const u = typeof usuario === 'string' ? usuario.trim().toLowerCase() : ''
  if (!n) throw new Recusa('Falta o nome da pessoa.')
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Recusa('O usuário tem de 3 a 30 letras ou números, sem espaço nem acento.')
  if (papel !== 'gerente' && papel !== 'equipe') throw new Recusa('Escolha o acesso da pessoa.')
  if (!id || senha) conferirSenhaNova(senha)
  const [igual] = await consultar<{ id: string }>('select id from pessoas where usuario = $1', [u])
  if (igual && igual.id !== id) throw new Recusa('Já existe alguém com esse usuário.')
  if (!id) await consultar('insert into pessoas (usuario, nome, papel, senha) values ($1, $2, $3, $4)', [u, n, papel, await cifrar(senha as string)])
  else {
    if (papel === 'equipe') await sobraGerente(id)
    await consultar('update pessoas set usuario = $2, nome = $3, papel = $4 where id = $1', [id, u, n, papel])
    if (senha) {
      await consultar('update pessoas set senha = $2 where id = $1', [id, await cifrar(senha as string)])
      await consultar('delete from sessoes where pessoa = $1', [id])
    }
  }
  return feito()
}

async function sobraGerente(id: string) {
  const [outro] = await consultar(`select 1 from pessoas where papel = 'gerente' and id <> $1 limit 1`, [id])
  if (!outro) throw new Recusa('A loja precisa de pelo menos uma pessoa na gerência.')
}

// ---------- entrada ----------
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

async function api(req: Request, url: URL, ip: string): Promise<Response> {
  const [, , recurso = '', alvo] = url.pathname.split('/')
  const rota = `${req.method} ${recurso}`
  if (req.method !== 'GET') {
    const origem = req.headers.get('origin')
    // formulário plantado em outro site não manda nada aqui, nem com a pessoa logada
    if (!origem || !URL.canParse(origem) || new URL(origem).host !== (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))) throw new Barrado(403, 'Pedido de origem desconhecida.')
  }

  switch (rota) {
    case 'POST pedir': return receberDoSite(req, ip)
    case 'GET cupom': {
      if (!(await dentroDoLimite(`cupom:${ip}`, 30, 10))) throw new Barrado(429, 'Muitas tentativas. Espere um pouco.')
      const cupom = (await carregar()).conteudo.cupons.find((c) => c.codigo === url.searchParams.get('codigo') && c.ativo)
      return cupom ? json(cupom) : json({ erro: 'Cupom não encontrado.' }, 404)
    }
    case 'POST entrar': {
      const { usuario, senha } = await corpo(req, 2_000)
      const { eu, cookie } = await entrar(String(usuario ?? '').trim().toLowerCase().slice(0, 30), String(senha ?? '').slice(0, 200), ip)
      return json(eu, 200, { 'set-cookie': cookie })
    }
  }

  const eu = await quemE(req)
  if (!eu) throw new Barrado(401, 'Entre de novo para continuar.')
  const soGerente = () => {
    if (eu.papel !== 'gerente') throw new Barrado(403, 'Só a gerência acessa isso.')
  }
  const id = () => {
    if (!alvo || !uuid.test(alvo)) throw new Barrado(404, 'Não encontrei esse registro.')
    return alvo
  }

  switch (rota) {
    case 'GET eu': return json(eu)
    case 'POST sair': return await sair(req), json({ certo: true }, 200, { 'set-cookie': cookieVazio })
    case 'PUT senha': {
      const { antiga, nova } = await corpo(req, 2_000)
      await trocarSenha(eu, String(antiga ?? ''), nova as string, req)
      return feito()
    }
    case 'GET conteudo': return json(await carregar())
    case 'PUT conteudo': return salvarSecao(alvo ?? '', req, eu)
    case 'GET mudancas': return soGerente(), json(await consultar('select id, secao, valor, quem, em from mudancas order by em desc limit 60'))
    case 'POST fotos': return receberFoto(req)
    case 'GET pedidos': return listarPedidos(url.searchParams)
    case 'PUT pedidos': return guardarPedido(await corpo(req, 60_000), id())
    case 'DELETE pedidos': return soGerente(), await consultar('delete from pedidos where id = $1', [id()]), feito()
    case 'GET relatorio': return soGerente(), json(await pedidosDe(13))
    case 'GET clientes': return json(clientesDe(await pedidosDe(36), (await consultar<{ dados: Ficha }>('select dados from fichas')).map((l) => l.dados)))
    case 'PUT clientes': {
      const ficha = validarFicha(await corpo(req, 10_000))
      await consultar('insert into fichas values ($1, $2) on conflict (telefone) do update set dados = excluded.dados', [ficha.telefone, JSON.stringify(ficha)])
      return feito()
    }
    case 'DELETE clientes': {
      soGerente()
      const telefone = (alvo ?? '').replace(/\D/g, '')
      if (telefone.length < 10) throw new Barrado(404, 'Não encontrei esse cliente.')
      await consultar('delete from fichas where telefone = $1', [telefone])
      // a venda continua nos números, a pessoa some. É o que a LGPD pede
      const vazio = { comprador: { nome: 'Cliente apagado', telefone: '' }, recebedor: { nome: '', telefone: '' }, endereco: { cep: '', rua: '', numero: '', complemento: '' }, recado: '', anotacao: '' }
      await consultar(`update pedidos set telefone = '', versao = versao + 1, dados = dados || $2::jsonb || jsonb_build_object('versao', versao + 1) where telefone = $1`, [telefone, JSON.stringify(vazio)])
      return feito()
    }
    case 'GET equipe': return soGerente(), json(await consultar('select id, usuario, nome, papel from pessoas order by criado_em'))
    case 'POST equipe': return soGerente(), guardarPessoa(undefined, req)
    case 'PUT equipe': return soGerente(), guardarPessoa(id(), req)
    case 'DELETE equipe': return soGerente(), await sobraGerente(id()), await consultar('delete from pessoas where id = $1', [id()]), feito()
    case 'GET copia': {
      soGerente()
      const { conteudo } = await carregar()
      const [pedidos, fichas] = await Promise.all([consultar<{ dados: Pedido }>('select dados from pedidos order by criado_em'), consultar<{ dados: Ficha }>('select dados from fichas')])
      return json({ conteudo, pedidos: pedidos.map((l) => l.dados), fichas: fichas.map((l) => l.dados) })
    }
  }
  throw new Barrado(404, 'Esse endereço não existe.')
}

export async function atender(req: Request, ip: string, molde: string): Promise<Response> {
  const url = new URL(req.url)
  const ehApi = url.pathname.startsWith('/api/')
  try {
    if (ehApi) return await api(req, url, ip)
    if (url.pathname.startsWith('/foto/')) return await mostrarFoto(url.pathname.slice(6))
    return await pagina(url.pathname.replace(/(.)\/$/, '$1'), molde)
  } catch (erro) {
    if (erro instanceof Recusa) return json({ erro: erro.message }, 422)
    if (erro instanceof Barrado) return json({ erro: erro.message }, erro.status)
    console.error(erro)
    if (ehApi) return json({ erro: 'Deu erro do nosso lado. Tente de novo em instantes.' }, 500)
    return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Voltamos já</title><body style="font:1.2rem/1.5 system-ui;margin:15vh auto;max-width:30rem;padding:0 1.5rem"><h1>Voltamos já</h1><p>A loja está sem conexão agora. Tente de novo em um minuto.</p>', { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'retry-after': '60' } })
  }
}

// RNCWEB
