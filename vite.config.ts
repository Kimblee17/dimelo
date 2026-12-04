/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // GitHub Pages sert l'app sous /<nom-du-dépôt>/ : la GitHub Action fournit BASE_PATH.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      // La police (woff2) est mise en cache avec le reste : l'app reste lisible hors ligne.
      workbox: { globPatterns: ['**/*.{js,css,html,woff2}'] },
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Dímelo — espagnol parlé',
        short_name: 'Dímelo',
        description: 'Dix minutes par jour pour parler espagnol',
        lang: 'fr',
        start_url: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#fbf5ea',
        theme_color: '#fbf5ea',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
