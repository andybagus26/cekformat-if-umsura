/**
 * Pewarisan format Word. Urutan dari lemah ke kuat:
 *   docDefaults → style paragraf (rantai basedOn) → style karakter → paragraf (pPr) → run (rPr)
 * Font tema (asciiTheme="minorHAnsi") diterjemahkan lewat theme1.xml.
 *
 * Yang belum ditangani: style tabel, format dari penomoran (numbering.xml), dan
 * format bersyarat (cnfStyle). Paragraf di tabel ditandai supaya pemeriksa bisa memilih cek_manual.
 */
import { anak, atr, twips, W } from './xml'

const A = 'http://schemas.openxmlformats.org/drawingml/2006/main'

export interface Nilai<T> {
  nilai: T
  /** Dari mana nilai ini berasal, untuk penjelasan ke pengguna. */
  asal: string
}

export interface StyleWord {
  id: string
  nama: string
  jenis: string
  basedOn: string | null
  pPr: Element | null
  rPr: Element | null
}

export interface FontTema {
  major: string | null
  minor: string | null
}

export interface KoleksiStyle {
  defaultPPr: Element | null
  defaultRPr: Element | null
  styles: Map<string, StyleWord>
  /** Style paragraf default (w:default="1"), biasanya Normal. */
  defaultParagraf: string | null
  defaultKarakter: string | null
  tema: FontTema
}

export const STYLE_KOSONG: KoleksiStyle = {
  defaultPPr: null,
  defaultRPr: null,
  styles: new Map(),
  defaultParagraf: null,
  defaultKarakter: null,
  tema: { major: null, minor: null },
}

export function bacaTema(theme: Document | null): FontTema {
  if (!theme) return { major: null, minor: null }
  const latin = (nama: string) => {
    const font = theme.getElementsByTagNameNS(A, nama)[0]
    const el = font ? Array.from(font.children).find((c) => c.namespaceURI === A && c.localName === 'latin') : null
    return el?.getAttribute('typeface') || null
  }
  return { major: latin('majorFont'), minor: latin('minorFont') }
}

export function bacaStyles(styles: Document | null, theme: Document | null): KoleksiStyle {
  const hasil: KoleksiStyle = { ...STYLE_KOSONG, styles: new Map(), tema: bacaTema(theme) }
  if (!styles) return hasil

  const root = styles.documentElement
  const defaults = anak(root, 'docDefaults')
  hasil.defaultPPr = anak(anak(defaults, 'pPrDefault'), 'pPr')
  hasil.defaultRPr = anak(anak(defaults, 'rPrDefault'), 'rPr')

  for (const el of Array.from(root.children)) {
    if (el.namespaceURI !== W || el.localName !== 'style') continue
    const id = atr(el, 'styleId')
    if (!id) continue
    const jenis = atr(el, 'type') ?? 'paragraph'
    const s: StyleWord = {
      id,
      nama: atr(anak(el, 'name'), 'val') ?? id,
      jenis,
      basedOn: atr(anak(el, 'basedOn'), 'val'),
      pPr: anak(el, 'pPr'),
      rPr: anak(el, 'rPr'),
    }
    hasil.styles.set(id, s)
    if (onOff(atr(el, 'default')) === true) {
      if (jenis === 'paragraph') hasil.defaultParagraf = id
      if (jenis === 'character') hasil.defaultKarakter = id
    }
  }
  return hasil
}

/** Rantai basedOn dari induk paling atas ke style itu sendiri. Aman dari siklus. */
export function rantaiStyle(koleksi: KoleksiStyle, id: string | null): StyleWord[] {
  const rantai: StyleWord[] = []
  const dilihat = new Set<string>()
  let sekarang = id
  while (sekarang && !dilihat.has(sekarang)) {
    dilihat.add(sekarang)
    const s = koleksi.styles.get(sekarang)
    if (!s) break
    rantai.unshift(s)
    sekarang = s.basedOn
  }
  return rantai
}

/** ST_OnOff: tanpa val berarti true. */
export function onOff(val: string | null): boolean | null {
  if (val === null) return null
  if (['true', '1', 'on'].includes(val)) return true
  if (['false', '0', 'off'].includes(val)) return false
  return null
}

function elOnOff(el: Element | null): boolean | null {
  if (!el) return null
  const val = atr(el, 'val')
  return val === null ? true : onOff(val)
}

