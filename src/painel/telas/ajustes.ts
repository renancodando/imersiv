import { retrato, type Conteudo } from '../../dados/conteudo.ts'
import { mensagens } from '../../dados/atendimento.ts'
import { loja } from '../../dados/loja.ts'
import { comServidor } from '../../nucleo/modo.ts'
import { zapDe } from '../../nucleo/pedidos.ts'
import { recomecar, type Eu } from '../cofre.ts'
import { escrever, telaDeFormulario } from '../formulario.ts'
import { listaEditavel } from '../lista.ts'
import { abas, abrirGaveta, baixar, busca, campo, chaveLiga, dataInteira, escolha, icone, limpar, ocupar, perguntar, quando, tentar } from '../pecas.ts'
import { cofre, ehGerente, hoje, sessao } from '../sessao.ts'

const semana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
const fusos: [string, string][] = [['America/Sao_Paulo', 'Brasília, São Paulo, Rio, Sul, Nordeste'], ['America/Manaus', 'Manaus, Cuiabá, Campo Grande, Porto Velho'], ['America/Rio_Branco', 'Acre'], ['America/Noronha', 'Fernando de Noronha']]

type Parte = { nome: string; gerente?: boolean; abrir: (corpo: HTMLElement) => void | Promise<void> }

// quatro telas mexem no mesmo objeto da loja. Cada uma leva a cópia, muda o seu pedaço e devolve inteiro
function parteDaLoja(corpo: HTMLElement, desenhar: (l: Conteudo['loja']) => string, montar?: (formulario: HTMLElement, l: Conteudo['loja'], mexeu: () => void) => void, antesDeSalvar?: (l: Conteudo['loja']) => void) {
  const abrir = () => {
    const l = retrato().loja
    telaDeFormulario(corpo, {
      secao: 'loja', html: desenhar(l), refazer: abrir,
      aoMudar: (entrada) => escrever(l, entrada),
      ...(montar && { aoMontar: (formulario: HTMLElement, mexeu: () => void) => montar(formulario, l, mexeu) }),
      ler: () => {
        antesDeSalvar?.(l)
        return l
      },
    })
  }
  abrir()
}

