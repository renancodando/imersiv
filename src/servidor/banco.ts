import pg from 'pg'

export interface Banco {
  consultar<T>(sql: string, valores?: unknown[]): Promise<T[]>
  executar(sql: string): Promise<unknown>
}

const tabelas = `
begin;
-- duas visitas ao mesmo tempo na estreia brigariam pra criar a mesma tabela
select pg_advisory_xact_lock(20261225);
create table if not exists conteudo (secao text primary key, valor jsonb not null, versao int not null, quem text not null, em timestamptz not null default now());
create table if not exists mudancas (id uuid primary key default gen_random_uuid(), secao text not null, valor jsonb not null, quem text not null, em timestamptz not null);
create table if not exists pedidos (id uuid primary key, codigo text not null, criado_em timestamptz not null, data date not null, situacao text not null, telefone text not null, versao int not null, dados jsonb not null);
create index if not exists pedidos_data on pedidos (data);
create index if not exists pedidos_criado on pedidos (criado_em desc);
create index if not exists pedidos_telefone on pedidos (telefone);
create table if not exists fichas (telefone text primary key, dados jsonb not null);
create table if not exists pessoas (id uuid primary key default gen_random_uuid(), usuario text unique not null, nome text not null, papel text not null, senha text not null, criado_em timestamptz not null default now());
create table if not exists sessoes (chave text primary key, pessoa uuid not null references pessoas on delete cascade, ate timestamptz not null);
create table if not exists fotos (id text primary key, tipo text not null, grande bytea not null, pequena bytea not null, em timestamptz not null default now());
create table if not exists tentativas (chave text primary key, quantas int not null, ate timestamptz not null);
create table if not exists ajustes (chave text primary key, valor text not null);
${['conteudo', 'mudancas', 'pedidos', 'fichas', 'pessoas', 'sessoes', 'fotos', 'tentativas', 'ajustes'].map((t) => `alter table ${t} enable row level security;`).join('\n')}
commit;`

let atual: Banco | null = null
let pronto: Promise<unknown> | null = null

export function usarBanco(banco: Banco | null) {
  atual = banco
  pronto = null
}

function ligar(): Banco {
  const endereco = process.env.DATABASE_URL ?? process.env.POSTGRES_URL
  if (!endereco) throw new Error('Falta a variável DATABASE_URL')
  const piscina = new pg.Pool({ connectionString: endereco, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 8_000 })
  // conexão ociosa derrubada pelo banco emite erro solto. Sem ouvinte, ele mata o processo inteiro
  piscina.on('error', (erro) => console.error('conexão ociosa caiu', erro.message))
  return {
    consultar: async <T>(sql: string, valores?: unknown[]) => (await piscina.query(sql, valores)).rows as T[],
    executar: (sql) => piscina.query(sql),
  }
}

export async function consultar<T = unknown>(sql: string, valores?: unknown[]): Promise<T[]> {
  atual ??= ligar()
  pronto ??= atual.executar(tabelas).catch((erro) => {
    pronto = null
    throw erro
  })
  await pronto
  return atual.consultar<T>(sql, valores)
}

// RNCWEB
