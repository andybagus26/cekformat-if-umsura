// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { bukaDocx } from '../src/docx/baca'
import { bacaSection } from '../src/docx/section'
import { twips } from '../src/docx/xml'
import { buatDocx, cm, p, sectPr } from './fixtures/builder'
import { sampelBenar, sampelSalahKertasMargin } from './fixtures/sampel'

async function section(body: string) {
  const { document } = await bukaDocx(await buatDocx({ body }))
  return bacaSection(document)
}

describe('bukaDocx', () => {
  it('menolak file yang bukan ZIP', async () => {
    await expect(bukaDocx(new TextEncoder().encode('bukan docx'))).rejects.toThrow(/bukan .docx/)
  })

  it('menolak ZIP tanpa word/document.xml', async () => {
    const zip = new JSZip()
    zip.file('lain.txt', 'isi')
    const data = await zip.generateAsync({ type: 'uint8array' })
    await expect(bukaDocx(data)).rejects.toThrow(/word\/document.xml/)
  })

  it('menolak document.xml yang rusak', async () => {
    const zip = new JSZip()
    zip.file('word/document.xml', '<w:document><belum-ditutup>')
    const data = await zip.generateAsync({ type: 'uint8array' })
    await expect(bukaDocx(data)).rejects.toThrow(/rusak/)
  })
})

describe('bacaSection', () => {
  it('membaca kertas dan margin semua section dokumen benar', async () => {
    const { document } = await bukaDocx(await buatDocx(sampelBenar()))
    const s = bacaSection(document)
    expect(s).toHaveLength(2)
    for (const sec of s) {
      expect(sec.kertas).toEqual({ lebar: 8391, tinggi: 11906, orientasi: 'portrait' })
      expect(sec.margin).toMatchObject({ atas: cm(2.5), kiri: cm(2.5), kanan: cm(2), bawah: cm(2), footer: cm(1.25) })
    }
    expect(s[0].cuplikan.startsWith('RANCANG BANGUN APLIKASI SIPADI')).toBe(true)
    expect(s[1].cuplikan).toBe('BAB I')
  })

  it('membedakan section yang salah dari yang benar', async () => {
    const { document } = await bukaDocx(await buatDocx(sampelSalahKertasMargin()))
    const [s1, s2] = bacaSection(document)
    expect(s1.kertas.lebar).toBe(8391)
    expect(s2.kertas).toMatchObject({ lebar: 11906, tinggi: 16838 })
    expect(s2.margin.kiri).toBe(cm(3))
    expect(s2.margin.atas).toBe(cm(3))
  })

  it('margin yang tidak tercantum menjadi null, bukan ditebak', async () => {
    const [s] = await section(p('Isi') + sectPr({ tanpa: ['left', 'top'] }))
    expect(s.margin.kiri).toBeNull()
    expect(s.margin.atas).toBeNull()
    expect(s.margin.kanan).toBe(cm(2))
  })

  it('membaca orientasi landscape', async () => {
    const body = p('Isi') + sectPr().replace('<w:pgSz ', '<w:pgSz w:orient="landscape" ')
    const [s] = await section(body)
    expect(s.kertas.orientasi).toBe('landscape')
  })

  it('paragraf di dalam tabel ikut section yang sedang berjalan', async () => {
    const tabel = `<w:tbl><w:tr><w:tc>${p('Sel A')}</w:tc><w:tc>${p('Sel B')}</w:tc></w:tr></w:tbl>`
    const s = await section(p('Judul') + tabel + p('Akhir', { sectPr: sectPr() }) + p('Bab') + sectPr())
    expect(s).toHaveLength(2)
    expect(s[0].paragraf).toHaveLength(4)
    expect(s[1].paragraf).toHaveLength(1)
  })

  it('dokumen tanpa sectPr akhir tetap punya satu section dengan nilai null', async () => {
    const [s] = await section(p('Hanya isi'))
    expect(s.kertas.lebar).toBeNull()
    expect(s.margin.atas).toBeNull()
  })

  it('cuplikan dipotong dan section kosong diberi keterangan', async () => {
    const panjang = 'Kalimat karangan yang sangat panjang '.repeat(5)
    const s = await section(p('', { sectPr: sectPr() }) + p(panjang) + sectPr())
    expect(s[0].cuplikan).toBe('(section tanpa teks)')
    expect(s[1].cuplikan.length).toBeLessThanOrEqual(60)
    expect(s[1].cuplikan.endsWith('…')).toBe(true)
  })
})

describe('twips', () => {
  it('membaca angka biasa dan angka bersatuan', () => {
    expect(twips('1418')).toBe(1418)
    expect(twips('-200')).toBe(-200)
    expect(twips('1in')).toBe(1440)
    expect(twips('10pt')).toBe(200)
    expect(twips('2.54cm')).toBeCloseTo(1440)
  })

  it('nilai tidak dikenal menjadi null', () => {
    expect(twips(null)).toBeNull()
    expect(twips('lebar')).toBeNull()
  })
})
