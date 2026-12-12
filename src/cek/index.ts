import type { DokumenDocx } from '../docx/baca'
import { bacaSection } from '../docx/section'
import type { FileAturan } from '../rules'
import { cekPosisiCaption } from './caption'
import { cekFont, cekUkuran } from './font-ukuran'
import { kelompokkan } from './kelompok'
import { cekKertas, cekMargin } from './kertas-margin'
import { klasifikasi } from './klasifikasi'
import { temuanAturanManual } from './manual'
import { bacaNomorHalaman, cekFormatNomor, cekPosisiNomor } from './nomor-halaman'
import { semuaParagraf } from './paragraf'
import { cekSpasi } from './spasi'
import type { Temuan } from './temuan'

/**
 * Jalankan semua pemeriksaan. Secara bawaan temuan per paragraf diringkas (lihat kelompok.ts);
 * evaluasi memakai { kelompok: false } supaya setiap paragraf bisa dihitung.
 */
export async function periksaDokumen(
  dok: DokumenDocx,
  rules: FileAturan,
  opsi: { kelompok?: boolean } = {},
): Promise<Temuan[]> {
  const sections = bacaSection(dok.document)
  const paragraf = semuaParagraf(dok, sections)
  const jenis = klasifikasi(paragraf)
  const nomor = await bacaNomorHalaman(dok, sections)
  return [
    ...cekKertas(sections, rules),
    ...cekMargin(sections, rules),
    ...cekPosisiNomor(sections, nomor, rules),
    ...cekFormatNomor(sections, nomor, paragraf, jenis, rules),
    ...cekPosisiCaption(paragraf, jenis, rules),
    ...(opsi.kelompok === false ? (x: Temuan[]) => x : kelompokkan)([
      ...cekFont(paragraf, jenis, rules),
      ...cekUkuran(paragraf, jenis, rules),
      ...cekSpasi(paragraf, jenis, rules),
    ]),
    ...temuanAturanManual(rules),
  ]
}

export type { Ringkasan, Status, Temuan } from './temuan'
export { ringkas } from './temuan'
