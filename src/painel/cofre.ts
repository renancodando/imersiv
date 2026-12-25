import { aplicarConteudo, original, retrato, type Conteudo, type Secao } from '../dados/conteudo.ts'
import { chaveDemonstracao, gravarDemonstracao, lerDemonstracao, type Demonstracao, type Mudanca } from '../nucleo/demonstracao.ts'
import { clientesDe, emAberto, Recusa, type Cliente, type Ficha, type Pedido } from '../nucleo/pedidos.ts'
import { validarFicha, validarPedido, validarSecao } from '../nucleo/validar.ts'
import { pedidosDeExemplo } from './exemplos.ts'

export interface Eu {
  id: string
  usuario: string
  nome: string
  papel: 'gerente' | 'equipe'
}

export interface FiltroPedidos {
  aberto?: boolean
  de?: string
  ate?: string
  busca?: string
}

// as telas só conhecem este contrato. Se do outro lado tem banco ou navegador, não é problema delas
export interface Cofre {
  eu(): Promise<Eu | null>
  entrar(usuario: string, senha: string): Promise<Eu>
  sair(): Promise<void>
  carregar(): Promise<void>
  salvar<S extends Secao>(secao: S, valor: Conteudo[S]): Promise<void>
  mudancas(): Promise<Mudanca[]>
  pedidos(filtro: FiltroPedidos): Promise<Pedido[]>
  relatorio(): Promise<Pedido[]>
  guardarPedido(p: Pedido): Promise<Pedido>
  apagarPedido(id: string): Promise<void>
  clientes(): Promise<Cliente[]>
  guardarFicha(f: Ficha): Promise<void>
  apagarCliente(telefone: string): Promise<void>
  equipe(): Promise<Eu[]>
  guardarPessoa(p: Partial<Eu> & { senha?: string }): Promise<void>
  apagarPessoa(id: string): Promise<void>
  trocarSenha(antiga: string, nova: string): Promise<void>
  enviarFoto(grande: Blob, pequena: Blob): Promise<{ grande: string; pequena: string }>
  copia(): Promise<unknown>
}

export class Falha extends Error {
  status: number
  constructor(mensagem: string, status: number) {
    super(mensagem)
    this.status = status
  }
}

export const eventos = new EventTarget()

async function chamar<T>(metodo: string, rota: string, corpo?: unknown): Promise<T> {
  let resposta: Response
  try {
    const formulario = corpo instanceof FormData
    resposta = await fetch(`/api/${rota}`, { method: metodo, body: formulario ? corpo : corpo === undefined ? undefined : JSON.stringify(corpo), headers: corpo === undefined || formulario ? {} : { 'content-type': 'application/json' } })
  } catch {
    throw new Falha('Sem internet agora. Nada foi salvo, tente de novo quando voltar.', 0)
  }
  const valor = await resposta.json().catch(() => ({})) as T & { erro?: string }
  if (resposta.ok) return valor
  if (resposta.status === 401 && rota !== 'eu') eventos.dispatchEvent(new Event('saiu'))
  throw new Falha(valor.erro ?? 'O servidor não respondeu direito. Tente de novo.', resposta.status)
}

function remoto(): Cofre {
  let versoes: Partial<Record<Secao, number>> = {}
  return {
    eu: () => chamar<Eu>('GET', 'eu').catch((erro: Falha) => {
      if (erro.status === 401) return null
      throw erro
    }),
    entrar: (usuario, senha) => chamar('POST', 'entrar', { usuario, senha }),
    sair: async () => void (await chamar('POST', 'sair')),
    async carregar() {
      const r = await chamar<{ conteudo: Conteudo; versoes: typeof versoes }>('GET', 'conteudo')
      versoes = r.versoes
      aplicarConteudo(r.conteudo)
    },
    async salvar(secao, valor) {
      const limpo = validarSecao(secao, valor)
      const r = await chamar<{ versao: number }>('PUT', `conteudo/${secao}`, { valor: limpo, versao: versoes[secao] ?? 0 })
      versoes[secao] = r.versao
      aplicarConteudo({ [secao]: limpo })
    },
    mudancas: () => chamar('GET', 'mudancas'),
    pedidos: ({ aberto, ...f }) => chamar('GET', `pedidos?${new URLSearchParams({ ...(aberto && { aberto: '1' }), ...f })}`),
    relatorio: () => chamar('GET', 'relatorio'),
    guardarPedido: (p) => chamar('PUT', `pedidos/${p.id}`, p),
    apagarPedido: (id) => chamar('DELETE', `pedidos/${id}`),
    clientes: () => chamar('GET', 'clientes'),
    guardarFicha: (f) => chamar('PUT', 'clientes', validarFicha(f)),
    apagarCliente: (telefone) => chamar('DELETE', `clientes/${telefone}`),
    equipe: () => chamar('GET', 'equipe'),
    guardarPessoa: ({ id, ...p }) => chamar(id ? 'PUT' : 'POST', id ? `equipe/${id}` : 'equipe', p),
    apagarPessoa: (id) => chamar('DELETE', `equipe/${id}`),
    trocarSenha: (antiga, nova) => chamar('PUT', 'senha', { antiga, nova }),
    enviarFoto(grande, pequena) {
      const partes = new FormData()
      partes.set('grande', grande)
      partes.set('pequena', pequena)
      return chamar('POST', 'fotos', partes)
    },
    copia: () => chamar('GET', 'copia'),
  }
}

