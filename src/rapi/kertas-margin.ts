import type { Section } from '../docx/section'
import { anak } from '../docx/xml'
import { W } from '../docx/xml'
import { lokasiSection } from '../cek/lokasi'
import { dalamToleransi, formatCm } from '../cek/satuan'
import { cariAturan, type FileAturan } from '../rules'
import { cmKeTwipsTepat, type Catatan } from './jenis'

const SISI = [
  ['atas', 'top', 'margin.atas'],
  ['kiri', 'left', 'margin.kiri'],
  ['kanan', 'right', 'margin.kanan'],
  ['bawah', 'bottom', 'margin.bawah'],
] as const

/**
 * Betulkan ukuran kertas dan margin section portrait.
 * `sampul`: nomor section yang (mungkin) memuat halaman sampul; dilewati.
 */
export function rapikanKertasMargin(sections: Section[], rules: FileAturan, sampul: number | null, c: Catatan) {
  const tol = rules.toleransi.panjang_cm
  const kertas = cariAturan(rules, 'kertas.ukuran')
  const nk = kertas.nilai as { lebar_cm: number; tinggi_cm: number; nama: string }

  for (const s of sections) {
    const lokasi = lokasiSection(s)
    const lewati = (aturanId: string, alasan: string) => c.dilewati.push({ aturanId, lokasi, alasan })

    if (!s.sectPr) {
      lewati('kertas.ukuran', 'Section tanpa pengaturan halaman (w:sectPr).')
      continue
    }
    if (s.kertas.orientasi === 'landscape') {
      lewati('kertas.ukuran', 'Section landscape tidak diubah.')
      continue
    }
    if (s.nomor === sampul) {
      lewati('margin.sampul', 'Section ini memuat (atau mungkin memuat) halaman sampul; ukuran dan margin sampul tidak diubah.')
      continue
    }

    // ---- Ukuran kertas ----
    const pgSz = anak(s.sectPr, 'pgSz')
    const { lebar, tinggi } = s.kertas
    if (kertas.verified) {
      if (!pgSz || lebar === null || tinggi === null) {
        lewati('kertas.ukuran', 'Ukuran kertas tidak tercantum di dokumen.')
      } else if (!(dalamToleransi(lebar, nk.lebar_cm, tol) && dalamToleransi(tinggi, nk.tinggi_cm, tol))) {
        const w = cmKeTwipsTepat(nk.lebar_cm)
        const h = cmKeTwipsTepat(nk.tinggi_cm)
        pgSz.setAttributeNS(W, 'w:w', String(w))
        pgSz.setAttributeNS(W, 'w:h', String(h))
        // w:code adalah kode jenis kertas printer (mis. 9 = A4); kalau dibiarkan akan bertentangan.
        pgSz.removeAttributeNS(W, 'code')
        c.perubahan.push({
          aturanId: 'kertas.ukuran',
          lokasi,
          dari: `${formatCm(lebar)} × ${formatCm(tinggi)}`,
          ke: `${nk.nama} (${formatCm(w)} × ${formatCm(h)})`,
        })
      }
    }

    // ---- Margin ----
    const pgMar = anak(s.sectPr, 'pgMar')
    for (const [sisi, atribut, id] of SISI) {
      const aturan = cariAturan(rules, id)
      if (!aturan.verified) continue
      const harapan = (aturan.nilai as { cm: number }).cm
      const nilai = s.margin[sisi]
      if (!pgMar || nilai === null) {
        lewati(id, `Margin ${sisi} tidak tercantum di dokumen.`)
        continue
      }
      if (sisi === 'kiri' && (s.margin.gutter ?? 0) > 0) {
        lewati(id, 'Section memakai gutter (margin jilid); margin kiri tidak diubah.')
        continue
      }
      if (dalamToleransi(nilai, harapan, tol)) continue
      const baru = cmKeTwipsTepat(harapan)
      pgMar.setAttributeNS(W, `w:${atribut}`, String(baru))
      c.perubahan.push({ aturanId: id, lokasi, dari: formatCm(nilai), ke: formatCm(baru) })
    }
  }
}
