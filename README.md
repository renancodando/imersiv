# RNCWEB · Loja para floriculturas

Site de floricultura com catálogo por flor e ocasião, página própria para cada buquê, taxa por CEP e pedido completo no WhatsApp. O desenho saiu de uma pesquisa com 531 floriculturas brasileiras, em [PESQUISA.md](PESQUISA.md).

```bash
npm install
npm run dev     # desenvolvimento
npm run teste   # regras de entrega, preço, filtro, Pix e mensagem
npm run build   # gera dist/, pronto para a Vercel
```

## Para vender

Abra `/proposta`, digite nome, cidade e WhatsApp da floricultura. A página gera um link do site com a marca dela e a mensagem de abordagem. Os argumentos estão no fim da pesquisa.

Todo filtro vira link. `/?tipo=rosas&ate=250` abre só as rosas até R$ 250, bom para mandar no WhatsApp ou usar em anúncio.

## Para entregar a um cliente

1. `src/dados/loja.ts`: nome, endereço, WhatsApp, horários, folgas (Natal e Ano-Novo já vêm fechados), zonas de entrega, parcelas, chave Pix, CNPJ, nota do Google e avaliações reais. O que ficar vazio não aparece. Troque `demonstracao` para `false`.
2. `src/dados/produtos.ts`: flores, preços, cuidados, tipos e ocasiões. A ordem da lista é a ordem de "mais pedidos". Cada item ganha a página `/flores/<id>` no build e usa `public/fotos/<id>.webp` (até 1200 px) e `<id>-p.webp` (até 620 px), com fundo recortado.
3. `src/dados/ocasioes.ts`: ocasiões, recados prontos, faixas de preço e os baldes da abertura. `encaixe` ajusta largura, altura e lado da flor dentro do balde.
4. `public/fotos/compartilhar.jpg`: imagem que aparece quando o link é enviado.

Com `demonstracao: false` e `site` preenchido, o build também gera o `sitemap.xml`. O site passa a ser indexado pelo Google, para de aceitar personalização por link e esconde os textos de exemplo.

## Fotos

Unsplash License, uso comercial liberado. Autores em [CREDITOS.md](CREDITOS.md). Na entrega, troque pelas fotos da loja.

Desenvolvido por RNCWEB.
