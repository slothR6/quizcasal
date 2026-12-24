import { defineConfig } from 'vite'

// Aceita os mesmos nomes de variável do site do estoque (NEXT_PUBLIC_...), pra poder copiar e colar.
export default defineConfig({ envPrefix: ['VITE_', 'NEXT_PUBLIC_'] })
