import type { DokumenDocx } from '../docx/baca'
import { bacaSection } from '../docx/section'
import type { FileAturan } from '../rules'
import { cekKertas, cekMargin } from './kertas-margin'
import { temuanAturanManual } from './manual'
import type { Temuan } from './temuan'

export async function periksaDokumen(dok: DokumenDocx, rules: FileAturan): Promise<Temuan[]> {
  const sections = bacaSection(dok.document)
  return [...cekKertas(sections, rules), ...cekMargin(sections, rules), ...temuanAturanManual(rules)]
}

export type { Ringkasan, Status, Temuan } from './temuan'
export { ringkas } from './temuan'
