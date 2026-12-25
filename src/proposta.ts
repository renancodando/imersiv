import { lerProposta } from './nucleo/personaliza.ts'
import { linkWhatsapp } from './nucleo/sacola.ts'
import { busca, buscaTodos } from './nucleo/util.ts'

const formulario = busca<HTMLFormElement>('#proposta')!
const previa = busca<HTMLIFrameElement>('iframe')!
const aviso = busca('[data-aviso]')!
const mensagem = formulario.elements.namedItem('mensagem') as HTMLTextAreaElement
let editouMensagem = false
let espera = 0

const dados = () => lerProposta(new URLSearchParams(new FormData(formulario) as unknown as Record<string, string>))

function montarLink() {
  const { nome, cidade, whatsapp } = dados()
  const link = new URL('/', location.origin)
  if (nome) link.searchParams.set('loja', nome)
  if (nome && cidade) link.searchParams.set('cidade', cidade)
  if (nome && whatsapp) link.searchParams.set('whats', whatsapp)
  return link.href
}

const textoPadrao = (link: string) => {
  const { nome } = dados()
  return `Oi! Aqui é da RNCWEB. Montei um site de demonstração ${nome ? `com o nome da ${nome}` : 'para floriculturas'} e queria te mostrar:

${link}

O cliente escolhe a ocasião, escreve o cartão, vê a taxa pelo CEP e o pedido chega pronto no seu WhatsApp, com endereço, data e valor. Posso te mostrar em 5 minutos?`
}

function atualizar() {
  const link = montarLink()
  if (!editouMensagem) mensagem.value = textoPadrao(link)
  busca<HTMLAnchorElement>('[data-enviar]')!.href = linkWhatsapp(dados().whatsapp, mensagem.value)
  clearTimeout(espera)
  // recarregar o iframe a cada tecla transforma o notebook em secador de cabelo
  espera = window.setTimeout(() => previa.contentWindow?.location.replace(link), 500)
}

formulario.addEventListener('input', (evento) => {
  if (evento.target === mensagem) editouMensagem = mensagem.value.trim() !== ''
  aviso.textContent = ''
  atualizar()
})
formulario.addEventListener('submit', (evento) => evento.preventDefault())

for (const botao of buscaTodos('[data-copiar]')) {
  botao.addEventListener('click', async () => {
    const texto = botao.dataset.copiar === 'link' ? montarLink() : mensagem.value
    try {
      await navigator.clipboard.writeText(texto)
      aviso.textContent = botao.dataset.copiar === 'link' ? 'Link copiado.' : 'Mensagem copiada.'
    } catch {
      aviso.textContent = `O navegador bloqueou a cópia. Selecione e copie: ${texto}`
    }
  })
}

// RNCWEB
atualizar()
