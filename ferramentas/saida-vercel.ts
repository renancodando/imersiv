import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { build } from 'vite'

const raiz = '.vercel/output'
const gravar = (caminho: string, valor: unknown) => writeFileSync(`${raiz}/${caminho}`, JSON.stringify(valor, null, 2))

// Com banco, a loja e a API saem de uma função só, no formato de saída da Vercel (Build Output API v3).
// Assim quem decide a rota é este arquivo, e página velha do build não passa na frente do que está no banco. RNCWEB
export async function gerarSaidaVercel(molde: string) {
  rmSync(raiz, { recursive: true, force: true })
  mkdirSync(`${raiz}/functions/loja.func`, { recursive: true })
  cpSync('dist', `${raiz}/static`, { recursive: true })
  for (const sobra of ['index.html', 'flores', 'sitemap.xml']) rmSync(`${raiz}/static/${sobra}`, { recursive: true, force: true })

  await build({
    configFile: false, logLevel: 'warn', publicDir: false,
    define: { __MOLDE__: JSON.stringify(molde) },
    ssr: { noExternal: true, external: ['pg-native'] },
    build: { ssr: 'src/servidor/vercel.ts', target: 'node22', outDir: `${raiz}/functions/loja.func`, emptyOutDir: false, rollupOptions: { output: { format: 'cjs', entryFileNames: 'index.cjs', exports: 'named' } } },
  })
  gravar('functions/loja.func/.vc-config.json', { runtime: 'nodejs22.x', handler: 'index.cjs', launcherType: 'Nodejs', shouldAddHelpers: false, maxDuration: 20 })
  gravar('config.json', {
    version: 3,
    routes: [
      { src: '/assets/(.*)', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
      { src: '/fotos/(.*)', headers: { 'cache-control': 'public, max-age=604800, stale-while-revalidate=2592000' }, continue: true },
      { src: '/(.*)', headers: { 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin' }, continue: true },
      { src: '/painel/?', headers: { 'x-robots-tag': 'noindex', 'cache-control': 'no-cache' }, continue: true },
      { src: '/(?:index\\.html|robots\\.txt|sitemap\\.xml)?', dest: '/loja' },
      { src: '/(?:api|foto|flores)/.*', dest: '/loja' },
      { handle: 'filesystem' },
      { src: '/.*', dest: '/loja' },
    ],
    overrides: { 'painel.html': { path: 'painel' }, 'proposta.html': { path: 'proposta' } },
  })
}
