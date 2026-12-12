import { aturanUmsIf2020, type FileAturan } from '../../src/rules'

/**
 * Salinan aturan untuk test rapikan, dengan aturan tertentu ditandai verified.
 * File aturan asli tidak diubah.
 */
export function aturanVerified(ids?: string[]): FileAturan {
  const salinan = structuredClone(aturanUmsIf2020)
  for (const a of salinan.aturan) a.verified = ids ? ids.includes(a.id) : true
  return salinan
}
