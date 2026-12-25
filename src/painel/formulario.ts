import type { Conteudo, Secao } from '../dados/conteudo.ts'
import { busca, emDinheiro, lerDinheiro, ocupar, perguntar, tentar } from './pecas.ts'
import { cofre } from './sessao.ts'

let sujo = false
export const temMudanca = () => sujo

export async function podeSair() {
  if (!sujo) return true
  const sim = await perguntar('Sair sem salvar?', { detalhe: 'O que você mudou nesta tela vai se perder.', sim: 'Sair sem salvar', nao: 'Continuar editando', grave: true })
  if (sim) sujo = false
  return sim
}
window.addEventListener('beforeunload', (e) => sujo && e.preventDefault())

type Ramo = Record<string, unknown>

// name="entrega.taxaPadrao" escreve em valor.entrega.taxaPadrao. O formulário não precisa saber mais nada
export function escrever(alvo: object, entrada: HTMLInputElement) {
  if (!entrada.name || entrada.dataset.campo) return false
  const caminho = entrada.name.split('.')
  const ultimo = caminho.pop()!
  const ramo = caminho.reduce<Ramo>((r, chave) => r[chave] as Ramo, alvo as Ramo)
  if (!ramo || !(ultimo in ramo)) return false
  const numero = 'dinheiro' in entrada.dataset ? lerDinheiro(entrada.value) : entrada.type === 'number' || 'numero' in entrada.dataset ? Number(entrada.value) : undefined
  ramo[ultimo] = entrada.type === 'checkbox' ? entrada.checked : numero ?? entrada.value
  return true
}

interface Opcoes<S extends Secao> {
  secao: S
  html: string
  // cópia da seção, já mexida pela tela. Chamado só na hora de salvar
  ler: () => Conteudo[S]
  aoMudar?: (entrada: HTMLInputElement) => void
  aoMontar?: (corpo: HTMLElement, mexeu: () => void) => void
  // desenha de novo do zero depois de descartar
  refazer: () => void
}

// toda tela que edita conteúdo é isto: miolo, barra de salvar que só aparece quando mudou algo, e aviso se tentar fugir
export function telaDeFormulario<S extends Secao>(raiz: HTMLElement, o: Opcoes<S>) {
  sujo = false
  raiz.innerHTML = `<form class="formulario formulario--tela" novalidate>${o.html}<div class="barra-salvar" data-barra-salvar hidden><p>Você mudou algo aqui.</p><button class="botao botao--claro" type="button" data-descartar>Descartar</button><button class="botao" type="submit">Salvar</button></div></form>`
  const formulario = busca<HTMLFormElement>('form', raiz)!
  const barra = busca('[data-barra-salvar]', raiz)!
  const mexeu = () => {
    sujo = true
    barra.hidden = false
  }
  o.aoMontar?.(formulario, mexeu)
  formulario.addEventListener('input', (e) => {
    if ('fora' in (e.target as HTMLElement).dataset) return
    o.aoMudar?.(e.target as HTMLInputElement)
    mexeu()
  })
  formulario.addEventListener('change', (e) => {
    const entrada = e.target as HTMLInputElement
    if ('dinheiro' in entrada.dataset) entrada.value = emDinheiro(lerDinheiro(entrada.value))
  })
  busca('[data-descartar]', raiz)!.addEventListener('click', () => {
    sujo = false
    o.refazer()
  })
  formulario.addEventListener('submit', (e) => {
    e.preventDefault()
    void ocupar(busca('[type=submit]', barra), async () => {
      const certo = await tentar(async () => (await cofre.salvar(o.secao, o.ler()), true), 'Salvo. Já vale no site.')
      if (!certo) return
      sujo = false
      o.refazer()
    })
  })
}

// RNCWEB
