import type { Foto } from '../nucleo/tipos.ts'
import { Recusa } from '../nucleo/pedidos.ts'
import { cofre } from './sessao.ts'

function reduzir(imagem: ImageBitmap, lado: number) {
  const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height))
  const tela = document.createElement('canvas')
  tela.width = Math.round(imagem.width * escala)
  tela.height = Math.round(imagem.height * escala)
  const pincel = tela.getContext('2d', { willReadFrequently: true })!
  pincel.imageSmoothingQuality = 'high'
  pincel.drawImage(imagem, 0, 0, tela.width, tela.height)
  return { tela, pincel }
}

const exportar = (tela: HTMLCanvasElement, tipo: string) =>
  new Promise<Blob>((certo, errado) => tela.toBlob((b) => (b ? certo(b) : errado(new Recusa('O navegador não conseguiu ler essa foto.'))), tipo, 0.82))

// foto de celular chega com 8 MB e deitada. Sai daqui em pé, leve e em dois tamanhos
export async function prepararFoto(arquivo: File): Promise<Foto> {
  if (!arquivo.type.startsWith('image/')) throw new Recusa('Escolha um arquivo de foto.')
  const imagem = await createImageBitmap(arquivo, { imageOrientation: 'from-image' }).catch(() => {
    throw new Recusa('Não consegui abrir essa foto. Se veio do iPhone em HEIC, salve como JPG e tente de novo.')
  })
  const pequena = reduzir(imagem, 620)
  const pontos = pequena.pincel.getImageData(0, 0, pequena.tela.width, pequena.tela.height).data
  let furados = 0
  for (let i = 3; i < pontos.length; i += 40) if (pontos[i]! < 20) furados++
  const recortada = furados / (pontos.length / 40) > 0.05
  const grande = reduzir(imagem, 1200)
  // o Safari não escreve webp e devolve png calado. Foto comum em png pesa cinco vezes mais, então vira jpg
  const teste = await exportar(pequena.tela, 'image/webp')
  const tipo = teste.type === 'image/webp' ? 'image/webp' : recortada ? 'image/png' : 'image/jpeg'
  const [g, p] = await Promise.all([exportar(grande.tela, tipo), exportar(pequena.tela, tipo)])
  return { ...(await cofre.enviarFoto(g, p)), recortada }
}

// RNCWEB
