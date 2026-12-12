// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { parseXml, W } from '../src/docx/xml'
import { rapikan } from '../src/rapi'
import { sidikJari } from '../src/rapi/sidik'
import { URUTAN_PPR, URUTAN_RPR } from '../src/rapi/urutan'
import { aturanUmsIf2020 } from '../src/rules'
import { aturanVerified } from './fixtures/aturan-verified'
import { buatDocx, docDefaults, p, sectPr, style, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelSalahFontUkuran, stylesPedoman } from './fixtures/sampel'

const semua = aturanVerified()

async function rapi(o: OpsiDocx, rules = semua) {
  const data = await buatDocx(o)
  const h = await rapikan(data, rules)
  if (!h.ok) throw new Error(h.pesan)
  const xml = await (await JSZip.loadAsync(h.data)).file('word/document.xml')!.async('string')
  return { data, h, xml, doc: parseXml(xml, 'd') }
}

const dok = (body: string, styles = stylesPedoman()): OpsiDocx => ({ styles, body: body + sectPr() })

const anakNama = (el: Element) => Array.from(el.children).map((c) => c.localName)
const terurut = (nama: string[], urutan: string[]) => nama.every((n, i) => i === 0 || urutan.indexOf(n) > urutan.indexOf(nama[i - 1]))

describe('rapikan: ukuran huruf dan tebal', () => {
  it('fixture salah ukuran: judul bab, caption, pustaka dibetulkan; pemeriksaan ulang 0 salah ukuran', async () => {
    const { h } = await rapi(sampelSalahFontUkuran())
    const ukuran = h.perubahan.filter((x) => x.aturanId.startsWith('ukuran.'))
    expect(ukuran.map((x) => x.aturanId).sort()).toEqual([
      'ukuran.caption',
      'ukuran.caption',
      'ukuran.daftar_pustaka',
      'ukuran.judul_bab',
      'ukuran.judul_bab',
    ])
    expect(ukuran.find((x) => x.aturanId === 'ukuran.judul_bab')).toMatchObject({ dari: '14 pt, tebal', ke: '12 pt, tebal' })
    const temuan = await periksaDokumen(await bukaDocx(h.data), aturanUmsIf2020, { kelompok: false })
    expect(temuan.filter((t) => t.aturanId.startsWith('ukuran.') && t.status === 'salah')).toEqual([])
  })

  it('judul bab tidak tebal (w:b w:val="0") menjadi tebal', async () => {
    const run = '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b w:val="0"/></w:rPr><w:t>BAB II</w:t></w:r></w:p>'
    const { h, doc } = await rapi(dok(run))
    expect(h.perubahan[0]).toMatchObject({ aturanId: 'ukuran.judul_bab', dari: '12 pt, tidak tebal', ke: '12 pt, tebal' })
    const r = doc.getElementsByTagNameNS(W, 'r')[0]
    const b = r.getElementsByTagNameNS(W, 'b')[0]
    expect(b.hasAttributeNS(W, 'val')).toBe(false)
    expect(r.getElementsByTagNameNS(W, 'bCs')).toHaveLength(1)
  })

  it('isi 11 pt menjadi 10 pt lewat w:sz dan w:szCs, sesuai urutan skema', async () => {
    const run = `<w:p><w:r><w:rPr><w:b/><w:sz w:val="22"/><w:lang w:val="id-ID"/></w:rPr><w:t>${ISI}</w:t></w:r></w:p>`
    const { doc } = await rapi(dok(run))
    const rPr = doc.getElementsByTagNameNS(W, 'r')[0].getElementsByTagNameNS(W, 'rPr')[0]
    expect(anakNama(rPr)).toEqual(['b', 'sz', 'szCs', 'lang'])
    expect(rPr.getElementsByTagNameNS(W, 'sz')[0].getAttributeNS(W, 'val')).toBe('20')
    expect(rPr.getElementsByTagNameNS(W, 'szCs')[0].getAttributeNS(W, 'val')).toBe('20')
  })

  it('tanda paragraf diselaraskan, rPr disisipkan sebelum sectPr di pPr', async () => {
    const styles = stylesPedoman()
    const body = p(ISI, { rPr: '<w:sz w:val="24"/>', pPr: '<w:jc w:val="both"/>', sectPr: sectPr() })
    const { doc } = await rapi({ styles, body: body + sectPr() })
    const pPr = doc.getElementsByTagNameNS(W, 'pPr')[0]
    expect(anakNama(pPr)).toEqual(['jc', 'rPr', 'sectPr'])
    expect(terurut(anakNama(pPr), URUTAN_PPR)).toBe(true)
    const tanda = pPr.getElementsByTagNameNS(W, 'rPr')[0]
    expect(terurut(anakNama(tanda), URUTAN_RPR)).toBe(true)
    expect(tanda.getElementsByTagNameNS(W, 'sz')[0].getAttributeNS(W, 'val')).toBe('20')
  })

  it('jenis di luar cakupan tidak diubah: tidak pasti, judul bagian awal, subjudul, tabel', async () => {
    const besar = '<w:sz w:val="32"/>'
    const tbl = `<w:tbl><w:tr><w:tc>${p('Sel', { rPr: besar })}</w:tc></w:tr></w:tbl>`
    const body =
      p('Surabaya, 2026', { rPr: besar }) +
      p('KATA PENGANTAR', { style: 'Heading1', rPr: besar }) +
      p('2.1 Landasan Teori', { style: 'Heading2', rPr: besar }) +
      tbl
    const { h } = await rapi(dok(body))
    expect(h.perubahan.filter((x) => x.aturanId.startsWith('ukuran.'))).toEqual([])
  })

  it('ukuran yang tidak tercantum tidak diisi, tetapi dilaporkan', async () => {
    const styles = docDefaults('<w:rFonts w:ascii="Times New Roman"/>') + style({ id: 'N', default: true })
    const { h } = await rapi(dok(p(ISI), styles))
    expect(h.perubahan).toEqual([])
    expect(h.dilewati.some((x) => x.aturanId === 'ukuran.isi' && /tidak punya ukuran/.test(x.alasan))).toBe(true)
  })

  it('judul sampul 16 pt menjadi 14 pt tebal', async () => {
    const { h } = await rapi(dok(p('JUDUL SKRIPSI KARANGAN', { style: 'Title', rPr: '<w:sz w:val="32"/>' }) + p(ISI)))
    expect(h.perubahan.find((x) => x.aturanId === 'ukuran.judul_sampul')).toMatchObject({ dari: '16 pt, tebal', ke: '14 pt, tebal' })
  })

  it('hanya aturan ukuran yang verified diterapkan', async () => {
    const { h } = await rapi(sampelSalahFontUkuran(), aturanVerified(['ukuran.caption']))
    expect([...new Set(h.perubahan.map((x) => x.aturanId))]).toEqual(['ukuran.caption'])
  })

  it('teks dan struktur tidak berubah; merapikan dua kali sama dengan sekali', async () => {
    const { data, h, xml } = await rapi(sampelSalahFontUkuran())
    expect(await sidikJari(await JSZip.loadAsync(h.data))).toEqual(await sidikJari(await JSZip.loadAsync(data)))
    const kedua = await rapikan(h.data, semua)
    if (!kedua.ok) throw new Error(kedua.pesan)
    expect(kedua.perubahan).toEqual([])
    expect(await (await JSZip.loadAsync(kedua.data)).file('word/document.xml')!.async('string')).toBe(xml)
  })
})
