import type { DokumenDocx } from '../docx/baca'
import { bacaSection, cuplik, type Section } from '../docx/section'
import { resolveParagraf, type FormatParagraf } from '../docx/style'

export interface InfoParagraf {
  el: Element
  fmt: FormatParagraf
  section: Section
  /** Urutan di dokumen, mulai 0. */
  indeks: number
}

/** Semua paragraf dokumen (termasuk di tabel) beserta format terselesaikan dan section-nya. */
export function semuaParagraf(dok: DokumenDocx, sections: Section[] = bacaSection(dok.document)): InfoParagraf[] {
  const hasil: InfoParagraf[] = []
  for (const section of sections) {
    for (const el of section.paragraf) {
      hasil.push({ el, fmt: resolveParagraf(el, dok.styles), section, indeks: hasil.length })
    }
  }
  return hasil
}

export function lokasiParagraf(info: InfoParagraf): string {
  return `Section ${info.section.nomor}, paragraf "${cuplik(info.fmt.teks) || '(kosong)'}"`
}
