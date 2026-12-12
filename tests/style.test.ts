// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { bukaDocx } from '../src/docx/baca'
import { resolveParagraf } from '../src/docx/style'
import { W } from '../src/docx/xml'
import { buatDocx, docDefaults, p, sectPr, style, tema, type OpsiDocx } from './fixtures/builder'

const TNR = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/>'

/** Buka dokumen dan kembalikan format semua paragraf tingkat body. */
async function paragraf(o: Omit<OpsiDocx, 'body'> & { body: string }) {
  const dok = await bukaDocx(await buatDocx({ ...o, body: o.body + sectPr() }))
  return Array.from(dok.document.getElementsByTagNameNS(W, 'p')).map((el) => resolveParagraf(el, dok.styles))
}

describe('tingkat 1: docDefaults', () => {
  it('font, ukuran, dan spasi diambil dari docDefaults', async () => {
    const [f] = await paragraf({
      styles: docDefaults(`${TNR}<w:sz w:val="20"/>`, '<w:spacing w:line="276" w:lineRule="auto"/>'),
      body: p('Isi'),
    })
    expect(f.runs[0].font).toEqual({ nilai: 'Times New Roman', asal: 'docDefaults' })
    expect(f.runs[0].ukuran).toEqual({ nilai: 20, asal: 'docDefaults' })
    expect(f.spasi).toEqual({ nilai: { line: 276, aturan: 'auto' }, asal: 'docDefaults' })
  })

  it('tanpa styles.xml semua nilai null (tidak ditebak)', async () => {
    const [f] = await paragraf({ body: p('Isi') })
    expect(f.runs[0].font).toBeNull()
    expect(f.runs[0].ukuran).toBeNull()
    expect(f.spasi).toBeNull()
    expect(f.runs[0].tebal.nilai).toBe(false)
  })
})

describe('tingkat 2: style dan basedOn', () => {
  const styles =
    docDefaults(`${TNR}<w:sz w:val="20"/>`, '<w:spacing w:line="240" w:lineRule="auto"/>') +
    style({ id: 'Normal', default: true, pPr: '<w:spacing w:line="276"/>' }) +
    style({ id: 'Heading1', nama: 'heading 1', basedOn: 'Normal', rPr: '<w:b/><w:sz w:val="24"/>' }) +
    style({ id: 'JudulBab', nama: 'Judul Bab', basedOn: 'Heading1', pPr: '<w:jc w:val="center"/>' })

  it('paragraf tanpa pStyle memakai style default (Normal)', async () => {
    const [f] = await paragraf({ styles, body: p('Isi') })
    expect(f.styleNama).toBe('Normal')
    expect(f.spasi).toEqual({ nilai: { line: 276, aturan: 'auto' }, asal: 'style "Normal"' })
    expect(f.runs[0].ukuran!.asal).toBe('docDefaults')
  })

  it('style mengalahkan docDefaults', async () => {
    const [f] = await paragraf({ styles, body: p('BAB I', { style: 'Heading1' }) })
    expect(f.runs[0].ukuran).toEqual({ nilai: 24, asal: 'style "heading 1"' })
    expect(f.runs[0].tebal).toEqual({ nilai: true, asal: 'style "heading 1"' })
  })

  it('rantai basedOn diwariskan sampai ke anak', async () => {
    const [f] = await paragraf({ styles, body: p('BAB I', { style: 'JudulBab' }) })
    expect(f.rantaiStyle).toEqual(['Normal', 'heading 1', 'Judul Bab'])
    expect(f.runs[0].ukuran!.nilai).toBe(24)
    expect(f.runs[0].tebal.nilai).toBe(true)
    expect(f.perataan).toEqual({ nilai: 'center', asal: 'style "Judul Bab"' })
    expect(f.spasi!.asal).toBe('style "Normal"')
  })

  it('basedOn yang berputar tidak membuat macet', async () => {
    const putar =
      style({ id: 'A', basedOn: 'B', rPr: '<w:sz w:val="22"/>' }) + style({ id: 'B', basedOn: 'A' })
    const [f] = await paragraf({ styles: putar, body: p('Isi', { style: 'A' }) })
    expect(f.runs[0].ukuran!.nilai).toBe(22)
  })

  it('style yang tidak ada di styles.xml diabaikan', async () => {
    const [f] = await paragraf({ styles, body: p('Isi', { style: 'TidakAda' }) })
    expect(f.styleNama).toBeNull()
    expect(f.runs[0].ukuran!.asal).toBe('docDefaults')
  })
})

describe('tingkat 3: format paragraf langsung', () => {
  it('pPr paragraf mengalahkan style, atribut spasi digabung satu per satu', async () => {
    const styles =
      docDefaults('', '<w:spacing w:line="240" w:lineRule="exact" w:after="200"/>') +
      style({ id: 'Normal', default: true, pPr: '<w:spacing w:line="276" w:lineRule="auto"/>' })
    const [f] = await paragraf({ styles, body: p('Isi', { pPr: '<w:spacing w:line="360"/>' }) })
    expect(f.spasi).toEqual({ nilai: { line: 360, aturan: 'auto' }, asal: 'format paragraf langsung' })
    expect(f.sesudah).toEqual({ nilai: 200, asal: 'docDefaults' })
  })

  it('indentasi hanging dibaca sebagai negatif', async () => {
    const [f] = await paragraf({ styles: '', body: p('Pustaka', { pPr: '<w:ind w:left="567" w:hanging="567"/>' }) })
    expect(f.indentasiPertama!.nilai).toBe(-567)
  })
})

