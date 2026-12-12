import type { FileAturan } from '../rules'
import { buatTemuan, type Temuan } from './temuan'

/** Aturan yang pedomannya ambigu selalu dilaporkan sebagai cek_manual, satu kali per dokumen. */
export function temuanAturanManual(rules: FileAturan): Temuan[] {
  return rules.aturan
    .filter((a) => a.mode === 'cek_manual')
    .map((a) =>
      buatTemuan(a, {
        status: 'cek_manual',
        ditemukan: 'tidak diperiksa otomatis',
        diharapkan: 'lihat pedoman',
        lokasi: 'Seluruh dokumen',
        alasan: a.catatan ?? 'Pedoman tidak memberi nilai pasti.',
      }),
    )
}
