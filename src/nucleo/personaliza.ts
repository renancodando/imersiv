import type { Loja } from '../dados/loja.ts'
import { soNumeros } from './util.ts'

const chave = 'rncweb-proposta'

// ?loja=Flor da Ana&cidade=Campinas&whats=5519999999999 veste o site com o nome do cliente.
// Só na demonstração: em site publicado qualquer um mandaria link com o WhatsApp trocado.
export function lerProposta(parametros: URLSearchParams) {
  const whats = soNumeros(parametros.get('whats') ?? '')
  return {
    nome: (parametros.get('loja') ?? '').trim().slice(0, 40),
    cidade: (parametros.get('cidade') ?? '').trim().slice(0, 40),
    whatsapp: /^55\d{10,11}$/.test(whats) ? whats : /^\d{10,11}$/.test(whats) ? `55${whats}` : '',
  }
}

export function buscaDaProposta() {
  const busca = new URLSearchParams(location.search).has('loja') ? location.search : ''
  try {
    if (busca) sessionStorage.setItem(chave, busca)
    return busca || (sessionStorage.getItem(chave) ?? '')
  } catch {
    // sem sessionStorage a personalização dura enquanto o link tiver os parâmetros
    return busca
  }
}

export function personalizar(loja: Loja) {
  if (!loja.demonstracao) return false
  const proposta = lerProposta(new URLSearchParams(buscaDaProposta()))
  if (!proposta.nome) return false
  loja.nome = proposta.nome
  if (proposta.cidade) {
    loja.cidade = proposta.cidade
    loja.estado = ''
  }
  if (proposta.whatsapp) loja.whatsapp = proposta.whatsapp
  return true
}

// feito pela RNCWEB pra vender RNCWEB
