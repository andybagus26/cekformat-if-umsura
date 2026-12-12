/**
 * Pembuat .docx minimal untuk test. Isinya teks karangan, bukan dokumen mahasiswa.
 * Dipakai di test (di memori) dan oleh scripts/buat-fixture.ts (ditulis ke disk).
 */
import JSZip from 'jszip'

export const CM = 567
export const cm = (n: number) => Math.round(n * CM)

const NS =
  'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
  'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'

export interface OpsiDocx {
  /** Isi w:body, termasuk w:sectPr akhir (pakai sectPr()). */
  body: string
  /** Isi w:styles (tanpa elemen pembungkus). */
  styles?: string
  /** theme1.xml lengkap. */
  theme?: string
  /** Footer: id relasi → isi w:ftr (tanpa pembungkus). */
  footers?: Record<string, string>
  /** Header: id relasi → isi w:hdr (tanpa pembungkus). */
  headers?: Record<string, string>
  /** Atribut tambahan di elemen root w:document (misalnya xmlns:w14 dan mc:Ignorable). */
  rootAttr?: string
  /** Bagian ZIP tambahan, ditulis apa adanya (path → isi). */
  ekstra?: Record<string, string>
}

export function esc(teks: string): string {
  return teks.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export interface OpsiSectPr {
  lebar?: number
  tinggi?: number
  atas?: number
  bawah?: number
  kiri?: number
  kanan?: number
  header?: number
  footer?: number
  /** Atribut pgMar yang sengaja dihilangkan, untuk menguji nilai yang tidak tercantum. */
  tanpa?: string[]
  /** id relasi footer default. */
  footerRef?: string
  /** id relasi footer halaman pertama (dipakai bila titlePg). */
  footerPertamaRef?: string
  /** id relasi header default. */
  headerRef?: string
  /** Halaman pertama section berbeda (w:titlePg). */
  titlePg?: boolean
  /** Format nomor halaman, misalnya lowerRoman atau decimal. */
  formatNomor?: string
  mulaiNomor?: number
}

/** w:sectPr. Default: A5 dengan margin sesuai pedoman. */
export function sectPr(o: OpsiSectPr = {}): string {
  const mar: Record<string, number> = {
    top: o.atas ?? cm(2.5),
    right: o.kanan ?? cm(2),
    bottom: o.bawah ?? cm(2),
    left: o.kiri ?? cm(2.5),
    header: o.header ?? cm(1.25),
    footer: o.footer ?? cm(1.25),
    gutter: 0,
  }
  const atrMar = Object.entries(mar)
    .filter(([k]) => !o.tanpa?.includes(k))
    .map(([k, v]) => `w:${k}="${v}"`)
    .join(' ')
  const ref =
    (o.headerRef ? `<w:headerReference w:type="default" r:id="${o.headerRef}"/>` : '') +
    (o.footerRef ? `<w:footerReference w:type="default" r:id="${o.footerRef}"/>` : '') +
    (o.footerPertamaRef ? `<w:footerReference w:type="first" r:id="${o.footerPertamaRef}"/>` : '')
  const nomor =
    o.formatNomor || o.mulaiNomor
      ? `<w:pgNumType${o.formatNomor ? ` w:fmt="${o.formatNomor}"` : ''}${o.mulaiNomor ? ` w:start="${o.mulaiNomor}"` : ''}/>`
      : ''
  return (
    `<w:sectPr>${ref}<w:pgSz w:w="${o.lebar ?? 8391}" w:h="${o.tinggi ?? 11906}"/>` +
    `<w:pgMar ${atrMar}/>${nomor}${o.titlePg ? '<w:titlePg/>' : ''}</w:sectPr>`
  )
}

export interface OpsiParagraf {
  style?: string
  /** XML tambahan di dalam w:pPr (misalnya w:spacing, w:jc). */
  pPr?: string
  /** XML di dalam w:rPr run. */
  rPr?: string
  /** sectPr yang menutup section pada paragraf ini. */
  sectPr?: string
}

/** Satu paragraf berisi satu run teks. */
export function p(teks: string, o: OpsiParagraf = {}): string {
  const style = o.style ? `<w:pStyle w:val="${o.style}"/>` : ''
  const isiPPr = style + (o.pPr ?? '') + (o.sectPr ?? '')
  const pPr = isiPPr ? `<w:pPr>${isiPPr}</w:pPr>` : ''
  const rPr = o.rPr ? `<w:rPr>${o.rPr}</w:rPr>` : ''
  const run = teks ? `<w:r>${rPr}<w:t xml:space="preserve">${esc(teks)}</w:t></w:r>` : ''
  return `<w:p>${pPr}${run}</w:p>`
}

/** Tanggal tetap supaya file hasil script tidak berubah tiap dijalankan. */
const TANGGAL = new Date(Date.UTC(2020, 0, 1))

export async function buatDocx(o: OpsiDocx): Promise<Uint8Array> {
  const zip = new JSZip()
  const tambah = (path: string, isi: string) => zip.file(path, isi, { date: TANGGAL, createFolders: false })
  const footers = Object.entries(o.footers ?? {})
  const headers = Object.entries(o.headers ?? {})

  const override = [
    `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>`,
    o.styles !== undefined
      ? `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>`
      : '',
    o.theme
      ? `<Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>`
      : '',
    ...footers.map(
      ([id]) =>
        `<Override PartName="/word/footer-${id}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>`,
    ),
    ...headers.map(
      ([id]) =>
        `<Override PartName="/word/header-${id}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>`,
    ),
  ].join('')

  tambah(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>${override}</Types>`,
  )
  tambah(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
      `</Relationships>`,
  )

  const rels = [
    o.styles !== undefined
      ? `<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`
      : '',
    o.theme
      ? `<Relationship Id="rIdTheme" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/>`
      : '',
    ...footers.map(
      ([id]) =>
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer-${id}.xml"/>`,
    ),
    ...headers.map(
      ([id]) =>
        `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header-${id}.xml"/>`,
    ),
  ].join('')
  tambah(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`,
  )

  tambah(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${NS}${o.rootAttr ? ' ' + o.rootAttr : ''}><w:body>${o.body}</w:body></w:document>`,
  )
  if (o.styles !== undefined) {
    tambah(
      'word/styles.xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${NS}>${o.styles}</w:styles>`,
    )
  }
  if (o.theme) tambah('word/theme/theme1.xml', o.theme)
  for (const [id, isi] of footers) {
    tambah(
      `word/footer-${id}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ${NS}>${isi}</w:ftr>`,
    )
  }

  for (const [path, isi] of Object.entries(o.ekstra ?? {})) tambah(path, isi)
  for (const [id, isi] of headers) {
    tambah(
      `word/header-${id}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:hdr ${NS}>${isi}</w:hdr>`,
    )
  }

  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

/** theme1.xml minimal dengan font major (judul) dan minor (isi). */
export function tema(major: string, minor: string): string {
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Tema Uji">` +
    `<a:themeElements><a:fontScheme name="Uji">` +
    `<a:majorFont><a:latin typeface="${major}"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>` +
    `<a:minorFont><a:latin typeface="${minor}"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont>` +
    `</a:fontScheme></a:themeElements></a:theme>`
  )
}

