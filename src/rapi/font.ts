import { POLA_MONO } from '../cek/font-ukuran'
import type { Klasifikasi } from '../cek/klasifikasi'
import { lokasiParagraf, type InfoParagraf } from '../cek/paragraf'
import { anak, W } from '../docx/xml'
import { cariAturan, type FileAturan } from '../rules'
import type { Catatan } from './jenis'
import { ambilAtauBuat, rPrRun, URUTAN_RPR } from './urutan'

const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math'

function dalamPersamaan(el: Element): boolean {
  for (let e = el.parentElement; e; e = e.parentElement) if (e.namespaceURI === M) return true
  return false
}

/** Set font Latin, kompleks, dan Asia ke satu nama; hapus atribut tema yang menimpanya. */
export function setFont(run: Element, nama: string) {
  const rFonts = ambilAtauBuat(rPrRun(run), 'rFonts', URUTAN_RPR)
  for (const a of ['ascii', 'hAnsi', 'cs', 'eastAsia']) rFonts.setAttributeNS(W, `w:${a}`, nama)
  for (const a of ['asciiTheme', 'hAnsiTheme', 'cstheme', 'eastAsiaTheme']) rFonts.removeAttributeNS(W, a)
}

export function rapikanFont(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan, c: Catatan) {
  const aturan = cariAturan(rules, 'font.nama')
  if (!aturan.verified) return
  const harapan = (aturan.nilai as { nama: string }).nama

  paragraf.forEach((info, i) => {
    if (jenis[i].jenis === 'kosong') return
    const lokasi = lokasiParagraf(info)
    const dari = new Set<string>()
    let dilewati: string | null = null

    for (const run of info.fmt.runs) {
      if (run.teks.trim() === '') continue
      if (anak(run.el, 'sym') || dalamPersamaan(run.el)) continue
      if (!run.font) {
        dilewati = 'Font tidak tercantum di dokumen; tidak diubah.'
        continue
      }
      const nama = run.font.nilai.trim()
      if (nama.toLowerCase() === harapan.toLowerCase()) continue
      if (POLA_MONO.test(nama)) {
        dilewati = `Font monospace (${nama}), kemungkinan kode program; tidak diubah.`
        continue
      }
      setFont(run.el, harapan)
      dari.add(nama)
    }

    if (dari.size > 0) c.perubahan.push({ aturanId: 'font.nama', lokasi, dari: [...dari].join(', '), ke: harapan })
    if (dilewati) c.dilewati.push({ aturanId: 'font.nama', lokasi, alasan: dilewati })
  })
}
