import qrcode from 'qrcode-generator'
import type { Loja } from '../dados/loja.ts'
import { loja } from '../dados/loja.ts'
import { extras, tamanhos } from '../dados/produtos.ts'
import { buscarCep, periodos, proximasDatas, relogioDaLoja, taxaPorCep } from '../nucleo/entrega.ts'
import { pixCopiaECola } from '../nucleo/pix.ts'
import { acharProduto, ajustar, estado, linkWhatsapp, mensagemDoPedido, mudar, precoDe, quantidadeTotal, subtotal } from '../nucleo/sacola.ts'
import { busca, buscaTodos, limpar, maiuscula, reais, soNumeros } from '../nucleo/util.ts'
import { icone } from './icones.ts'

const mascaraCep = (texto: string) => soNumeros(texto).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')

export const htmlGaveta = (l: Loja) => `
  <dialog class="gaveta" data-gaveta aria-labelledby="gaveta-titulo">
    <div class="gaveta__topo">
      <button class="fechar" type="button" data-passo-ir="sacola" data-voltar aria-label="Voltar para a sacola" hidden>${icone('voltar')}</button>
      <h2 id="gaveta-titulo" tabindex="-1">Sua sacola</h2>
      <button class="fechar" type="button" data-fechar aria-label="Fechar">${icone('fechar')}</button>
    </div>
    <div class="gaveta__passo" data-passo="sacola"></div>
    <form class="gaveta__passo" data-passo="entrega" hidden>
      <fieldset class="escolha-dupla">
        <legend>Como prefere?</legend>
        <label><input type="radio" name="modo" value="entrega" checked /> Entregar</label>
        <label><input type="radio" name="modo" value="retirada" /> Retirar na loja</label>
      </fieldset>
      <div class="dupla">
        <label class="campo">Dia<select name="data" required></select></label>
        <label class="campo">Período<select name="periodo" required></select></label>
      </div>
      <label class="campo">Quem vai receber<input name="recebedor" required maxlength="80" autocomplete="off" placeholder="Nome da pessoa" /></label>
      <div data-so-entrega>
        <label class="campo">Telefone de quem recebe (opcional)<input name="telefone" type="tel" maxlength="20" autocomplete="off" placeholder="Só se precisar achar o endereço" /></label>
        <label class="marcar"><input type="checkbox" name="surpresa" /> É surpresa, não liguem para essa pessoa</label>
        <label class="campo">CEP<input name="cep" inputmode="numeric" maxlength="9" required placeholder="00000-000" autocomplete="off" /></label>
        <p class="gaveta__cep" data-aviso-cep role="status"></p>
        <label class="campo">Rua e bairro<input name="rua" required maxlength="140" autocomplete="off" /></label>
        <div class="dupla">
          <label class="campo">Número<input name="numero" required maxlength="12" autocomplete="off" /></label>
          <label class="campo">Complemento<input name="complemento" maxlength="60" autocomplete="off" placeholder="Apto, bloco" /></label>
        </div>
      </div>
      <label class="campo">Recado do cartão<textarea name="recado" rows="3" maxlength="180" placeholder="Pode deixar em branco"></textarea></label>
      <label class="campo">Seu nome<input name="comprador" required maxlength="80" autocomplete="name" /></label>
      <label class="campo">Pagamento<select name="pagamento"><option>Pix</option><option>Cartão de crédito, por link</option><option>Dinheiro</option></select></label>
      <div class="gaveta__fecho">
        <dl class="conta" data-conta-entrega></dl>
        <button class="botao botao--largo" type="submit">${icone('whatsapp')} Enviar pedido no WhatsApp</button>
        <p class="miudo">${l.demonstracao ? 'Demonstração: o pedido abre no WhatsApp para você ver como chega. Nada é cobrado.' : 'Você confirma tudo com a loja antes de pagar.'}</p>
      </div>
    </form>
    <div class="gaveta__passo" data-passo="pronto" hidden></div>
  </dialog>`

type Passo = 'sacola' | 'entrega' | 'pronto'
const titulos: Record<Passo, string> = { sacola: 'Sua sacola', entrega: 'Para onde vai?', pronto: 'Pedido montado' }

