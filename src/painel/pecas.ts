import { icone } from '../componentes/icones.ts'
import { busca, buscaTodos, limpar, reais } from '../nucleo/util.ts'

export { busca, buscaTodos, icone, limpar, reais }

// ---------- números e datas ----------
export const emDinheiro = (n: number) => (n ? n.toFixed(2).replace('.', ',') : n === 0 ? '0' : '')

// "1.234,50", "1234.5" e "R$ 1.234" são a mesma coisa pra quem digita com pressa
export function lerDinheiro(texto: string) {
  const limpo = texto.replace(/[^\d.,-]/g, '')
  if (!limpo) return 0
  const virgula = limpo.lastIndexOf(',')
  const ponto = limpo.lastIndexOf('.')
  if (virgula > ponto) return Number(limpo.replace(/\./g, '').replace(',', '.'))
  const casas = limpo.length - ponto - 1
  return Number(ponto >= 0 && casas !== 3 ? limpo.replace(/,/g, '') : limpo.replace(/[.,]/g, ''))
}

export const dataCurta = (data: string) => data.slice(0, 10).split('-').reverse().slice(0, 2).join('/')
export const dataInteira = (data: string) => data.slice(0, 10).split('-').reverse().join('/')
export const quando = (iso: string, fuso: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: fuso }).format(new Date(iso)).replace(',', ' às')

export function haQuanto(iso: string) {
  const minutos = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60_000))
  if (minutos < 2) return 'agora'
  if (minutos < 60) return `há ${minutos} min`
  if (minutos < 1440) return `há ${Math.floor(minutos / 60)}h`
  const dias = Math.floor(minutos / 1440)
  return dias === 1 ? 'ontem' : `há ${dias} dias`
}

