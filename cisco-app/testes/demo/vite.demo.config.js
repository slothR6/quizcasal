// Prévias de tela com dados de mentira: npx vite --config testes/demo/vite.demo.config.js
import { defineConfig } from 'vite'
import { resolve } from 'node:path'

const aqui = import.meta.dirname
const trocar = { './nuvem.js': 'nuvem.js', './cofre.js': 'cofre.js', './sinal.js': 'sinal.js' }
export default defineConfig({
  root: resolve(aqui, '../..'),
  server: { port: 5198, strictPort: true },
  plugins: [{
    name: 'demo',
    enforce: 'pre',
    resolveId(fonte, quem) {
      if (trocar[fonte] && quem && !quem.includes('/testes/demo/')) return resolve(aqui, trocar[fonte])
    },
    // na prévia o outro lado "tem" a música, para dar para ver o playerzinho
    transform(codigo, id) {
      if (id.endsWith('/src/sala.js')) return codigo.replace('outroTem: () => remoto.v >= 2', 'outroTem: () => true')
    },
  }],
})
