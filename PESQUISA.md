# Como são os sites de floricultura no Brasil

Pesquisa feita pela RNCWEB em 25 de dezembro de 2026. São **531 floriculturas brasileiras com site**, abertas uma a uma num navegador de verdade, em tela de computador e de celular. A lista completa está em [pesquisa/floriculturas.csv](pesquisa/floriculturas.csv).

## Como foi feito

1. Levantamento de 18.358 domínios brasileiros com nome ligado a flor, a partir do índice público do Common Crawl.
2. Filtro de nomes: sobraram 6.253 domínios distintos, todos consultados.
3. Os 754 com cara de floricultura foram abertos no navegador, com medição de letra, cor, grade, preço e funções.
4. Saíram cemitérios, cursos, essências, embalagens, flor artificial e lojas repetidas com o mesmo WhatsApp ou CNPJ. Ficaram 531.
5. Das 531, **354 são lojas com preço na página inicial**. Os números abaixo são delas, salvo quando o texto diz outra coisa. Em 265 delas também foi lida uma página de produto.

**Líderes** são as 70 lojas com melhor posição na rede de links da web, como Giuliana Flores, Flores Online, Uniflores, Nova Flor e Esalflores. É um sinal de força da marca, não de faturamento.

## O desenho mais usado

| O que | Resultado |
| --- | --- |
| Fundo | Branco em 317 de 354 |
| Letra do texto | Sem serifa em 348 de 354. As mais usadas: Poppins (41), Montserrat (32), Roboto (31), Arial (26), Open Sans (20) |
| Letra do título | Sem serifa em 254, serifada em 65, cursiva em 8 |
| Tamanhos típicos | Título com 31 px no computador e 28 no celular, texto com 14 px, preço com 16 px, em negrito em 58% das lojas |
| Cor de destaque | Verde (88), vermelho (54), rosa (52), azul (39), laranja ou terra (31), amarelo (27) |
| Botão | Pouco arredondado (87), reto (62), pílula (58) |
| Grade de produtos | 4 colunas no computador (168 lojas) e 2 no celular (199 lojas) |
| Foto do produto | Com cenário em 204, fundo branco em 104 e fundo liso em 23, de 331 medidas |
| Preço típico | Metade das lojas tem preço do meio entre R$ 122 e R$ 220. O centro é R$ 165 |
| Plataforma | WooCommerce (84), Nuvemshop (46), Wix (15), Shopify (15), Tray (12). Em 144 não deu para identificar ou é sistema próprio |

## As funções mais comuns

| Função na página inicial | Lojas | Líderes |
| --- | --- | --- |
| Sacola | 90% | 93% |
| WhatsApp | 87% | 91% |
| Busca | 83% | 87% |
| Conta de cliente | 81% | 71% |
| Cestas | 77% | 74% |
| Complementos, como chocolate e vinho | 72% | 69% |
| Carrossel no topo | 69% | 76% |
| WhatsApp flutuante | 60% | 77% |
| Compra por ocasião | 60% | 59% |
| Compra por tipo de flor | 60% | 71% |
| Mais vendidos | 58% | 56% |
| CNPJ à vista | 53% | 70% |
| Horário de atendimento | 47% | 64% |
| Parcelamento | 42% | 41% |
| Avaliações | 42% | 41% |
| Favoritos | 35% | 50% |
| CEP na página inicial | 23% | 19% |
| Nota do Google | 19% | 33% |
| Compra por faixa de preço | 6% | 3% |

| Na página do produto | Lojas | Líderes |
| --- | --- | --- |
| Consulta de CEP | 52% | 61% |
| Mais de uma foto | 50% | 59% |
| Produtos relacionados | 48% | 54% |
| Parcelas | 41% | 43% |
| Escolha da data | 29% | 37% |
| Avaliações | 27% | 43% |
| Como cuidar ou quanto dura | 26% | 41% |
| Mensagem do cartão | 23% | 30% |
| Adicionais | 22% | 30% |
| Período da entrega | 17% | 22% |
| Tamanho do buquê | 9% | 7% |

No menu, o que mais aparece é buquês (40%), orquídeas (39%), rosas (30%), arranjos (29%), cestas (25%) e ocasiões (19%). No botão de compra, "adicionar ao carrinho" (74) e "comprar" (62).

## Onde quase todo mundo falha

- **Só 33% mostram preço na primeira tela.** Entre as líderes, 26%.
- **Em 7 de cada 10 não há escolha de data visível** na página do produto, e em 77% não há recado do cartão ali.
- **12% estouram a largura no celular**, com a página escorregando para o lado.
- **Metade pesa mais de 2,6 MB** na abertura.
- **Quase ninguém promete foto do buquê antes de sair.** A frase só apareceu na página inicial de 3 das 531.

## Como virou site

| Achado | Aqui |
| --- | --- |
| Fundo branco e letra sem serifa | Catálogo branco e uma família só, a Gabarito, com texto maior que os 14 px do mercado |
| 4 colunas no computador, 2 no celular | Mesma grade, que o cliente já conhece |
| Preço some da primeira tela | Cada balde de flor já traz "desde R$" na abertura |
| Compra por flor e por ocasião | As duas no menu, no filtro e em links próprios, que dá para mandar no WhatsApp |
| Busca, sacola e WhatsApp são padrão | Os três sempre à mão |
| Pouca loja pede CEP e data cedo | Ocasião, dia e CEP na primeira tela |
| Cartão, data e adicionais são raros no produto | Página própria para cada flor, com tamanho, dia, CEP, recado e adicionais |
| Parcelamento em 42% | Parcela sem juros abaixo do preço |
| Líderes mostram CNPJ, horário e nota do Google | Campos prontos em `src/dados/loja.ts`, que só aparecem com dado verdadeiro |
| Quase ninguém promete a foto antes de sair | Promessa logo abaixo do título |

Três coisas fogem do comum de propósito:

- **Azul-claro na abertura.** Verde, vermelho e rosa dominam o destaque, e só 3 das 354 usam azul como fundo da página. A cor separa a marca e não briga com nenhuma flor.
- **Sem carrossel.** Os baldes mostram as seis categorias de uma vez, sem esperar o slide girar.
- **Flor recortada, sem cenário.** Deixa o catálogo uniforme mesmo com fotos de origens diferentes.

Ficaram de fora conta de cliente, favoritos, cestas, blog e newsletter. As duas primeiras pedem um sistema por trás. Cestas dependem de a loja vender e ter foto.

## Argumentos para a conversa

- "Olhei mais de 500 floriculturas do Brasil. De cada três com preço no site, duas não mostram nenhum na primeira tela. A sua vai mostrar."
- "Na maioria, a página do buquê não mostra onde escolher o dia. No seu site ele escolhe dia, CEP e cartão ali mesmo."
- "Quase nenhuma promete a foto do buquê antes de sair. Se você já manda, isso tem que estar na primeira tela."
- "Não tem comissão por pedido. O Pix cai direto na sua conta."

## O que esta pesquisa não prova

- **Não mede vendas.** Não existe dado público de faturamento por floricultura. "Mais usado" quer dizer mais lojas usando.
- **Não é censo.** Loja sem nenhuma palavra de flor no endereço do site ficou de fora, e loja só com Instagram também.
- **A leitura é automática.** Função escondida em imagem ou aberta só depois do clique pode ter escapado. Trate os percentuais como aproximados.
- **É uma foto do dia.** A coleta caiu no Natal, com banners e avisos de época.
- **Não prometa porcentagem de aumento de vendas.** O resultado de cada loja depende de fotos, preço e atendimento.
