// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { parseXml, W } from '../src/docx/xml'
import { rapikan } from '../src/rapi'
import { sidikJari } from '../src/rapi/sidik'
import { URUTAN_RPR } from '../src/rapi/urutan'
import { aturanUmsIf2020 } from '../src/rules'
import { aturanVerified } from './fixtures/aturan-verified'
import { buatDocx, docDefaults, p, sectPr, style, tema, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelSalahFontUkuran, stylesPedoman } from './fixtures/sampel'

const semua = aturanVerified()

async function rapi(o: OpsiDocx, rules = semua) {
  const data = await buatDocx(o)
  const h = await rapikan(data, rules)
  if (!h.ok) throw new Error(h.pesan)
  const zip = await JSZip.loadAsync(h.data)
  const xml = await zip.file('word/document.xml')!.async('string')
  return { data, h, zip, xml, doc: parseXml(xml, 'd') }
}

/** Dokumen diawali BAB I supaya section 1 tidak dianggap sampul. */
const dok = (body: string, styles = stylesPedoman(), theme?: string): OpsiDocx => ({ styles, theme, body: p('BAB I', { style: 'Heading1' }) + body + sectPr() })

/** Nama lokal anak w:rPr berurutan. */
const anakRPr = (run: Element) => Array.from(run.getElementsByTagNameNS(W, 'rPr')[0].children).map((c) => c.localName)

const urutanBenar = (nama: string[]) => {
  const idx = nama.map((n) => URUTAN_RPR.indexOf(n))
  return idx.every((v, i) => v >= 0 && (i === 0 || v > idx[i - 1]))
}

