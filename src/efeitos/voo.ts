import { busca, menosMovimento } from '../nucleo/util.ts'

// o buquê sai do quadro e pula na sacola. Confirma a compra melhor que qualquer aviso verde. RNCWEB
export function voarParaSacola(origem: Element | null) {
  const destino = busca('[data-abrir-sacola]')
  if (!destino) return
  const chacoalhar = () =>
    destino.animate({ transform: ['none', 'scale(1.12) rotate(-5deg)', 'scale(.97) rotate(4deg)', 'none'] }, { duration: 460, easing: 'ease-out' })
  if (menosMovimento()) return
  if (!(origem instanceof HTMLImageElement)) return void chacoalhar()

  const a = origem.getBoundingClientRect()
  const b = destino.getBoundingClientRect()
  const clone = origem.cloneNode() as HTMLImageElement
  clone.removeAttribute('class')
  clone.alt = ''
  Object.assign(clone.style, {
    position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`,
    objectFit: 'contain', zIndex: '60', pointerEvents: 'none', margin: '0', transform: 'none',
  })
  document.body.append(clone)
  const x = b.left + b.width / 2 - (a.left + a.width / 2)
  const y = b.top + b.height / 2 - (a.top + a.height / 2)
  const fim = Math.max(0.04, 26 / Math.max(a.width, a.height))
  clone
    .animate(
      [
        { transform: 'none', easing: 'cubic-bezier(.3,0,.5,1)' },
        { transform: `translate(${x * 0.35}px, ${y * 0.35 - 70}px) scale(.6) rotate(-8deg)`, offset: 0.45, easing: 'cubic-bezier(.5,0,.8,.5)' },
        { transform: `translate(${x}px, ${y}px) scale(${fim}) rotate(14deg)`, opacity: 0.6 },
      ],
      { duration: 760 },
    )
    .finished.finally(() => {
      clone.remove()
      chacoalhar()
    })
}
