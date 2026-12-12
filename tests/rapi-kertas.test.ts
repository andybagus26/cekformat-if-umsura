// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { rapikan } from '../src/rapi'
import { sidikJari } from '../src/rapi/sidik'
import { aturanUmsIf2020 } from '../src/rules'
import { aturanVerified } from './fixtures/aturan-verified'
import { buatDocx, cm, p, sectPr, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelBenar, sampelSalahKertasMargin, stylesPedoman } from './fixtures/sampel'

const semua = aturanVerified()
const KM = /^(kertas\.ukuran|margin\.(atas|kiri|kanan|bawah))$/

async function rapi(o: OpsiDocx, rules = semua) {
  const data = await buatDocx(o)
  const h = await rapikan(data, rules)
  if (!h.ok) throw new Error(h.pesan)
  return { data, h }
}

async function docXml(data: Uint8Array) {
  return (await JSZip.loadAsync(data)).file('word/document.xml')!.async('string')
}

/** Dokumen diawali BAB I (tanpa sampul) dengan satu section. */
const satuSection = (o: Parameters<typeof sectPr>[0]): OpsiDocx => ({ styles: stylesPedoman(), body: p('BAB I', { style: 'Heading1' }) + p(ISI) + sectPr(o) })

describe('rapikan: kertas dan margin', () => {
  it('membetulkan A4 dan margin di section 2, lalu pemeriksaan ulang 0 salah', async () => {
    const { h } = await rapi(sampelSalahKertasMargin())
    expect(h.perubahan.map((x) => x.aturanId).sort()).toEqual(['kertas.ukuran', 'margin.atas', 'margin.kiri'])
    expect(h.perubahan.find((x) => x.aturanId === 'kertas.ukuran')).toMatchObject({ dari: '21 cm × 29,7 cm', ke: 'A5 (14,8 cm × 21 cm)' })
    const temuan = await periksaDokumen(await bukaDocx(h.data), aturanUmsIf2020)
    expect(temuan.filter((t) => KM.test(t.aturanId) && t.status === 'salah')).toEqual([])
  })

  it('menulis nilai twips presisi: A5 = 8391 × 11906, margin 2,5 cm = 1417', async () => {
    const { h } = await rapi(satuSection({ lebar: 11906, tinggi: 16838, kiri: cm(3) }))
    const xml = await docXml(h.data)
    expect(xml).toContain('w:w="8391" w:h="11906"')
    expect(xml).toContain('w:left="1417"')
  })

  it('menghapus kode jenis kertas printer saat ukuran diganti', async () => {
    const o = satuSection({ lebar: 11906, tinggi: 16838 })
    o.body = o.body.replace('<w:pgSz ', '<w:pgSz w:code="9" ')
    const { h } = await rapi(o)
    expect(await docXml(h.data)).not.toContain('w:code')
  })

  it('teks, struktur, dan bagian ZIP lain tidak berubah', async () => {
    const { data, h } = await rapi(sampelSalahKertasMargin())
    const [a, b] = [await JSZip.loadAsync(data), await JSZip.loadAsync(h.data)]
    expect(await sidikJari(b)).toEqual(await sidikJari(a))
    for (const path of Object.keys(a.files).filter((x) => x !== 'word/document.xml')) {
      expect(await b.file(path)!.async('uint8array')).toEqual(await a.file(path)!.async('uint8array'))
    }
  })

  it('merapikan dua kali menghasilkan XML yang sama dengan sekali', async () => {
    const { h } = await rapi(sampelSalahKertasMargin())
    const kedua = await rapikan(h.data, semua)
    if (!kedua.ok) throw new Error(kedua.pesan)
    expect(kedua.perubahan).toEqual([])
    expect(await docXml(kedua.data)).toBe(await docXml(h.data))
  })

  it('dokumen yang sudah benar tidak diubah sama sekali', async () => {
    const { data, h } = await rapi(sampelBenar())
    expect(h.perubahan).toEqual([])
    expect(await docXml(h.data)).toBe(await docXml(data))
  })

  it('margin dalam toleransi tidak diubah', async () => {
    const { h } = await rapi(satuSection({ kiri: cm(2.55) }))
    expect(h.perubahan).toEqual([])
  })

  it('section landscape dilewati', async () => {
    const o = satuSection({ lebar: 16838, tinggi: 11906, kiri: cm(3) })
    o.body = o.body.replace('<w:pgSz ', '<w:pgSz w:orient="landscape" ')
    const { h } = await rapi(o)
    expect(h.perubahan).toEqual([])
    expect(h.dilewati[0].alasan).toMatch(/landscape/)
  })

  it('margin kiri pada section ber-gutter dilewati, sisi lain tetap dibetulkan', async () => {
    const o = satuSection({ kiri: cm(3), kanan: cm(3) })
    o.body = o.body.replace('w:gutter="0"', `w:gutter="${cm(1)}"`)
    const { h } = await rapi(o)
    expect(h.perubahan.map((x) => x.aturanId)).toEqual(['margin.kanan'])
    expect(h.dilewati.some((x) => x.aturanId === 'margin.kiri' && /gutter/.test(x.alasan))).toBe(true)
  })

  it('section yang memuat sampul (style Title) dilewati', async () => {
    const o = sampelSalahKertasMargin()
    // Rusak juga section 1 (berisi sampul): harus tetap tidak diubah.
    o.body = o.body.replace('w:w="8391"', 'w:w="11906"')
    const { h } = await rapi(o)
    expect(h.perubahan.every((x) => x.lokasi.startsWith('Section 2'))).toBe(true)
    expect(h.dilewati.some((x) => x.aturanId === 'margin.sampul' && x.lokasi.startsWith('Section 1'))).toBe(true)
  })

  it('tanpa style Title, section 1 dianggap mungkin sampul kecuali diawali BAB', async () => {
    const tanpaJudul: OpsiDocx = { styles: stylesPedoman(), body: p('SKRIPSI') + p(ISI) + sectPr({ kiri: cm(3) }) }
    expect((await rapi(tanpaJudul)).h.perubahan).toEqual([])
    expect((await rapi(satuSection({ kiri: cm(3) }))).h.perubahan).toHaveLength(1)
  })

  it('margin yang tidak tercantum tidak diisi, tetapi dilaporkan', async () => {
    const { h } = await rapi(satuSection({ tanpa: ['left'] }))
    expect(h.perubahan).toEqual([])
    expect(h.dilewati.find((x) => x.aturanId === 'margin.kiri')!.alasan).toMatch(/tidak tercantum/)
  })

  it('hanya aturan verified yang diterapkan', async () => {
    const { h } = await rapi(satuSection({ lebar: 11906, tinggi: 16838, kiri: cm(3), atas: cm(3) }), aturanVerified(['margin.kiri']))
    expect(h.perubahan.map((x) => x.aturanId)).toEqual(['margin.kiri'])
  })

  it('tanpa aturan verified, rapikan ditolak', async () => {
    const h = await rapikan(await buatDocx(satuSection({ kiri: cm(3) })), aturanUmsIf2020)
    expect(h).toMatchObject({ ok: false })
  })
})

