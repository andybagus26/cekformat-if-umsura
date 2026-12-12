/**
 * Rapikan otomatis: buat salinan .docx dengan format yang dibetulkan.
 * Hanya properti format yang diubah, hanya untuk aturan yang sudah verified,
 * dan hasil ditolak kalau sidik jari teks/struktur berubah.
 */
import JSZip from 'jszip'
import { klasifikasi } from '../cek/klasifikasi'
import { semuaParagraf } from '../cek/paragraf'
import { bukaDocx } from '../docx/baca'
import { bacaSection } from '../docx/section'
import { DocxError, parseXml, W } from '../docx/xml'
import type { FileAturan } from '../rules'
import type { Catatan } from './jenis'
import { rapikanFont } from './font'
import { rapikanKertasMargin } from './kertas-margin'
import { POLA_BAGIAN_TEKS, sidikJari } from './sidik'
import { simpanSalinan } from './simpan'
import { rapikanSpasi } from './spasi'
import { rapikanUkuran } from './ukuran'

export type { Catatan, Dilewati, Perubahan } from './jenis'

export type HasilRapi =
  | ({ ok: true; data: Uint8Array } & Catatan)
  | { ok: false; pesan: string }

/** Elemen revisi (tracked changes), termasuk perubahan format yang terlacak. */
const REVISI = ['ins', 'del', 'moveFrom', 'moveTo', 'rPrChange', 'pPrChange', 'sectPrChange', 'tblPrChange', 'trPrChange', 'tcPrChange', 'numberingChange']

/** Aturan yang boleh diterapkan: hanya yang sudah dicocokkan manusia dengan PDF pedoman. */
export const adaAturanVerified = (rules: FileAturan) => rules.aturan.some((a) => a.verified && a.mode === 'otomatis')

export async function rapikan(data: ArrayBuffer | Uint8Array, rules: FileAturan): Promise<HasilRapi> {
  if (!adaAturanVerified(rules)) {
    return { ok: false, pesan: 'Belum ada aturan yang diverifikasi dengan PDF pedoman, jadi tidak ada yang boleh dirapikan otomatis.' }
  }

  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    return { ok: false, pesan: 'File ini bukan .docx yang valid.' }
  }

  // Tolak dokumen dengan tracked changes: hasil perubahan format tidak bisa dipastikan.
  for (const path of Object.keys(zip.files).filter((p) => POLA_BAGIAN_TEKS.test(p))) {
    const doc = parseXml(await zip.file(path)!.async('string'), path)
    if (REVISI.some((n) => doc.getElementsByTagNameNS(W, n).length > 0)) {
      return {
        ok: false,
        pesan: 'Dokumen masih punya tracked changes. Di Word buka Review → Accept → Accept All Changes, simpan, lalu coba lagi.',
      }
    }
  }

  let dok
  try {
    dok = await bukaDocx(data)
  } catch (e) {
    return { ok: false, pesan: e instanceof DocxError ? e.message : 'Dokumen tidak bisa dibaca.' }
  }
  const asli = await zip.file('word/document.xml')!.async('string')
  const sidikAwal = await sidikJari(zip)

  const sections = bacaSection(dok.document)
  const paragraf = semuaParagraf(dok, sections)
  const jenis = klasifikasi(paragraf)
  const catatan: Catatan = { perubahan: [], dilewati: [] }

  rapikanKertasMargin(sections, rules, sectionSampul(paragraf, jenis), catatan)
  rapikanFont(paragraf, jenis, rules, catatan)
  rapikanUkuran(paragraf, jenis, rules, catatan)
  rapikanSpasi(paragraf, jenis, rules, catatan)

  const hasil = await simpanSalinan(
    zip,
    catatan.perubahan.length > 0 ? new Map([['word/document.xml', { asli, doc: dok.document }]]) : new Map(),
  )

  // Pengaman terakhir: teks dan struktur harus sama persis.
  const sidikAkhir = await sidikJari(await JSZip.loadAsync(hasil))
  if (JSON.stringify(sidikAkhir) !== JSON.stringify(sidikAwal)) {
    return { ok: false, pesan: 'Pengaman mendeteksi perubahan isi dokumen, jadi hasil dibatalkan. Laporkan masalah ini.' }
  }
  return { ok: true, data: hasil, ...catatan }
}

/**
 * Section yang memuat halaman sampul: section paragraf ber-style Title. Tanpa Title,
 * section 1 dianggap mungkin sampul kecuali dokumen langsung diawali BAB.
 */
function sectionSampul(paragraf: ReturnType<typeof semuaParagraf>, jenis: ReturnType<typeof klasifikasi>): number | null {
  const i = jenis.findIndex((k) => k.jenis === 'judul_sampul')
  if (i >= 0) return paragraf[i].section.nomor
  const pertama = jenis.findIndex((k) => k.jenis !== 'kosong')
  if (pertama >= 0 && jenis[pertama].jenis === 'judul_bab') return null
  return paragraf.length > 0 ? 1 : null
}
