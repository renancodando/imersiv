import { defineConfig, type Plugin } from 'vite'
import { gerarSaidaVercel } from './ferramentas/saida-vercel.ts'
import { loja } from './src/dados/loja.ts'
import { produtos } from './src/dados/produtos.ts'
import { cabecaInicial, paginaInicial } from './src/paginas/inicio.ts'
import { cabecaAusente, cabecaProduto, paginaAusente, paginaProduto } from './src/paginas/produto.ts'

// com banco ligado, a loja sai do servidor e o painel pede senha. Sem banco, tudo é arquivo e o painel é demonstração
const comServidor = !!(process.env.DATABASE_URL ?? process.env.POSTGRES_URL)

// foto de prévia no WhatsApp só aparece com endereço completo. Na Vercel ele vem de graça na variável
const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL
if (!loja.site && dominio) loja.site = `https://${dominio}`

// RNCWEB: as páginas saem escritas do build. Abre sem esperar JS e o Google lê cada flor no endereço dela
const prerender = (): Plugin => {
  const paginas = new Map<string, string>()
  let molde = ''
  return {
    name: 'rncweb-prerender',
    enforce: 'post',
    configureServer(servidor) {
      if (!comServidor) return
      servidor.middlewares.use(async (req, res, seguir) => {
        const caminho = req.url!.split('?')[0]!
        if (!/^\/(index\.html|robots\.txt|sitemap\.xml)?$|^\/(api|foto|flores)\//.test(caminho)) return seguir()
        const { readFileSync } = await import('node:fs')
        const { responder } = await servidor.ssrLoadModule('/src/servidor/no.ts') as typeof import('./src/servidor/no.ts')
        const html = await servidor.transformIndexHtml('/molde', readFileSync('index.html', 'utf8'))
        await responder(req, res, html).catch(seguir)
      })
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle, originalUrl, filename }) {
        if (!filename.endsWith('index.html') || originalUrl === '/molde') return html
        const fonte = Object.keys(bundle ?? {}).find((a) => /gabarito-latin-wght.*\.woff2$/.test(a))
        const preparo = fonte ? `<link rel="preload" href="/${fonte}" as="font" type="font/woff2" crossorigin>` : ''
        const montar = (cabeca: string, pagina: string) => html.replace('<!--cabeca-->', () => cabeca + preparo).replace('<!--pagina-->', () => pagina)

        molde = html.replace('<!--cabeca-->', `<!--cabeca-->${preparo}`)
        const pedida = produtos.find((p) => originalUrl?.split(/[?#]/)[0] === `/flores/${p.id}`)
        if (pedida) return montar(cabecaProduto(loja, pedida), paginaProduto(loja, pedida))
        for (const p of produtos) paginas.set(`flores/${p.id}.html`, montar(cabecaProduto(loja, p), paginaProduto(loja, p)))
        paginas.set('flores/fora-do-catalogo.html', montar(cabecaAusente(loja), paginaAusente(loja)))
        return montar(cabecaInicial(loja), paginaInicial(loja))
      },
    },
    closeBundle: () => (comServidor && molde ? gerarSaidaVercel(molde) : undefined),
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
  define: { __SERVIDOR__: JSON.stringify(comServidor) },
  build: {
    target: 'es2022',
    rollupOptions: { input: { inicio: 'index.html', proposta: 'proposta.html', painel: 'painel.html' } },
  },
})