export interface OpsiStyle {
  id: string
  nama?: string
  jenis?: 'paragraph' | 'character'
  basedOn?: string
  default?: boolean
  pPr?: string
  rPr?: string
}

/** Satu w:style. */
export function style(o: OpsiStyle): string {
  return (
    `<w:style w:type="${o.jenis ?? 'paragraph'}" w:styleId="${o.id}"${o.default ? ' w:default="1"' : ''}>` +
    `<w:name w:val="${o.nama ?? o.id}"/>` +
    (o.basedOn ? `<w:basedOn w:val="${o.basedOn}"/>` : '') +
    (o.pPr ? `<w:pPr>${o.pPr}</w:pPr>` : '') +
    (o.rPr ? `<w:rPr>${o.rPr}</w:rPr>` : '') +
    `</w:style>`
  )
}

/** w:docDefaults. */
export function docDefaults(rPr = '', pPr = ''): string {
  return `<w:docDefaults><w:rPrDefault><w:rPr>${rPr}</w:rPr></w:rPrDefault><w:pPrDefault><w:pPr>${pPr}</w:pPr></w:pPrDefault></w:docDefaults>`
}

export interface OpsiNomor {
  /** Perataan paragraf footer; kosongkan untuk mewarisi dari style. */
  jc?: string
  /** Sisipkan tab sebelum nomor (penengahan memakai tab stop). */
  tab?: boolean
  /** Pakai field kompleks (fldChar + instrText) alih-alih fldSimple. */
  kompleks?: boolean
  /** Instruksi field, default " PAGE ". */
  instr?: string
}

/** Paragraf berisi field nomor halaman, untuk footer atau header. */
export function nomorHalaman(o: OpsiNomor = {}): string {
  const instr = o.instr ?? ' PAGE '
  const pPr = o.jc ? `<w:pPr><w:jc w:val="${o.jc}"/></w:pPr>` : ''
  const tab = o.tab ? '<w:r><w:tab/></w:r>' : ''
  const field = o.kompleks
    ? `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve">${instr}</w:instrText></w:r>` +
      `<w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>1</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r>`
    : `<w:fldSimple w:instr="${instr}"><w:r><w:t>1</w:t></w:r></w:fldSimple>`
  return `<w:p>${pPr}${tab}${field}</w:p>`
}

/** Paragraf berisi gambar (bentuk VML sederhana, bisa dibuka Word). */
export function gambar(): string {
  return (
    '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:pict>' +
    '<v:rect xmlns:v="urn:schemas-microsoft-com:vml" style="width:120pt;height:60pt" fillcolor="#cccccc"/>' +
    '</w:pict></w:r></w:p>'
  )
}
