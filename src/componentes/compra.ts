import { loja } from '../dados/loja.ts'
import { extras } from '../dados/produtos.ts'
import { proximasDatas, relogioDaLoja } from '../nucleo/entrega.ts'
import { adicionar, comMais, estado, mudar, precoDe, subtotal } from '../nucleo/sacola.ts'
import type { IdTamanho } from '../nucleo/tipos.ts'
import { busca, buscaTodos, maiuscula, menosMovimento, reais } from '../nucleo/util.ts'
import { textoDaParcela } from './flor.ts'

export function iniciarCompra(id: string, aoComprar: (foto: Element | null) => void) {
  const formulario = busca<HTMLFormElement>('[data-compra]')!
  const recado = formulario.elements.namedItem('recado') as HTMLTextAreaElement
  const dados = () => new FormData(formulario)
  const datas = proximasDatas(loja, relogioDaLoja(loja.fuso), 6)
  const escolhida = datas.some((d) => d.data === estado.data) ? estado.data : datas[0]?.data

  busca('[data-dias]', formulario)!.innerHTML = datas.map((d) => {
    const [nome, resto] = maiuscula(d.frase).split(', ')
    return `<label><input type="radio" name="data" value="${d.data}" ${d.data === escolhida ? 'checked' : ''} /><strong>${nome}</strong><small>${resto ?? d.data.split('-').reverse().slice(0, 2).join('/')}</small></label>`
  }).join('') || '<p>Combine o dia pelo WhatsApp.</p>'
  recado.value = estado.recado
  for (const c of buscaTodos<HTMLInputElement>('[name="extra"]', formulario)) c.checked = estado.extras.includes(c.value)

  function somar() {
    const d = dados()
    const flor = precoDe(id, d.get('tamanho') as IdTamanho)
    const mimos = d.getAll('extra').reduce((soma, x) => soma + (extras.find((e) => e.id === x)?.preco ?? 0), 0)
    busca('[data-preco]', formulario)!.textContent = reais(flor)
    busca('[data-parcela]', formulario)!.textContent = textoDaParcela(flor)
    for (const alvo of buscaTodos('[data-total]')) alvo.textContent = reais(flor + mimos)
    busca('[data-restam]', formulario)!.textContent = String(180 - recado.value.length)
  }

  // a ideia entra letra por letra, como quem escreve. Se a pessoa mexer no meio, a caneta é dela
  function escrever(texto: string) {
    if (menosMovimento()) {
      recado.value = texto
      return somar()
    }
    let n = 0
    const inicio = performance.now()
    recado.value = ''
    const passo = (agora: number) => {
      if (recado.value !== texto.slice(0, n)) return
      n = Math.min(texto.length, Math.floor((agora - inicio) / 18))
      recado.value = texto.slice(0, n)
      somar()
      if (n < texto.length) requestAnimationFrame(passo)
    }
    requestAnimationFrame(passo)
  }

  formulario.addEventListener('input', somar)
  formulario.addEventListener('change', () => mudar({ data: String(dados().get('data') ?? ''), recado: recado.value }))
  formulario.addEventListener('click', (evento) => {
    const ideia = (evento.target as Element).closest('[data-ideia]')
    if (!ideia) return
    const texto = ideia.textContent ?? ''
    escrever(texto)
    mudar({ recado: texto })
  })

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault()
    const d = dados()
    mudar({ data: String(d.get('data') ?? ''), recado: recado.value })
    // digitou o CEP e foi direto no comprar? Vale o que está escrito, não o endereço da semana passada
    const cep = busca<HTMLInputElement>('#cep-produto', formulario)!.value
    if (cep.length === 9 && cep !== estado.cep) mudar({ cep, lugar: '' })
    adicionar(id, d.get('tamanho') as IdTamanho, d.getAll('extra') as string[])
    aoComprar(busca('.produto__foto img'))
  })

  // RNCWEB: barra de compra só aparece quando o botão grande sai da tela. Dois botões iguais juntos é ansiedade
  const barra = busca('[data-barra]')
  if (barra) new IntersectionObserver(([alvo]) => (barra.hidden = alvo!.isIntersecting || alvo!.boundingClientRect.top < 0)).observe(busca('[data-fecho]')!)
  busca('[data-comprar-barra]')?.addEventListener('click', () => formulario.requestSubmit())
  somar()

  return () => {
    const d = dados()
    return subtotal(comMais(id, d.get('tamanho') as IdTamanho, d.getAll('extra') as string[]))
  }
}
