/** Konversi sesuai pedoman proyek: 1 cm = 567 twips. */
export const TWIPS_PER_CM = 567

export const keTwips = (cm: number) => cm * TWIPS_PER_CM

/** Format cm gaya Indonesia: 2,5 cm; 14,8 cm. */
export function formatCm(twips: number): string {
  const cm = Math.round((twips / TWIPS_PER_CM) * 100) / 100
  return `${String(cm).replace('.', ',')} cm`
}

/** Apakah nilai (twips) berada dalam toleransi dari nilai harapan (cm). */
export function dalamToleransi(twips: number, harapanCm: number, toleransiCm: number): boolean {
  // Epsilon kecil supaya pembulatan twips tidak membuat batas toleransi gagal.
  return Math.abs(twips - keTwips(harapanCm)) <= keTwips(toleransiCm) + 1e-6
}