const emTexto = (b: Blob) => new Promise<string>((certo) => {
  const leitor = new FileReader()
  leitor.onload = () => certo(leitor.result as string)
  leitor.readAsDataURL(b)
})

function navegador(): Cofre {
  const dona: Eu = { id: 'demo', usuario: 'loja', nome: 'Você', papel: 'gerente' }
  const ler = (): Demonstracao => {
    const d = lerDemonstracao()
    if (d) return d
    const novo = { conteudo: {}, ...pedidosDeExemplo(), mudancas: [] }
    gravar(novo)
    return novo
  }
  const gravar = (d: Demonstracao) => {
    try {
      gravarDemonstracao(d)
    } catch {
      throw new Recusa('A demonstração encheu o espaço deste navegador. Use menos fotos ou toque em Recomeçar.')
    }
  }
  const soNaLoja = async () => {
    throw new Recusa('Na demonstração não há login. Com o banco ligado, cada pessoa ganha usuário e senha.')
  }
  return {
    eu: async () => dona,
    entrar: async () => dona,
    sair: async () => {},
    async carregar() {
      const d = ler()
      // visita ao site antes do painel já criou o depósito, só que sem os exemplos
      if (!d.fichas.length && d.pedidos.length < 5) {
        const exemplos = pedidosDeExemplo()
        gravar({ ...d, pedidos: [...d.pedidos, ...exemplos.pedidos], fichas: exemplos.fichas })
      }
      aplicarConteudo({ ...original, ...d.conteudo })
    },
    async salvar(secao, valor) {
      const limpo = validarSecao(secao, valor)
      const d = ler()
      const antiga: Mudanca = { id: crypto.randomUUID(), secao, valor: retrato()[secao], em: new Date().toISOString(), quem: dona.nome }
      // foto em texto pesa. Histórico de flor com foto de teste estouraria o navegador em cinco cliques
      const cabe = JSON.stringify(antiga.valor).length < 80_000
      gravar({ ...d, conteudo: { ...d.conteudo, [secao]: limpo }, mudancas: cabe ? [antiga, ...d.mudancas].slice(0, 12) : d.mudancas })
      aplicarConteudo({ [secao]: limpo })
    },
    mudancas: async () => ler().mudancas,
    async pedidos({ aberto, de = '', ate = '9999', busca = '' }) {
      const termo = busca.toLowerCase()
      return ler().pedidos.filter((p) => aberto ? emAberto(p) || p.data === de
        : p.data >= de && p.data <= ate && (!termo || [p.codigo, p.comprador.nome, p.recebedor.nome, p.comprador.telefone].some((t) => t.toLowerCase().includes(termo))))
        .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    },
    relatorio: async () => ler().pedidos,
    async guardarPedido(p) {
      const novo = validarPedido({ ...p, versao: p.versao + 1 })
      const d = ler()
      gravar({ ...d, pedidos: d.pedidos.some((x) => x.id === p.id) ? d.pedidos.map((x) => (x.id === p.id ? novo : x)) : [novo, ...d.pedidos] })
      return novo
    },
    async apagarPedido(id) {
      const d = ler()
      gravar({ ...d, pedidos: d.pedidos.filter((p) => p.id !== id) })
    },
    async clientes() {
      const d = ler()
      return clientesDe(d.pedidos, d.fichas)
    },
    async guardarFicha(f) {
      const limpa = validarFicha(f)
      const d = ler()
      gravar({ ...d, fichas: [limpa, ...d.fichas.filter((x) => x.telefone !== f.telefone)] })
    },
    async apagarCliente(telefone) {
      const d = ler()
      gravar({ ...d, fichas: d.fichas.filter((f) => f.telefone !== telefone), pedidos: d.pedidos.filter((p) => `55${p.comprador.telefone.replace(/\D/g, '')}` !== telefone) })
    },
    equipe: async () => [dona],
    guardarPessoa: soNaLoja,
    apagarPessoa: soNaLoja,
    trocarSenha: soNaLoja,
    async enviarFoto(_grande, pequena) {
      const texto = await emTexto(pequena)
      return { grande: texto, pequena: texto }
    },
    async copia() {
      const { conteudo, pedidos, fichas } = ler()
      return { conteudo: { ...original, ...conteudo }, pedidos, fichas }
    },
  }
}

export const recomecar = () => localStorage.removeItem(chaveDemonstracao)
export const abrirCofre = (comBanco: boolean) => (comBanco ? remoto() : navegador())

// RNCWEB
