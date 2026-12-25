import { defineConfig, type Plugin } from 'vite'
import { loja } from './src/dados/loja.ts'
import { cabecaDaPagina, paginaInicial } from './src/paginas/inicio.ts'

// foto de prévia no WhatsApp só aparece com endereço completo. Na Vercel ele vem de graça na variável
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL
if (!loja.site && dominio) loja.site = `https://${dominio}`

// RNCWEB: a página já sai escrita do build: abre sem esperar JS e o Google lê o catálogo inteiro
const prerender = (): Plugin => ({
  name: 'rncweb-prerender',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      const fonte = Object.keys(bundle ?? {}).find((a) => /yeseva-one-latin-400.*\.woff2$/.test(a))
      return html
        .replace('<!--cabeca-->', () => cabecaDaPagina(loja) + (fonte ? `<link rel="preload" href="/${fonte}" as="font" type="font/woff2" crossorigin>` : ''))
        .replace('<!--pagina-->', () => paginaInicial(loja))
    },
  },
})

export default defineConfig({
  plugins: [prerender()],
  build: {
    target: 'es2022',
    rollupOptions: { input: { inicio: 'index.html', proposta: 'proposta.html' } },
  },
})
