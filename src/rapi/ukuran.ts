import { formatPt } from '../cek/font-ukuran'
import type { JenisParagraf, Klasifikasi } from '../cek/klasifikasi'
import { lokasiParagraf, type InfoParagraf } from '../cek/paragraf'
import { W } from '../docx/xml'
import { cariAturan, type FileAturan } from '../rules'
import type { Catatan } from './jenis'
import { ambilAtauBuat, pPrParagraf, rPrRun, URUTAN_PPR, URUTAN_RPR } from './urutan'

const ATURAN_UKURAN: Partial<Record<JenisParagraf, string>> = {
  isi: 'ukuran.isi',
  caption: 'ukuran.caption',
  daftar_pustaka: 'ukuran.daftar_pustaka',
  judul_bab: 'ukuran.judul_bab',
  judul_sampul: 'ukuran.judul_sampul',
}

/** Isi w:sz dan w:szCs (setengah poin) di sebuah rPr. */
function setUkuran(rPr: Element, setengahPoin: number) {
  for (const nama of ['sz', 'szCs']) ambilAtauBuat(rPr, nama, URUTAN_RPR).setAttributeNS(W, 'w:val', String(setengahPoin))
}

/** Tebal mutlak: w:b dan w:bCs tanpa val (berarti true). */
function setTebal(rPr: Element) {
  for (const nama of ['b', 'bCs']) ambilAtauBuat(rPr, nama, URUTAN_RPR).removeAttributeNS(W, 'val')
}

/** rPr tanda paragraf (pPr/rPr), mengatur ukuran ¶ yang ikut menentukan tinggi baris terakhir. */
function rPrTandaParagraf(p: Element): Element {
  return ambilAtauBuat(pPrParagraf(p), 'rPr', URUTAN_PPR)
}

export function rapikanUkuran(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan, c: Catatan) {
  paragraf.forEach((info, i) => {
    const id = ATURAN_UKURAN[jenis[i].jenis]
    if (!id) return
    const aturan = cariAturan(rules, id)
    if (!aturan.verified) return
    const n = aturan.nilai as { pt: number; tebal?: boolean }
    const target = n.pt * 2
    const lokasi = lokasiParagraf(info)

    const dari = new Set<string>()
    let diubah = false
    let tanpaUkuran = false

    for (const run of info.fmt.runs) {
      if (run.teks.trim() === '') continue
      const ukuranSalah = run.ukuran !== null && run.ukuran.nilai !== target
      const tebalSalah = n.tebal === true && !run.tebal.nilai
      if (run.ukuran === null) tanpaUkuran = true
      if (!ukuranSalah && !tebalSalah) continue

      const rPr = rPrRun(run.el)
      if (ukuranSalah) setUkuran(rPr, target)
      if (tebalSalah) setTebal(rPr)
      dari.add(`${run.ukuran ? formatPt(run.ukuran.nilai) : 'ukuran tidak tercantum'}${n.tebal ? (run.tebal.nilai ? ', tebal' : ', tidak tebal') : ''}`)
      diubah = true
    }

    if (diubah) {
      const tanda = rPrTandaParagraf(info.el)
      setUkuran(tanda, target)
      if (n.tebal) setTebal(tanda)
      c.perubahan.push({ aturanId: id, lokasi, dari: [...dari].join('; '), ke: `${n.pt} pt${n.tebal ? ', tebal' : ''}` })
    }
    if (tanpaUkuran) c.dilewati.push({ aturanId: id, lokasi, alasan: 'Sebagian teks tidak punya ukuran tercantum; bagian itu tidak diubah.' })
  })
}

