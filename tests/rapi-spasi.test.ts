// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { parseXml, W } from '../src/docx/xml'
import { rapikan } from '../src/rapi'
import { sidikJari } from '../src/rapi/sidik'
import { URUTAN_PPR } from '../src/rapi/urutan'
import { aturanUmsIf2020 } from '../src/rules'
import { aturanVerified } from './fixtures/aturan-verified'
import { buatDocx, docDefaults, p, sectPr, style, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelSalahSpasi, stylesPedoman } from './fixtures/sampel'

const semua = aturanVerified()

async function rapi(o: OpsiDocx, rules = semua) {
  const data = await buatDocx(o)
  const h = await rapikan(data, rules)
  if (!h.ok) throw new Error(h.pesan)
  const xml = await (await JSZip.loadAsync(h.data)).file('word/document.xml')!.async('string')
  return { data, h, xml, doc: parseXml(xml, 'd') }
}

const dok = (body: string, styles = stylesPedoman()): OpsiDocx => ({ styles, body: p('BAB I', { style: 'Heading1' }) + body + sectPr() })
const anakNama = (el: Element) => Array.from(el.children).map((c) => c.localName)

describe('rapikan: spasi baris', () => {
  it('fixture salah spasi: isi dan pustaka dibetulkan, abstrak tidak; pemeriksaan ulang 0 salah spasi', async () => {
    const { h } = await rapi(sampelSalahSpasi())
    const spasi = h.perubahan.filter((x) => x.aturanId.startsWith('spasi.'))
    expect(spasi.map((x) => x.aturanId).sort()).toEqual(['spasi.daftar_pustaka', 'spasi.isi', 'spasi.isi', 'spasi.isi'])
    expect(spasi.find((x) => x.aturanId === 'spasi.isi')).toMatchObject({ dari: '1,5', ke: '1,15' })
    expect(h.perubahan.some((x) => x.aturanId === 'spasi.abstrak')).toBe(false)
    const temuan = await periksaDokumen(await bukaDocx(h.data), aturanUmsIf2020, { kelompok: false })
    expect(temuan.filter((t) => t.aturanId.startsWith('spasi.') && t.status === 'salah')).toEqual([])
    expect(temuan.filter((t) => t.aturanId === 'spasi.abstrak' && t.lokasi !== 'Seluruh dokumen').map((t) => t.ditemukan)).toEqual(['1'])
  })

  it('spasi tepat menjadi kelipatan; before dan after tidak diubah', async () => {
    const { doc } = await rapi(dok(p(ISI, { pPr: '<w:spacing w:before="120" w:after="240" w:line="280" w:lineRule="exact"/>' })))
    const s = doc.getElementsByTagNameNS(W, 'spacing')[0]
    expect(s.getAttributeNS(W, 'line')).toBe('276')
    expect(s.getAttributeNS(W, 'lineRule')).toBe('auto')
    expect(s.getAttributeNS(W, 'before')).toBe('120')
    expect(s.getAttributeNS(W, 'after')).toBe('240')
  })

  it('w:spacing baru disisipkan sesuai urutan skema (sesudah tabs, sebelum ind dan jc)', async () => {
    const styles = stylesPedoman() + style({ id: 'Longgar', basedOn: 'Normal', pPr: '<w:spacing w:line="360" w:lineRule="auto"/>' })
    const pPr = '<w:keepNext/><w:tabs><w:tab w:val="left" w:pos="720"/></w:tabs><w:ind w:firstLine="567"/><w:jc w:val="both"/>'
    const { doc } = await rapi(dok(p(ISI, { style: 'Longgar', pPr }), styles))
    const el = doc.getElementsByTagNameNS(W, 'pPr')[1]
    expect(anakNama(el)).toEqual(['pStyle', 'keepNext', 'tabs', 'spacing', 'ind', 'jc'])
    const idx = anakNama(el).map((n) => URUTAN_PPR.indexOf(n))
    expect(idx).toEqual([...idx].sort((a, b) => a - b))
  })

  it('paragraf tanpa pPr mendapat pPr sebagai anak pertama', async () => {
    const styles = stylesPedoman().replace('<w:style w:type="paragraph" w:styleId="Normal" w:default="1"><w:name w:val="Normal"/>', '<w:style w:type="paragraph" w:styleId="Normal" w:default="1"><w:name w:val="Normal"/><w:pPr><w:spacing w:line="480" w:lineRule="auto"/></w:pPr>')
    const { doc } = await rapi(dok(p(ISI), styles))
    const para = doc.getElementsByTagNameNS(W, 'p')[1]
    expect(para.firstElementChild!.localName).toBe('pPr')
    expect(para.getElementsByTagNameNS(W, 'spacing')[0].getAttributeNS(W, 'line')).toBe('276')
  })

  it('spasi yang tidak tercantum tidak diisi, tetapi dilaporkan', async () => {
    const styles = docDefaults('<w:rFonts w:ascii="Times New Roman"/><w:sz w:val="20"/>') + style({ id: 'N', default: true }) + style({ id: 'Heading1', nama: 'heading 1', rPr: '<w:b/><w:sz w:val="24"/>' })
    const { h } = await rapi(dok(p(ISI), styles))
    expect(h.perubahan).toEqual([])
    expect(h.dilewati.some((x) => x.aturanId === 'spasi.isi')).toBe(true)
  })

  it('judul, caption, dan tabel tidak diubah spasinya', async () => {
    const lebar = '<w:spacing w:line="480" w:lineRule="auto"/>'
    const tbl = `<w:tbl><w:tr><w:tc>${p('Sel', { pPr: lebar })}</w:tc></w:tr></w:tbl>`
    const { h } = await rapi(dok(p('Tabel 1.1 Uji', { style: 'Caption', pPr: lebar }) + tbl))
    expect(h.perubahan.filter((x) => x.aturanId.startsWith('spasi.'))).toEqual([])
  })

  it('hanya aturan spasi yang verified diterapkan', async () => {
    const { h } = await rapi(sampelSalahSpasi(), aturanVerified(['spasi.daftar_pustaka']))
    expect(h.perubahan.map((x) => x.aturanId)).toEqual(['spasi.daftar_pustaka'])
  })

  it('teks dan struktur tidak berubah; merapikan dua kali sama dengan sekali', async () => {
    const { data, h, xml } = await rapi(sampelSalahSpasi())
    expect(await sidikJari(await JSZip.loadAsync(h.data))).toEqual(await sidikJari(await JSZip.loadAsync(data)))
    const kedua = await rapikan(h.data, semua)
    if (!kedua.ok) throw new Error(kedua.pesan)
    expect(kedua.perubahan).toEqual([])
    expect(await (await JSZip.loadAsync(kedua.data)).file('word/document.xml')!.async('string')).toBe(xml)
  })
})
