const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const reais = (valor: number) => moeda.format(valor).replace(/\u00a0/g, ' ')

const trocas: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
export const limpar = (texto: string) => texto.replace(/[&<>"']/g, (c) => trocas[c]!)

export const soNumeros = (texto: string) => texto.replace(/\D/g, '')

export const maiuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1)

export const busca = <T extends Element = HTMLElement>(seletor: string, raiz: ParentNode = document) =>
  raiz.querySelector<T>(seletor)

export const buscaTodos = <T extends Element = HTMLElement>(seletor: string, raiz: ParentNode = document) =>
  [...raiz.querySelectorAll<T>(seletor)]

export const menosMovimento = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// RNCWEB: quem não tem View Transitions vê a troca seca. Funciona igual, só perde o charme
export function transicionar(troca: () => void) {
  if (menosMovimento() || !document.startViewTransition) {
    troca()
    return
  }
  const passagem = document.startViewTransition(troca)
  // clicou em outra coisa no meio da animação? Ela morre quieta, a troca já aconteceu
  for (const etapa of [passagem.ready, passagem.finished]) etapa.catch(() => {})
}
