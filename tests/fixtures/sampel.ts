/**
 * Dokumen sampel. Semua teks adalah karangan (aplikasi fiktif "SiPadi"),
 * bukan skripsi mahasiswa sungguhan.
 */
import { cm, docDefaults, p, sectPr, style, tema, type OpsiDocx } from './builder.ts'

export const ISI =
  'Penelitian ini membahas rancangan aplikasi SiPadi untuk mencatat jadwal tanam ' +
  'dan panen di sebuah desa fiktif. Teks ini hanya contoh untuk pengujian.'

const TNR = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'

export interface OpsiSampel {
  /** Ukuran style Heading 1 (setengah poin). */
  szJudul?: number
  /** Ukuran style Caption (setengah poin). */
  szCaption?: number
  /** Ukuran style Bibliography (setengah poin). */
  szPustaka?: number
  /** rPr langsung pada paragraf isi BAB I. */
  rPrIsi?: string
  /** Tambahkan paragraf kode program ber-font Courier New. */
  kode?: boolean
  /** w:line spasi style Normal (default: diwarisi dari docDefaults = 276). */
  spasiNormal?: number
  /** w:line spasi style Bibliography (setengah: 240). */
  spasiPustaka?: number
}

/** styles.xml yang mengikuti pedoman (dengan opsi untuk menyisipkan kesalahan). */
export function stylesPedoman(o: OpsiSampel = {}): string {
  return (
    docDefaults(`${TNR}<w:sz w:val="20"/><w:szCs w:val="20"/>`, '<w:spacing w:after="0" w:line="276" w:lineRule="auto"/>') +
    style({
      id: 'Normal',
      default: true,
      pPr: o.spasiNormal ? `<w:spacing w:line="${o.spasiNormal}" w:lineRule="auto"/>` : undefined,
    }) +
    style({ id: 'Title', nama: 'Title', basedOn: 'Normal', pPr: '<w:jc w:val="center"/>', rPr: '<w:b/><w:sz w:val="28"/>' }) +
    style({
      id: 'Heading1',
      nama: 'heading 1',
      basedOn: 'Normal',
      pPr: '<w:jc w:val="center"/>',
      rPr: `<w:b/><w:sz w:val="${o.szJudul ?? 24}"/>`,
    }) +
    style({ id: 'Heading2', nama: 'heading 2', basedOn: 'Normal', rPr: '<w:b/>' }) +
    style({
      id: 'Caption',
      nama: 'caption',
      basedOn: 'Normal',
      pPr: '<w:jc w:val="center"/>',
      rPr: `<w:sz w:val="${o.szCaption ?? 20}"/>`,
    }) +
    style({
      id: 'Bibliography',
      nama: 'Bibliography',
      basedOn: 'Normal',
      pPr: `<w:spacing w:line="${o.spasiPustaka ?? 240}" w:lineRule="auto"/><w:ind w:left="567" w:hanging="567"/>`,
      rPr: `<w:sz w:val="${o.szPustaka ?? 20}"/>`,
    })
  )
}

function tabel(): string {
  const sel = (t: string) => `<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>${p(t)}</w:tc>`
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>` +
    `<w:tr>${sel('Bulan')}${sel('Kegiatan')}</w:tr><w:tr>${sel('Januari')}${sel('Tanam')}</w:tr></w:tbl>`
  )
}

/** Skripsi mini: sampul + kata pengantar (romawi kecil), lalu BAB I sampai daftar pustaka (angka). */
export function sampelSkripsi(o: OpsiSampel = {}): OpsiDocx {
  return {
    theme: tema('Calibri Light', 'Calibri'),
    styles: stylesPedoman(o),
    body: [
      p('RANCANG BANGUN APLIKASI SIPADI UNTUK PENCATATAN JADWAL TANAM', { style: 'Title' }),
      p('SKRIPSI'),
      p('ABSTRAK', { style: 'Heading1' }),
      p(ISI, { pPr: '<w:spacing w:line="240" w:lineRule="auto"/>' }),
      p('KATA PENGANTAR', { style: 'Heading1' }),
      p(ISI, { sectPr: sectPr({ formatNomor: 'lowerRoman', mulaiNomor: 1 }) }),
      p('BAB I', { style: 'Heading1' }),
      p('PENDAHULUAN', { style: 'Heading1' }),
      p('1.1 Latar Belakang', { style: 'Heading2' }),
      p(ISI, { rPr: o.rPrIsi }),
      ...(o.kode ? [p('print("halo SiPadi")', { rPr: '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>' })] : []),
      p('Tabel 1.1 Jadwal tanam fiktif', { style: 'Caption' }),
      tabel(),
      p(ISI),
      p('DAFTAR PUSTAKA', { style: 'Heading1' }),
      p('Fiktif, A. (2020). Buku Karangan tentang Padi. Surabaya: Penerbit Khayalan.', { style: 'Bibliography' }),
      sectPr({ formatNomor: 'decimal', mulaiNomor: 1 }),
    ].join(''),
  }
}

/** Sesuai pedoman. */
export const sampelBenar = () => sampelSkripsi()

/** Section 1 benar; section 2 memakai A4 dengan margin kiri 3 cm dan atas 3 cm. */
export function sampelSalahKertasMargin(): OpsiDocx {
  const dok = sampelSkripsi()
  return {
    ...dok,
    body: dok.body.replace(
      sectPr({ formatNomor: 'decimal', mulaiNomor: 1 }),
      sectPr({ lebar: 11906, tinggi: 16838, kiri: cm(3), atas: cm(3), formatNomor: 'decimal', mulaiNomor: 1 }),
    ),
  }
}

/** Judul bab 14 pt, caption 11 pt, pustaka 12 pt, satu paragraf isi Arial, plus kode Courier New. */
export const sampelSalahFontUkuran = () =>
  sampelSkripsi({
    szJudul: 28,
    szCaption: 22,
    szPustaka: 24,
    rPrIsi: '<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>',
    kode: true,
  })

/** Isi berspasi 1,5 (dari style Normal) dan daftar pustaka berspasi 1,15. */
export const sampelSalahSpasi = () => sampelSkripsi({ spasiNormal: 360, spasiPustaka: 276 })

/** Semua sampel yang ditulis ke tests/fixtures/generated/ oleh script. */
export const SEMUA_SAMPEL: Record<string, () => OpsiDocx> = {
  benar: sampelBenar,
  'salah-kertas-margin': sampelSalahKertasMargin,
  'salah-font-ukuran': sampelSalahFontUkuran,
  'salah-spasi': sampelSalahSpasi,
}
