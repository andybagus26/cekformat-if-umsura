import { periksaDokumen, type Temuan } from './cek'
import { bukaDocx } from './docx/baca'
import { DocxError } from './docx/xml'
import type { FileAturan } from './rules'

/** Batas wajar ukuran file; skripsi .docx dengan gambar jarang melebihi ini. */
export const BATAS_BYTE = 50 * 1024 * 1024

export type HasilPeriksa = { ok: true; temuan: Temuan[] } | { ok: false; pesan: string }

/** Baca dan periksa file di browser. Tidak ada data yang dikirim ke jaringan. */
export async function periksaFile(file: File, rules: FileAturan): Promise<HasilPeriksa> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    return { ok: false, pesan: 'Pilih file berformat .docx. File .doc lama perlu disimpan ulang sebagai .docx dari Word.' }
  }
  if (file.size > BATAS_BYTE) {
    return { ok: false, pesan: 'File lebih dari 50 MB. Coba kompres gambar di Word (File → Compress Pictures) lalu ulangi.' }
  }
  try {
    const dok = await bukaDocx(await file.arrayBuffer())
    return { ok: true, temuan: await periksaDokumen(dok, rules) }
  } catch (e) {
    if (e instanceof DocxError) return { ok: false, pesan: e.message }
    console.error(e)
    return { ok: false, pesan: 'Terjadi kesalahan saat membaca dokumen. File mungkin rusak atau memakai fitur yang belum didukung.' }
  }
}
