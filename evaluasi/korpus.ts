/**
 * Korpus evaluasi: dokumen sintetis dengan kesalahan yang sengaja disisipkan.
 * Semua teks karangan. Setiap mutasi tahu "kunci" kesalahan yang seharusnya ditemukan,
 * dalam bentuk `aturanId@target`, dengan target "S1"/"S2" (section) atau teks paragraf.
 */
import { cm, docDefaults, gambar, nomorHalaman, p, sectPr, style, tema, type OpsiDocx, type OpsiSectPr } from '../tests/fixtures/builder'

export interface Varian {
  // Kesalahan
  sec1: OpsiSectPr
  sec2: OpsiSectPr
  normalRPr?: string
  normalSpasi?: number
  h1Sz: number
  h1TidakTebal: boolean
  h1FontTema: boolean
  captionSz: number
  pustakaSz: number
  pustakaSpasi: number
  paragrafRPr: Record<string, string>
  paragrafPPr: Record<string, string>
  selArial: boolean
  nomorJc: string
  nomorDiHeader: boolean
  babTanpaRestart: boolean
  captionTabelBawah: boolean
  captionTabelTanpaStyle: boolean
  captionGambarAtas: boolean
  babArab: boolean
  isiPendek: boolean
  gutterKiri: boolean
  // Kontrol (bukan kesalahan)
  temaTnr: boolean
  spasiLewatNormal: boolean
  kode: boolean
  kalimatTabel: boolean
  landscape: boolean
  subjudulPolos: boolean
}

export const varianDasar = (): Varian => ({
  sec1: {},
  sec2: {},
  h1Sz: 24,
  h1TidakTebal: false,
  h1FontTema: false,
  captionSz: 20,
  pustakaSz: 20,
  pustakaSpasi: 240,
  paragrafRPr: {},
  paragrafPPr: {},
  selArial: false,
  nomorJc: 'center',
  nomorDiHeader: false,
  babTanpaRestart: false,
  captionTabelBawah: false,
  captionTabelTanpaStyle: false,
  captionGambarAtas: false,
  babArab: false,
  isiPendek: false,
  gutterKiri: false,
  temaTnr: false,
  spasiLewatNormal: false,
  kode: false,
  kalimatTabel: false,
  landscape: false,
  subjudulPolos: false,
})

const TNR = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>'

export const TEKS = {
  judulSampul: 'RANCANG BANGUN SISTEM INFORMASI PENJADWALAN PANEN FIKTIF',
  abstrak: 'Abstrak A1 merangkum penelitian karangan tentang sistem penjadwalan panen di desa fiktif Sukamaju.',
  isi: {
    P01: 'Paragraf P01 berisi ucapan terima kasih karangan kepada pihak fiktif yang membantu penyusunan contoh ini.',
    P02: 'Paragraf P02 menjelaskan latar belakang masalah pencatatan panen yang masih memakai buku tulis di desa fiktif.',
    P03: 'Paragraf P03 menguraikan dampak keterlambatan informasi panen terhadap harga jual gabah dalam cerita karangan.',
    P04: 'Paragraf P04 membahas rancangan basis data sederhana yang dipakai aplikasi contoh dalam pengujian ini.',
    P05: 'Paragraf P05 meninjau teori penjadwalan yang relevan dengan kasus karangan pada penelitian fiktif ini.',
    P06: 'Paragraf P06 menutup tinjauan pustaka dengan ringkasan celah penelitian yang hanya ada dalam contoh ini.',
    P08: 'Paragraf P08 berisi keterangan tabel lebar fiktif yang memerlukan halaman landscape untuk ditampilkan.',
  },
  kalimatTabel: 'Tabel 1.1 menunjukkan jadwal tanam fiktif yang dipakai sebagai contoh dalam pengujian ini.',
  isiPendek: 'Uji P07 selesai.',
  kode: 'jadwal = hitung_panen(lahan)',
  captionTabel: 'Tabel 1.1 Jadwal tanam fiktif',
  captionGambar: 'Gambar 1.1 Alur kerja sistem fiktif',
  pustaka: [
    'Karangan, R1. (2020). Buku Fiktif tentang Penjadwalan Panen. Surabaya: Penerbit Khayalan.',
    'Rekaan, R2. (2019). Contoh Artikel Karangan. Jurnal Imajinasi, 1(1), 1-10.',
  ],
  sel: ['Bulan', 'Kegiatan', 'Januari', 'Tanam'],
}

