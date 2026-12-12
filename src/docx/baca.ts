import JSZip from 'jszip'
import { DocxError, parseXml } from './xml'

/** Isi .docx yang sudah dibuka: XML utama plus bagian lain yang dibutuhkan pemeriksa. */
export interface DokumenDocx {
  zip: JSZip
  /** word/document.xml */
  document: Document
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
  return { zip, document }
}

/** Baca bagian XML opsional dari ZIP; null bila tidak ada. */
export async function bacaBagian(zip: JSZip, path: string): Promise<Document | null> {
  const file = zip.file(path)
  if (!file) return null
  return parseXml(await file.async('string'), path)
}
