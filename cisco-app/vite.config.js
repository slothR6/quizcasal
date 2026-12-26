import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Quatro janelas: o app (index.html), o aviso de ligação que aparece no canto da tela (aviso.html),
// o desenho por cima da tela transmitida (risco.html) e quem está falando, por cima do jogo (sobre.html).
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
        sobre: resolve(import.meta.dirname, 'sobre.html'),
      },
    },
  },
})
