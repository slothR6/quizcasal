import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Aceita os mesmos nomes de variável do site do estoque (NEXT_PUBLIC_...), pra poder copiar e colar.
// Duas páginas: o quiz (/) e o Cisco Voice (/cisco/).
export default defineConfig({
  envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
  build: {
    rollupOptions: {
      input: {
        quiz: resolve(import.meta.dirname, 'index.html'),
        cisco: resolve(import.meta.dirname, 'cisco/index.html'),
      },
    },
  },
})
