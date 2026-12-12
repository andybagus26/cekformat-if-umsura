import type { SpasiBaris } from '../docx/style'
import { cariAturan, type FileAturan } from '../rules'
import type { Klasifikasi } from './klasifikasi'
import { lokasiParagraf, type InfoParagraf } from './paragraf'
import { buatTemuan, type Temuan } from './temuan'

const angka = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',')

/** Tampilkan spasi seperti di Word: kelipatan ("1,15") atau ukuran pasti ("tepat 14 pt"). */
export function formatSpasi(s: SpasiBaris): string {
  if (s.aturan === 'auto') return angka(s.line / 240)
  return `${s.aturan === 'exact' ? 'tepat' : 'minimal'} ${angka(s.line / 20)} pt`
}

/** Kelipatan spasi sama dengan harapan? 1,15 = line 276 dengan lineRule auto. */
export function spasiCocok(s: SpasiBaris, kelipatan: number): boolean {
  return s.aturan === 'auto' && Math.abs(s.line / 240 - kelipatan) < 0.005
}

export function cekSpasi(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan): Temuan[] {
  const hasil: Temuan[] = []
  const aturanIsi = cariAturan(rules, 'spasi.isi')
  const aturanPustaka = cariAturan(rules, 'spasi.daftar_pustaka')
  const aturanAbstrak = cariAturan(rules, 'spasi.abstrak')

  paragraf.forEach((info, i) => {
    const k = jenis[i]
    const lokasi = lokasiParagraf(info)
    const spasi = info.fmt.spasi

    if (k.jenis === 'isi' && k.bagian === 'abstrak') {
      hasil.push(
        buatTemuan(aturanAbstrak, {
          status: 'cek_manual',
          ditemukan: spasi ? formatSpasi(spasi.nilai) : 'tidak tercantum',
          diharapkan: '1 atau 1,15 (pedoman ambigu)',
          lokasi,
          sumber: spasi?.asal,
          alasan: aturanAbstrak.catatan ?? 'Pedoman ambigu.',
        }),
      )
      return
    }

    const aturan = k.jenis === 'isi' ? aturanIsi : k.jenis === 'daftar_pustaka' ? aturanPustaka : null
    if (!aturan) return
    const kelipatan = (aturan.nilai as { kelipatan: number }).kelipatan
    const diharapkan = angka(kelipatan)

    if (!spasi) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'cek_manual',
          ditemukan: 'tidak tercantum',
          diharapkan,
          lokasi,
          alasan: 'Spasi baris tidak tersimpan di dokumen, jadi Word memakai spasi bawaan.',
        }),
      )
      return
    }

    hasil.push(
      buatTemuan(aturan, {
        status: spasiCocok(spasi.nilai, kelipatan) ? 'sesuai' : 'salah',
        ditemukan: formatSpasi(spasi.nilai),
        diharapkan,
        lokasi,
        sumber: spasi.asal,
      }),
    )
  })
  return hasil
}