export const plural = (n: number, um: string, muitos: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? um : muitos}`

export const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function novoId(nome: string, usados: string[]) {
  const base = semAcento(nome).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50).replace(/-+$/, '') || 'item'
  let id = base
  for (let n = 2; usados.includes(id); n++) id = `${base}-${n}`
  return id
}

// ---------- avisos ----------
// com gaveta aberta, tudo fora dela fica sem clique. O aviso muda pra dentro e sobe pra camada da frente
function acomodarAvisos() {
  const lugar = busca('[data-avisos]')!
  const dono = buscaTodos('dialog[open]').at(-1) ?? document.body
  if (lugar.parentElement !== dono) dono.append(lugar)
  if (!lugar.showPopover) return
  lugar.popover = 'manual'
  if (lugar.matches(':popover-open')) lugar.hidePopover()
  lugar.showPopover()
}

export function avisar(texto: string, { erro = false, ligacao, desfazer }: { erro?: boolean; ligacao?: { nome: string; href: string }; desfazer?: () => void } = {}) {
  const lugar = busca('[data-avisos]')!
  const aviso = document.createElement('div')
  aviso.className = `aviso ${erro ? 'aviso--erro' : ''}`
  aviso.innerHTML = `<p>${limpar(texto)}</p>${ligacao ? `<a class="botao" target="_blank" rel="noopener" href="${limpar(ligacao.href)}">${icone('whatsapp')} ${limpar(ligacao.nome)}</a>` : ''}${desfazer ? '<button type="button" data-desfazer>Desfazer</button>' : ''}<button type="button" class="aviso__fechar" aria-label="Fechar aviso">${icone('fechar')}</button>`
  acomodarAvisos()
  lugar.append(aviso)
  while (lugar.children.length > 3) lugar.firstElementChild!.remove()
  const tirar = () => {
    aviso.remove()
    if (!lugar.children.length && lugar.popover && lugar.matches(':popover-open')) lugar.hidePopover()
  }
  const relogio = setTimeout(tirar, erro || ligacao || desfazer ? 12_000 : 4_000)
  aviso.addEventListener('click', (e) => {
    const alvo = e.target as HTMLElement
    if (alvo.closest('[data-desfazer]')) desfazer!()
    if (!alvo.closest('button, a')) return
    clearTimeout(relogio)
    tirar()
  })
}

export async function tentar<T>(tarefa: () => Promise<T>, certo = ''): Promise<T | undefined> {
  try {
    const valor = await tarefa()
    if (certo) avisar(certo)
    return valor
  } catch (erro) {
    avisar((erro as Error).message || 'Não deu certo. Tente de novo.', { erro: true })
    if (!('status' in (erro as Error)) && (erro as Error).constructor === TypeError) console.error(erro)
    return undefined
  }
}

// botão que demora trava até responder. Dois toques nervosos viravam dois pedidos
export async function ocupar<T>(botao: HTMLElement | null, tarefa: () => Promise<T>) {
  if (botao?.ariaBusy === 'true') return undefined
  if (botao) botao.ariaBusy = 'true'
  try {
    return await tarefa()
  } finally {
    if (botao) botao.ariaBusy = null
  }
}

// ---------- gaveta lateral e perguntas ----------
export function abrirGaveta(titulo: string, miolo: string, { classe = '', aoFechar, antesDeFechar }: { classe?: string; aoFechar?: () => void; antesDeFechar?: () => Promise<boolean> } = {}) {
  const gaveta = document.createElement('dialog')
  gaveta.className = `gaveta gaveta--painel ${classe}`
  gaveta.setAttribute('aria-label', titulo)
  gaveta.innerHTML = `<header class="gaveta__topo"><h2 tabindex="-1">${limpar(titulo)}</h2><button class="fechar" type="button" data-fechar aria-label="Fechar">${icone('fechar')}</button></header><div class="gaveta__miolo">${miolo}</div>`
  document.body.append(gaveta)
  const fechar = async () => {
    if (!antesDeFechar || (await antesDeFechar())) gaveta.close()
  }
  gaveta.addEventListener('cancel', (e) => {
    if (e.target !== gaveta) return
    e.preventDefault()
    void fechar()
  })
  gaveta.addEventListener('pointerdown', (e) => e.target === gaveta && void fechar())
  gaveta.addEventListener('click', (e) => (e.target as HTMLElement).closest('[data-fechar]') && void fechar())
  gaveta.addEventListener('close', () => {
    aoFechar?.()
    acomodarAvisos()
    setTimeout(() => gaveta.remove(), 500)
  })
  gaveta.showModal()
  busca('h2', gaveta)!.focus()
  return { gaveta, miolo: busca('.gaveta__miolo', gaveta)!, fechar: () => gaveta.close() }
}

export function perguntar(pergunta: string, { detalhe = '', sim = 'Confirmar', nao = 'Voltar', grave = false } = {}) {
  return new Promise<boolean>((responder) => {
    const caixa = document.createElement('dialog')
    caixa.className = 'recorte pergunta'
    caixa.setAttribute('role', 'alertdialog')
    caixa.setAttribute('aria-label', pergunta)
    caixa.innerHTML = `<form method="dialog"><h2>${limpar(pergunta)}</h2>${detalhe ? `<p>${limpar(detalhe)}</p>` : ''}<div class="pergunta__botoes"><button class="botao botao--claro" value="nao">${limpar(nao)}</button><button class="botao ${grave ? '' : 'botao--tinta'}" value="sim">${limpar(sim)}</button></div></form>`
    document.body.append(caixa)
    caixa.addEventListener('close', () => {
      acomodarAvisos()
      caixa.remove()
      responder(caixa.returnValue === 'sim')
    })
    caixa.showModal()
  })
}

// ---------- pedaços de tela ----------
export const vazio = (titulo: string, texto: string, botao = '') => `<div class="vazio"><h3>${titulo}</h3><p>${texto}</p>${botao}</div>`

export const abas = (nome: string, lista: [href: string, nome: string][], atual: string) =>
  `<nav class="abas" aria-label="${nome}">${lista.map(([href, texto]) => `<a href="#/${href}" ${href === atual ? 'aria-current="page"' : ''}>${texto}</a>`).join('')}</nav>`

export const opcoes = (lista: [valor: string, nome: string][], atual: string) =>
  lista.map(([v, n]) => `<option value="${limpar(v)}" ${v === atual ? 'selected' : ''}>${limpar(n)}</option>`).join('')

export function campo(rotulo: string, nome: string, valor: string | number, { tipo = 'text', dica = '', extra = '', classe = '' } = {}) {
  const dinheiro = tipo === 'dinheiro'
  const texto = dinheiro ? emDinheiro(Number(valor)) : String(valor)
  const comum = `name="${nome}" ${dica ? `aria-describedby="dica-${nome}"` : ''} ${extra}`
  return `<label class="campo ${classe} ${dinheiro ? 'campo--dinheiro' : ''}"><span>${rotulo}</span>${tipo === 'area'
    ? `<textarea ${comum}>${limpar(texto)}</textarea>`
    : `<input type="${dinheiro ? 'text' : tipo}" ${dinheiro ? 'inputmode="decimal" data-dinheiro' : ''} value="${limpar(texto)}" ${comum} />`}${dica ? `<small id="dica-${nome}">${dica}</small>` : ''}</label>`
}

export const escolha = (rotulo: string, nome: string, lista: [string, string][], atual: string, extra = '') =>
  `<label class="campo"><span>${rotulo}</span><select name="${nome}" ${extra}>${opcoes(lista, atual)}</select></label>`

export const chaveLiga = (rotulo: string, nome: string, ligada: boolean, dica = '') =>
  `<label class="chave"><input type="checkbox" role="switch" name="${nome}" ${ligada ? 'checked' : ''} /><span><b>${rotulo}</b>${dica ? `<small>${dica}</small>` : ''}</span></label>`

// redesenhar a tela joga o foco no lixo. Quem usa teclado agradece este remendo
export function repintar(raiz: HTMLElement, html: string) {
  const foco = raiz.contains(document.activeElement) ? document.activeElement!.getAttribute('data-foco') : null
  raiz.innerHTML = html
  if (foco) busca(`[data-foco="${CSS.escape(foco)}"]`, raiz)?.focus({ preventScroll: true })
}

// ---------- arquivos ----------
export function baixar(nome: string, conteudo: string, tipo = 'text/csv') {
  const ligacao = document.createElement('a')
  ligacao.href = URL.createObjectURL(new Blob([conteudo], { type: `${tipo};charset=utf-8` }))
  ligacao.download = nome
  ligacao.click()
  setTimeout(() => URL.revokeObjectURL(ligacao.href), 10_000)
}

// ponto e vírgula e a marca no começo: sem isso o Excel brasileiro joga tudo numa coluna só e quebra os acentos
export function planilha(cabecalho: string[], linhas: (string | number)[][]) {
  const celula = (v: string | number) => {
    if (typeof v === 'number') return v.toFixed(2).replace('.', ',').replace(/,00$/, '')
    // texto que começa com = vira fórmula quando abre. Cliente engraçadinho não roda conta no computador da loja
    return `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`
  }
  return `\ufeff${[cabecalho, ...linhas].map((l) => l.map(celula).join(';')).join('\r\n')}`
}

// RNCWEB
