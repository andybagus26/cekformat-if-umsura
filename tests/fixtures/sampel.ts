/**
 * Dokumen sampel. Semua teks adalah karangan (aplikasi fiktif "SiPadi"),
 * bukan skripsi mahasiswa sungguhan.
 */
import { cm, p, sectPr, type OpsiDocx } from './builder.ts'

const ISI =
  'Penelitian ini membahas rancangan aplikasi SiPadi untuk mencatat jadwal tanam ' +
  'dan panen di sebuah desa fiktif. Teks ini hanya contoh untuk pengujian.'

/** Dua section: bagian awal (romawi kecil) dan BAB I (angka). Kertas dan margin sesuai pedoman. */
export function sampelBenar(): OpsiDocx {
  return {
    body: [
      p('KATA PENGANTAR'),
      p(ISI, { sectPr: sectPr({ formatNomor: 'lowerRoman', mulaiNomor: 1 }) }),
      p('BAB I PENDAHULUAN'),
      p(ISI),
      sectPr({ formatNomor: 'decimal', mulaiNomor: 1 }),
    ].join(''),
  }
}

/** Section 1 benar; section 2 memakai A4 dengan margin kiri 3 cm dan atas 3 cm. */
export function sampelSalahKertasMargin(): OpsiDocx {
  return {
    body: [
      p('KATA PENGANTAR'),
      p(ISI, { sectPr: sectPr({ formatNomor: 'lowerRoman' }) }),
      p('BAB I PENDAHULUAN'),
      p(ISI),
      sectPr({ lebar: 11906, tinggi: 16838, kiri: cm(3), atas: cm(3) }),
    ].join(''),
  }
}

/** Semua sampel yang ditulis ke tests/fixtures/generated/ oleh script. */
export const SEMUA_SAMPEL: Record<string, () => OpsiDocx> = {
  benar: sampelBenar,
  'salah-kertas-margin': sampelSalahKertasMargin,
}
