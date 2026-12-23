import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['pwa-icon-180.png', 'pwa-icon-192.png', 'pwa-icon-512.png', 'pwa-maskable-512.png'],
      manifest: {
        name: 'Chez Mr Raoul',
        short_name: 'Chez Mr Raoul',
        description: 'Menu et commandes de Chez Mr Raoul',
        lang: 'fr',
        theme_color: '#003B28',
        background_color: '#FBF9F5',
        display: 'standalone',
        launch_handler: { client_mode: 'navigate-existing' },
        start_url: '/',
        icons: [
          { src: '/pwa-icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        importScripts: ['/push-sw.js'],
        navigateFallbackDenylist: [/^\/api\//]
      }
    })
  ],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    proxy: {
      '/api': 'http://127.0.0.1:4000'
    }
  }
});
