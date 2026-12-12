import data from '../../rules/umsurabaya-if-2020.json'

/** otomatis: diperiksa dengan aturan pasti. cek_manual: pedoman ambigu, selalu dilaporkan cek_manual. */
export type ModeAturan = 'otomatis' | 'cek_manual'

export interface Aturan {
  id: string
  deskripsi: string
  mode: ModeAturan
  /** Nilai dalam satuan pedoman (cm, pt, kelipatan spasi). Bentuknya bergantung pada id. */
  nilai: unknown
  /** Halaman PDF pedoman; null jika belum diketahui. */
  halaman: number | null
  /** true hanya setelah dicocokkan manusia dengan PDF pedoman. */
  verified: boolean
  catatan?: string
}

export interface FileAturan {
  pedoman: { nama: string; institusi: string; tahun: number; sumber: string }
  toleransi: { panjang_cm: number }
  aturan: Aturan[]
}

export const aturanUmsIf2020 = data as FileAturan

/** Ambil aturan berdasarkan id. Melempar error jika tidak ada, supaya salah ketik id langsung ketahuan. */
export function cariAturan(file: FileAturan, id: string): Aturan {
  const aturan = file.aturan.find((a) => a.id === id)
  if (!aturan) throw new Error(`Aturan "${id}" tidak ada di file aturan`)
  return aturan
}
