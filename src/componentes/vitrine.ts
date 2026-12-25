import type { Loja } from '../dados/loja.ts'
import { loja } from '../dados/loja.ts'
import { faixas, ocasioes } from '../dados/ocasioes.ts'
import type { Seda } from '../efeitos/seda.ts'
import { proximasDatas, relogioDaLoja } from '../nucleo/entrega.ts'
import { acharProduto, estado, filtrar, linkWhatsapp, mudar } from '../nucleo/sacola.ts'
import type { IdOcasiao } from '../nucleo/tipos.ts'
import { busca, limpar, menosMovimento, reais } from '../nucleo/util.ts'
import { icone } from './icones.ts'

const opcao = (valor: string | number, texto: string) => `<option value="${valor}">${limpar(texto)}</option>`

// select nativo invisível por cima do texto: no celular abre a roleta do sistema, que todo mundo já sabe usar
const lacuna = (id: string, rotulo: string, texto: string, opcoes: string) =>
  `<span class="lacuna"><span class="lacuna__texto" data-texto="${id}" aria-hidden="true">${texto}</span><select data-escolha="${id}" aria-label="${rotulo}">${opcoes}</select></span>`

const tabelaDeFotos = (id: string) => `src="/fotos/${id}.webp" srcset="/fotos/${id}-p.webp 620w, /fotos/${id}.webp 1200w" sizes="(width < 760px) 80vw, 46vw"`

export const htmlVitrine = (l: Loja) => {
  const primeira = ocasioes[0]!
  const produto = acharProduto(primeira.vitrine)!
  return `
  <section class="vitrine" id="inicio" data-vitrine>
    <canvas class="vitrine__seda" aria-hidden="true"></canvas>
    <div class="vitrine__texto">
      <h1 class="oculto">${limpar(l.nome)}, floricultura em ${limpar(l.cidade)} com entrega no mesmo dia</h1>
      <form class="frase" aria-label="Escolha suas flores" onsubmit="return false">
        <span>Flores para</span>
        <span>${lacuna('ocasiao', 'Para quem são as flores', primeira.frase, ocasioes.map((o) => opcao(o.id, o.frase)).join('') + opcao('todas', 'qualquer motivo'))}</span>
        <span>${lacuna('faixa', 'Quanto quer gastar', faixas[0]!.frase, faixas.map((f) => opcao(f.valor, f.frase)).join(''))}</span>
        <span>chegando ${lacuna('data', 'Dia da entrega', 'hoje', opcao('', 'hoje'))}</span>
      </form>
      <div class="vitrine__acoes">
        <a class="botao" href="#buques" data-ver-buques>Ver ${filtrar(primeira.id, 0).length} buquês</a>
        <a class="ligacao" target="_blank" rel="noopener" href="${linkWhatsapp(l.whatsapp, 'Oi! Me ajuda a escolher umas flores?')}">${icone('whatsapp')} Me ajuda a escolher</a>
      </div>
    </div>
    <div class="vitrine__palco">
      <img class="vitrine__buque" data-buque ${tabelaDeFotos(produto.id)} alt="${limpar(produto.nome)}" fetchpriority="high" />
      <button class="etiqueta" type="button" data-abrir="${produto.id}" data-etiqueta>
        <span class="etiqueta__nome">${limpar(produto.nome)}</span><span class="etiqueta__preco">${reais(produto.preco)}</span>
      </button>
    </div>
  </section>`
}

