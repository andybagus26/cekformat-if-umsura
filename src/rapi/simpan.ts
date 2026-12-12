/**
 * Simpan salinan .docx. Bagian yang tidak diubah disalin byte demi byte;
 * bagian yang diubah diserialisasi ulang dengan deklarasi XML aslinya.
 */
import JSZip from 'jszip'

export interface BagianDiubah {
  /** Teks XML asli, untuk mengambil deklarasi <?xml ...?>. */
  asli: string
  doc: Document
}

/** Deklarasi XML beserta spasi sesudahnya (BOM juga ikut). */
const POLA_AWALAN = /^\uFEFF?\s*<\?xml[^?]*\?>\s*/

/** Serialisasi XML dan pasang lagi awalan aslinya (XMLSerializer membuang deklarasi <?xml?>). */
export function serialisasi(doc: Document, asli: string): string {
  const xml = new XMLSerializer().serializeToString(doc).replace(POLA_AWALAN, '')
  const awalan = POLA_AWALAN.exec(asli)?.[0] ?? '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n'
  return awalan + xml
}

/**
 * Bangun ZIP baru dari ZIP asli. Urutan, nama, tanggal, dan isi bagian lain dipertahankan.
 * `diubah` berisi path → dokumen hasil perubahan.
 */
export async function simpanSalinan(asli: JSZip, diubah: Map<string, BagianDiubah>): Promise<Uint8Array> {
  const baru = new JSZip()
  for (const [path, entri] of Object.entries(asli.files)) {
    if (entri.dir) continue
    const opsi = { date: entri.date, createFolders: false, unixPermissions: entri.unixPermissions, dosPermissions: entri.dosPermissions }
    const ubah = diubah.get(path)
    if (ubah) baru.file(path, serialisasi(ubah.doc, ubah.asli), opsi)
    else baru.file(path, await entri.async('uint8array'), { ...opsi, binary: true })
  }
  return baru.generateAsync({ type: 'uint8array', compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}
