import { anak, atr, twips, W } from './xml'

/** Semua ukuran dalam twips (1 cm = 567 twips). null = tidak tercantum di dokumen. */
export interface Margin {
  atas: number | null
  bawah: number | null
  kiri: number | null
  kanan: number | null
  header: number | null
  footer: number | null
  gutter: number | null
}

export interface Section {
  /** Urutan section, mulai 1. */
  nomor: number
  kertas: { lebar: number | null; tinggi: number | null; orientasi: 'portrait' | 'landscape' }
  margin: Margin
  /** Cuplikan teks paragraf pertama section, sebagai petunjuk lokasi. */
  cuplikan: string
  /** Elemen w:sectPr asli, dipakai pemeriksa lain (footer, penomoran halaman). */
  sectPr: Element | null
  /** Paragraf (w:p) tingkat body yang termasuk section ini. */
  paragraf: Element[]
}

const PANJANG_CUPLIKAN = 60

/** Teks gabungan semua w:t di dalam elemen. */
export function teksDari(el: Element): string {
  return Array.from(el.getElementsByTagNameNS(W, 't'))
    .map((t) => t.textContent ?? '')
    .join('')
}

export function cuplik(teks: string, panjang = PANJANG_CUPLIKAN): string {
  const bersih = teks.replace(/\s+/g, ' ').trim()
  return bersih.length > panjang ? bersih.slice(0, panjang - 1) + '…' : bersih
}

/**
 * Bagi body dokumen menjadi section.
 * Di OOXML, section diakhiri oleh w:sectPr: di dalam w:pPr paragraf terakhir section
 * (untuk section di tengah), atau langsung di ujung w:body (untuk section terakhir).
 */
export function bacaSection(document: Document): Section[] {
  const body = document.getElementsByTagNameNS(W, 'body')[0]
  if (!body) return []

  const hasil: Section[] = []
  let kumpulan: Element[] = []

  const tutup = (sectPr: Element | null) => {
    hasil.push(buatSection(hasil.length + 1, sectPr, kumpulan))
    kumpulan = []
  }

  for (const el of Array.from(body.children)) {
    if (el.namespaceURI !== W) continue
    if (el.localName === 'p') {
      kumpulan.push(el)
      const sectPr = anak(anak(el, 'pPr'), 'sectPr')
      if (sectPr) tutup(sectPr)
    } else if (el.localName === 'tbl') {
      // Paragraf di dalam tabel tetap bagian dari section yang sedang berjalan.
      kumpulan.push(...Array.from(el.getElementsByTagNameNS(W, 'p')))
    } else if (el.localName === 'sectPr') {
      tutup(el)
    }
  }

  // Dokumen tanpa sectPr akhir (jarang, tapi sah): sisa paragraf jadi section tanpa properti.
  if (kumpulan.length > 0) tutup(null)
  return hasil
}

function buatSection(nomor: number, sectPr: Element | null, paragraf: Element[]): Section {
  const pgSz = anak(sectPr, 'pgSz')
  const pgMar = anak(sectPr, 'pgMar')
  const pertama = paragraf.find((p) => teksDari(p).trim() !== '')

  return {
    nomor,
    kertas: {
      lebar: twips(atr(pgSz, 'w')),
      tinggi: twips(atr(pgSz, 'h')),
      orientasi: atr(pgSz, 'orient') === 'landscape' ? 'landscape' : 'portrait',
    },
    margin: {
      atas: twips(atr(pgMar, 'top')),
      bawah: twips(atr(pgMar, 'bottom')),
      kiri: twips(atr(pgMar, 'left')),
      kanan: twips(atr(pgMar, 'right')),
      header: twips(atr(pgMar, 'header')),
      footer: twips(atr(pgMar, 'footer')),
      gutter: twips(atr(pgMar, 'gutter')),
    },
    cuplikan: pertama ? cuplik(teksDari(pertama)) : '(section tanpa teks)',
    sectPr,
    paragraf,
  }
}
