import type { Aturan } from '../rules'

/**
 * salah: melanggar aturan pasti.
 * sesuai: cocok dengan aturan (bukan jaminan lolos).
 * cek_manual: tidak bisa dipastikan otomatis; harus dilihat manusia.
 */
export type Status = 'salah' | 'sesuai' | 'cek_manual'

export interface Temuan {
  aturanId: string
  /** Nama aturan yang mudah dibaca, dari deskripsi aturan. */
  judul: string
  status: Status
  ditemukan: string
  diharapkan: string
  /** Petunjuk lokasi di dokumen: section dan cuplikan paragraf. */
  lokasi: string
  /** Halaman PDF pedoman; null bila belum diketahui. */
  halamanPedoman: number | null
  /** false = nilai aturan belum dicocokkan dengan PDF pedoman. */
  aturanTerverifikasi: boolean
  /** Penjelasan tambahan, wajib untuk cek_manual. */
  alasan?: string
  /** Asal nilai yang ditemukan, misalnya 'style "Normal"', untuk membantu memperbaiki. */
  sumber?: string
  /** Jumlah paragraf yang diwakili temuan ringkasan (lihat kelompok.ts). */
  jumlah?: number
}

export interface IsiTemuan {
  status: Status
  ditemukan: string
  diharapkan: string
  lokasi: string
  alasan?: string
  sumber?: string
  jumlah?: number
}

export function buatTemuan(aturan: Aturan, isi: IsiTemuan): Temuan {
  if (isi.status === 'cek_manual' && !isi.alasan) {
    throw new Error(`Temuan cek_manual untuk ${aturan.id} wajib punya alasan`)
  }
  return {
    aturanId: aturan.id,
    judul: aturan.deskripsi,
    halamanPedoman: aturan.halaman,
    aturanTerverifikasi: aturan.verified,
    ...isi,
  }
}

export type Ringkasan = Record<Status, number> & { total: number }

/**
 * Hitung jumlah per status, dalam satuan butir yang diperiksa (temuan ringkasan
 * dihitung sebanyak paragraf yang diwakilinya).
 * Sengaja tidak ada status "lolos": hasil bukan jaminan.
 */
export function ringkas(temuan: Temuan[]): Ringkasan {
  const r: Ringkasan = { salah: 0, sesuai: 0, cek_manual: 0, total: 0 }
  for (const t of temuan) {
    const n = t.jumlah ?? 1
    r[t.status] += n
    r.total += n
  }
  return r
}