export function iniciarGaveta() {
  const gaveta = busca<HTMLDialogElement>('[data-gaveta]')!
  const formulario = busca<HTMLFormElement>('form[data-passo="entrega"]', gaveta)!
  const parte = (nome: Passo) => busca(`[data-passo="${nome}"]`, gaveta)!
  const campo = <T extends HTMLElement = HTMLInputElement>(nome: string) => formulario.elements.namedItem(nome) as unknown as T
  let cepConsultado = ''

  const retirada = () => new FormData(formulario).get('modo') === 'retirada'
  const taxaAtual = () => (retirada() ? { atende: true as const, zona: '', taxa: 0 } : taxaPorCep(campo('cep').value, subtotal(), loja.entrega))

  function ir(passo: Passo) {
    for (const p of buscaTodos('[data-passo]', gaveta)) p.hidden = p.dataset.passo !== passo
    busca('[data-voltar]', gaveta)!.hidden = passo === 'sacola'
    const titulo = busca('#gaveta-titulo', gaveta)!
    titulo.textContent = titulos[passo]
    if (passo === 'entrega') prepararEntrega()
    if (gaveta.open) titulo.focus()
    gaveta.scrollTo({ top: 0 })
  }

  function desenharSacola() {
    if (!estado.itens.length) {
      parte('sacola').innerHTML = `<div class="gaveta__vazia"><p>Nada por aqui ainda. Escolha um buquê e ele aparece nesta sacola.</p><button class="botao" type="button" data-fechar>Escolher flores</button></div>`
      return
    }
    parte('sacola').innerHTML = `
      <ul class="itens">${estado.itens.map((i, n) => {
        const p = acharProduto(i.produto)!
        return `<li class="item">
          <span class="item__foto" data-seda="${p.seda}"><img src="/fotos/${p.id}-p.webp" alt="" /></span>
          <span class="item__nome"><strong>${limpar(p.nome)}</strong><small>${tamanhos.find((t) => t.id === i.tamanho)!.nome}</small></span>
          <span class="item__preco">${reais(precoDe(i.produto, i.tamanho) * i.quantidade)}</span>
          <span class="passos"><button type="button" data-ajuste="-1" data-posicao="${n}" aria-label="Tirar um ${limpar(p.nome)}">${icone('menos')}</button><span>${i.quantidade}</span><button type="button" data-ajuste="1" data-posicao="${n}" aria-label="Mais um ${limpar(p.nome)}">${icone('mais')}</button></span>
        </li>`
      }).join('')}</ul>
      <fieldset class="mimos"><legend>Vai mais alguma coisa junto?</legend>
        ${extras.map((x) => `<label><input type="checkbox" data-extra="${x.id}" ${estado.extras.includes(x.id) ? 'checked' : ''} /><span>${x.nome}</span><span>${reais(x.preco)}</span></label>`).join('')}
      </fieldset>
      <div class="gaveta__fecho">
        <dl class="conta"><div class="conta__total"><dt>Subtotal</dt><dd>${reais(subtotal())}</dd></div></dl>
        ${avisoFrete()}
        <button class="botao botao--largo" type="button" data-passo-ir="entrega">Escolher a entrega</button>
      </div>`
  }

  function avisoFrete() {
    const falta = loja.entrega.gratisAcimaDe - subtotal()
    if (!loja.entrega.gratisAcimaDe) return ''
    return `<p class="miudo">${falta > 0 ? `Faltam ${reais(falta)} para a entrega sair de graça.` : 'Sua entrega saiu de graça.'}</p>`
  }

  function prepararEntrega() {
    const relogio = relogioDaLoja(loja.fuso)
    const datas = proximasDatas(loja, relogio, 14)
    const data = campo<HTMLSelectElement>('data')
    data.innerHTML = datas.map((d) => `<option value="${d.data}">${maiuscula(d.frase)}</option>`).join('')
    if (datas.some((d) => d.data === estado.data)) data.value = estado.data
    preencherPeriodos()
    campo<HTMLTextAreaElement>('recado').value = estado.recado
    if (estado.cep && !campo('cep').value) campo('cep').value = estado.cep
    void conferirCep()
    desenharConta()
  }

  function preencherPeriodos() {
    const lista = periodos(campo<HTMLSelectElement>('data').value, relogioDaLoja(loja.fuso), loja)
    campo<HTMLSelectElement>('periodo').innerHTML = lista.map((p) => `<option>${p}</option>`).join('')
  }

  function desenharConta() {
    const resposta = taxaAtual()
    const taxa = resposta?.atende ? resposta.taxa : 0
    const texto = retirada() ? 'Retirada na loja' : !resposta ? 'Coloque o CEP' : !resposta.atende ? 'Fora da área' : taxa ? reais(taxa) : 'Grátis'
    busca('[data-conta-entrega]', gaveta)!.innerHTML = `
      <div><dt>Flores e mimos</dt><dd>${reais(subtotal())}</dd></div>
      <div><dt>Entrega</dt><dd>${texto}</dd></div>
      <div class="conta__total"><dt>Total</dt><dd>${reais(subtotal() + taxa)}</dd></div>`
  }

  async function conferirCep() {
    const cep = soNumeros(campo('cep').value)
    const aviso = busca('[data-aviso-cep]', gaveta)!
    const resposta = taxaPorCep(cep, subtotal(), loja.entrega)
    campo('cep').setCustomValidity(retirada() || resposta?.atende ? '' : resposta ? 'Ainda não entregamos nesse CEP' : 'Digite os 8 números do CEP')
    if (!resposta) aviso.textContent = ''
    if (resposta && !resposta.atende) aviso.textContent = 'Ainda não entregamos nesse CEP. Dá para retirar na loja ou combinar pelo WhatsApp.'
    if (!resposta?.atende || cep === cepConsultado) return
    cepConsultado = cep
    aviso.textContent = 'Procurando a rua.'
    const endereco = await buscarCep(cep)
    if (cep !== soNumeros(campo('cep').value)) return
    aviso.textContent = endereco ? endereco.cidade : 'Não achamos a rua desse CEP. Escreva o endereço completo.'
    if (endereco?.rua) campo('rua').value = [endereco.rua, endereco.bairro, endereco.cidade].filter(Boolean).join(', ')
  }

  function enviar() {
    const d = Object.fromEntries(new FormData(formulario)) as Record<string, string>
    const resposta = taxaAtual()
    const taxa = resposta?.atende ? resposta.taxa : 0
    const total = Math.round((subtotal() + taxa) * 100) / 100
    const codigo = `F${Date.now().toString(36).slice(-5).toUpperCase()}`
    const texto = mensagemDoPedido({
      codigo, taxa,
      comprador: d.comprador!.trim(),
      recebedor: d.recebedor!.trim(),
      telefoneRecebedor: d.telefone?.trim() ?? '',
      retirada: retirada(),
      data: campo<HTMLSelectElement>('data').selectedOptions[0]!.text.toLowerCase() + ` (${d.data!.split('-').reverse().join('/')})`,
      periodo: d.periodo!,
      endereco: [d.rua, d.numero && `nº ${d.numero}`, d.complemento].filter(Boolean).join(', ') + (d.cep ? `, CEP ${d.cep}` : ''),
      surpresa: !!d.surpresa && !retirada(),
      recado: d.recado!.trim(),
      pagamento: d.pagamento!,
    }, loja.nome)
    const link = linkWhatsapp(loja.whatsapp, texto)
    // o navegador de dentro do Instagram bloqueia janela nova calado. Sem conferir, o cliente jura que pediu
    const conversa = window.open(link, '_blank')
    if (conversa) conversa.opener = null
    mostrarPronto(codigo, link, total, d.pagamento === 'Pix', !!conversa)
  }

  function mostrarPronto(codigo: string, link: string, total: number, querPix: boolean, abriu: boolean) {
    const { chave, titular, cidade } = loja.pix
    const pix = querPix && chave ? pixCopiaECola({ chave, titular: titular || loja.nome, cidade: cidade || loja.cidade, valor: total, pedido: codigo }) : ''
    let qr = ''
    if (pix) {
      const desenho = qrcode(0, 'M')
      desenho.addData(pix)
      desenho.make()
      qr = desenho.createSvgTag({ scalable: true, margin: 2 })
    }
    parte('pronto').innerHTML = `
      <p class="pronto__total">${reais(total)}</p>
      <p>${abriu ? `Seu pedido ${codigo} abriu no WhatsApp. Toque em enviar por lá` : `Falta enviar o pedido ${codigo}. Abra o WhatsApp no botão abaixo e toque em enviar`} para a loja receber e confirmar as flores do dia.</p>
      <a class="botao botao--largo" href="${link}" target="_blank" rel="noopener">${icone('whatsapp')} ${abriu ? 'Abrir o WhatsApp de novo' : 'Abrir o WhatsApp'}</a>
      ${pix ? `<div class="pix"><h3>Pix com o valor certo</h3><p>Pague depois que a loja confirmar.</p><div class="pix__qr">${qr}</div><textarea readonly rows="3" aria-label="Pix copia e cola">${limpar(pix)}</textarea><button class="botao botao--claro botao--largo" type="button" data-copiar-pix>Copiar código Pix</button></div>` : ''}
      ${querPix && !chave && loja.demonstracao ? '<p class="miudo">Com a chave Pix da loja cadastrada, o QR Code com o valor exato aparece aqui.</p>' : ''}
      <button class="ligacao" type="button" data-novo>Terminei, limpar a sacola</button>`
    ir('pronto')
  }

  gaveta.addEventListener('click', async (evento) => {
    const alvo = evento.target as HTMLElement
    if (alvo === gaveta || alvo.closest('[data-fechar]')) return gaveta.close()
    const passo = alvo.closest<HTMLElement>('[data-passo-ir]')
    if (passo) return ir(passo.dataset.passoIr as Passo)
    const ajuste = alvo.closest<HTMLElement>('[data-ajuste]')
    if (ajuste) {
      const { posicao, ajuste: passoAjuste } = ajuste.dataset
      ajustar(Number(posicao), Number(passoAjuste))
      // a lista foi redesenhada: devolve o foco pro botão equivalente, senão o teclado se perde
      busca(`[data-posicao="${posicao}"][data-ajuste="${passoAjuste}"]`, gaveta)?.focus()
      return
    }
    if (alvo.closest('[data-novo]')) {
      mudar({ itens: [], extras: [], recado: '' })
      gaveta.close()
      return
    }
    const copiar = alvo.closest('[data-copiar-pix]')
    if (copiar) {
      const codigo = busca<HTMLTextAreaElement>('.pix textarea', gaveta)!
      codigo.select()
      await navigator.clipboard?.writeText(codigo.value).catch(() => {})
      copiar.textContent = 'Código copiado'
    }
  })

  gaveta.addEventListener('change', (evento) => {
    const alvo = evento.target as HTMLInputElement
    if (alvo.dataset.extra) {
      const id = alvo.dataset.extra
      mudar({ extras: alvo.checked ? [...estado.extras, id] : estado.extras.filter((x) => x !== id) })
      busca(`[data-extra="${id}"]`, gaveta)?.focus()
    }
    if (alvo.name === 'data') {
      mudar({ data: alvo.value })
      preencherPeriodos()
    }
    if (alvo.name === 'modo') {
      const bloco = busca('[data-so-entrega]', gaveta)!
      bloco.hidden = retirada()
      for (const c of buscaTodos<HTMLInputElement>('input', bloco)) c.disabled = retirada()
      void conferirCep()
      desenharConta()
    }
  })

  formulario.addEventListener('input', (evento) => {
    const alvo = evento.target as HTMLInputElement
    if (alvo.name === 'cep') {
      alvo.value = mascaraCep(alvo.value)
      if (alvo.value.length === 9) mudar({ cep: alvo.value })
      void conferirCep()
      desenharConta()
    }
    if (alvo.name === 'recado') mudar({ recado: alvo.value })
  })

  formulario.addEventListener('submit', (evento) => {
    evento.preventDefault()
    enviar()
  })

  return {
    abrir() {
      ir('sacola')
      gaveta.showModal()
    },
    pintar() {
      if (!parte('pronto').hidden && estado.itens.length) return
      desenharSacola()
      const conta = busca('[data-conta]')!
      conta.hidden = !quantidadeTotal()
      conta.textContent = String(quantidadeTotal())
    },
  }
}

