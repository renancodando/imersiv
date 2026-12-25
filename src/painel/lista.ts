import { busca, buscaTodos, campo, emDinheiro, escolha, icone, lerDinheiro, limpar } from './pecas.ts'

type Item = Record<string, unknown>

export interface CampoDaLista {
  chave: string
  rotulo: string
  tipo?: 'text' | 'area' | 'dinheiro' | 'numero' | 'escolha' | 'liga' | 'date' | 'linhas' | 'cep'
  opcoes?: [string, string][]
  dica?: string
  extra?: string
  // esconde o campo quando não faz sentido pra este item
  so?: (item: Item) => boolean
}

export interface OpcoesDaLista<T> {
  itens: T[]
  campos: CampoDaLista[]
  novo: () => T
  adicionar: string
  semNada: string
  minimo?: number
  ordenar?: boolean
  // desenho ao lado do item (balde, prévia). Redesenha enquanto a pessoa digita
  previa?: (item: T) => string
  aoMudar: () => void
}

// lista que edita na própria linha: categorias, cupons, zonas, recados. Um componente em vez de oito quase iguais
export function listaEditavel<T extends object>(raiz: HTMLElement, o: OpcoesDaLista<T>) {
  const itens = o.itens as Item[]
  const visiveis = (item: Item) => o.campos.filter((c) => !c.so || c.so(item))

  const desenharCampo = (item: Item, c: CampoDaLista, i: number) => {
    const nome = `${c.chave}-${i}`
    const valor = item[c.chave]
    const extra = `data-campo="${c.chave}" ${c.extra ?? ''}`
    if (c.tipo === 'escolha') return escolha(c.rotulo, nome, c.opcoes!, String(valor), extra)
    if (c.tipo === 'liga') return `<label class="chave"><input type="checkbox" role="switch" name="${nome}" ${extra} ${valor ? 'checked' : ''} /><span><b>${c.rotulo}</b></span></label>`
    const texto = c.tipo === 'linhas' ? (valor as string[]).join('\n') : c.tipo === 'cep' ? String(valor).replace(/(\d{5})(\d{3})/, '$1-$2') : String(valor)
    const tipo = c.tipo === 'linhas' ? 'area' : c.tipo === 'cep' || !c.tipo ? 'text' : c.tipo === 'numero' ? 'number' : c.tipo
    return campo(c.rotulo, nome, c.tipo === 'dinheiro' ? (valor as number) : texto, { tipo, dica: c.dica ?? '', extra: `${extra} ${c.tipo === 'cep' ? 'inputmode="numeric" maxlength="9"' : ''}`, classe: c.tipo === 'linhas' || c.tipo === 'area' ? 'campo--largo' : '' })
  }

  const desenharItem = (item: Item, i: number) => `
    <li class="linha-editavel ${o.previa ? 'linha-editavel--previa' : ''}" data-item="${i}">
      ${o.previa ? `<div class="linha-editavel__previa" data-previa>${o.previa(item as T)}</div>` : ''}
      <div class="linha-editavel__campos">${visiveis(item).map((c) => desenharCampo(item, c, i)).join('')}</div>
      <div class="linha-editavel__botoes">
        ${o.ordenar === false ? '' : `<button type="button" data-mover="-1" aria-label="Subir" ${i ? '' : 'disabled'}>${icone('subir')}</button>
        <button type="button" data-mover="1" aria-label="Descer" ${i < itens.length - 1 ? '' : 'disabled'}>${icone('descer')}</button>`}
        <button type="button" data-tirar aria-label="Tirar da lista" ${itens.length <= (o.minimo ?? 0) ? 'disabled' : ''}>${icone('lixo')}</button>
      </div>
    </li>`

  function desenhar() {
    raiz.innerHTML = `${itens.length ? `<ol class="lista-editavel">${itens.map(desenharItem).join('')}</ol>` : `<p class="miudo">${o.semNada}</p>`}
      <button class="botao botao--claro" type="button" data-adicionar>${icone('mais')} ${limpar(o.adicionar)}</button>`
  }

  const ler = (entrada: HTMLInputElement, c: CampoDaLista): unknown => {
    if (c.tipo === 'liga') return entrada.checked
    if (c.tipo === 'dinheiro') return lerDinheiro(entrada.value)
    if (c.tipo === 'numero') return Number(entrada.value)
    if (c.tipo === 'linhas') return entrada.value.split('\n').map((l) => l.trim()).filter(Boolean)
    if (c.tipo === 'cep') return entrada.value.replace(/\D/g, '')
    return entrada.value
  }

  raiz.addEventListener('input', (e) => {
    const entrada = e.target as HTMLInputElement
    const c = o.campos.find((x) => x.chave === entrada.dataset.campo)
    const linha = entrada.closest<HTMLElement>('[data-item]')
    if (!c || !linha) return
    const item = itens[Number(linha.dataset.item)]!
    item[c.chave] = ler(entrada, c)
    if (o.previa) busca('[data-previa]', linha)!.innerHTML = o.previa(item as T)
    // trocar o tipo do cupom muda quais campos existem
    if (c.tipo === 'escolha' && o.campos.some((x) => x.so)) {
      desenhar()
      busca(`[name="${entrada.name}"]`, raiz)?.focus()
    }
    o.aoMudar()
  })
  raiz.addEventListener('change', (e) => {
    const entrada = e.target as HTMLInputElement
    if ('dinheiro' in entrada.dataset) entrada.value = emDinheiro(lerDinheiro(entrada.value))
  })
  raiz.addEventListener('click', (e) => {
    const alvo = (e.target as HTMLElement).closest('button')
    if (!alvo) return
    const i = Number(alvo.closest<HTMLElement>('[data-item]')?.dataset.item)
    if ('adicionar' in alvo.dataset) {
      itens.push(o.novo() as Item)
      desenhar()
      buscaTodos<HTMLInputElement>(`[data-item="${itens.length - 1}"] input, [data-item="${itens.length - 1}"] textarea`, raiz)[0]?.focus()
    } else if ('tirar' in alvo.dataset) {
      itens.splice(i, 1)
      desenhar()
      busca('[data-adicionar]', raiz)!.focus()
    } else if (alvo.dataset.mover) {
      const para = i + Number(alvo.dataset.mover)
      itens.splice(para, 0, ...itens.splice(i, 1))
      desenhar()
      const mesmo = busca<HTMLButtonElement>(`[data-item="${para}"] [data-mover="${alvo.dataset.mover}"]`, raiz)!
      ;(mesmo.disabled ? busca(`[data-item="${para}"] [data-tirar]`, raiz)! : mesmo).focus()
    } else return
    o.aoMudar()
  })

  desenhar()
  return { itens: itens as unknown as T[] }
}

// RNCWEB
