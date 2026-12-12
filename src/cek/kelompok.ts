import type { Temuan } from './temuan'

/**
 * Supaya daftar temuan tetap terbaca:
 * - temuan "sesuai" per aturan diringkas menjadi satu butir;
 * - "salah" dan "cek_manual" ditampilkan per paragraf sampai `batas`, sisanya diringkas.
 */
export function kelompokkan(temuan: Temuan[], batas = 30): Temuan[] {
  const hasil: Temuan[] = []
  const grup = new Map<string, Temuan[]>()
  for (const t of temuan) {
    const kunci = `${t.aturanId}|${t.status}`
    if (!grup.has(kunci)) grup.set(kunci, [])
    grup.get(kunci)!.push(t)
  }

  for (const daftar of grup.values()) {
    const contoh = daftar[0]
    if (contoh.status === 'sesuai') {
      hasil.push({
        ...contoh,
        lokasi: daftar.length === 1 ? contoh.lokasi : `${daftar.length} paragraf, misalnya ${contoh.lokasi}`,
        jumlah: daftar.length,
      })
      continue
    }
    hasil.push(...daftar.slice(0, batas))
    const sisa = daftar.slice(batas)
    if (sisa.length > 0) {
      hasil.push({
        ...sisa[0],
        ditemukan: 'beragam',
        lokasi: `${sisa.length} paragraf lain dengan masalah serupa, mulai dari ${sisa[0].lokasi}`,
        sumber: undefined,
        jumlah: sisa.length,
      })
    }
  }
  return hasil
}
