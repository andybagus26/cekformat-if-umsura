// @vitest-environment jsdom
/**
 * Tulis contoh hasil rapikan ke private/contoh-rapi/ (diabaikan git) untuk dibuka manual di Word.
 * Memakai salinan aturan yang ditandai verified; file aturan asli tidak diubah.
 * Jalankan: npm run contoh:rapi
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { periksaDokumen, ringkas } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { rapikan } from '../src/rapi'
import { namaRapi } from '../src/rapi/nama'
import { aturanVerified } from '../tests/fixtures/aturan-verified'
import { buatDocx } from '../tests/fixtures/builder'
import { SEMUA_SAMPEL } from '../tests/fixtures/sampel'
import { bangun, KONTROL, MUTASI, varianDasar } from './korpus'

it('tulis contoh hasil rapikan', async () => {
  const rules = aturanVerified()
  const folder = join(import.meta.dirname, '..', 'private', 'contoh-rapi')
  mkdirSync(folder, { recursive: true })

  // Dokumen "berat": banyak kesalahan sekaligus, font tema, tabel, gambar, lampiran landscape.
  const v = varianDasar()
  for (const id of ['M01', 'M03', 'M09', 'M10', 'M12', 'M13', 'M15', 'M18', 'M29']) MUTASI.find((m) => m.id === id)!.terapkan(v)
  for (const id of ['K4', 'K6']) KONTROL.find((c) => c.id === id)!.terapkan(v)

  const dokumen: [string, Uint8Array][] = [
    ...(await Promise.all(Object.entries(SEMUA_SAMPEL).map(async ([n, f]) => [n, await buatDocx(f())] as [string, Uint8Array]))),
    ['berat', await buatDocx(bangun(v).opsi)],
  ]

  for (const [nama, data] of dokumen) {
    const h = await rapikan(data, rules)
    if (!h.ok) throw new Error(`${nama}: ${h.pesan}`)
    const sebelum = ringkas(await periksaDokumen(await bukaDocx(data), rules))
    const sesudah = ringkas(await periksaDokumen(await bukaDocx(h.data), rules))
    writeFileSync(join(folder, `${nama}.docx`), data)
    writeFileSync(join(folder, namaRapi(`${nama}.docx`)), h.data)
    console.log(`${nama}: ${h.perubahan.length} perubahan, salah ${sebelum.salah} → ${sesudah.salah}`)
    expect(h.data.length).toBeGreaterThan(0)
  }
})
