# RNCWEB · Loja para floriculturas

Site de floricultura com catálogo por ocasião, cartão escrito na tela, taxa por CEP e pedido completo no WhatsApp.

```bash
npm install
npm run dev     # desenvolvimento
npm run teste   # regras de entrega, preço, Pix e mensagem
npm run build   # gera dist/, pronto para a Vercel
```

## Para vender

Abra `/proposta`, digite nome, cidade e WhatsApp da floricultura. A página gera um link do site com a marca dela e a mensagem de abordagem. Os argumentos, com fontes, estão em [PESQUISA.md](PESQUISA.md).

## Para entregar a um cliente

1. `src/dados/loja.ts`: nome, endereço, WhatsApp, horários, folgas (Natal e Ano-Novo já vêm fechados), zonas de entrega, chave Pix e avaliações reais. Troque `demonstracao` para `false`.
2. `src/dados/produtos.ts`: buquês, preços e ocasiões. Cada produto usa `public/fotos/<id>.webp` (até 1200 px) e `<id>-p.webp` (até 620 px), com fundo recortado.
3. `src/dados/ocasioes.ts`: frases, cores e recados prontos.

Com `demonstracao: false` o site passa a ser indexado pelo Google, para de aceitar personalização por link e esconde os textos de exemplo.

## Fotos

Unsplash License, uso comercial liberado. Autores em [CREDITOS.md](CREDITOS.md). Na entrega, troque pelas fotos da loja.

Desenvolvido por RNCWEB.
