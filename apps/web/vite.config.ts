/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En développement, les appels à /api sont relayés vers l'API FastAPI (sans /api) :
// pas de CORS à configurer et la clé reste côté navigateur.
const API_LOCALE = process.env.WORK2000_API_URL ?? 'http://127.0.0.1:8000'

export default defineConfig({
  plugins: [react()],
  // La vue 3D (Three.js, ~500 ko) est chargée à la demande : ce seuil évite un avertissement attendu.
  build: { chunkSizeWarningLimit: 600 },
  server: {
    port: 5180, // port dédié : évite de se retrouver sur un autre projet Vite
    strictPort: true,
    // tokens.css est partagé avec les maquettes : il vit dans /brand, hors de apps/web
    fs: { allow: ['../..'] },
    proxy: {
      '/api': { target: API_LOCALE, changeOrigin: true, rewrite: (chemin) => chemin.replace(/^\/api/, '') },
    },
  },
  test: { environment: 'jsdom' },
})
