import { defineConfig, type Plugin } from 'vite'
import { loja } from './src/dados/loja.ts'
import { produtos } from './src/dados/produtos.ts'
import { cabecaInicial, paginaInicial } from './src/paginas/inicio.ts'
import { cabecaProduto, paginaProduto } from './src/paginas/produto.ts'

// foto de prévia no WhatsApp só aparece com endereço completo. Na Vercel ele vem de graça na variável
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL
if (!loja.site && dominio) loja.site = `https://${dominio}`

// RNCWEB: as páginas saem escritas do build. Abre sem esperar JS e o Google lê cada flor no endereço dela
const prerender = (): Plugin => {
  const paginas = new Map<string, string>()
  return {
    name: 'rncweb-prerender',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle, originalUrl, filename }) {
        if (!filename.endsWith('index.html')) return html
        const fonte = Object.keys(bundle ?? {}).find((a) => /gabarito-latin-wght.*\.woff2$/.test(a))
        const preparo = fonte ? `<link rel="preload" href="/${fonte}" as="font" type="font/woff2" crossorigin>` : ''
        const montar = (cabeca: string, pagina: string) => html.replace('<!--cabeca-->', () => cabeca + preparo).replace('<!--pagina-->', () => pagina)

        const pedida = produtos.find((p) => originalUrl?.split(/[?#]/)[0] === `/flores/${p.id}`)
        if (pedida) return montar(cabecaProduto(loja, pedida), paginaProduto(loja, pedida))
        for (const p of produtos) paginas.set(`flores/${p.id}.html`, montar(cabecaProduto(loja, p), paginaProduto(loja, p)))
        return montar(cabecaInicial(loja), paginaInicial(loja))
      },
    },
    generateBundle() {
      for (const [fileName, source] of paginas) this.emitFile({ type: 'asset', fileName, source })
      if (!loja.site || loja.demonstracao) return
      const enderecos = ['', ...produtos.map((p) => `flores/${p.id}`)].map((c) => `<url><loc>${loja.site}/${c}</loc></url>`)
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${enderecos.join('')}</urlset>` })
    },
  }
}

export default defineConfig({
  plugins: [prerender()],
  build: {
    target: 'es2022',
    rollupOptions: { input: { inicio: 'index.html', proposta: 'proposta.html' } },
  },
})
