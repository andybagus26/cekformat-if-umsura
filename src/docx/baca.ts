import JSZip from 'jszip'
import { bacaRelasiDokumen, cariRelasi, type Relasi } from './rels'
import { bacaStyles, type KoleksiStyle } from './style'
import { DocxError, parseXml } from './xml'

/** Isi .docx yang sudah dibuka: XML utama plus bagian lain yang dibutuhkan pemeriksa. */
export interface DokumenDocx {
  zip: JSZip
  /** word/document.xml */
  document: Document
  /** Relasi dokumen (styles, theme, footer, ...). */
  relasi: Map<string, Relasi>
  /** Style dan font tema yang sudah dibaca. */
  styles: KoleksiStyle
}

type Masukan = ArrayBuffer | Uint8Array | Blob

/**
 * Buka file .docx (ZIP) dan parse word/document.xml.
 * Semua terjadi di memori browser; tidak ada yang dikirim ke jaringan.
 */
export async function bukaDocx(data: Masukan): Promise<DokumenDocx> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    throw new DocxError(
      'File ini bukan .docx yang valid. Jika masih format .doc lama, simpan ulang sebagai .docx dari Word.',
    )
  }

  const file = zip.file('word/document.xml')
  if (!file) throw new DocxError('File ini tidak berisi dokumen Word (word/document.xml tidak ditemukan).')

  const document = parseXml(await file.async('string'), 'word/document.xml')
  const relasi = await bacaRelasiDokumen(zip)
  const stylesXml = await bacaBagian(zip, cariRelasi(relasi, 'styles')?.path ?? 'word/styles.xml')
  const themeXml = await bacaBagian(zip, cariRelasi(relasi, 'theme')?.path ?? 'word/theme/theme1.xml')
  return { zip, document, relasi, styles: bacaStyles(stylesXml, themeXml) }
}

/** Baca bagian XML opsional dari ZIP; null bila tidak ada. */
export async function bacaBagian(zip: JSZip, path: string): Promise<Document | null> {
  const file = zip.file(path)
  if (!file) return null
  return parseXml(await file.async('string'), path)
}
