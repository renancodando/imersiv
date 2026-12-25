import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { Recusa } from '../nucleo/pedidos.ts'
import { consultar } from './banco.ts'

export type Papel = 'gerente' | 'equipe'

export interface Usuario {
  id: string
  usuario: string
  nome: string
  papel: Papel
}

const moer = promisify(scrypt) as (senha: string, sal: string, tamanho: number) => Promise<Buffer>
const resumo = (texto: string) => createHash('sha256').update(texto).digest('hex')

export async function cifrar(senha: string) {
  const sal = randomBytes(16).toString('hex')
  return `${sal}:${(await moer(senha, sal, 64)).toString('hex')}`
}

async function confere(senha: string, guardada: string) {
  const [sal, marca] = guardada.split(':') as [string, string]
  return timingSafeEqual(await moer(senha, sal, 64), Buffer.from(marca, 'hex'))
}

// devolve falso quando passou do limite. Conta no banco porque cada função da Vercel tem memória própria
export async function dentroDoLimite(chave: string, maximo: number, minutos: number) {
  const [linha] = await consultar<{ quantas: number }>(
    `insert into tentativas (chave, quantas, ate) values ($1, 1, now() + make_interval(mins => $2))
     on conflict (chave) do update set
       quantas = case when tentativas.ate < now() then 1 else tentativas.quantas + 1 end,
       ate = case when tentativas.ate < now() then excluded.ate else tentativas.ate end
     returning quantas`, [resumo(chave), minutos])
  return linha!.quantas <= maximo
}

// trocar PAINEL_SENHA na Vercel redefine a senha do usuário "loja". É a chave reserva de quem esqueceu
async function primeiroAcesso() {
  const senha = process.env.PAINEL_SENHA ?? ''
  if (senha.length < 8) {
    const [alguem] = await consultar('select 1 from pessoas limit 1')
    if (!alguem) throw new Recusa('Falta criar a variável PAINEL_SENHA na Vercel, com pelo menos 8 letras.')
    return
  }
  const [guardada] = await consultar<{ valor: string }>(`select valor from ajustes where chave = 'senha_inicial'`)
  if (guardada && (await confere(senha, guardada.valor))) return
  const marca = await cifrar(senha)
  await consultar(`insert into pessoas (usuario, nome, papel, senha) values ('loja', 'Gerência', 'gerente', $1)
    on conflict (usuario) do update set senha = excluded.senha, papel = 'gerente'`, [marca])
  await consultar(`delete from sessoes where pessoa = (select id from pessoas where usuario = 'loja')`)
  await consultar(`insert into ajustes values ('senha_inicial', $1) on conflict (chave) do update set valor = excluded.valor`, [marca])
}

const isca = cifrar('ninguém usa essa senha')
const dias = 30
const nomeDoCookie = '__Host-painel'
const cookie = (valor: string, segundos: number) => `${nomeDoCookie}=${valor}; Path=/; Max-Age=${segundos}; HttpOnly; Secure; SameSite=Strict`
export const cookieVazio = cookie('', 0)

export async function entrar(usuario: string, senha: string, ip: string) {
  if (!(await dentroDoLimite(`entrar:${ip}`, 10, 15)) || !(await dentroDoLimite(`entrar:${usuario}`, 100, 15))) {
    throw new Recusa('Muitas tentativas. Espere 15 minutos e tente de novo.')
  }
  await primeiroAcesso()
  const [p] = await consultar<Usuario & { senha: string }>('select id, usuario, nome, papel, senha from pessoas where usuario = $1', [usuario])
  // com usuário errado a conta roda do mesmo jeito, senão o tempo de resposta entrega quem existe
  const certa = await confere(senha, p?.senha ?? (await isca))
  if (!p || !certa) throw new Recusa('Usuário ou senha não conferem.')
  const chave = randomBytes(32).toString('base64url')
  await consultar('delete from sessoes where ate < now()')
  await consultar('insert into sessoes values ($1, $2, now() + make_interval(days => $3))', [resumo(chave), p.id, dias])
  await consultar('delete from tentativas where chave = $1 or ate < now()', [resumo(`entrar:${usuario}`)])
  return { eu: { id: p.id, usuario: p.usuario, nome: p.nome, papel: p.papel } satisfies Usuario, cookie: cookie(chave, dias * 86_400) }
}

const chaveDe = (req: Request) => new RegExp(`(?:^|; )${nomeDoCookie}=([\\w-]+)`).exec(req.headers.get('cookie') ?? '')?.[1]

export async function quemE(req: Request): Promise<Usuario | null> {
  const chave = chaveDe(req)
  if (!chave) return null
  const [p] = await consultar<Usuario>('select p.id, p.usuario, p.nome, p.papel from sessoes s join pessoas p on p.id = s.pessoa where s.chave = $1 and s.ate > now()', [resumo(chave)])
  return p ?? null
}

export const sair = async (req: Request) => void (await consultar('delete from sessoes where chave = $1', [resumo(chaveDe(req) ?? '')]))

export async function trocarSenha(eu: Usuario, antiga: string, nova: string, req: Request) {
  if (!(await dentroDoLimite(`trocar:${eu.id}`, 10, 15))) throw new Recusa('Muitas tentativas. Espere 15 minutos.')
  const [p] = await consultar<{ senha: string }>('select senha from pessoas where id = $1', [eu.id])
  if (!p || !(await confere(antiga, p.senha))) throw new Recusa('A senha atual não confere.')
  conferirSenhaNova(nova)
  await consultar('update pessoas set senha = $1 where id = $2', [await cifrar(nova), eu.id])
  await consultar('delete from sessoes where pessoa = $1 and chave <> $2', [eu.id, resumo(chaveDe(req) ?? '')])
}

export function conferirSenhaNova(senha: unknown): asserts senha is string {
  if (typeof senha !== 'string' || senha.length < 8 || senha.length > 200) throw new Recusa('A senha precisa de pelo menos 8 letras ou números.')
}

// RNCWEB