const telaLoja = (corpo: HTMLElement) => parteDaLoja(corpo, (l) => `
  <section><h2>Como a loja aparece</h2>
    ${campo('Nome da loja', 'nome', l.nome, { extra: 'maxlength="60" required' })}
    <div class="dupla">${campo('Cidade', 'cidade', l.cidade, { extra: 'maxlength="60" required' })}${campo('Estado', 'estado', l.estado, { extra: 'maxlength="2" autocapitalize="characters"' })}</div>
    ${campo('Endereço', 'endereco', l.endereco, { extra: 'maxlength="140"', dica: 'Também é o ponto de partida da rota de entrega.' })}
  </section>
  <section><h2>Contato</h2>
    ${campo('WhatsApp que recebe os pedidos', 'whatsapp', l.whatsapp.replace(/^55(\d\d)(\d{4,5})(\d{4})$/, '($1) $2-$3'), { tipo: 'tel', extra: 'maxlength="20" placeholder="(11) 99999-9999"', dica: 'Vazio, o pedido abre no WhatsApp de quem está testando.' })}
    ${campo('Instagram', 'instagram', l.instagram, { extra: 'maxlength="31" autocapitalize="off"', dica: 'Só o nome do perfil, sem @.' })}
    ${campo('CNPJ', 'cnpj', l.cnpj, { extra: 'maxlength="20" inputmode="numeric"', dica: 'Sai no rodapé. Loja com CNPJ à vista passa mais confiança.' })}
  </section>
  <section><h2>Nota no Google</h2><p class="explica">Copie do perfil da loja no Google Maps. Com zero, não aparece no site.</p>
    <div class="dupla">${campo('Nota', 'google.nota', l.google.nota, { tipo: 'number', extra: 'min="0" max="5" step="0.1"' })}${campo('Quantas avaliações', 'google.total', l.google.total, { tipo: 'number', extra: 'min="0" step="1"' })}</div>
    ${campo('Link do perfil', 'google.link', l.google.link, { tipo: 'url', extra: 'placeholder="https://"' })}
  </section>
  <section><h2>Site</h2>
    ${campo('Endereço do site', 'site', l.site, { tipo: 'url', extra: 'placeholder="https://sualoja.com.br"' })}
    ${chaveLiga('Site em demonstração', 'demonstracao', l.demonstracao, comServidor ? 'Desligue quando a loja abrir de verdade: some o aviso do topo e o Google passa a mostrar o site.' : 'Mostra o aviso no topo do site e esconde a loja do Google.')}
  </section>`, undefined, (l) => {
  l.whatsapp = zapDe(l.whatsapp)
  l.instagram = l.instagram.trim().replace(/^.*instagram\.com\//, '').replace(/^@|\/.*$/g, '')
  l.site = l.site.trim().replace(/\/+$/, '')
  l.estado = l.estado.toUpperCase()
})

const telaHorarios = (corpo: HTMLElement) => parteDaLoja(corpo, (l) => `
  <section><h2>Dias e horários</h2><p class="explica">O site usa isto para dizer se ainda chega hoje. Depois do último horário para pedir, a promessa passa para o próximo dia aberto.</p>
    <div class="horarios">${l.horarios.map((h, i) => `<fieldset class="horario" data-dia="${i}"><legend class="oculto">${semana[i]}</legend>
      <label class="chave"><input type="checkbox" role="switch" data-aberto ${h ? 'checked' : ''} /><span><b>${semana[i]}</b></span></label>
      <div ${h ? '' : 'hidden'}>${([['abre', 'Abre'], ['fecha', 'Fecha'], ['corte', 'Último pedido do dia']] as const).map(([chave, nome]) => `<label class="campo"><span>${nome}</span><select data-hora="${chave}">${Array.from({ length: 24 }, (_, n) => n + 1).map((n) => `<option value="${n}" ${n === (h?.[chave] ?? { abre: 8, fecha: 18, corte: 16 }[chave]) ? 'selected' : ''}>${n}h</option>`).join('')}</select></label>`).join('')}</div>
      <p class="miudo" ${h ? 'hidden' : ''}>Fechado</p></fieldset>`).join('')}</div>
  </section>
  <section><h2>Folgas e feriados</h2><p class="explica">Nesses dias o site não deixa marcar entrega.</p><div data-folgas></div></section>
  <section><h2>Fuso horário</h2>${escolha('A loja fica em', 'fuso', fusos, l.fuso)}</section>`,
(formulario, l, mexeu) => {
  const ano = hoje().slice(0, 4)
  const folgas = l.folgas.map((f) => ({ dia: f.length === 5 ? `${ano}-${f}` : f, todoAno: f.length === 5 }))
  const guardarFolgas = () => (l.folgas = folgas.filter((f) => f.dia).map((f) => (f.todoAno ? f.dia.slice(5) : f.dia)))
  listaEditavel(busca('[data-folgas]', formulario)!, {
    itens: folgas, ordenar: false, adicionar: 'Nova folga', semNada: 'Nenhuma folga marcada.', novo: () => ({ dia: '', todoAno: false }),
    campos: [{ chave: 'dia', rotulo: 'Dia', tipo: 'date' }, { chave: 'todoAno', rotulo: 'Repete todo ano', tipo: 'liga' }],
    aoMudar: () => {
      guardarFolgas()
      mexeu()
    },
  })
  formulario.addEventListener('input', (e) => {
    const linha = (e.target as HTMLElement).closest<HTMLElement>('[data-dia]')
    if (!linha) return
    const aberto = busca<HTMLInputElement>('[data-aberto]', linha)!.checked
    const hora = (chave: string) => Number(busca<HTMLSelectElement>(`[data-hora="${chave}"]`, linha)!.value)
    busca('div', linha)!.hidden = !aberto
    busca('p', linha)!.hidden = aberto
    l.horarios[Number(linha.dataset.dia)] = aberto ? { abre: hora('abre'), fecha: hora('fecha'), corte: hora('corte') } : null
  })
})

const telaEntrega = (corpo: HTMLElement) => parteDaLoja(corpo, (l) => `
  <section><h2>Taxa de entrega</h2>
    <div class="dupla">${campo('Taxa padrão', 'entrega.taxaPadrao', l.entrega.taxaPadrao, { tipo: 'dinheiro', dica: 'Vale para qualquer CEP quando não há regiões.' })}${campo('Grátis acima de', 'entrega.gratisAcimaDe', l.entrega.gratisAcimaDe, { tipo: 'dinheiro', dica: 'Zero desliga a entrega grátis.' })}</div>
  </section>
  <section><h2>Regiões por CEP</h2><p class="explica">Com regiões cadastradas, o site só aceita entrega nelas e cobra a taxa de cada uma. Se um CEP cair em duas, vale a de cima.</p><div data-zonas></div></section>`,
(formulario, l, mexeu) => void listaEditavel(busca('[data-zonas]', formulario)!, {
  itens: l.entrega.zonas, adicionar: 'Nova região', semNada: 'Sem regiões: a loja entrega em qualquer CEP pela taxa padrão.', aoMudar: mexeu, novo: () => ({ nome: '', de: '', ate: '', taxa: l.entrega.taxaPadrao }),
  campos: [{ chave: 'nome', rotulo: 'Região', extra: 'maxlength="60" placeholder="Zona Sul"' }, { chave: 'de', rotulo: 'CEP de', tipo: 'cep' }, { chave: 'ate', rotulo: 'CEP até', tipo: 'cep' }, { chave: 'taxa', rotulo: 'Taxa', tipo: 'dinheiro' }],
}))

const telaPagamento = (corpo: HTMLElement) => parteDaLoja(corpo, (l) => `
  <section><h2>Pix</h2><p class="explica">Com a chave preenchida, o cliente vê o QR Code com o valor certo no fim do pedido.</p>
    ${campo('Chave Pix', 'pix.chave', l.pix.chave, { extra: 'maxlength="77" autocomplete="off"', dica: 'Celular começa com +55. Confira duas vezes: é para essa chave que o dinheiro vai.' })}
    <div class="dupla">${campo('Nome de quem recebe', 'pix.titular', l.pix.titular, { extra: 'maxlength="60"' })}${campo('Cidade do banco', 'pix.cidade', l.pix.cidade, { extra: 'maxlength="40"' })}</div>
  </section>
  <section><h2>Parcelas</h2><div class="dupla">${escolha('Em até', 'parcelas.maximo', Array.from({ length: 12 }, (_, i): [string, string] => [String(i + 1), i ? `${i + 1} vezes sem juros` : 'Não falar em parcelas']), String(l.parcelas.maximo), 'data-numero')}${campo('Parcela mínima', 'parcelas.minima', l.parcelas.minima, { tipo: 'dinheiro' })}</div></section>
  <section><h2>Filtro de preço do site</h2>${campo('Degraus em reais, separados por espaço', 'faixas', l.faixas.join(' '), { extra: 'inputmode="numeric" data-fora-do-caminho', dica: 'Exemplo: 150 250 350 vira "até 150", "até 250" e "até 350".' })}</section>`,
(formulario, l) => {
  const faixas = busca<HTMLInputElement>('[name=faixas]', formulario)!
  const guardarFaixas = () => (l.faixas = faixas.value.split(/[^\d]+/).filter(Boolean).map(Number))
  // o escritor genérico guarda texto. Aqui precisa virar lista, então este roda depois dele
  formulario.addEventListener('input', (e) => e.target === faixas && queueMicrotask(guardarFaixas))
  formulario.addEventListener('submit', guardarFaixas, true)
})

const momentos: [keyof typeof mensagens, string][] = [['confirmado', 'Pedido confirmado'], ['pronto', 'Flores prontas'], ['entregando', 'Saiu para entrega'], ['entregue', 'Foi entregue'], ['cancelado', 'Pedido cancelado'], ['lembrete', 'Lembrete de data']]

function telaMensagens(corpo: HTMLElement) {
  const m = retrato().mensagens
  const exemplo = (texto: string) => texto.replace(/\{(\w+)\}/g, (tudo, chave: string) => ({ nome: 'Marina', quem: 'Beatriz', codigo: 'F7K2PA', dia: 'amanhã', loja: loja.nome, data: 'Aniversário da mãe' })[chave] ?? tudo)
  telaDeFormulario(corpo, {
    secao: 'mensagens', refazer: () => telaMensagens(corpo), ler: () => m,
    html: `<p class="explica">São as mensagens que abrem prontas no WhatsApp quando o pedido anda. Use {nome} para quem comprou, {quem} para quem recebe, {codigo}, {dia}, {loja} e, no lembrete, {data}.</p>
      ${momentos.map(([chave, nome]) => `<section class="mensagem">${campo(nome, chave, m[chave], { tipo: 'area', extra: 'rows="3" maxlength="500" required' })}<p class="balao" data-exemplo="${chave}">${limpar(exemplo(m[chave]))}</p></section>`).join('')}`,
    aoMudar(entrada) {
      escrever(m, entrada)
      busca(`[data-exemplo="${entrada.name}"]`, corpo)!.textContent = exemplo(entrada.value)
    },
  })
}

async function telaEquipe(corpo: HTMLElement) {
  if (!comServidor) return void (corpo.innerHTML = `<section class="bloco"><h2>Equipe</h2><p class="explica">Na demonstração não existe login. Com o banco ligado, cada pessoa entra com o próprio usuário e o histórico do pedido mostra quem fez o quê.</p><ul class="acessos"><li><b>Gerência</b> vê tudo: números, preços, cupons, ajustes e equipe.</li><li><b>Equipe</b> cuida de pedidos, flores, vitrine e clientes. Não vê faturamento nem muda os ajustes.</li></ul></section>`)
  const pessoas = (await tentar(() => cofre.equipe())) ?? []
  const papeis: [string, string][] = [['equipe', 'Equipe: pedidos, flores e clientes'], ['gerente', 'Gerência: vê e muda tudo']]
  corpo.innerHTML = `<section class="bloco"><h2>Quem entra no painel</h2><ul class="quadro__lista">${pessoas.map((p) => `<li><button type="button" data-pessoa="${p.id}"><b>${limpar(p.nome)}</b><small>${limpar(p.usuario)}, ${p.papel === 'gerente' ? 'gerência' : 'equipe'}</small></button></li>`).join('')}</ul><button class="botao" type="button" data-nova>${icone('mais')} Nova pessoa</button></section>`
  corpo.onclick = (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (alvo?.dataset.pessoa) editar(pessoas.find((p) => p.id === alvo.dataset.pessoa)!)
    else if (alvo && 'nova' in alvo.dataset) editar(null)
  }
  function editar(p: Eu | null) {
    const { miolo, fechar } = abrirGaveta(p ? p.nome : 'Nova pessoa', `<form class="formulario" novalidate>
      ${campo('Nome', 'nome', p?.nome ?? '', { extra: 'required maxlength="60" autocomplete="off"' })}
      ${campo('Usuário para entrar', 'usuario', p?.usuario ?? '', { extra: 'required maxlength="30" autocapitalize="off" autocomplete="off"', dica: 'Letras minúsculas e números, sem espaço.' })}
      ${escolha('Acesso', 'papel', papeis, p?.papel ?? 'equipe')}
      ${campo(p ? 'Senha nova' : 'Senha', 'senha', '', { tipo: 'password', extra: `autocomplete="new-password" minlength="8" ${p ? '' : 'required'}`, dica: p ? 'Deixe vazio para não mudar. Se mudar, a pessoa precisa entrar de novo.' : 'Pelo menos 8 letras ou números.' })}
      <footer class="formulario__pe"><button class="botao" type="submit">${p ? 'Salvar' : 'Dar acesso'}</button></footer></form>
      ${p && p.id !== sessao.eu!.id ? '<button class="ligacao ligacao--grave" type="button" data-apagar>Tirar o acesso</button>' : ''}`)
    const formulario = busca<HTMLFormElement>('form', miolo)!
    formulario.addEventListener('submit', (e) => {
      e.preventDefault()
      void ocupar(busca('[type=submit]', formulario), async () => {
        const f = Object.fromEntries(new FormData(formulario)) as Record<string, string>
        if (!(await tentar(async () => (await cofre.guardarPessoa({ ...(p && { id: p.id }), nome: f.nome!, usuario: f.usuario!, papel: f.papel as Eu['papel'], ...(f.senha && { senha: f.senha }) }), true), 'Pronto, acesso salvo.'))) return
        fechar()
        void telaEquipe(corpo)
      })
    })
    busca('[data-apagar]', miolo)?.addEventListener('click', async () => {
      if (!(await perguntar(`Tirar o acesso de ${p!.nome}?`, { detalhe: 'A pessoa sai do painel na hora.', sim: 'Tirar acesso', grave: true }))) return
      if (!(await tentar(async () => (await cofre.apagarPessoa(p!.id), true), 'Acesso retirado.'))) return
      fechar()
      void telaEquipe(corpo)
    })
  }
}

function telaSenha(corpo: HTMLElement) {
  if (!comServidor) return void (corpo.innerHTML = '<section class="bloco"><h2>Sua senha</h2><p class="explica">Na demonstração não há senha. Ela aparece quando o banco for ligado.</p></section>')
  corpo.innerHTML = `<form class="formulario formulario--tela" novalidate><section><h2>Sua senha</h2>
    <input class="oculto" type="text" name="usuario" autocomplete="username" value="${limpar(sessao.eu!.usuario)}" readonly tabindex="-1" aria-hidden="true" />
    ${campo('Senha atual', 'antiga', '', { tipo: 'password', extra: 'required autocomplete="current-password"' })}
    ${campo('Senha nova', 'nova', '', { tipo: 'password', extra: 'required minlength="8" autocomplete="new-password"', dica: 'Pelo menos 8 letras ou números. Os outros aparelhos vão pedir para entrar de novo.' })}
    <button class="botao" type="submit">Trocar senha</button></section></form>`
  const formulario = busca<HTMLFormElement>('form', corpo)!
  formulario.addEventListener('submit', (e) => {
    e.preventDefault()
    const f = Object.fromEntries(new FormData(formulario)) as Record<string, string>
    void ocupar(busca('[type=submit]', formulario), async () => {
      if (await tentar(async () => (await cofre.trocarSenha(f.antiga!, f.nova!), true), 'Senha trocada.')) formulario.reset()
    })
  })
}

const nomesDasPartes: Record<string, string> = { loja: 'Dados da loja', produtos: 'Flores', tipos: 'Categorias', ocasioes: 'Ocasiões', tamanhos: 'Tamanhos', extras: 'Adicionais', cupons: 'Cupons', mensagens: 'Mensagens' }

async function telaCopia(corpo: HTMLElement) {
  const mudancas = (await tentar(() => cofre.mudancas())) ?? []
  corpo.innerHTML = `<section class="bloco"><h2>Cópia de segurança</h2><p class="explica">Um arquivo com pedidos, clientes, flores e ajustes. Guarde fora do computador da loja, uma vez por mês já ajuda.</p><button class="botao" type="button" data-copia>${icone('baixar')} Baixar cópia</button></section>
    <section class="bloco"><h2>Voltar atrás</h2><p class="explica">Cada vez que alguém salva flores, vitrine ou ajustes, a versão de antes fica guardada aqui.</p>
    ${mudancas.length ? `<ul class="quadro__lista">${mudancas.map((m) => `<li class="espera"><span><b>${nomesDasPartes[m.secao]}</b><small>como estava em ${quando(m.em, loja.fuso)}${m.quem ? `, salvo por ${limpar(m.quem)}` : ''}</small></span><button class="botao botao--claro" type="button" data-voltar="${m.id}">Voltar para esta</button></li>`).join('')}</ul>` : '<p class="miudo">Nada foi mudado ainda.</p>'}</section>
    ${comServidor ? '' : '<section class="bloco"><h2>Recomeçar a demonstração</h2><p class="explica">Apaga o que você testou neste navegador e volta com os pedidos de exemplo.</p><button class="botao botao--claro" type="button" data-recomecar>Recomeçar</button></section>'}`
  corpo.onclick = async (e) => {
    const alvo = (e.target as HTMLElement).closest<HTMLElement>('button')
    if (!alvo) return
    if ('copia' in alvo.dataset) {
      const tudo = await ocupar(alvo, () => tentar(() => cofre.copia()))
      if (tudo) baixar(`copia-da-loja-${hoje()}.json`, JSON.stringify(tudo, null, 2), 'application/json')
    }
    if ('recomecar' in alvo.dataset && (await perguntar('Recomeçar a demonstração?', { detalhe: 'O que você mudou neste navegador se perde.', sim: 'Recomeçar', grave: true }))) {
      recomecar()
      location.reload()
    }
    const m = mudancas.find((x) => x.id === alvo.dataset.voltar)
    if (m && (await perguntar(`Voltar ${nomesDasPartes[m.secao]!.toLowerCase()} para ${dataInteira(m.em)}?`, { detalhe: 'O que está valendo agora também fica guardado, então dá para desfazer.', sim: 'Voltar para esta' }))) {
      if (await tentar(async () => (await cofre.salvar(m.secao, m.valor as never), true), 'Versão antiga de volta no site.')) void telaCopia(corpo)
    }
  }
}

const partes: Record<string, Parte> = {
  loja: { nome: 'Loja', gerente: true, abrir: telaLoja },
  horarios: { nome: 'Horários', gerente: true, abrir: telaHorarios },
  entrega: { nome: 'Entrega', gerente: true, abrir: telaEntrega },
  pagamento: { nome: 'Pagamento', gerente: true, abrir: telaPagamento },
  mensagens: { nome: 'Mensagens', gerente: true, abrir: telaMensagens },
  equipe: { nome: 'Equipe', gerente: true, abrir: telaEquipe },
  senha: { nome: 'Sua senha', abrir: telaSenha },
  copia: { nome: 'Cópia e histórico', gerente: true, abrir: telaCopia },
}

export async function telaAjustes(raiz: HTMLElement, [aba = 'loja']: string[]) {
  const podem = Object.entries(partes).filter(([, p]) => !p.gerente || ehGerente())
  const [id, parte] = podem.find(([chave]) => chave === aba) ?? podem[0]!
  raiz.innerHTML = `<header class="tela__cabeca"><h1>Ajustes</h1></header>${podem.length > 1 ? abas('Partes dos ajustes', podem.map(([chave, p]) => [`ajustes/${chave}`, p.nome]), `ajustes/${id}`) : ''}<div data-corpo></div>`
  await parte.abrir(busca('[data-corpo]', raiz)!)
}

// RNCWEB