export interface DokumenUji {
  opsi: OpsiDocx
  /** Semua paragraf bertuliskan teks, kecuali kode program. */
  teks: string[]
  judulBab: string[]
  judulH1: string[]
  isi: string[]
  /** Section yang memakai header/footer section 2 (S2, plus S3 lampiran yang mewarisinya). */
  sectionFooterBab: string[]
  /** Caption yang memakai style Caption. */
  captionBerstyle: string[]
}

export function bangun(v: Varian): DokumenUji {
  const teks: string[] = []
  const judulBab: string[] = []
  const judulH1: string[] = []
  const isi: string[] = []
  const bagian: string[] = []

  const tulis = (t: string, o: Parameters<typeof p>[1] = {}, catat = true) => {
    if (catat) teks.push(t)
    bagian.push(p(t, o))
  }
  const h1 = (t: string, bab: boolean, rPr?: string) => {
    judulH1.push(t)
    if (bab) judulBab.push(t)
    tulis(t, { style: 'Heading1', rPr })
  }
  const paragrafIsi = (id: keyof typeof TEKS.isi, o: Parameters<typeof p>[1] = {}) => {
    isi.push(TEKS.isi[id])
    tulis(TEKS.isi[id], { pPr: v.paragrafPPr[id], rPr: v.paragrafRPr[id], ...o })
  }
  const tabel = () => {
    const rPr = v.selArial ? '<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>' : undefined
    const sel = (t: string) => {
      teks.push(t)
      return `<w:tc><w:tcPr><w:tcW w:w="2000" w:type="dxa"/></w:tcPr>${p(t, { rPr })}</w:tc>`
    }
    const [a, b, c, d] = TEKS.sel
    bagian.push(
      `<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/></w:tblPr><w:tblGrid><w:gridCol w:w="2000"/><w:gridCol w:w="2000"/></w:tblGrid>` +
        `<w:tr>${sel(a)}${sel(b)}</w:tr><w:tr>${sel(c)}${sel(d)}</w:tr></w:tbl>`,
    )
  }
  const captionTabel = () => tulis(TEKS.captionTabel, v.captionTabelTanpaStyle ? {} : { style: 'Caption' })
  const captionGambar = () => tulis(TEKS.captionGambar, { style: 'Caption' })

  // ---- Section 1: bagian awal ----
  tulis(TEKS.judulSampul, { style: 'Title' })
  tulis('SKRIPSI')
  h1('ABSTRAK', false)
  tulis(TEKS.abstrak, { pPr: '<w:spacing w:line="240" w:lineRule="auto"/>' })
  h1('KATA PENGANTAR', false)
  paragrafIsi('P01', { sectPr: sectPr({ formatNomor: 'lowerRoman', mulaiNomor: 1, footerRef: 'FA', ...v.sec1 }) })

  // ---- Section 2: BAB I sampai daftar pustaka ----
  if (v.babArab) {
    h1('Bab 1 Pendahuluan', true, '<w:sz w:val="28"/>')
  } else {
    h1('BAB I', true)
    h1('PENDAHULUAN', true)
  }
  tulis('1.1 Latar Belakang', { style: 'Heading2' })
  paragrafIsi('P02')
  paragrafIsi('P03')
  if (v.kode) tulis(TEKS.kode, { rPr: '<w:rFonts w:ascii="Courier New" w:hAnsi="Courier New"/>' }, false)
  if (v.kalimatTabel) {
    isi.push(TEKS.kalimatTabel)
    tulis(TEKS.kalimatTabel)
  }
  if (v.captionTabelBawah) {
    tabel()
    captionTabel()
  } else {
    captionTabel()
    tabel()
  }
  paragrafIsi('P04')
  if (v.captionGambarAtas) {
    captionGambar()
    bagian.push(gambar())
  } else {
    bagian.push(gambar())
    captionGambar()
  }
  if (v.isiPendek) tulis(TEKS.isiPendek, { rPr: '<w:sz w:val="24"/>' })
  h1('BAB II', true)
  h1('TINJAUAN PUSTAKA', true)
  tulis('2.1 Landasan Teori', { style: 'Heading2' })
  paragrafIsi('P05')
  if (v.subjudulPolos) tulis('2.2 Kerangka Pikir')
  paragrafIsi('P06')
  h1('DAFTAR PUSTAKA', false)

  const opsiSec2: OpsiSectPr = {
    formatNomor: 'decimal',
    mulaiNomor: v.babTanpaRestart ? undefined : 1,
    footerRef: 'FB',
    headerRef: v.nomorDiHeader ? 'H' : undefined,
    ...v.sec2,
  }
  let sec2 = sectPr(opsiSec2)
  if (v.gutterKiri) sec2 = sec2.replace('w:gutter="0"', `w:gutter="${cm(1)}"`)

  tulis(TEKS.pustaka[0], { style: 'Bibliography' })
  if (v.landscape) {
    tulis(TEKS.pustaka[1], { style: 'Bibliography', sectPr: sec2 })
    // ---- Section 3: lampiran landscape (bukan kesalahan) ----
    h1('LAMPIRAN', false)
    paragrafIsi('P08')
    bagian.push(sectPr({ lebar: 11906, tinggi: 8391 }).replace('<w:pgSz ', '<w:pgSz w:orient="landscape" '))
  } else {
    tulis(TEKS.pustaka[1], { style: 'Bibliography' })
    bagian.push(sec2)
  }

  const rFontsDefault = v.temaTnr ? '<w:rFonts w:asciiTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi"/>' : TNR
  const spasiDefault = v.spasiLewatNormal ? 240 : 276
  const spasiNormal = v.normalSpasi ?? (v.spasiLewatNormal ? 276 : undefined)

  const styles =
    docDefaults(`${rFontsDefault}<w:sz w:val="20"/>`, `<w:spacing w:after="0" w:line="${spasiDefault}" w:lineRule="auto"/>`) +
    style({
      id: 'Normal',
      default: true,
      pPr: spasiNormal ? `<w:spacing w:line="${spasiNormal}" w:lineRule="auto"/>` : undefined,
      rPr: v.normalRPr,
    }) +
    style({ id: 'Title', nama: 'Title', basedOn: 'Normal', pPr: '<w:jc w:val="center"/>', rPr: '<w:b/><w:sz w:val="28"/>' }) +
    style({
      id: 'Heading1',
      nama: 'heading 1',
      basedOn: 'Normal',
      pPr: '<w:jc w:val="center"/>',
      rPr:
        (v.h1FontTema ? '<w:rFonts w:asciiTheme="majorHAnsi" w:hAnsiTheme="majorHAnsi"/>' : '') +
        (v.h1TidakTebal ? '<w:b w:val="0"/>' : '<w:b/>') +
        `<w:sz w:val="${v.h1Sz}"/>`,
    }) +
    style({ id: 'Heading2', nama: 'heading 2', basedOn: 'Normal', rPr: '<w:b/>' }) +
    style({ id: 'Caption', nama: 'caption', basedOn: 'Normal', pPr: '<w:jc w:val="center"/>', rPr: `<w:sz w:val="${v.captionSz}"/>` }) +
    style({
      id: 'Bibliography',
      nama: 'Bibliography',
      basedOn: 'Normal',
      pPr: `<w:spacing w:line="${v.pustakaSpasi}" w:lineRule="auto"/><w:ind w:left="567" w:hanging="567"/>`,
      rPr: `<w:sz w:val="${v.pustakaSz}"/>`,
    })

  return {
    opsi: {
      theme: tema('Calibri Light', v.temaTnr ? 'Times New Roman' : 'Calibri'),
      styles,
      footers: {
        FA: nomorHalaman({ jc: 'center' }),
        FB: v.nomorDiHeader ? p('') : nomorHalaman({ jc: v.nomorJc, kompleks: true }),
      },
      headers: v.nomorDiHeader ? { H: nomorHalaman({ jc: 'center' }) } : undefined,
      body: bagian.join(''),
    },
    teks,
    judulBab,
    judulH1,
    isi,
    // Section 3 tidak menyebut header/footer, jadi mewarisi milik section 2 (ECMA-376 §17.10.5).
    sectionFooterBab: v.landscape ? ['S2', 'S3'] : ['S2'],
    captionBerstyle: v.captionTabelTanpaStyle ? [TEKS.captionGambar] : [TEKS.captionTabel, TEKS.captionGambar],
  }
}

