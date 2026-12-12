/** Catatan hasil rapikan, untuk ditampilkan ke pengguna sebelum mengunduh. */
export interface Perubahan {
  aturanId: string
  lokasi: string
  dari: string
  ke: string
}

export interface Dilewati {
  aturanId: string
  lokasi: string
  alasan: string
}

export interface Catatan {
  perubahan: Perubahan[]
  dilewati: Dilewati[]
}

/** 1 cm dalam twips, presisi (1440 twips per inci). Dipakai saat menulis nilai ke dokumen. */
export const cmKeTwipsTepat = (cm: number) => Math.round((cm * 1440) / 2.54)
