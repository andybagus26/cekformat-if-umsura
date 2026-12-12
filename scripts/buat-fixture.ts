/**
 * Tulis semua dokumen sampel ke tests/fixtures/generated/*.docx supaya bisa dibuka di Word.
 * Jalankan: npm run fixture
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { buatDocx } from '../tests/fixtures/builder.ts'
import { SEMUA_SAMPEL } from '../tests/fixtures/sampel.ts'

const folder = join(import.meta.dirname, '..', 'tests', 'fixtures', 'generated')
await mkdir(folder, { recursive: true })

for (const [nama, buat] of Object.entries(SEMUA_SAMPEL)) {
  const path = join(folder, `${nama}.docx`)
  await writeFile(path, await buatDocx(buat()))
  console.log(`ditulis: ${path}`)
}
