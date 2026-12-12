// @vitest-environment jsdom
/**
 * Evaluasi: jalankan pemeriksa pada korpus sintetis, hitung kesalahan yang tertangkap,
 * yang jadi cek_manual, yang terlewat, dan alarm palsu. Hasil ditulis ke evaluasi/HASIL.md.
 * Jalankan: npm run evaluasi
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { periksaDokumen, type Temuan } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { aturanUmsIf2020 as rules } from '../src/rules'
import { buatDocx } from '../tests/fixtures/builder'
import { bangun, KONTROL, MUTASI, SEED, susunKorpus, varianDasar } from './korpus'

const ATURAN_SECTION = /^(kertas|margin|nomor_halaman)\./

/** Target temuan: "S2" untuk aturan section, cuplikan paragraf untuk aturan paragraf. */
function targetTemuan(t: Temuan): string | null {
  if (ATURAN_SECTION.test(t.aturanId)) {
    const m = /^Section (\d+),/.exec(t.lokasi)
    return m ? `S${m[1]}` : null
  }
  const m = /^Section \d+, paragraf "(.*)"$/.exec(t.lokasi)
  return m ? m[1] : null
}

/** Cocokkan target kunci dengan target temuan. Teks ≤50 karakter harus sama persis. */
function cocok(kunciTarget: string, target: string): boolean {
  if (/^S\d+$/.test(kunciTarget)) return kunciTarget === target
  return kunciTarget.length <= 50 ? target === kunciTarget : target.startsWith(kunciTarget.slice(0, 50))
}

type Nasib = 'tertangkap' | 'cek_manual' | 'terlewat'

const persen = (a: number, b: number) => (b === 0 ? '–' : `${((a / b) * 100).toFixed(1).replace('.', ',')}%`)

