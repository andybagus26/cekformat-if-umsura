/**
 * Sidik jari isi dokumen: teks lengkap dan hitungan struktur tiap bagian.
 * Dipakai untuk membuktikan bahwa "rapikan" hanya mengubah format.
 */
import type JSZip from 'jszip'
import { parseXml, W } from '../docx/xml'

const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math'

/** Bagian ZIP yang berisi teks dokumen. */
export const POLA_BAGIAN_TEKS = /^word\/(document|header[^/]*|footer[^/]*|footnotes|endnotes|comments)\.xml$/

export interface Struktur {
  paragraf: number
  tabel: number
  baris: number
  sel: number
  gambar: number
  field: number
  refCatatan: number
  refKomentar: number
  section: number
  hyperlink: number
  bookmark: number
}

export interface SidikBagian {
  teks: string
  struktur: Struktur
}

export interface SidikJari {
  /** Semua path di ZIP, terurut. */
  bagian: string[]
  /** Per bagian berteks. */
  isi: Record<string, SidikBagian>
}

/** Teks berurutan dari satu XML: setiap karakter yang tampil, kode field, dan batas paragraf. */
export function teksXml(doc: Document): string {
  let s = ''
  const jalan = (el: Element) => {
    if (el.namespaceURI === W) {
      switch (el.localName) {
        case 't':
        case 'delText':
        case 'instrText':
        case 'delInstrText':
          s += el.textContent ?? ''
          return
        case 'tab':
          // w:tab di dalam w:tabs adalah definisi tab stop, bukan karakter.
          if (el.parentElement?.localName !== 'tabs') s += '\t'
          return
        case 'br':
        case 'cr':
          s += '\n'
          return
        case 'noBreakHyphen':
          s += '‑'
          return
        case 'softHyphen':
          s += '­'
          return
        case 'sym':
          s += `[sym ${el.getAttributeNS(W, 'font')} ${el.getAttributeNS(W, 'char')}]`
          return
        case 'fldSimple':
          s += `{field ${el.getAttributeNS(W, 'instr')}}`
          break
      }
    } else if (el.namespaceURI === M && el.localName === 't') {
      s += el.textContent ?? ''
      return
    }
    for (const c of Array.from(el.children)) jalan(c)
    if (el.namespaceURI === W && el.localName === 'p') s += '¶\n'
  }
  jalan(doc.documentElement)
  return s
}

const hitung = (doc: Document, ...nama: string[]) =>
  nama.reduce((n, x) => n + doc.getElementsByTagNameNS(W, x).length, 0)

export function strukturXml(doc: Document): Struktur {
  const fldBegin = Array.from(doc.getElementsByTagNameNS(W, 'fldChar')).filter(
    (f) => f.getAttributeNS(W, 'fldCharType') === 'begin',
  ).length
  return {
    paragraf: hitung(doc, 'p'),
    tabel: hitung(doc, 'tbl'),
    baris: hitung(doc, 'tr'),
    sel: hitung(doc, 'tc'),
    gambar: hitung(doc, 'drawing', 'pict', 'object'),
    field: hitung(doc, 'fldSimple') + fldBegin,
    refCatatan: hitung(doc, 'footnoteReference', 'endnoteReference'),
    refKomentar: hitung(doc, 'commentReference'),
    section: hitung(doc, 'sectPr'),
    hyperlink: hitung(doc, 'hyperlink'),
    bookmark: hitung(doc, 'bookmarkStart'),
  }
}

export async function sidikJari(zip: JSZip): Promise<SidikJari> {
  const bagian = Object.keys(zip.files)
    .filter((p) => !zip.files[p].dir)
    .sort()
  const isi: Record<string, SidikBagian> = {}
  for (const path of bagian.filter((p) => POLA_BAGIAN_TEKS.test(p))) {
    const doc = parseXml(await zip.file(path)!.async('string'), path)
    isi[path] = { teks: teksXml(doc), struktur: strukturXml(doc) }
  }
  return { bagian, isi }
}
