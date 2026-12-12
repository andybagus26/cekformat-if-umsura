import type { Section } from '../docx/section'
import { cariAturan, type FileAturan } from '../rules'
import { lokasiSection } from './lokasi'
import { dalamToleransi, formatCm, keTwips } from './satuan'
import { buatTemuan, type Temuan } from './temuan'

interface NilaiKertas {
  nama: string
  lebar_cm: number
  tinggi_cm: number
}

const SISI = [
  ['atas', 'margin.atas'],
  ['kiri', 'margin.kiri'],
  ['kanan', 'margin.kanan'],
  ['bawah', 'margin.bawah'],
] as const

export function cekKertas(sections: Section[], rules: FileAturan): Temuan[] {
  const aturan = cariAturan(rules, 'kertas.ukuran')
  const n = aturan.nilai as NilaiKertas
  const tol = rules.toleransi.panjang_cm
  const diharapkan = `${n.nama} (${formatCm(keTwips(n.lebar_cm))} × ${formatCm(keTwips(n.tinggi_cm))})`

  return sections.map((s) => {
    const lokasi = lokasiSection(s)
    const { lebar, tinggi, orientasi } = s.kertas

    if (lebar === null || tinggi === null) {
      return buatTemuan(aturan, {
        status: 'cek_manual',
        ditemukan: 'ukuran kertas tidak tercantum',
        diharapkan,
        lokasi,
        alasan: 'Dokumen tidak menyimpan ukuran kertas untuk section ini, jadi Word memakai default printer.',
      })
    }

    const ditemukan = `${formatCm(lebar)} × ${formatCm(tinggi)}${orientasi === 'landscape' ? ' (landscape)' : ''}`
    const cocok = (w: number, h: number) => dalamToleransi(w, n.lebar_cm, tol) && dalamToleransi(h, n.tinggi_cm, tol)

    if (cocok(lebar, tinggi)) return buatTemuan(aturan, { status: 'sesuai', ditemukan, diharapkan, lokasi })

    if (orientasi === 'landscape' && cocok(tinggi, lebar)) {
      return buatTemuan(aturan, {
        status: 'cek_manual',
        ditemukan,
        diharapkan,
        lokasi,
        alasan: 'Section ini A5 landscape. Pedoman tidak mengatur halaman landscape; tanyakan ke pembimbing.',
      })
    }

    return buatTemuan(aturan, { status: 'salah', ditemukan, diharapkan, lokasi })
  })
}

export function cekMargin(sections: Section[], rules: FileAturan): Temuan[] {
  const tol = rules.toleransi.panjang_cm
  const hasil: Temuan[] = []

  for (const s of sections) {
    const lokasi = lokasiSection(s)
    for (const [sisi, id] of SISI) {
      const aturan = cariAturan(rules, id)
      const harapanCm = (aturan.nilai as { cm: number }).cm
      const diharapkan = formatCm(keTwips(harapanCm))
      const nilai = s.margin[sisi]

      if (nilai === null) {
        hasil.push(
          buatTemuan(aturan, {
            status: 'cek_manual',
            ditemukan: 'tidak tercantum',
            diharapkan,
            lokasi,
            alasan: `Margin ${sisi} tidak tersimpan di dokumen untuk section ini.`,
          }),
        )
        continue
      }

      const ditemukan = formatCm(nilai)

      if (s.kertas.orientasi === 'landscape') {
        hasil.push(
          buatTemuan(aturan, {
            status: 'cek_manual',
            ditemukan,
            diharapkan,
            lokasi,
            alasan: 'Section landscape: pedoman tidak menjelaskan margin halaman yang diputar.',
          }),
        )
        continue
      }

      if (sisi === 'kiri' && (s.margin.gutter ?? 0) > 0) {
        hasil.push(
          buatTemuan(aturan, {
            status: 'cek_manual',
            ditemukan: `${ditemukan} + gutter ${formatCm(s.margin.gutter!)}`,
            diharapkan,
            lokasi,
            alasan: 'Ada gutter (margin jilid) yang menambah lebar margin. Pastikan totalnya sesuai pedoman.',
          }),
        )
        continue
      }

      hasil.push(
        buatTemuan(aturan, {
          status: dalamToleransi(nilai, harapanCm, tol) ? 'sesuai' : 'salah',
          ditemukan,
          diharapkan,
          lokasi,
        }),
      )
    }
  }
  return hasil
}
