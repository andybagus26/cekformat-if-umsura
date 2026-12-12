/** Namespace WordprocessingML: hampir semua elemen dokumen Word berawalan w:. */
export const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
/** Namespace relationship, dipakai r:id pada referensi footer. */
export const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'

/** Anak langsung pertama dengan nama lokal tertentu di namespace w:. */
export function anak(el: Element | null | undefined, nama: string): Element | null {
  if (!el) return null
  for (const c of Array.from(el.children)) {
    if (c.namespaceURI === W && c.localName === nama) return c
  }
  return null
}

/** Semua anak langsung dengan nama lokal tertentu. */
export function semuaAnak(el: Element | null | undefined, nama: string): Element[] {
  if (!el) return []
  return Array.from(el.children).filter((c) => c.namespaceURI === W && c.localName === nama)
}

/** Atribut w:nama, atau null bila tidak ada. */
export function atr(el: Element | null | undefined, nama: string): string | null {
  if (!el) return null
  return el.getAttributeNS(W, nama)
}

const PER_INCI: Record<string, number> = { in: 1440, cm: 1440 / 2.54, mm: 1440 / 25.4, pt: 20, pc: 240, pi: 240 }

/**
 * Ukuran panjang OOXML dalam twips (1/20 pt). Umumnya bilangan bulat ("1418"),
 * tetapi standar juga mengizinkan satuan ("2.5cm", "1in"). Nilai yang tidak bisa
 * dibaca menjadi null: lebih baik tidak tahu daripada menebak.
 */
export function twips(nilai: string | null): number | null {
  if (nilai === null) return null
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*(in|cm|mm|pt|pc|pi)?\s*$/.exec(nilai)
  if (!m) return null
  const angka = Number(m[1])
  return m[2] ? angka * PER_INCI[m[2]] : angka
}

/** Parse XML dengan DOMParser; melempar error kalau XML rusak. */
export function parseXml(teks: string, nama: string): Document {
  const doc = new DOMParser().parseFromString(teks, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new DocxError(`Bagian ${nama} di dalam file rusak dan tidak bisa dibaca.`)
  }
  return doc
}

export class DocxError extends Error {
  constructor(pesan: string) {
    super(pesan)
    this.name = 'DocxError'
  }
}
