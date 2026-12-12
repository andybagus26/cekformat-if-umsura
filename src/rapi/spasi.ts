import type { Klasifikasi } from '../cek/klasifikasi'
import { lokasiParagraf, type InfoParagraf } from '../cek/paragraf'
import { formatSpasi, spasiCocok } from '../cek/spasi'
import { W } from '../docx/xml'
import { cariAturan, type FileAturan } from '../rules'
import type { Catatan } from './jenis'
import { ambilAtauBuat, pPrParagraf, URUTAN_PPR } from './urutan'

/** Betulkan spasi baris isi (bukan abstrak) dan daftar pustaka. Hanya line dan lineRule yang diubah. */
export function rapikanSpasi(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan, c: Catatan) {
  paragraf.forEach((info, i) => {
    const k = jenis[i]
    const id = k.jenis === 'isi' && k.bagian !== 'abstrak' ? 'spasi.isi' : k.jenis === 'daftar_pustaka' ? 'spasi.daftar_pustaka' : null
    if (!id) return
    const aturan = cariAturan(rules, id)
    if (!aturan.verified) return
    const kelipatan = (aturan.nilai as { kelipatan: number }).kelipatan
    const spasi = info.fmt.spasi
    const lokasi = lokasiParagraf(info)

    if (!spasi) {
      c.dilewati.push({ aturanId: id, lokasi, alasan: 'Spasi baris tidak tercantum di dokumen; tidak diubah.' })
      return
    }
    if (spasiCocok(spasi.nilai, kelipatan)) return

    const el = ambilAtauBuat(pPrParagraf(info.el), 'spacing', URUTAN_PPR)
    const line = Math.round(kelipatan * 240)
    el.setAttributeNS(W, 'w:line', String(line))
    el.setAttributeNS(W, 'w:lineRule', 'auto')
    c.perubahan.push({ aturanId: id, lokasi, dari: formatSpasi(spasi.nilai), ke: formatSpasi({ aturan: 'auto', line }) })
  })
}
