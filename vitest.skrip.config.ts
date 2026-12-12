import { defineConfig } from 'vitest/config'

// Script bantu yang menulis file (bukan test): dijalankan manual, tidak ikut `npm test`.
export default defineConfig({
  test: {
    include: ['evaluasi/**/*.skrip.ts'],
  },
})
