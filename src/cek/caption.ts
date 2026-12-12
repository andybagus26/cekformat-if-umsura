import { W } from '../docx/xml'
import { cariAturan, type FileAturan } from '../rules'
import type { Klasifikasi } from './klasifikasi'
import { lokasiParagraf, type InfoParagraf } from './paragraf'
import { buatTemuan, type Temuan } from './temuan'

type Blok = 'tabel' | 'gambar' | 'tabel_bergambar' | 'teks' | 'kosong' | 'lain'

const adaGambar = (el: Element) =>
  ['drawing', 'pict', 'object'].some((n) => el.getElementsByTagNameNS(W, n).length > 0)

function teksAda(el: Element): boolean {
  return Array.from(el.getElementsByTagNameNS(W, 't')).some((t) => (t.textContent ?? '').trim() !== '')
}

function jenisBlok(el: Element | null): Blok {
  if (!el || el.namespaceURI !== W) return 'lain'
  if (el.localName === 'tbl') return adaGambar(el) ? 'tabel_bergambar' : 'tabel'
  if (el.localName !== 'p') return 'lain'
  if (adaGambar(el)) return 'gambar'
  return teksAda(el) ? 'teks' : 'kosong'
}

/** Blok tetangga terdekat di body, melewati paragraf kosong. */
function tetangga(el: Element, arah: 'sebelum' | 'sesudah'): Blok {
  let e = arah === 'sebelum' ? el.previousElementSibling : el.nextElementSibling
  while (e) {
    const b = jenisBlok(e)
    // sectPr di akhir body bukan konten; paragraf kosong dilewati.
    if (b !== 'kosong' && !(e.localName === 'sectPr')) return b
    e = arah === 'sebelum' ? e.previousElementSibling : e.nextElementSibling
  }
  return 'lain'
}

const NAMA_BLOK: Record<Blok, string> = {
  tabel: 'tabel',
  gambar: 'gambar',
  tabel_bergambar: 'tabel berisi gambar',
  teks: 'teks',
  kosong: 'paragraf kosong',
  lain: 'tidak ada',
}

export function cekPosisiCaption(paragraf: InfoParagraf[], jenis: Klasifikasi[], rules: FileAturan): Temuan[] {
  const aturanTabel = cariAturan(rules, 'caption.tabel')
  const aturanGambar = cariAturan(rules, 'caption.gambar')
  const hasil: Temuan[] = []

  paragraf.forEach((info, i) => {
    const k = jenis[i]
    if (k.jenis !== 'caption') return
    const lokasi = lokasiParagraf(info)
    const el = info.el

    if (!k.jenisCaption) {
      hasil.push(
        buatTemuan(aturanTabel, {
          status: 'cek_manual',
          ditemukan: 'caption tanpa awalan "Tabel" atau "Gambar"',
          diharapkan: 'judul tabel di atas tabel, judul gambar di bawah gambar',
          lokasi,
          alasan: 'Tidak bisa dipastikan apakah ini judul tabel atau judul gambar.',
        }),
      )
      return
    }

    const aturan = k.jenisCaption === 'tabel' ? aturanTabel : aturanGambar
    const diharapkan = k.jenisCaption === 'tabel' ? 'di atas tabel' : 'di bawah gambar'
    const manual = (ditemukan: string, alasan: string) =>
      hasil.push(buatTemuan(aturan, { status: 'cek_manual', ditemukan, diharapkan, lokasi, alasan }))

    if (info.fmt.dalamTabel) {
      manual('di dalam tabel', 'Caption berada di dalam sel tabel (mungkin tabel tata letak); posisinya tidak bisa dipastikan.')
      return
    }
    if (adaGambar(el)) {
      manual('gambar dan caption di paragraf yang sama', 'Gambar dan teks judul berada di satu paragraf; urutannya tidak bisa dipastikan.')
      return
    }

    const sebelum = tetangga(el, 'sebelum')
    const sesudah = tetangga(el, 'sesudah')
    const target: Blok = k.jenisCaption === 'tabel' ? 'tabel' : 'gambar'
    const diAtasTarget = sesudah === target
    const diBawahTarget = sebelum === target

    const benar = k.jenisCaption === 'tabel' ? diAtasTarget : diBawahTarget
    const terbalik = k.jenisCaption === 'tabel' ? diBawahTarget : diAtasTarget

    if (benar) {
      hasil.push(buatTemuan(aturan, { status: 'sesuai', ditemukan: diharapkan, diharapkan, lokasi }))
    } else if (terbalik) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'salah',
          ditemukan: k.jenisCaption === 'tabel' ? 'di bawah tabel' : 'di atas gambar',
          diharapkan,
          lokasi,
        }),
      )
    } else {
      manual(
        `sebelumnya: ${NAMA_BLOK[sebelum]}; sesudahnya: ${NAMA_BLOK[sesudah]}`,
        `Tidak ada ${target} tepat di atas atau di bawah judul ini.`,
      )
    }
  })
  return hasil
}

