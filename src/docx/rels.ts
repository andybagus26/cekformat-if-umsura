import type JSZip from 'jszip'
import { parseXml } from './xml'

const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships'

export interface Relasi {
  id: string
  /** Bagian akhir tipe relasi, misalnya "styles", "theme", "footer". */
  jenis: string
  /** Path lengkap di dalam ZIP, misalnya word/footer1.xml. */
  path: string
}

/** Gabungkan target relatif dengan folder dasar dan rapikan "..". */
function gabungPath(dasar: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1)
  const bagian = [...dasar.split('/').filter(Boolean), ...target.split('/')]
  const hasil: string[] = []
  for (const b of bagian) {
    if (b === '..') hasil.pop()
    else if (b !== '.' && b !== '') hasil.push(b)
  }
  return hasil.join('/')
}

/** Baca word/_rels/document.xml.rels: peta id relasi → bagian ZIP. */
export async function bacaRelasiDokumen(zip: JSZip): Promise<Map<string, Relasi>> {
  const hasil = new Map<string, Relasi>()
  const file = zip.file('word/_rels/document.xml.rels')
  if (!file) return hasil

  const doc = parseXml(await file.async('string'), 'word/_rels/document.xml.rels')
  for (const el of Array.from(doc.getElementsByTagNameNS(NS_REL, 'Relationship'))) {
    if (el.getAttribute('TargetMode') === 'External') continue
    const id = el.getAttribute('Id')
    const target = el.getAttribute('Target')
    if (!id || !target) continue
    const jenis = (el.getAttribute('Type') ?? '').split('/').pop() ?? ''
    hasil.set(id, { id, jenis, path: gabungPath('word', target) })
  }
  return hasil
}

export function cariRelasi(relasi: Map<string, Relasi>, jenis: string): Relasi | undefined {
  for (const r of relasi.values()) if (r.jenis === jenis) return r
  return undefined
}