describe('tingkat 4: style karakter dan format run', () => {
  const styles =
    docDefaults(`${TNR}<w:sz w:val="20"/>`) +
    style({ id: 'Normal', default: true }) +
    style({ id: 'Tebal', jenis: 'character', rPr: '<w:b/><w:sz w:val="22"/>' }) +
    style({ id: 'Judul', basedOn: 'Normal', rPr: '<w:b/>' })

  it('style karakter mengalahkan style paragraf', async () => {
    const [f] = await paragraf({ styles, body: p('kata', { rPr: '<w:rStyle w:val="Tebal"/>' }) })
    expect(f.runs[0].ukuran).toEqual({ nilai: 22, asal: 'style karakter "Tebal"' })
  })

  it('format run langsung mengalahkan semuanya', async () => {
    const [f] = await paragraf({
      styles,
      body: p('kata', { rPr: '<w:rStyle w:val="Tebal"/><w:rFonts w:ascii="Arial"/><w:sz w:val="24"/>' }),
    })
    expect(f.runs[0].ukuran).toEqual({ nilai: 24, asal: 'format run langsung' })
    expect(f.runs[0].font).toEqual({ nilai: 'Arial', asal: 'format run langsung' })
  })

  it('rFonts diwarisi per atribut: hAnsi di run tidak menimpa ascii dari style', async () => {
    const [f] = await paragraf({ styles, body: p('kata', { rPr: '<w:rFonts w:hAnsi="Arial"/>' }) })
    expect(f.runs[0].font).toEqual({ nilai: 'Times New Roman', asal: 'docDefaults' })
  })

  it('tebal: style paragraf XOR style karakter', async () => {
    const [f] = await paragraf({ styles, body: p('kata', { style: 'Judul', rPr: '<w:rStyle w:val="Tebal"/>' }) })
    expect(f.runs[0].tebal.nilai).toBe(false)
    expect(f.runs[0].tebal.asal).toContain('XOR')
  })

  it('tebal di run bersifat mutlak, termasuk w:b w:val="0"', async () => {
    const [a, b] = await paragraf({
      styles,
      body:
        p('kata', { style: 'Judul', rPr: '<w:rStyle w:val="Tebal"/><w:b/>' }) +
        p('kata', { style: 'Judul', rPr: '<w:b w:val="0"/>' }),
    })
    expect(a.runs[0].tebal).toEqual({ nilai: true, asal: 'format run langsung' })
    expect(b.runs[0].tebal).toEqual({ nilai: false, asal: 'format run langsung' })
  })

  it('run terhapus (track changes) diabaikan, run dalam hyperlink ikut', async () => {
    const body =
      '<w:p><w:r><w:t>A</w:t></w:r><w:del><w:r><w:delText>X</w:delText></w:r></w:del>' +
      '<w:hyperlink><w:r><w:t>B</w:t></w:r></w:hyperlink></w:p>'
    const [f] = await paragraf({ styles, body })
    expect(f.teks).toBe('AB')
  })
})

describe('tingkat 5: font tema', () => {
  const t = tema('Calibri Light', 'Calibri')

  it('asciiTheme minorHAnsi diterjemahkan lewat theme1.xml', async () => {
    const [f] = await paragraf({
      theme: t,
      styles: docDefaults('<w:rFonts w:asciiTheme="minorHAnsi" w:hAnsiTheme="minorHAnsi"/>'),
      body: p('Isi'),
    })
    expect(f.runs[0].font).toEqual({ nilai: 'Calibri', asal: 'docDefaults → font tema minorHAnsi' })
  })

  it('font tema major untuk judul', async () => {
    const [f] = await paragraf({
      theme: t,
      styles: style({ id: 'H', rPr: '<w:rFonts w:asciiTheme="majorHAnsi"/>' }),
      body: p('BAB I', { style: 'H' }),
    })
    expect(f.runs[0].font!.nilai).toBe('Calibri Light')
  })

  it('di lapisan yang sama, atribut tema mengalahkan nama font', async () => {
    const [f] = await paragraf({
      theme: t,
      styles: docDefaults('<w:rFonts w:ascii="Times New Roman" w:asciiTheme="minorHAnsi"/>'),
      body: p('Isi'),
    })
    expect(f.runs[0].font!.nilai).toBe('Calibri')
  })

  it('nama font di lapisan lebih kuat mengalahkan tema di lapisan bawah', async () => {
    const [f] = await paragraf({
      theme: t,
      styles: docDefaults('<w:rFonts w:asciiTheme="minorHAnsi"/>') + style({ id: 'N', default: true, rPr: TNR }),
      body: p('Isi'),
    })
    expect(f.runs[0].font).toEqual({ nilai: 'Times New Roman', asal: 'style "N"' })
  })

  it('font tema tanpa theme1.xml menjadi null', async () => {
    const [f] = await paragraf({ styles: docDefaults('<w:rFonts w:asciiTheme="minorHAnsi"/>'), body: p('Isi') })
    expect(f.runs[0].font).toBeNull()
  })
})

describe('konteks paragraf', () => {
  it('paragraf di dalam tabel ditandai', async () => {
    const fs = await paragraf({ styles: '', body: `<w:tbl><w:tr><w:tc>${p('Sel')}</w:tc></w:tr></w:tbl>` + p('Luar') })
    expect(fs.map((f) => f.dalamTabel)).toEqual([true, false])
  })
})