describe('rapikan: tracked changes', () => {
  for (const [nama, xml] of [
    ['w:ins', '<w:p><w:ins w:id="1" w:author="Penguji"><w:r><w:t>baru</w:t></w:r></w:ins></w:p>'],
    ['w:del', '<w:p><w:del w:id="1" w:author="Penguji"><w:r><w:delText>lama</w:delText></w:r></w:del></w:p>'],
    ['w:moveFrom', '<w:p><w:moveFrom w:id="1" w:author="Penguji"><w:r><w:t>pindah</w:t></w:r></w:moveFrom></w:p>'],
    ['w:moveTo', '<w:p><w:moveTo w:id="1" w:author="Penguji"><w:r><w:t>pindah</w:t></w:r></w:moveTo></w:p>'],
    ['w:rPrChange', '<w:p><w:r><w:rPr><w:b/><w:rPrChange w:id="1" w:author="Penguji"><w:rPr/></w:rPrChange></w:rPr><w:t>tebal</w:t></w:r></w:p>'],
  ]) {
    it(`menolak dokumen dengan ${nama}`, async () => {
      const h = await rapikan(await buatDocx({ styles: stylesPedoman(), body: xml + sectPr({ kiri: cm(3) }) }), semua)
      expect(h.ok).toBe(false)
      if (!h.ok) expect(h.pesan).toMatch(/Accept All/)
    })
  }

  it('menolak tracked changes di footer juga', async () => {
    const o: OpsiDocx = {
      footers: { F: '<w:p><w:ins w:id="1" w:author="Penguji"><w:r><w:t>x</w:t></w:r></w:ins></w:p>' },
      body: p(ISI) + sectPr({ footerRef: 'F' }),
    }
    expect((await rapikan(await buatDocx(o), semua)).ok).toBe(false)
  })
})
