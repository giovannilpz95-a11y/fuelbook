import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// base './' keeps every path relative, so the app works at https://<user>.github.io/<repo>/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Fuelbook', short_name: 'Fuelbook', description: 'Personal calorie and nutrition tracker',
        start_url: './', scope: './', display: 'standalone', orientation: 'portrait',
        background_color: '#171926', theme_color: '#1f2231',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,json,webmanifest}'],
        // restaurant menus (~45 files) download the first time each is opened, then work offline
        globIgnores: ['**/data/fastfood/**'],
        // menu photos and logos stay on the chains' servers; the phone keeps a copy after first view so they show offline
        runtimeCaching: [{ urlPattern: ({ url }) => url.pathname.includes('/data/fastfood/'), handler: 'StaleWhileRevalidate', options: { cacheName: 'menus' } }, { urlPattern: ({ request, url }) => request.destination === 'image' && url.origin !== self.location.origin, handler: 'CacheFirst', options: { cacheName: 'menu-photos', expiration: { maxEntries: 1500, maxAgeSeconds: 60 * 60 * 24 * 60 }, cacheableResponse: { statuses: [0, 200] } } }],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
      },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
})
