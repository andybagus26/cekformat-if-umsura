/**
 * Menebak jenis paragraf dengan aturan pasti (style dan pola teks).
 * Bila tidak yakin, hasilnya "tidak_pasti" dan pemeriksa melaporkan cek_manual.
 */
import type { InfoParagraf } from './paragraf'

export type JenisParagraf =
  | 'kosong'
  | 'judul_bab'
  | 'judul_lain'
  | 'subjudul'
  | 'isi'
  | 'caption'
  | 'daftar_pustaka'
  | 'daftar_isi'
  | 'judul_sampul'
  | 'tabel'
  | 'tidak_pasti'

export interface Klasifikasi {
  jenis: JenisParagraf
  alasan: string
  /** Untuk caption: dari awalan teks "Tabel"/"Gambar"; null bila tidak jelas. */
  jenisCaption?: 'tabel' | 'gambar' | null
  /** Paragraf isi di bawah judul ABSTRAK/ABSTRACT (spasinya ambigu di pedoman). */
  bagian?: 'abstrak'
}

const JUDUL_ABSTRAK = new Set(['ABSTRAK', 'ABSTRACT'])
const JUDUL_PUSTAKA = new Set(['DAFTAR PUSTAKA', 'DAFTAR REFERENSI', 'REFERENSI', 'BIBLIOGRAFI'])
const JUDUL_DAFTAR = new Set([
  'DAFTAR ISI',
  'DAFTAR TABEL',
  'DAFTAR GAMBAR',
  'DAFTAR LAMPIRAN',
  'DAFTAR SINGKATAN',
  'DAFTAR ISTILAH',
  'DAFTAR SIMBOL',
])
const JUDUL_LAIN = new Set([
  ...JUDUL_PUSTAKA,
  ...JUDUL_DAFTAR,
  'KATA PENGANTAR',
  'ABSTRAK',
  'ABSTRACT',
  'LAMPIRAN',
  'HALAMAN PENGESAHAN',
  'LEMBAR PENGESAHAN',
  'LEMBAR PERSETUJUAN',
  'HALAMAN PERSETUJUAN',
  'PERNYATAAN KEASLIAN',
  'SURAT PERNYATAAN',
  'MOTTO',
  'PERSEMBAHAN',
])

export const POLA_BAB = /^BAB\s+[IVXLC]+\b/
const POLA_SUBJUDUL = /^\d+(\.\d+)+\.?\s+\S/
const POLA_CAPTION = /^(tabel|gambar)\s+\d+(\.\d+)*/i

const rapikan = (s: string) => s.replace(/\s+/g, ' ').trim()

export function klasifikasi(daftar: InfoParagraf[]): Klasifikasi[] {
  const hasil: Klasifikasi[] = []
  let zona: 'pustaka' | 'daftar' | 'abstrak' | null = null
  let sesudahBab = false

  for (const { fmt } of daftar) {
    const t = rapikan(fmt.teks)
    const T = t.toUpperCase()
    const nama = fmt.rantaiStyle.map((n) => n.toLowerCase())
    const puncak = fmt.styleNama?.toLowerCase() ?? ''
    const styleCaption = nama.includes('caption')
    const k = (jenis: JenisParagraf, alasan: string, extra: Partial<Klasifikasi> = {}) =>
      hasil.push({ jenis, alasan, ...extra })

    if (t === '') {
      k('kosong', 'paragraf kosong')
      continue
    }

    if (fmt.dalamTabel && !styleCaption) {
      k('tabel', 'teks di dalam tabel')
      continue
    }

    if (nama.includes('title')) {
      sesudahBab = false
      k('judul_sampul', 'memakai style Title')
      continue
    }

    if (POLA_BAB.test(T) && t.length <= 100) {
      zona = null
      sesudahBab = true
      k('judul_bab', 'teks diawali "BAB" dan angka romawi')
      continue
    }

    if (sesudahBab && t === T && t.length <= 100 && !styleCaption) {
      sesudahBab = false
      k('judul_bab', 'baris kapital tepat setelah baris "BAB"')
      continue
    }
    sesudahBab = false

    if (nama.includes('heading 1') || JUDUL_LAIN.has(T) || T.startsWith('LAMPIRAN')) {
      zona = JUDUL_PUSTAKA.has(T) ? 'pustaka' : JUDUL_DAFTAR.has(T) ? 'daftar' : JUDUL_ABSTRAK.has(T) ? 'abstrak' : null
      k('judul_lain', 'judul bagian (bukan "BAB"); pedoman hanya menyebut ukuran judul bab')
      continue
    }

    if (nama.some((n) => /^heading [2-9]$/.test(n)) || (POLA_SUBJUDUL.test(t) && t.length <= 150 && !/[.!?]$/.test(t))) {
      k('subjudul', 'style Heading 2–9 atau bernomor seperti "2.1"')
      continue
    }

    if (/^toc \d$/.test(puncak) || puncak === 'table of figures' || zona === 'daftar') {
      k('daftar_isi', 'entri daftar isi/tabel/gambar')
      continue
    }

    if (zona === 'pustaka' || nama.includes('bibliography')) {
      k('daftar_pustaka', zona === 'pustaka' ? 'di bawah judul DAFTAR PUSTAKA' : 'memakai style Bibliography')
      continue
    }

    if (styleCaption) {
      const m = POLA_CAPTION.exec(t)
      k('caption', 'memakai style Caption', {
        jenisCaption: m ? (m[1].toLowerCase() as 'tabel' | 'gambar') : null,
      })
      continue
    }

    if (POLA_CAPTION.test(t) && t.length <= 200) {
      k('tidak_pasti', 'mirip judul tabel/gambar tetapi tidak memakai style Caption')
      continue
    }

    if (t.length >= 60 || (t.length >= 25 && /[.!?:;]$/.test(t))) {
      if (zona === 'abstrak') k('isi', 'paragraf di bawah judul ABSTRAK', { bagian: 'abstrak' })
      else k('isi', 'paragraf kalimat panjang')
      continue
    }

    k('tidak_pasti', 'paragraf pendek; bisa isi, judul, atau teks sampul')
  }
  return hasil
}
