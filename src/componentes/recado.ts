import { ocasioes } from '../dados/ocasioes.ts'
import { estado, mudar } from '../nucleo/sacola.ts'
import { busca, limpar, menosMovimento } from '../nucleo/util.ts'

export function iniciarRecado() {
  const raiz = busca('#cartao')!
  const campo = busca<HTMLTextAreaElement>('[data-recado]', raiz)!
  const letra = busca('[data-letra]', raiz)!
  const ideias = busca('[data-ideias]', raiz)!
  let escrito = ''
  let ocasiaoAtual = ''

  // cada letra nova entra como tinta fresca; apagar é seco, porque borracha não tem glamour (RNCWEB)
  function escrever(texto: string) {
    let igual = 0
    while (igual < texto.length && texto[igual] === escrito[igual]) igual++
    letra.replaceChildren(texto.slice(0, igual))
    if (igual < texto.length) {
      const novo = document.createElement('span')
      novo.textContent = texto.slice(igual)
      letra.append(novo)
      if (!menosMovimento()) {
        novo.animate(
          { clipPath: ['inset(-40% 100% -40% 0)', 'inset(-40% -5% -40% 0)'], opacity: [0.2, 1] },
          { duration: Math.min(1600, 220 + novo.textContent.length * 16), easing: 'ease-out' },
        )
      }
    }
    escrito = texto
    letra.style.setProperty('--aperto', String(Math.max(0.62, 1 - Math.max(0, texto.length - 60) / 320)))
  }

  campo.addEventListener('input', () => mudar({ recado: campo.value }))
  ideias.addEventListener('click', (evento) => {
    const ideia = (evento.target as Element).closest('[data-ideia]')
    if (ideia) mudar({ recado: ideia.textContent ?? '' })
  })

  return () => {
    const ocasiao = ocasioes.find((o) => o.id === estado.ocasiao) ?? ocasioes[1]!
    if (ocasiao.id !== ocasiaoAtual) {
      ocasiaoAtual = ocasiao.id
      ideias.innerHTML = ocasiao.recados.map((r) => `<li><button type="button" data-ideia>${limpar(r)}</button></li>`).join('')
    }
    if (campo.value !== estado.recado) campo.value = estado.recado
    busca('[data-restam]', raiz)!.textContent = String(180 - estado.recado.length)
    const texto = estado.recado || ocasiao.recados[0]!
    letra.classList.toggle('papelzinho__letra--exemplo', !estado.recado)
    if (texto !== escrito) escrever(texto)
  }
}
