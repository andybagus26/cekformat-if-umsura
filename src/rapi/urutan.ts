/**
 * Urutan anak elemen menurut skema OOXML (ECMA-376 bagian 1). Word menolak file
 * yang urutannya salah, jadi elemen baru selalu disisipkan di posisi yang benar.
 */
import { anak, W } from '../docx/xml'

/** CT_RPr (dan CT_ParaRPr untuk tanda paragraf, yang diawali ins/del/moveFrom/moveTo). */
export const URUTAN_RPR = [
  'ins', 'del', 'moveFrom', 'moveTo',
  'rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow',
  'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern',
  'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs',
  'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath', 'rPrChange',
]

/** CT_PPr. */
export const URUTAN_PPR = [
  'pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr',
  'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap',
  'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid',
  'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection',
  'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr', 'pPrChange',
]

/** CT_SectPr. */
export const URUTAN_SECTPR = [
  'headerReference', 'footerReference', 'footnotePr', 'endnotePr', 'type', 'pgSz', 'pgMar', 'paperSrc',
  'pgBorders', 'lnNumType', 'pgNumType', 'cols', 'formProt', 'vAlign', 'noEndnote', 'titlePg',
  'textDirection', 'bidi', 'rtlGutter', 'docGrid', 'printerSettings', 'sectPrChange',
]

/**
 * Sisipkan `el` ke `induk` sesuai urutan skema: sebelum anak pertama yang urutannya
 * lebih belakang. Elemen dari namespace lain (ekstensi w14 dll.) dianggap paling belakang.
 */
export function sisipkanTerurut(induk: Element, el: Element, urutan: string[]): Element {
  const posisi = urutan.indexOf(el.localName)
  if (posisi < 0) throw new Error(`Elemen w:${el.localName} tidak ada di daftar urutan`)
  for (const c of Array.from(induk.children)) {
    const p = c.namespaceURI === W ? urutan.indexOf(c.localName) : Infinity
    if (p > posisi) return induk.insertBefore(el, c)
  }
  return induk.appendChild(el)
}

/** Ambil anak w:nama, atau buat dan sisipkan di posisi yang benar. */
export function ambilAtauBuat(induk: Element, nama: string, urutan: string[]): Element {
  const ada = anak(induk, nama)
  if (ada) return ada
  return sisipkanTerurut(induk, induk.ownerDocument.createElementNS(W, `w:${nama}`), urutan)
}

/** w:rPr sebuah run: selalu anak pertama w:r. */
export function rPrRun(run: Element): Element {
  const ada = anak(run, 'rPr')
  if (ada) return ada
  return run.insertBefore(run.ownerDocument.createElementNS(W, 'w:rPr'), run.firstElementChild)
}

/** w:pPr sebuah paragraf: selalu anak pertama w:p. */
export function pPrParagraf(p: Element): Element {
  const ada = anak(p, 'pPr')
  if (ada) return ada
  return p.insertBefore(p.ownerDocument.createElementNS(W, 'w:pPr'), p.firstElementChild)
}
