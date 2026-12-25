# RNCWEB · Loja para floriculturas

Site de floricultura com catálogo por flor e ocasião, página própria para cada buquê, taxa por CEP e pedido completo no WhatsApp. O desenho saiu de uma pesquisa com 531 floriculturas brasileiras, em [PESQUISA.md](PESQUISA.md).

O painel em `/painel` cuida de pedidos, flores, vitrine, clientes, números e ajustes.

```bash
npm install
npm run dev     # desenvolvimento
npm run teste   # regras da loja, do painel e do servidor (com um Postgres em memória)
npm run build   # gera a versão pronta para a Vercel
```

## O painel

Funciona de dois jeitos, e quem decide é a existência de um banco de dados na hora do build.

| | Demonstração (sem banco) | Loja de verdade (com banco) |
|---|---|---|
| Entrar | Abre direto | Usuário e senha, com acesso de gerência ou de equipe |
| Pedidos | Inventados, guardados só naquele navegador | Os do site chegam sozinhos, com som |
| Mudanças | Aparecem no site daquele navegador | Aparecem no site para todos em até um minuto, sem novo deploy |
| Serve para | Mostrar para a floricultura antes de fechar | Entregar ao cliente |

### Ligar o banco

1. Na Vercel, abra o projeto, vá em **Storage**, crie um banco **Neon (Postgres)** e conecte ao projeto. Ele cria a variável `DATABASE_URL` sozinho.
2. Em **Settings, Environment Variables**, crie `PAINEL_SENHA` com uma senha de pelo menos 8 letras.
3. Em **Deployments**, faça **Redeploy**. As tabelas são criadas no primeiro acesso.
4. Entre em `/painel` com o usuário `loja` e essa senha. Em Ajustes, preencha os dados e crie o acesso de cada pessoa.
5. Quando a loja abrir, desligue **Site em demonstração** em Ajustes, Loja.

Esqueceu a senha da gerência? Troque o valor de `PAINEL_SENHA` e faça Redeploy: o usuário `loja` passa a usar a nova.

Use um banco para cada floricultura. Os arquivos de `src/dados` são o ponto de partida: assim que algo é salvo no painel, vale o que está no banco.

### Por dentro

- `src/nucleo`: regras puras, usadas pelo site, pelo painel e pelo servidor. `validar.ts` é o porteiro dos três.
- `src/painel`: telas. Elas só falam com `cofre.ts`, que grava no navegador ou na API.
- `src/servidor`: rotas, acesso, banco e as páginas do site escritas na hora.
- `ferramentas/saida-vercel.ts`: com banco, empacota servidor e arquivos no formato Build Output da Vercel.
- Para testar contra um Postgres seu: `BANCO_DE_TESTE=postgres://... npm run teste`, sempre num banco vazio.

## Para vender

Abra `/proposta`, digite nome, cidade e WhatsApp da floricultura. A página gera um link do site e outro do painel com a marca dela, mais a mensagem de abordagem. Os argumentos estão no fim da pesquisa.

Todo filtro vira link. `/?tipo=rosas&ate=250` abre só as rosas até R$ 250, bom para mandar no WhatsApp ou usar em anúncio.

## Para entregar a um cliente

Com o banco ligado, tudo isto se faz pelo painel. Sem banco, mude nos arquivos:

1. `src/dados/loja.ts`: nome, endereço, WhatsApp, horários, folgas (Natal e Ano-Novo já vêm fechados), zonas de entrega, faixas de preço, parcelas, chave Pix, CNPJ, nota do Google e avaliações reais. O que ficar vazio não aparece. Troque `demonstracao` para `false`.
2. `src/dados/produtos.ts`: flores, preços, cuidados, tipos e ocasiões. A ordem da lista é a ordem de "mais pedidos". Cada item ganha a página `/flores/<id>` no build e usa `public/fotos/<id>.webp` (até 1200 px) e `<id>-p.webp` (até 620 px), com fundo recortado.
3. `src/dados/ocasioes.ts`: ocasiões, recados prontos e os baldes da abertura. `encaixe` ajusta largura, altura e lado da flor dentro do balde.
4. `public/fotos/compartilhar.jpg`: imagem que aparece quando o link é enviado.

Com `demonstracao: false` e `site` preenchido, o build também gera o `sitemap.xml`. O site passa a ser indexado pelo Google, para de aceitar personalização por link e esconde os textos de exemplo.

## Fotos

Unsplash License, uso comercial liberado. Autores em [CREDITOS.md](CREDITOS.md). Na entrega, troque pelas fotos da loja.

Desenvolvido por RNCWEB.