// RNCWEB
export function iniciarConsultaCep(resumoData: () => string) {
  const formulario = busca<HTMLFormElement>('[data-consulta-cep]')!
  const campo = formulario.elements.namedItem('cep') as HTMLInputElement
  const resposta = busca('[data-resposta-cep]', formulario)!
  campo.value = estado.cep
  campo.addEventListener('input', () => (campo.value = mascaraCep(campo.value)))
  formulario.addEventListener('submit', async (evento) => {
    evento.preventDefault()
    const calculo = taxaPorCep(campo.value, subtotal(), loja.entrega)
    if (!calculo) {
      resposta.textContent = 'O CEP tem 8 números. Confira e tente de novo.'
      return
    }
    mudar({ cep: campo.value })
    if (!calculo.atende) {
      resposta.textContent = 'Ainda não entregamos nesse CEP. Chame no WhatsApp que a gente tenta dar um jeito.'
      return
    }
    resposta.textContent = 'Procurando o endereço.'
    const endereco = await buscarCep(campo.value)
    const lugar = endereco ? [endereco.bairro, endereco.cidade].filter(Boolean).join(', ') : 'Nesse CEP'
    resposta.textContent = `${lugar}: ${resumoData()}. Entrega ${calculo.taxa ? `por ${reais(calculo.taxa)}` : 'grátis'}.`
  })
}