/** Ukuran setengah-poin (w:sz). Umumnya angka; versi strict boleh "12pt". */
function setengahPoin(val: string | null): number | null {
  if (val === null) return null
  const m = /^\s*(\d+(?:\.\d+)?)\s*(pt)?\s*$/.exec(val)
  if (!m) return null
  return m[2] ? Number(m[1]) * 2 : Number(m[1])
}

// ---------- Hasil resolusi ----------

export interface FormatRun {
  /** Elemen w:r asli (dipakai fitur rapikan untuk menulis format langsung). */
  el: Element
  teks: string
  /** Nama font Latin (slot ascii; jatuh ke hAnsi bila ascii tidak ada). */
  font: Nilai<string> | null
  /** Ukuran dalam setengah poin (10 pt = 20). */
  ukuran: Nilai<number> | null
  tebal: Nilai<boolean>
}

export interface SpasiBaris {
  /** auto: kelipatan (line/240). exact/atLeast: twips. */
  aturan: 'auto' | 'exact' | 'atLeast'
  line: number
}

export interface FormatParagraf {
  styleId: string | null
  styleNama: string | null
  /** Rantai nama style, dari induk ke anak. */
  rantaiStyle: string[]
  spasi: Nilai<SpasiBaris> | null
  sebelum: Nilai<number> | null
  sesudah: Nilai<number> | null
  perataan: Nilai<string> | null
  /** Indentasi baris pertama dalam twips; negatif = hanging. */
  indentasiPertama: Nilai<number> | null
  runs: FormatRun[]
  teks: string
  dalamTabel: boolean
}

interface Lapisan {
  el: Element | null
  asal: string
}

function lapisanParagraf(koleksi: KoleksiStyle, rantai: StyleWord[], pPr: Element | null): Lapisan[] {
  return [
    { el: koleksi.defaultPPr, asal: 'docDefaults' },
    ...rantai.map((s) => ({ el: s.pPr, asal: `style "${s.nama}"` })),
    { el: pPr, asal: 'format paragraf langsung' },
  ]
}

/** Ambil nilai dari lapisan terkuat yang menyatakannya. */
function terkuat<T>(lapisan: Lapisan[], baca: (el: Element) => T | null): Nilai<T> | null {
  for (let i = lapisan.length - 1; i >= 0; i--) {
    const el = lapisan[i].el
    if (!el) continue
    const v = baca(el)
    if (v !== null) return { nilai: v, asal: lapisan[i].asal }
  }
  return null
}

/**
 * Satu slot font (ascii atau hAnsi) pada satu lapisan. Atribut tema (asciiTheme)
 * mengalahkan nama font (ascii) di lapisan yang sama.
 */
function fontDari(
  el: Element,
  tema: FontTema,
  slot: 'ascii' | 'hAnsi',
): { font: string | null; viaTema: string | null } | null {
  const rFonts = anak(el, 'rFonts')
  if (!rFonts) return null
  const t = atr(rFonts, `${slot}Theme`)
  if (t) return { font: t.startsWith('major') ? tema.major : tema.minor, viaTema: t }
  const f = atr(rFonts, slot)
  return f ? { font: f, viaTema: null } : null
}

export function resolveParagraf(p: Element, koleksi: KoleksiStyle): FormatParagraf {
  const pPr = anak(p, 'pPr')
  const styleId = atr(anak(pPr, 'pStyle'), 'val') ?? koleksi.defaultParagraf
  const rantai = rantaiStyle(koleksi, styleId)
  const lp = lapisanParagraf(koleksi, rantai, pPr)

  const spasiLine = terkuat(lp, (el) => twips(atr(anak(el, 'spacing'), 'line')))
  const spasiRule = terkuat(lp, (el) => atr(anak(el, 'spacing'), 'lineRule'))
  const spasi: Nilai<SpasiBaris> | null = spasiLine
    ? {
        nilai: {
          line: spasiLine.nilai,
          aturan: spasiRule?.nilai === 'exact' || spasiRule?.nilai === 'atLeast' ? spasiRule.nilai : 'auto',
        },
        asal: spasiLine.asal,
      }
    : null

  const indentasiPertama = terkuat(lp, (el) => {
    const ind = anak(el, 'ind')
    if (!ind) return null
    const hanging = twips(atr(ind, 'hanging'))
    if (hanging !== null) return -hanging
    return twips(atr(ind, 'firstLine'))
  })

  const runs: FormatRun[] = []
  for (const r of Array.from(p.getElementsByTagNameNS(W, 'r'))) {
    // Run yang dihapus (track changes) tidak tampil.
    if (r.parentElement?.namespaceURI === W && r.parentElement.localName === 'del') continue
    const teks = teksRun(r)
    if (teks === '') continue
    runs.push(resolveRun(r, teks, koleksi, rantai))
  }

  return {
    styleId,
    styleNama: rantai.at(-1)?.nama ?? null,
    rantaiStyle: rantai.map((s) => s.nama),
    spasi,
    sebelum: terkuat(lp, (el) => twips(atr(anak(el, 'spacing'), 'before'))),
    sesudah: terkuat(lp, (el) => twips(atr(anak(el, 'spacing'), 'after'))),
    perataan: terkuat(lp, (el) => atr(anak(el, 'jc'), 'val')),
    indentasiPertama,
    runs,
    teks: runs.map((r) => r.teks).join(''),
    dalamTabel: adaLeluhur(p, 'tbl'),
  }
}

