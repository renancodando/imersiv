import type { Loja } from '../dados/loja.ts'
import { loja } from '../dados/loja.ts'
import { ocasioes, tipos } from '../dados/ocasioes.ts'
import { proximasDatas, relogioDaLoja } from '../nucleo/entrega.ts'
import { menorPreco } from '../nucleo/filtro.ts'
import { estado, mudar } from '../nucleo/sacola.ts'
import type { IdOcasiao } from '../nucleo/tipos.ts'
import { busca, limpar, maiuscula, reais, soNumeros } from '../nucleo/util.ts'
import { consultarCep } from './cep.ts'
import { fotoDe } from './flor.ts'

const opcao = (valor: string, texto: string) => `<option value="${valor}">${limpar(texto)}</option>`

// a entrada da loja: seis baldes, seis plaquinhas de preço. Categoria com cara de categoria, sem carrossel girando sozinho
const htmlBalde = ({ id, nome, foto, encaixe: [largura, topo, lado] }: (typeof tipos)[number], ordem: number) => `
  <li class="balde" style="--vez:${ordem};--largura:${largura}%;--topo:${topo}%;--lado:${lado}%">
    <a href="/?tipo=${id}#flores" data-filtro-link>
      <span class="balde__flores">${fotoDe(foto, '(width < 760px) 44vw, 17vw', `alt="" ${ordem < 3 ? 'fetchpriority="high"' : ''}`)}</span>
      <span class="balde__corpo"><strong>${limpar(nome)}</strong></span>
      <span class="balde__preco">desde ${reais(menorPreco(id))}</span>
    </a>
  </li>`

// balde sem flor nenhuma não vai pra calçada. Mais de seis no computador vira feira livre
const baldesCheios = () => tipos.filter((t) => Number.isFinite(menorPreco(t.id))).slice(0, 6)

export const htmlCalcada = (l: Loja) => `
  <section class="calcada" id="inicio" aria-labelledby="titulo-inicio">
    <div class="calcada__frase">
      <h1 id="titulo-inicio">Floricultura e paisagismo em ${limpar(l.cidade)}</h1>
      <p>Da primeira planta na varanda ao jardim inteiro. <a href="#encomendas" style="text-decoration:underline">Planeje seu jardim</a></p>
    </div>
    <form class="achador" data-achador aria-label="Achar flores">
      <label>Ocasião<select name="ocasiao">${opcao('', 'Todas')}${ocasioes.map((o) => opcao(o.id, o.nome)).join('')}</select></label>
      <label>Dia da entrega<select name="data">${opcao('', 'O quanto antes')}</select></label>
      <label>CEP de quem recebe<input name="cep" inputmode="numeric" autocomplete="off" placeholder="00000-000" maxlength="9" /></label>
      <button class="botao" type="submit">Ver flores</button>
      <output class="achador__resposta" data-achado></output>
    </form>
    <ul class="baldes" aria-label="Tipos de flor">${baldesCheios().map(htmlBalde).join('')}</ul>
  </section>`

export function iniciarCalcada(filtrarPor: (ocasiao: IdOcasiao | '') => void) {
  const formulario = busca<HTMLFormElement>('[data-achador]')
  if (!formulario) return () => {}
  const campo = <T extends HTMLElement>(nome: string) => formulario.elements.namedItem(nome) as unknown as T
  const dia = campo<HTMLSelectElement>('data')
  const datas = proximasDatas(loja, relogioDaLoja(loja.fuso))
  dia.innerHTML = datas.map((d) => opcao(d.data, maiuscula(d.frase))).join('')
  dia.addEventListener('change', () => mudar({ data: dia.value }))

  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const cep = campo<HTMLInputElement>('cep').value
    mudar({ data: dia.value })
    filtrarPor(campo<HTMLSelectElement>('ocasiao').value as IdOcasiao | '')
    if (!soNumeros(cep)) return
    const texto = await consultarCep(cep)
    if (texto !== null) busca('[data-achado]', formulario)!.textContent = texto
  })

  return () => {
    if (datas.some((d) => d.data === estado.data)) dia.value = estado.data
  }
}

// RNCWEB