describe('rapikan: nama font', () => {
  it('fixture salah font: Arial dibetulkan, Courier dilewati, pemeriksaan ulang 0 salah font', async () => {
    const { h } = await rapi(sampelSalahFontUkuran())
    const font = h.perubahan.filter((x) => x.aturanId === 'font.nama')
    expect(font).toHaveLength(1)
    expect(font[0]).toMatchObject({ dari: 'Arial', ke: 'Times New Roman' })
    expect(h.dilewati.some((x) => x.aturanId === 'font.nama' && /monospace/.test(x.alasan))).toBe(true)
    const temuan = await periksaDokumen(await bukaDocx(h.data), aturanUmsIf2020, { kelompok: false })
    expect(temuan.filter((t) => t.aturanId === 'font.nama' && t.status === 'salah')).toEqual([])
  })

  it('font dari style Normal dibetulkan lewat format langsung; styles.xml tidak diubah', async () => {
    const styles = stylesPedoman() + style({ id: 'Normal2', nama: 'Isi Calibri', basedOn: 'Normal', rPr: '<w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>' })
    const { data, h, zip } = await rapi(dok(p(ISI, { style: 'Normal2' }) + p(ISI, { style: 'Normal2' }), styles))
    expect(h.perubahan.filter((x) => x.aturanId === 'font.nama')).toHaveLength(2)
    const asli = await JSZip.loadAsync(data)
    expect(await zip.file('word/styles.xml')!.async('string')).toBe(await asli.file('word/styles.xml')!.async('string'))
  })

  it('font tema diganti nama font, atribut tema dihapus, w:hint dipertahankan', async () => {
    const styles = docDefaults('<w:rFonts w:asciiTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi"/><w:sz w:val="20"/>') + style({ id: 'Heading1', nama: 'heading 1' })
    const run = `<w:p><w:r><w:rPr><w:rFonts w:hint="eastAsia" w:asciiTheme="minorHAnsi" w:cstheme="minorBidi"/></w:rPr><w:t>${ISI}</w:t></w:r></w:p>`
    const { doc } = await rapi(dok(run, styles, tema('Calibri Light', 'Calibri')))
    const rFonts = doc.getElementsByTagNameNS(W, 'rFonts')[1]
    expect(rFonts.getAttributeNS(W, 'ascii')).toBe('Times New Roman')
    expect(rFonts.getAttributeNS(W, 'eastAsia')).toBe('Times New Roman')
    expect(rFonts.getAttributeNS(W, 'hint')).toBe('eastAsia')
    expect(rFonts.hasAttributeNS(W, 'asciiTheme')).toBe(false)
    expect(rFonts.hasAttributeNS(W, 'cstheme')).toBe(false)
  })

  it('w:rFonts disisipkan sesuai urutan skema (sesudah rStyle, sebelum b dan sz)', async () => {
    const styles = stylesPedoman() + style({ id: 'Tegas', jenis: 'character', rPr: '<w:rFonts w:ascii="Arial"/>' })
    const run = `<w:p><w:r><w:rPr><w:rStyle w:val="Tegas"/><w:b/><w:sz w:val="20"/></w:rPr><w:t>${ISI}</w:t></w:r></w:p>`
    const { doc } = await rapi(dok(run, styles))
    const r = doc.getElementsByTagNameNS(W, 'r')[1]
    expect(anakRPr(r)).toEqual(['rStyle', 'rFonts', 'b', 'sz'])
    expect(urutanBenar(anakRPr(r))).toBe(true)
  })

  it('run tanpa rPr mendapat rPr sebagai anak pertama', async () => {
    const styles = stylesPedoman() + style({ id: 'Arial', nama: 'Arial', basedOn: 'Normal', rPr: '<w:rFonts w:ascii="Arial"/>' })
    const { doc } = await rapi(dok(p(ISI, { style: 'Arial' }), styles))
    const r = doc.getElementsByTagNameNS(W, 'r')[1]
    expect(r.firstElementChild!.localName).toBe('rPr')
    expect(r.children[1].localName).toBe('t')
  })

  it('simbol (w:sym) dan persamaan (m:oMath) tidak diubah', async () => {
    const styles = docDefaults('<w:rFonts w:ascii="Arial"/><w:sz w:val="20"/>') + style({ id: 'Heading1', nama: 'heading 1' })
    const sym = '<w:p><w:r><w:sym w:font="Symbol" w:char="F061"/></w:r></w:p>'
    const math =
      '<w:p><m:oMath xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><m:r><w:rPr><w:rFonts w:ascii="Cambria Math"/></w:rPr><m:t>x</m:t></m:r></m:oMath></w:p>'
    const { xml } = await rapi(dok(sym + math, styles))
    expect(xml).toContain('<w:r><w:sym w:font="Symbol" w:char="F061"/></w:r>')
    expect(xml).toContain('<w:rFonts w:ascii="Cambria Math"/>')
  })

  it('font yang tidak tercantum tidak diisi, tetapi dilaporkan', async () => {
    const styles = docDefaults('<w:sz w:val="20"/>') + style({ id: 'Heading1', nama: 'heading 1' })
    const { h } = await rapi(dok(p(ISI), styles))
    expect(h.perubahan.filter((x) => x.aturanId === 'font.nama')).toEqual([])
    expect(h.dilewati.some((x) => x.aturanId === 'font.nama' && /tidak tercantum/.test(x.alasan))).toBe(true)
  })

  it('isi tabel juga dibetulkan', async () => {
    const tbl = `<w:tbl><w:tr><w:tc>${p('Sel', { rPr: '<w:rFonts w:ascii="Arial"/>' })}</w:tc></w:tr></w:tbl>`
    const { h } = await rapi(dok(tbl))
    expect(h.perubahan.find((x) => x.aturanId === 'font.nama')!.lokasi).toContain('"Sel"')
  })

  it('teks dan struktur tidak berubah; merapikan dua kali sama dengan sekali', async () => {
    const { data, h, xml } = await rapi(sampelSalahFontUkuran())
    expect(await sidikJari(await JSZip.loadAsync(h.data))).toEqual(await sidikJari(await JSZip.loadAsync(data)))
    const kedua = await rapikan(h.data, semua)
    if (!kedua.ok) throw new Error(kedua.pesan)
    expect(kedua.perubahan.filter((x) => x.aturanId === 'font.nama')).toEqual([])
    expect(await (await JSZip.loadAsync(kedua.data)).file('word/document.xml')!.async('string')).toBe(xml)
  })

  it('font.nama belum verified: font tidak diubah', async () => {
    const { h } = await rapi(sampelSalahFontUkuran(), aturanVerified(['margin.kiri']))
    expect(h.perubahan).toEqual([])
  })
})
