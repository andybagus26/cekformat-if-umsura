import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  // Situs tayang di https://andybagus26.github.io/cekformat-if-umsura/ (GitHub Pages proyek).
  base: '/cekformat-if-umsura/',
  plugins: [
    react(),
    // Service worker (Workbox) menyimpan semua aset build, sehingga aplikasi tetap
    // berjalan tanpa internet setelah dibuka sekali.
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,
      // globPatterns di bawah sudah mencakup ikon dan favicon; hindari entri ganda.
      includeManifestIcons: false,
      manifest: {
        name: 'Cek Format Skripsi IF UMSurabaya',
        short_name: 'Cek Format',
        description: 'Pengecek format skripsi .docx. File diproses di perangkat, tidak diunggah.',
        lang: 'id',
        theme_color: '#0b5cad',
        background_color: '#f6f8fa',
        display: 'standalone',
        start_url: '.',
        scope: '.',
        icons: [
          { src: 'ikon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'ikon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'ikon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'ikon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    setupFiles: ['tests/setup.ts'],
  },
})