// ---------------------------------------------------------------------------

export interface Mutasi {
  id: string
  nama: string
  /** Kesalahan yang menurut desain sulit ditangkap aturan pasti. */
  sulit?: boolean
  terapkan: (v: Varian) => void
  kunci: (d: DokumenUji) => string[]
}

const k = (aturan: string, ...target: string[]) => target.map((t) => `${aturan}@${t}`)

export const MUTASI: Mutasi[] = [
  { id: 'M01', nama: 'Kertas A4 (section 2)', terapkan: (v) => Object.assign(v.sec2, { lebar: 11906, tinggi: 16838 }), kunci: () => k('kertas.ukuran', 'S2') },
  { id: 'M02', nama: 'Kertas Letter (section 1)', terapkan: (v) => Object.assign(v.sec1, { lebar: 12240, tinggi: 15840 }), kunci: () => k('kertas.ukuran', 'S1') },
  { id: 'M03', nama: 'Margin kiri 3 cm', terapkan: (v) => (v.sec2.kiri = cm(3)), kunci: () => k('margin.kiri', 'S2') },
  { id: 'M04', nama: 'Margin atas 3 cm', terapkan: (v) => (v.sec1.atas = cm(3)), kunci: () => k('margin.atas', 'S1') },
  { id: 'M05', nama: 'Margin kanan 2,5 cm', terapkan: (v) => (v.sec2.kanan = cm(2.5)), kunci: () => k('margin.kanan', 'S2') },
  { id: 'M06', nama: 'Margin bawah 2,5 cm', terapkan: (v) => (v.sec1.bawah = cm(2.5)), kunci: () => k('margin.bawah', 'S1') },
  {
    id: 'M07',
    nama: 'Satu paragraf isi Arial',
    terapkan: (v) => (v.paragrafRPr.P03 = '<w:rFonts w:ascii="Arial" w:hAnsi="Arial"/>'),
    kunci: () => k('font.nama', TEKS.isi.P03),
  },
  { id: 'M08', nama: 'Isi tabel Arial', terapkan: (v) => (v.selArial = true), kunci: () => k('font.nama', ...TEKS.sel) },
  {
    id: 'M09',
    nama: 'Style Normal Calibri (seluruh dokumen)',
    terapkan: (v) => (v.normalRPr = '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>'),
    kunci: (d) => k('font.nama', ...d.teks),
  },
  { id: 'M10', nama: 'Judul bab 14 pt', terapkan: (v) => (v.h1Sz = 28), kunci: (d) => k('ukuran.judul_bab', ...d.judulBab) },
  { id: 'M11', nama: 'Judul bab tidak tebal', terapkan: (v) => (v.h1TidakTebal = true), kunci: (d) => k('ukuran.judul_bab', ...d.judulBab) },
  { id: 'M12', nama: 'Caption 11 pt', terapkan: (v) => (v.captionSz = 22), kunci: (d) => k('ukuran.caption', ...d.captionBerstyle) },
  { id: 'M13', nama: 'Daftar pustaka 12 pt', terapkan: (v) => (v.pustakaSz = 24), kunci: () => k('ukuran.daftar_pustaka', ...TEKS.pustaka) },
  {
    id: 'M14',
    nama: 'Satu paragraf isi 11 pt',
    terapkan: (v) => (v.paragrafRPr.P05 = '<w:sz w:val="22"/>'),
    kunci: () => k('ukuran.isi', TEKS.isi.P05),
  },
  {
    id: 'M15',
    nama: 'Satu paragraf isi spasi 1,5',
    terapkan: (v) => (v.paragrafPPr.P02 = '<w:spacing w:line="360" w:lineRule="auto"/>'),
    kunci: () => k('spasi.isi', TEKS.isi.P02),
  },
  {
    id: 'M16',
    nama: 'Satu paragraf isi spasi tepat 14 pt',
    terapkan: (v) => (v.paragrafPPr.P06 = '<w:spacing w:line="280" w:lineRule="exact"/>'),
    kunci: () => k('spasi.isi', TEKS.isi.P06),
  },
  { id: 'M17', nama: 'Daftar pustaka spasi 1,15', terapkan: (v) => (v.pustakaSpasi = 276), kunci: () => k('spasi.daftar_pustaka', ...TEKS.pustaka) },
  { id: 'M18', nama: 'Style Normal spasi 2 (semua isi)', terapkan: (v) => (v.normalSpasi = 480), kunci: (d) => k('spasi.isi', ...d.isi) },
  { id: 'M19', nama: 'Nomor halaman rata kanan', terapkan: (v) => (v.nomorJc = 'right'), kunci: (d) => k('nomor_halaman.posisi', ...d.sectionFooterBab) },
  { id: 'M20', nama: 'Footer 2 cm dari tepi bawah', terapkan: (v) => (v.sec2.footer = cm(2)), kunci: () => k('nomor_halaman.posisi', 'S2') },
  { id: 'M21', nama: 'Nomor halaman di header', terapkan: (v) => (v.nomorDiHeader = true), kunci: (d) => k('nomor_halaman.posisi', ...d.sectionFooterBab) },
  { id: 'M22', nama: 'Bagian awal bernomor angka', terapkan: (v) => (v.sec1.formatNomor = 'decimal'), kunci: () => k('nomor_halaman.format', 'S1') },
  { id: 'M23', nama: 'Nomor BAB I tidak mulai dari 1', terapkan: (v) => (v.babTanpaRestart = true), kunci: () => k('nomor_halaman.format', 'S2') },
  { id: 'M24', nama: 'Judul tabel di bawah tabel', terapkan: (v) => (v.captionTabelBawah = true), kunci: () => k('caption.tabel', TEKS.captionTabel) },
  { id: 'M25', nama: 'Judul gambar di atas gambar', terapkan: (v) => (v.captionGambarAtas = true), kunci: () => k('caption.gambar', TEKS.captionGambar) },
  {
    id: 'M26',
    nama: 'Judul tabel di bawah tabel, tanpa style Caption',
    sulit: true,
    terapkan: (v) => {
      v.captionTabelBawah = true
      v.captionTabelTanpaStyle = true
    },
    kunci: () => k('caption.tabel', TEKS.captionTabel),
  },
  {
    id: 'M27',
    nama: 'Judul "Bab 1 Pendahuluan" (angka Arab) 14 pt',
    sulit: true,
    terapkan: (v) => (v.babArab = true),
    kunci: () => k('ukuran.judul_bab', 'Bab 1 Pendahuluan'),
  },
  { id: 'M28', nama: 'Paragraf isi pendek 12 pt', sulit: true, terapkan: (v) => (v.isiPendek = true), kunci: () => k('ukuran.isi', TEKS.isiPendek) },
  {
    id: 'M29',
    nama: 'Judul memakai font tema Calibri Light',
    terapkan: (v) => (v.h1FontTema = true),
    kunci: (d) => k('font.nama', ...d.judulH1),
  },
  { id: 'M30', nama: 'Gutter 1 cm (margin kiri efektif 3,5 cm)', sulit: true, terapkan: (v) => (v.gutterKiri = true), kunci: () => k('margin.kiri', 'S2') },
]