export function iniciarVitrine(seda: Seda | null) {
  const raiz = busca('[data-vitrine]')!
  const buque = busca<HTMLImageElement>('[data-buque]', raiz)!
  const etiqueta = busca('[data-etiqueta]', raiz)!
  const escolha = (id: string) => busca<HTMLSelectElement>(`[data-escolha="${id}"]`, raiz)!
  let naVitrine: string = ocasioes[0]!.vitrine
  let troca = 0

  const relogio = relogioDaLoja(loja.fuso)
  const datas = proximasDatas(loja, relogio)
  escolha('data').innerHTML = datas.map((d) => opcao(d.data, d.frase)).join('')
  if (!datas.some((d) => d.data === estado.data)) estado.data = datas[0]?.data ?? ''

  raiz.addEventListener('change', (evento) => {
    const campo = evento.target as HTMLSelectElement
    if (campo.dataset.escolha === 'ocasiao') mudar({ ocasiao: campo.value as IdOcasiao | 'todas' })
    if (campo.dataset.escolha === 'faixa') mudar({ faixa: Number(campo.value) })
    if (campo.dataset.escolha === 'data') mudar({ data: campo.value })
  })

  async function trocarBuque(id: string) {
    const produto = acharProduto(id)!
    const vez = ++troca
    const nova = new Image()
    nova.srcset = `/fotos/${id}-p.webp 620w, /fotos/${id}.webp 1200w`
    nova.sizes = buque.sizes
    const parado = menosMovimento()
    // baixa a foto enquanto a anterior desce, senão entra um buraco no lugar do buquê
    await Promise.all([
      nova.decode().catch(() => {}),
      parado ? null : buque.animate({ transform: ['none', 'translateY(105%) rotate(-7deg)'] }, { duration: 380, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }).finished,
      parado ? null : etiqueta.animate({ opacity: [1, 0] }, { duration: 200, fill: 'forwards' }).finished,
    ])
    if (vez !== troca) return
    buque.srcset = nova.srcset
    buque.src = `/fotos/${id}.webp`
    buque.alt = produto.nome
    etiqueta.dataset.abrir = id
    busca('.etiqueta__nome', etiqueta)!.textContent = produto.nome
    busca('.etiqueta__preco', etiqueta)!.textContent = reais(produto.preco)
    for (const a of [...buque.getAnimations(), ...etiqueta.getAnimations()]) a.cancel()
    if (parado) return
    buque.animate(
      { transform: ['translateY(105%) rotate(9deg)', 'translateY(-3%) rotate(-1.5deg)', 'none'], offset: [0, 0.7, 1] },
      { duration: 820, easing: 'cubic-bezier(.2,.8,.3,1)' },
    )
    etiqueta.animate(
      { opacity: [0, 1, 1, 1, 1], transform: ['rotate(-26deg)', 'rotate(17deg)', 'rotate(-9deg)', 'rotate(4deg)', 'rotate(0)'] },
      { duration: 1500, delay: 260, easing: 'ease-in-out', fill: 'backwards' },
    )
  }

  function pintar() {
    const ocasiao = ocasioes.find((o) => o.id === estado.ocasiao)
    escolha('ocasiao').value = estado.ocasiao
    escolha('faixa').value = String(estado.faixa)
    escolha('data').value = estado.data
    for (const id of ['ocasiao', 'faixa', 'data']) busca(`[data-texto="${id}"]`, raiz)!.textContent = escolha(id).selectedOptions[0]?.text ?? ''

    const lista = filtrar(estado.ocasiao, estado.faixa)
    busca('[data-ver-buques]', raiz)!.textContent = lista.length > 1 ? `Ver ${lista.length} buquês` : lista.length ? 'Ver 1 buquê' : 'Ver o que temos'

    const papel = ocasiao?.seda ?? 'rosa'
    if (document.body.dataset.seda !== papel) {
      document.body.dataset.seda = papel
      seda?.embrulhar()
    }
    // a vitrine respeita o orçamento: mostrar buquê de R$ 350 pra quem pediu até 150 é tiro no pé
    const destaque = lista.find((p) => p.id === ocasiao?.vitrine) ?? lista[0]
    if (destaque && destaque.id !== naVitrine) {
      naVitrine = destaque.id
      void trocarBuque(destaque.id)
    }
  }

  return pintar
}

// RNCWEB
