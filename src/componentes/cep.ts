import { loja } from '../dados/loja.ts'
import { buscarCep, proximasDatas, relogioDaLoja, taxaPorCep } from '../nucleo/entrega.ts'
import { estado, mudar, subtotal } from '../nucleo/sacola.ts'
import { busca, buscaTodos, reais, soNumeros } from '../nucleo/util.ts'
import { icone } from './icones.ts'

export const mascaraCep = (texto: string) => soNumeros(texto).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')

export const htmlPerguntaCep = () => `
  <dialog class="recorte" data-pergunta-cep aria-labelledby="titulo-cep">
    <button class="fechar" type="button" data-fechar aria-label="Fechar">${icone('fechar')}</button>
    <h2 id="titulo-cep">Para onde vão as flores?</h2>
    ${htmlConsultaCep('topo')}
  </dialog>`

// os campos apontam pro formulário pelo atributo form. Na página da flor eles moram dentro do pedido, e form dentro de form o HTML engole
export const htmlConsultaCep = (onde: string) => `
  <div class="consulta">
    <label for="cep-${onde}">CEP de quem vai receber</label>
    <div class="consulta__linha">
      <input id="cep-${onde}" name="cep" form="consulta-${onde}" inputmode="numeric" autocomplete="off" placeholder="00000-000" maxlength="9" required />
      <button class="botao botao--claro" type="submit" form="consulta-${onde}">Ver taxa</button>
    </div>
    <output name="resposta" form="consulta-${onde}" for="cep-${onde}"></output>
  </div>`

export const htmlFormulariosCep = () => ['topo', 'produto'].map((onde) => `<form id="consulta-${onde}" data-consulta-cep></form>`).join('')

export const primeiroDia = () => proximasDatas(loja, relogioDaLoja(loja.fuso), 1)[0]?.frase ?? ''

export function respostaDoCep(cep: string, lugar: string, valor: number) {
  const conta = taxaPorCep(cep, valor, loja.entrega)
  if (!conta) return 'O CEP tem 8 números. Confira e tente de novo.'
  if (!conta.atende) return 'Ainda não entregamos nesse CEP. Dá para retirar na loja ou combinar pelo WhatsApp.'
  const dia = primeiroDia()
  return `${lugar || 'Entregamos nesse CEP'}${dia ? `: chega ${dia}` : ''}. Entrega ${conta.taxa ? `por ${reais(conta.taxa)}` : 'grátis'}.`
}

let ultimaConsulta = 0

// devolve null quando outra consulta passou na frente. O ViaCEP às vezes demora, e resposta atrasada não pode trocar o endereço de ninguém
export async function consultarCep(cep: string, valor: () => number = subtotal) {
  const vez = ++ultimaConsulta
  if (!taxaPorCep(cep, 0, loja.entrega)?.atende) return respostaDoCep(cep, '', 0)
  const endereco = await buscarCep(cep)
  if (vez !== ultimaConsulta) return null
  const lugar = endereco ? endereco.bairro || endereco.cidade : ''
  mudar({ cep: mascaraCep(cep), lugar })
  return respostaDoCep(cep, lugar, valor())
}

export function iniciarCep(valorDaFlor: () => number = subtotal) {
  const consultas = buscaTodos<HTMLFormElement>('[data-consulta-cep]').map((formulario) => ({
    formulario,
    campo: formulario.elements.namedItem('cep') as HTMLInputElement | null,
    resposta: formulario.elements.namedItem('resposta') as HTMLOutputElement | null,
    valor: formulario.id === 'consulta-produto' ? valorDaFlor : subtotal,
  }))
  let pintado = ''

  const pergunta = busca<HTMLDialogElement>('[data-pergunta-cep]')!
  pergunta.addEventListener('click', (evento) => {
    if (evento.target === pergunta || (evento.target as Element).closest('[data-fechar]')) pergunta.close()
  })
  // na captura, pra máscara chegar antes de quem lê o valor
  document.addEventListener('input', (evento) => {
    const campo = evento.target as HTMLInputElement
    if (campo.name !== 'cep') return
    campo.value = mascaraCep(campo.value)
    ultimaConsulta++
    const antiga = campo.closest('.consulta, [data-achador]')?.querySelector('output')
    if (antiga) antiga.value = ''
  }, true)
  for (const { formulario, campo, resposta, valor } of consultas) {
    formulario.addEventListener('submit', async (evento) => {
      evento.preventDefault()
      resposta!.value = 'Procurando o endereço.'
      const texto = await consultarCep(campo!.value, valor)
      if (texto !== null) resposta!.value = texto
    })
  }

  return () => {
    // RNCWEB
    for (const alvo of buscaTodos('[data-lugar]')) alvo.textContent = estado.lugar || estado.cep || 'Informe o CEP'
    // só quando o CEP salvo muda. Repintar a cada clique apagava o que a pessoa tinha acabado de digitar
    if (estado.cep !== pintado) {
      pintado = estado.cep
      for (const campo of buscaTodos<HTMLInputElement>('.consulta [name="cep"], [data-achador] [name="cep"]')) {
        if (campo !== document.activeElement) campo.value = estado.cep
      }
    }
    for (const { campo, resposta, valor } of consultas) {
      if (resposta?.value && campo!.value === estado.cep) resposta.value = respostaDoCep(estado.cep, estado.lugar, valor())
    }
  }
}