export interface Kontrol {
  id: string
  nama: string
  terapkan: (v: Varian) => void
}

export const KONTROL: Kontrol[] = [
  { id: 'K1', nama: 'Margin kiri 2,55 cm (dalam toleransi)', terapkan: (v) => (v.sec2.kiri = cm(2.55)) },
  { id: 'K2', nama: 'Times New Roman lewat font tema', terapkan: (v) => (v.temaTnr = true) },
  { id: 'K3', nama: 'Spasi 1,15 lewat style Normal, docDefaults spasi 1', terapkan: (v) => (v.spasiLewatNormal = true) },
  { id: 'K4', nama: 'Kode program Courier New', terapkan: (v) => (v.kode = true) },
  { id: 'K5', nama: 'Kalimat isi diawali "Tabel 1.1 menunjukkan"', terapkan: (v) => (v.kalimatTabel = true) },
  { id: 'K6', nama: 'Lampiran di section landscape', terapkan: (v) => (v.landscape = true) },
  { id: 'K7', nama: 'Subjudul bernomor tanpa style heading', terapkan: (v) => (v.subjudulPolos = true) },
]

/** PRNG mulberry32: hasil acak yang sama setiap kali dijalankan. */
function acak(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface KasusUji {
  nama: string
  mutasi: Mutasi[]
  kontrol: Kontrol[]
}

export const SEED = 2020

export function susunKorpus(): KasusUji[] {
  const r = acak(SEED)
  const kasus: KasusUji[] = [{ nama: 'dasar', mutasi: [], kontrol: [] }]
  for (const c of KONTROL) kasus.push({ nama: c.id, mutasi: [], kontrol: [c] })
  for (const m of MUTASI) kasus.push({ nama: m.id, mutasi: [m], kontrol: [] })
  for (let i = 1; i <= 40; i++) {
    const jumlah = 2 + Math.floor(r() * 3)
    // Fisher–Yates: acak urutan tanpa bias, lalu ambil beberapa mutasi pertama.
    const urut = [...MUTASI]
    for (let j = urut.length - 1; j > 0; j--) {
      const x = Math.floor(r() * (j + 1))
      ;[urut[j], urut[x]] = [urut[x], urut[j]]
    }
    const pilihan = urut.slice(0, jumlah)
    const kontrol = KONTROL.filter(() => r() < 0.3)
    kasus.push({ nama: `campuran-${String(i).padStart(2, '0')}`, mutasi: pilihan, kontrol })
  }
  return kasus
}
