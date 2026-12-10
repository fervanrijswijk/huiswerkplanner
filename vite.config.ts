import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Vaste eigen poorten, zodat andere Vite-projecten (standaard 5173) niet in de weg zitten.
  server: { port: 5317, strictPort: true },
  preview: { port: 4317, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Huiswerkplanner',
        short_name: 'Huiswerk',
        description: 'Plan je huiswerk, verdeeld over je tijdsblokken.',
        lang: 'nl',
        start_url: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#EFE6D6',
        theme_color: '#EFE6D6',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
})