function teksRun(r: Element): string {
  let s = ''
  for (const c of Array.from(r.children)) {
    if (c.namespaceURI !== W) continue
    if (c.localName === 't') s += c.textContent ?? ''
    else if (c.localName === 'tab') s += '\t'
  }
  return s
}

function adaLeluhur(el: Element, nama: string): boolean {
  for (let e = el.parentElement; e; e = e.parentElement) {
    if (e.namespaceURI === W && e.localName === nama) return true
  }
  return false
}

function resolveRun(r: Element, teks: string, koleksi: KoleksiStyle, rantaiP: StyleWord[]): FormatRun {
  const rPr = anak(r, 'rPr')
  const rStyleId = atr(anak(rPr, 'rStyle'), 'val') ?? koleksi.defaultKarakter
  const rantaiR = rantaiStyle(koleksi, rStyleId)

  const lapisan: Lapisan[] = [
    { el: koleksi.defaultRPr, asal: 'docDefaults' },
    ...rantaiP.map((s) => ({ el: s.rPr, asal: `style "${s.nama}"` })),
    ...rantaiR.map((s) => ({ el: s.rPr, asal: `style karakter "${s.nama}"` })),
    { el: rPr, asal: 'format run langsung' },
  ]

  // Atribut rFonts diwarisi satu per satu: cari slot ascii di semua lapisan dulu,
  // baru jatuh ke hAnsi bila tidak ada lapisan yang menyatakan ascii.
  const slot =
    terkuat(lapisan, (el) => fontDari(el, koleksi.tema, 'ascii')) ??
    terkuat(lapisan, (el) => fontDari(el, koleksi.tema, 'hAnsi'))
  const font: Nilai<string> | null =
    slot && slot.nilai.font
      ? {
          nilai: slot.nilai.font,
          asal: slot.nilai.viaTema ? `${slot.asal} → font tema ${slot.nilai.viaTema}` : slot.asal,
        }
      : null

  return {
    el: r,
    teks,
    font,
    ukuran: terkuat(lapisan, (el) => setengahPoin(atr(anak(el, 'sz'), 'val'))),
    tebal: resolveTebal(koleksi, rantaiP, rantaiR, rPr),
  }
}

/**
 * w:b adalah toggle property (ECMA-376 §17.7.3):
 * - di dalam satu rantai basedOn, nilai anak menggantikan induk;
 * - antara style paragraf dan style karakter, nilainya di-XOR;
 * - format langsung di run bersifat mutlak.
 */
function resolveTebal(koleksi: KoleksiStyle, rantaiP: StyleWord[], rantaiR: StyleWord[], rPr: Element | null): Nilai<boolean> {
  const langsung = elOnOff(anak(rPr, 'b'))
  if (langsung !== null) return { nilai: langsung, asal: 'format run langsung' }

  const dariRantai = (rantai: StyleWord[]) => {
    for (let i = rantai.length - 1; i >= 0; i--) {
      const v = elOnOff(anak(rantai[i].rPr, 'b'))
      if (v !== null) return { nilai: v, nama: rantai[i].nama }
    }
    return null
  }
  const p = dariRantai(rantaiP)
  const r = dariRantai(rantaiR)
  if (p && r) {
    return { nilai: p.nilai !== r.nilai, asal: `style "${p.nama}" XOR style karakter "${r.nama}"` }
  }
  if (r) return { nilai: r.nilai, asal: `style karakter "${r.nama}"` }
  if (p) return { nilai: p.nilai, asal: `style "${p.nama}"` }

  const def = elOnOff(anak(koleksi.defaultRPr, 'b'))
  if (def !== null) return { nilai: def, asal: 'docDefaults' }
  return { nilai: false, asal: 'bawaan Word (tidak tebal)' }
}
