import type { Section } from '../docx/section'

export function lokasiSection(s: Section): string {
  return `Section ${s.nomor}, mulai dari "${s.cuplikan}"`
}
