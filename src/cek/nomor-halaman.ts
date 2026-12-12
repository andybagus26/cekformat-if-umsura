import { bacaBagian, type DokumenDocx } from '../docx/baca'
import type { Section } from '../docx/section'
import { resolveParagraf } from '../docx/style'
import { anak, atr, R, W } from '../docx/xml'
import { cariAturan, type FileAturan } from '../rules'
import { POLA_BAB, type Klasifikasi } from './klasifikasi'
import { lokasiSection } from './lokasi'
import type { InfoParagraf } from './paragraf'
import { dalamToleransi, formatCm, keTwips } from './satuan'
import { buatTemuan, type Temuan } from './temuan'

type Letak = 'header' | 'footer'

/** Nomor halaman yang ditemukan di header/footer satu section. */
export interface NomorDitemukan {
  letak: Letak
  /** Perataan paragraf yang memuat field PAGE (sudah lewat pewarisan style). */
  perataan: { nilai: string; asal: string } | null
  /** Ada tab sebelum field: kemungkinan ditengahkan dengan tab stop. */
  pakaiTab: boolean
  /** Di dalam text box atau frame: posisinya tidak bisa dipastikan. */
  mengambang: boolean
  /** Field memakai switch format sendiri (\* roman, dst.). */
  formatField: string | null
}

// \bPAGE\b tidak cocok dengan NUMPAGES atau SECTIONPAGES.
const POLA_PAGE = /(^|\s)PAGE\b/
const POLA_SWITCH = /\\\*\s*(roman|arabic|alphabetic|ordinal|cardtext)/i

/** Cari paragraf yang memuat field PAGE di satu bagian header/footer. */
export function cariNomor(bagian: Document, letak: Letak, dok: DokumenDocx): NomorDitemukan | null {
  for (const p of Array.from(bagian.getElementsByTagNameNS(W, 'p'))) {
    let instr: string | null = null
    for (const f of Array.from(p.getElementsByTagNameNS(W, 'fldSimple'))) {
      const v = atr(f, 'instr') ?? ''
      if (POLA_PAGE.test(v.trim())) instr = v
    }
    if (instr === null) {
      // Field kompleks: instruksi bisa terpecah di beberapa w:instrText.
      const teks = Array.from(p.getElementsByTagNameNS(W, 'instrText'))
        .map((t) => t.textContent ?? '')
        .join('')
      if (POLA_PAGE.test(teks.trim())) instr = teks
    }
    if (instr === null) continue

    const fmt = resolveParagraf(p, dok.styles)
    let mengambang = anak(anak(p, 'pPr'), 'framePr') !== null
    for (let e = p.parentElement; e; e = e.parentElement) {
      if (e.localName === 'txbxContent') mengambang = true
    }
    return {
      letak,
      perataan: fmt.perataan,
      // Karakter tab di run (bukan definisi tab stop w:tabs/w:tab di pPr).
      pakaiTab: Array.from(p.getElementsByTagNameNS(W, 'tab')).some((t) => t.parentElement?.localName === 'r'),
      mengambang,
      formatField: POLA_SWITCH.exec(instr)?.[1].toLowerCase() ?? null,
    }
  }
  return null
}

/**
 * id relasi header/footer default tiap section. Section yang tidak menyebutnya
 * mewarisi dari section sebelumnya (ECMA-376 §17.10.5).
 */
function refPerSection(sections: Section[], jenis: 'headerReference' | 'footerReference'): (string | null)[] {
  let sebelumnya: string | null = null
  return sections.map((s) => {
    for (const el of Array.from(s.sectPr?.children ?? [])) {
      if (el.namespaceURI === W && el.localName === jenis && (atr(el, 'type') ?? 'default') === 'default') {
        sebelumnya = el.getAttributeNS(R, 'id')
      }
    }
    return sebelumnya
  })
}

/** Baca nomor halaman tiap section (null bila tidak ada di header maupun footer). */
export async function bacaNomorHalaman(dok: DokumenDocx, sections: Section[]): Promise<(NomorDitemukan | null)[]> {
  const cache = new Map<string, Document | null>()
  const ambil = async (rId: string | null) => {
    if (!rId) return null
    if (!cache.has(rId)) {
      const rel = dok.relasi.get(rId)
      cache.set(rId, rel ? await bacaBagian(dok.zip, rel.path) : null)
    }
    return cache.get(rId)!
  }

  const footer = refPerSection(sections, 'footerReference')
  const header = refPerSection(sections, 'headerReference')
  const hasil: (NomorDitemukan | null)[] = []
  for (let i = 0; i < sections.length; i++) {
    const f = await ambil(footer[i])
    const h = await ambil(header[i])
    hasil.push((f && cariNomor(f, 'footer', dok)) ?? (h && cariNomor(h, 'header', dok)) ?? null)
  }
  return hasil
}

const NAMA_FORMAT: Record<string, string> = {
  lowerRoman: 'romawi kecil (i, ii, iii)',
  upperRoman: 'romawi besar (I, II, III)',
  decimal: 'angka (1, 2, 3)',
  lowerLetter: 'huruf kecil (a, b, c)',
  upperLetter: 'huruf besar (A, B, C)',
}
const namaFormat = (f: string) => NAMA_FORMAT[f] ?? f

const NAMA_PERATAAN: Record<string, string> = {
  center: 'rata tengah',
  left: 'rata kiri',
  start: 'rata kiri',
  right: 'rata kanan',
  end: 'rata kanan',
  both: 'rata kiri-kanan',
}

