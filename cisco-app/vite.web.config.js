// Versão web: npm run web. Sai pronta em public/cisco/app/ e vai ao ar junto com a página.
import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { rename } from 'node:fs/promises'

const saida = process.env.SAIDA || resolve(import.meta.dirname, '../public/cisco/app')
export default defineConfig({
  base: '/cisco/app/',
  build: {
    target: ['chrome120', 'safari16.4'],
    outDir: saida,
    emptyOutDir: true,
    rolldownOptions: { input: resolve(import.meta.dirname, 'web.html') },
  },
  plugins: [{ name: 'index', closeBundle: () => rename(resolve(saida, 'web.html'), resolve(saida, 'index.html')) }],
})
