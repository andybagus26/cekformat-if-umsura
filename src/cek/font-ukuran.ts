import type { FormatRun } from '../docx/style'
import { cariAturan, type Aturan, type FileAturan } from '../rules'
import type { Klasifikasi } from './klasifikasi'
import { lokasiParagraf, type InfoParagraf } from './paragraf'
import { buatTemuan, type Temuan } from './temuan'

export const POLA_MONO = /courier|consolas|mono|menlo|monaco|lucida console|source code/i

export const formatPt = (setengahPoin: number) => `${String(setengahPoin / 2).replace('.', ',')} pt`

/** Run yang terlihat: abaikan run yang hanya berisi spasi/tab. */
const terlihat = (runs: FormatRun[]) => runs.filter((r) => r.teks.trim() !== '')

const unik = <T,>(xs: T[]) => [...new Set(xs)]

export function cekFont(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan): Temuan[] {
  const aturan = cariAturan(rules, 'font.nama')
  const harapan = (aturan.nilai as { nama: string }).nama
  const hasil: Temuan[] = []

  paragraf.forEach((info, i) => {
    if (jenis[i].jenis === 'kosong') return
    const runs = terlihat(info.fmt.runs)
    if (runs.length === 0) return
    const lokasi = lokasiParagraf(info)

    const tanpaFont = runs.find((r) => r.font === null)
    if (tanpaFont) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'cek_manual',
          ditemukan: 'tidak tercantum',
          diharapkan: harapan,
          lokasi,
          alasan: 'Font tidak tersimpan di dokumen (atau font tema tidak ditemukan), jadi Word memakai font bawaan aplikasi.',
        }),
      )
      return
    }

    const salah = runs.filter((r) => r.font!.nilai.trim().toLowerCase() !== harapan.toLowerCase())
    if (salah.length === 0) {
      hasil.push(buatTemuan(aturan, { status: 'sesuai', ditemukan: harapan, diharapkan: harapan, lokasi }))
      return
    }

    const ditemukan = unik(runs.map((r) => r.font!.nilai)).join(', ')
    const sumber = salah[0].font!.asal
    if (salah.every((r) => POLA_MONO.test(r.font!.nilai))) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'cek_manual',
          ditemukan,
          diharapkan: harapan,
          lokasi,
          sumber,
          alasan: 'Font monospace, kemungkinan kode program. Pedoman tidak mengatur font kode program.',
        }),
      )
      return
    }

    hasil.push(buatTemuan(aturan, { status: 'salah', ditemukan, diharapkan: harapan, lokasi, sumber }))
  })
  return hasil
}

interface Harapan {
  aturan: Aturan
  pt: number
  tebal: boolean
}

function harapanUntuk(k: Klasifikasi, rules: FileAturan): Harapan | null {
  const id: Record<string, string> = {
    isi: 'ukuran.isi',
    caption: 'ukuran.caption',
    daftar_pustaka: 'ukuran.daftar_pustaka',
    judul_bab: 'ukuran.judul_bab',
    judul_sampul: 'ukuran.judul_sampul',
  }
  const aturanId = id[k.jenis]
  if (!aturanId) return null
  const aturan = cariAturan(rules, aturanId)
  const n = aturan.nilai as { pt: number; tebal?: boolean }
  return { aturan, pt: n.pt, tebal: n.tebal ?? false }
}

export function cekUkuran(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan): Temuan[] {
  const hasil: Temuan[] = []
  const aturanBab = cariAturan(rules, 'ukuran.judul_bab')
  const aturanIsi = cariAturan(rules, 'ukuran.isi')

  paragraf.forEach((info, i) => {
    const k = jenis[i]
    const runs = terlihat(info.fmt.runs)
    if (runs.length === 0) return
    const lokasi = lokasiParagraf(info)
    const ukuranDitemukan = () =>
      unik(runs.map((r) => (r.ukuran ? formatPt(r.ukuran.nilai) : 'tidak tercantum'))).join(', ')

    // Jenis yang ukurannya tidak diatur pasti: laporkan sebagai cek_manual dengan nilai yang ditemukan.
    if (k.jenis === 'tidak_pasti' || k.jenis === 'judul_lain') {
      const acuan = k.jenis === 'judul_lain' ? aturanBab : aturanIsi
      hasil.push(
        buatTemuan(acuan, {
          status: 'cek_manual',
          ditemukan: ukuranDitemukan() + (runs.every((r) => r.tebal.nilai) ? ', tebal' : ''),
          diharapkan: k.jenis === 'judul_lain' ? 'belum pasti (mungkin sama dengan judul bab)' : 'bergantung jenis paragraf',
          lokasi,
          alasan: `Jenis paragraf tidak bisa dipastikan: ${k.alasan}.`,
        }),
      )
      return
    }

    const h = harapanUntuk(k, rules)
    if (!h) return // subjudul (aturan manual tersendiri), tabel, daftar isi: tidak diatur

    const diharapkan = `${h.pt} pt${h.tebal ? ', tebal' : ''}`
    if (runs.some((r) => r.ukuran === null)) {
      hasil.push(
        buatTemuan(h.aturan, {
          status: 'cek_manual',
          ditemukan: ukuranDitemukan(),
          diharapkan,
          lokasi,
          alasan: 'Ukuran huruf tidak tersimpan di dokumen, jadi Word memakai ukuran bawaan aplikasi.',
        }),
      )
      return
    }

    const salahUkuran = runs.filter((r) => r.ukuran!.nilai !== h.pt * 2)
    const salahTebal = h.tebal ? runs.filter((r) => !r.tebal.nilai) : []
    const ditemukan = ukuranDitemukan() + (h.tebal ? (salahTebal.length === 0 ? ', tebal' : ', tidak tebal') : '')

    if (salahUkuran.length === 0 && salahTebal.length === 0) {
      hasil.push(buatTemuan(h.aturan, { status: 'sesuai', ditemukan, diharapkan, lokasi }))
      return
    }
    const sumber = salahUkuran[0]
      ? `ukuran dari ${salahUkuran[0].ukuran!.asal}`
      : `tebal dari ${salahTebal[0].tebal.asal}`
    hasil.push(buatTemuan(h.aturan, { status: 'salah', ditemukan, diharapkan, lokasi, sumber }))
  })

  // Tanpa style Title, judul sampul tidak bisa ditemukan dengan pasti.
  if (!jenis.some((k) => k.jenis === 'judul_sampul')) {
    const aturan = cariAturan(rules, 'ukuran.judul_sampul')
    const n = aturan.nilai as { pt: number }
    hasil.push(
      buatTemuan(aturan, {
        status: 'cek_manual',
        ditemukan: 'judul sampul tidak dikenali',
        diharapkan: `${n.pt} pt, tebal`,
        lokasi: paragraf[0] ? `Section ${paragraf[0].section.nomor} (halaman sampul)` : 'Halaman sampul',
        alasan: 'Judul sampul hanya dikenali bila memakai style Title. Periksa ukurannya secara manual.',
      }),
    )
  }
  return hasil
}
