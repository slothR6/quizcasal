import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Três janelas: o app (index.html) e o aviso de ligação que aparece no canto da tela (aviso.html)
// e o desenho por cima da tela transmitida (risco.html).
export default defineConfig({
  clearScreen: false,
  server: { port: 5199, strictPort: true },
  build: {
    target: 'chrome120',
    rolldownOptions: {
      input: {
        app: resolve(import.meta.dirname, 'index.html'),
        aviso: resolve(import.meta.dirname, 'aviso.html'),
        risco: resolve(import.meta.dirname, 'risco.html'),
      },
    },
  },
})
