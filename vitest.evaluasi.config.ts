import { defineConfig } from 'vitest/config'

// Konfigurasi terpisah: evaluasi tidak ikut `npm test`, dijalankan dengan `npm run evaluasi`.
export default defineConfig({
  test: {
    include: ['evaluasi/**/*.eval.ts'],
  },
})