it('evaluasi korpus sintetis', async () => {
  const korpus = susunKorpus()
  const perMutasi = new Map<string, Record<Nasib, number>>()
  for (const m of MUTASI) perMutasi.set(m.id, { tertangkap: 0, cek_manual: 0, terlewat: 0 })
  const total: Record<Nasib, number> = { tertangkap: 0, cek_manual: 0, terlewat: 0 }
  const alarmPalsu: { kasus: string; aturan: string; lokasi: string; ditemukan: string }[] = []
  let salahBenar = 0
  let cekManualTotal = 0
  let dokumenDenganAlarm = 0

  for (const kasus of korpus) {
    const v = varianDasar()
    for (const c of kasus.kontrol) c.terapkan(v)
    for (const m of kasus.mutasi) m.terapkan(v)
    const dok = bangun(v)
    const temuan = await periksaDokumen(await bukaDocx(await buatDocx(dok.opsi)), rules, { kelompok: false })
    cekManualTotal += temuan.filter((t) => t.status === 'cek_manual').length

    // Kunci unik per dokumen; satu kunci bisa disumbang beberapa mutasi (dihitung untuk tiap mutasi).
    const kunciMutasi = kasus.mutasi.map((m) => ({ m, kunci: [...new Set(m.kunci(dok))] }))
    const semuaKunci = [...new Set(kunciMutasi.flatMap((x) => x.kunci))]

    const nasibKunci = new Map<string, Nasib>()
    for (const kunci of semuaKunci) {
      const [aturan, target] = [kunci.slice(0, kunci.indexOf('@')), kunci.slice(kunci.indexOf('@') + 1)]
      const terkait = temuan.filter((t) => t.aturanId === aturan && (() => { const tt = targetTemuan(t); return tt !== null && cocok(target, tt) })())
      nasibKunci.set(
        kunci,
        terkait.some((t) => t.status === 'salah') ? 'tertangkap' : terkait.some((t) => t.status === 'cek_manual') ? 'cek_manual' : 'terlewat',
      )
    }
    for (const n of nasibKunci.values()) total[n]++
    for (const { m, kunci } of kunciMutasi) for (const x of kunci) perMutasi.get(m.id)![nasibKunci.get(x)!]++

    let adaAlarm = false
    for (const t of temuan.filter((x) => x.status === 'salah')) {
      const tt = targetTemuan(t)
      const sah = semuaKunci.some((kunci) => {
        const i = kunci.indexOf('@')
        return kunci.slice(0, i) === t.aturanId && tt !== null && cocok(kunci.slice(i + 1), tt)
      })
      if (sah) salahBenar++
      else {
        adaAlarm = true
        alarmPalsu.push({ kasus: kasus.nama, aturan: t.aturanId, lokasi: t.lokasi, ditemukan: t.ditemukan })
      }
    }
    if (adaAlarm) dokumenDenganAlarm++
  }

  const jumlahKunci = total.tertangkap + total.cek_manual + total.terlewat
  const jumlahSalah = salahBenar + alarmPalsu.length

  const baris = MUTASI.map((m) => {
    const x = perMutasi.get(m.id)!
    const n = x.tertangkap + x.cek_manual + x.terlewat
    return `| ${m.id} | ${m.nama}${m.sulit ? ' *(sulit)*' : ''} | ${n} | ${x.tertangkap} | ${x.cek_manual} | ${x.terlewat} |`
  })

  const md = `# Hasil evaluasi

> Dibuat otomatis oleh \`npm run evaluasi\` (seed ${SEED}). Jangan diedit manual; CI memeriksa file ini sama dengan hasil menjalankan ulang.

## Ringkasan

- Korpus: **${korpus.length} dokumen sintetis** (1 dasar, ${KONTROL.length} kontrol tanpa kesalahan, ${MUTASI.length} dengan satu kesalahan, ${korpus.length - 1 - KONTROL.length - MUTASI.length} dengan 2–4 kesalahan acak).
- Kesalahan yang disisipkan: **${jumlahKunci}** (satu kesalahan = satu pasangan aturan dan lokasi).
- Tertangkap sebagai \`salah\`: **${total.tertangkap}** (${persen(total.tertangkap, jumlahKunci)}).
- Tidak dinyatakan salah, tetapi ditandai \`cek_manual\` di lokasi yang sama: **${total.cek_manual}** (${persen(total.cek_manual, jumlahKunci)}).
- Terlewat sama sekali: **${total.terlewat}** (${persen(total.terlewat, jumlahKunci)}).
- Alarm palsu (temuan \`salah\` yang bukan kesalahan sisipan): **${alarmPalsu.length}** dari ${jumlahSalah} temuan \`salah\`, di ${dokumenDenganAlarm} dari ${korpus.length} dokumen. Presisi: ${persen(salahBenar, jumlahSalah)}.
- Rata-rata temuan \`cek_manual\` per dokumen: ${(cekManualTotal / korpus.length).toFixed(1).replace('.', ',')}.

## Per jenis kesalahan

Angka dihitung per kesalahan pada setiap dokumen yang memuat mutasi itu.

| ID | Kesalahan | Disisipkan | Tertangkap | Cek manual | Terlewat |
|---|---|---:|---:|---:|---:|
${baris.join('\n')}

## Alarm palsu

${
  alarmPalsu.length === 0
    ? 'Tidak ada temuan `salah` di luar kesalahan yang disisipkan.'
    : '| Dokumen | Aturan | Lokasi | Ditemukan |\n|---|---|---|---|\n' +
      alarmPalsu.map((a) => `| ${a.kasus} | ${a.aturan} | ${a.lokasi.replace(/\|/g, '\\|')} | ${a.ditemukan} |`).join('\n')
}

## Kontrol (bukan kesalahan)

${KONTROL.map((c) => `- ${c.id}: ${c.nama}`).join('\n')}

## Batasan evaluasi

- Dokumen uji **sintetis** dan dibuat oleh pembuat pemeriksa yang sama, dari satu kerangka skripsi. Skripsi asli lebih beragam (template kampus, hasil salin-tempel, style bernama lokal, tabel tata letak), jadi akurasi pada dokumen nyata kemungkinan lebih rendah.
- Mutasi bertanda *(sulit)* sengaja dipilih sebagai kasus yang diperkirakan lolos dari aturan pasti, agar angka tidak hanya berisi kasus mudah.
- Pada putaran pertama ada 1 alarm palsu dan 3 kesalahan terlewat yang ternyata berasal dari **label kunci evaluasi yang keliru**, bukan dari pemeriksa: nomor halaman di section lampiran yang mewarisi footer section 2 memang salah, dan caption tanpa style Caption tidak terkena perubahan ukuran style Caption. Label diperbaiki di \`korpus.ts\`; kode pemeriksa tidak diubah untuk evaluasi ini.
- Rata-rata ${(cekManualTotal / korpus.length).toFixed(1).replace('.', ',')} temuan \`cek_manual\` per dokumen berarti pengguna tetap harus memeriksa sebagian hal sendiri. Sebagian besar berasal dari aturan pedoman yang ambigu (5 per dokumen) dan paragraf pendek yang jenisnya tidak pasti.
- Nilai aturan sendiri belum diverifikasi dengan PDF pedoman (\`verified: false\`); evaluasi ini mengukur apakah pemeriksa menerapkan aturan di file aturan, bukan apakah aturan itu benar.
`

  writeFileSync(join(import.meta.dirname, 'HASIL.md'), md)
  expect(jumlahKunci).toBeGreaterThan(0)
})