export function cekPosisiNomor(sections: Section[], nomor: (NomorDitemukan | null)[], rules: FileAturan): Temuan[] {
  const aturan = cariAturan(rules, 'nomor_halaman.posisi')
  const n = aturan.nilai as { jarak_tepi_bawah_cm: number }
  const diharapkan = `footer, rata tengah, ${formatCm(keTwips(n.jarak_tepi_bawah_cm))} dari tepi bawah`

  return sections.map((s, i) => {
    const lokasi = lokasiSection(s)
    const no = nomor[i]
    if (!no) {
      return buatTemuan(aturan, {
        status: i === 0 ? 'cek_manual' : 'salah',
        ditemukan: 'tidak ada nomor halaman',
        diharapkan,
        lokasi,
        alasan: i === 0 ? 'Section pertama mungkin halaman sampul yang memang tanpa nomor.' : undefined,
      })
    }

    const jarak = s.margin.footer
    const perataan = no.perataan?.nilai ?? 'left'
    const ditemukan = [
      no.letak,
      NAMA_PERATAAN[perataan] ?? perataan,
      jarak === null ? 'jarak tidak tercantum' : `${formatCm(jarak)} dari tepi bawah`,
    ].join(', ')
    const sumber = no.perataan ? `perataan dari ${no.perataan.asal}` : undefined

    if (no.letak === 'header') return buatTemuan(aturan, { status: 'salah', ditemukan, diharapkan, lokasi })

    const masalah: string[] = []
    if (perataan !== 'center') masalah.push('perataan')
    if (jarak !== null && !dalamToleransi(jarak, n.jarak_tepi_bawah_cm, rules.toleransi.panjang_cm)) masalah.push('jarak')
    if (masalah.length > 0 && !(masalah.length === 1 && masalah[0] === 'perataan' && (no.pakaiTab || no.mengambang))) {
      return buatTemuan(aturan, { status: 'salah', ditemukan, diharapkan, lokasi, sumber })
    }

    if (no.mengambang || (perataan !== 'center' && no.pakaiTab) || jarak === null) {
      return buatTemuan(aturan, {
        status: 'cek_manual',
        ditemukan,
        diharapkan,
        lokasi,
        sumber,
        alasan: no.mengambang
          ? 'Nomor halaman ada di dalam text box atau frame, jadi posisinya tidak bisa dipastikan.'
          : jarak === null
            ? 'Jarak footer dari tepi bawah tidak tersimpan di dokumen.'
            : 'Nomor halaman diposisikan dengan tab, jadi letak tengahnya bergantung pada tab stop.',
      })
    }
    return buatTemuan(aturan, { status: 'sesuai', ditemukan, diharapkan, lokasi, sumber })
  })
}

export function cekFormatNomor(
  sections: Section[],
  nomor: (NomorDitemukan | null)[],
  paragraf: InfoParagraf[],
  jenis: Klasifikasi[],
  rules: FileAturan,
): Temuan[] {
  const aturan = cariAturan(rules, 'nomor_halaman.format')
  const n = aturan.nilai as { bagian_awal: string; mulai_bab_1: string }

  const iBab = paragraf.findIndex((p, i) => jenis[i].jenis === 'judul_bab' && POLA_BAB.test(p.fmt.teks.trim().toUpperCase()))
  const secBab = iBab >= 0 ? paragraf[iBab].section.nomor : null
  const awalSecBab = secBab === null ? null : paragraf.find((p, i) => p.section.nomor === secBab && jenis[i].jenis !== 'kosong')

  const hasil: Temuan[] = []
  sections.forEach((s, i) => {
    // Format hanya berarti kalau nomornya tampil; posisi/ketiadaan dilaporkan cekPosisiNomor.
    if (!nomor[i]) return
    const lokasi = lokasiSection(s)
    const pgNumType = anak(s.sectPr, 'pgNumType')
    const format = atr(pgNumType, 'fmt') ?? 'decimal'
    const mulai = atr(pgNumType, 'start')
    const ditemukan = namaFormat(format) + (pgNumType && atr(pgNumType, 'fmt') ? '' : ' (bawaan)')

    if (secBab === null) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'cek_manual',
          ditemukan,
          diharapkan: `${namaFormat(n.bagian_awal)} untuk bagian awal, ${namaFormat(n.mulai_bab_1)} mulai BAB I`,
          lokasi,
          alasan: 'Judul "BAB I" tidak ditemukan, jadi tidak bisa ditentukan mana bagian awal.',
        }),
      )
      return
    }

    const harapan = s.nomor < secBab ? n.bagian_awal : n.mulai_bab_1
    const diharapkan = namaFormat(harapan) + (s.nomor === secBab && secBab > 1 ? ', mulai dari 1' : '')

    if (nomor[i]!.formatField) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'cek_manual',
          ditemukan: `diatur oleh field (\\* ${nomor[i]!.formatField})`,
          diharapkan,
          lokasi,
          alasan: 'Format nomor diatur langsung di field PAGE, bukan di pengaturan section.',
        }),
      )
      return
    }

    if (s.nomor === secBab && awalSecBab && awalSecBab.indeks !== iBab) {
      hasil.push(
        buatTemuan(aturan, {
          status: 'cek_manual',
          ditemukan,
          diharapkan,
          lokasi,
          alasan: 'BAB I tidak diawali section baru, jadi bagian awal dan BAB I memakai penomoran yang sama. Sisipkan Section Break sebelum BAB I.',
        }),
      )
      return
    }

    const formatBenar = format === harapan
    const mulaiBenar = !(s.nomor === secBab && secBab > 1) || mulai === '1'
    hasil.push(
      buatTemuan(aturan, {
        status: formatBenar && mulaiBenar ? 'sesuai' : 'salah',
        ditemukan: ditemukan + (s.nomor === secBab && secBab > 1 ? (mulai ? `, mulai dari ${mulai}` : ', melanjutkan nomor sebelumnya') : ''),
        diharapkan,
        lokasi,
      }),
    )
  })
  return hasil
}
