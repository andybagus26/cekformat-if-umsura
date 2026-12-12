// @vitest-environment jsdom
import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { bukaDocx } from '../src/docx/baca'
import { parseXml, W } from '../src/docx/xml'
import { sidikJari, strukturXml, teksXml } from '../src/rapi/sidik'
import { serialisasi, simpanSalinan } from '../src/rapi/simpan'
import { aturanUmsIf2020 as rules } from '../src/rules'
import { buatDocx, gambar, p, sectPr, type OpsiDocx } from './fixtures/builder'
import { sampelSkripsi } from './fixtures/sampel'

const ROOT_MC =
  'xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" ' +
  'xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" mc:Ignorable="w14"'

const FOOTNOTES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:footnote w:id="1"><w:p><w:r><w:t>Catatan kaki karangan.</w:t></w:r></w:p></w:footnote></w:footnotes>'

/** Skripsi sampel ditambah namespace mc, footnote, header, dan elemen teks khusus. */
function sampelLengkap(): OpsiDocx {
  const dasar = sampelSkripsi()
  const khusus =
    '<w:p><w:pPr><w:tabs><w:tab w:val="center" w:pos="3000"/></w:tabs></w:pPr>' +
    '<w:r><w:t xml:space="preserve">Simbol </w:t></w:r><w:r><w:sym w:font="Symbol" w:char="F061"/></w:r>' +
    '<w:r><w:tab/><w:t>sesudah tab</w:t><w:br/></w:r>' +
    '<w:r><w:footnoteReference w:id="1"/></w:r></w:p>'
  return {
    ...dasar,
    rootAttr: ROOT_MC,
    headers: { H: p('Judul berjalan karangan') },
    body: khusus + dasar.body.replace('<w:sectPr>', '<w:sectPr><w:headerReference w:type="default" r:id="H"/>'),
    ekstra: { 'word/footnotes.xml': FOOTNOTES },
  }
}

async function zipDari(o: OpsiDocx) {
  return JSZip.loadAsync(await buatDocx(o))
}

describe('sidikJari', () => {
  it('membaca teks body, header, footer, dan footnote', async () => {
    const s = await sidikJari(await zipDari(sampelLengkap()))
    expect(Object.keys(s.isi).sort()).toEqual([
      'word/document.xml',
      'word/footer-rIdFooterAwal.xml',
      'word/footer-rIdFooterBab.xml',
      'word/footnotes.xml',
      'word/header-H.xml',
    ])
    expect(s.isi['word/footnotes.xml'].teks).toContain('Catatan kaki karangan.')
    expect(s.isi['word/header-H.xml'].teks).toContain('Judul berjalan karangan')
    expect(s.isi['word/footer-rIdFooterBab.xml'].teks).toContain(' PAGE ')
    expect(s.bagian).toContain('[Content_Types].xml')
  })

  it('teks memuat simbol, tab, break, dan kode field, tetapi bukan definisi tab stop', async () => {
    const s = await sidikJari(await zipDari(sampelLengkap()))
    const teks = s.isi['word/document.xml'].teks
    expect(teks.startsWith('Simbol [sym Symbol F061]\tsesudah tab\n¶\n')).toBe(true)
  })

  it('struktur menghitung paragraf, tabel, gambar, field, dan referensi', async () => {
    const s = await sidikJari(await zipDari(sampelLengkap()))
    expect(s.isi['word/document.xml'].struktur).toMatchObject({ tabel: 1, sel: 4, gambar: 1, refCatatan: 1, section: 2 })
    expect(s.isi['word/footer-rIdFooterBab.xml'].struktur.field).toBe(1)
  })

  it('mendeteksi perubahan satu karakter dan hilangnya satu gambar', () => {
    const asli = parseXml(`<w:document xmlns:w="${W}"><w:body><w:p><w:r><w:t>Padi</w:t></w:r></w:p>${gambar()}</w:body></w:document>`, 'uji')
    const ubahTeks = asli.cloneNode(true) as Document
    ubahTeks.getElementsByTagNameNS(W, 't')[0].textContent = 'Padi.'
    const tanpaGambar = asli.cloneNode(true) as Document
    const pict = tanpaGambar.getElementsByTagNameNS(W, 'pict')[0]
    pict.parentNode!.removeChild(pict)
    expect(teksXml(ubahTeks)).not.toBe(teksXml(asli))
    expect(strukturXml(tanpaGambar)).not.toEqual(strukturXml(asli))
  })
})

describe('simpanSalinan', () => {
  it('tanpa perubahan: semua bagian identik byte demi byte, urutan sama', async () => {
    const zip = await zipDari(sampelLengkap())
    const hasil = await JSZip.loadAsync(await simpanSalinan(zip, new Map()))
    expect(Object.keys(hasil.files)).toEqual(Object.keys(zip.files).filter((p) => !zip.files[p].dir))
    for (const path of Object.keys(hasil.files)) {
      expect(await hasil.file(path)!.async('uint8array')).toEqual(await zip.file(path)!.async('uint8array'))
    }
  })

  it('serialisasi ulang document.xml tanpa perubahan: teks dan struktur identik', async () => {
    const zip = await zipDari(sampelLengkap())
    const asli = await zip.file('word/document.xml')!.async('string')
    const doc = parseXml(asli, 'word/document.xml')
    const hasil = await JSZip.loadAsync(await simpanSalinan(zip, new Map([['word/document.xml', { asli, doc }]])))
    expect(await sidikJari(hasil)).toEqual(await sidikJari(zip))
  })

  it('deklarasi XML, deklarasi namespace, dan mc:Ignorable dipertahankan', async () => {
    const zip = await zipDari(sampelLengkap())
    const asli = await zip.file('word/document.xml')!.async('string')
    const xml = serialisasi(parseXml(asli, 'd'), asli)
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ')).toBe(true)
    const akarAsli = /<w:document [^>]*>/.exec(asli)![0]
    const akarBaru = /<w:document [^>]*>/.exec(xml)![0]
    const atribut = (s: string) => s.match(/[\w:]+="[^"]*"/g)!.sort()
    expect(atribut(akarBaru)).toEqual(atribut(akarAsli))
    expect(akarBaru).toContain('mc:Ignorable="w14"')
  })

  it('elemen baru berprefiks w: tidak menambah deklarasi namespace', () => {
    const asli = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<w:document xmlns:w="${W}"><w:body><w:p/></w:body></w:document>`
    const doc = parseXml(asli, 'd')
    doc.getElementsByTagNameNS(W, 'p')[0].appendChild(doc.createElementNS(W, 'w:pPr'))
    const xml = serialisasi(doc, asli)
    expect(xml.match(/xmlns:w=/g)).toHaveLength(1)
    expect(xml).toContain('<w:p><w:pPr/></w:p>')
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<w:document')).toBe(true)
  })

  it('salinan bisa dibuka lagi dan hasil pemeriksaannya sama dengan aslinya', async () => {
    const data = await buatDocx(sampelLengkap())
    const zip = await JSZip.loadAsync(data)
    const asli = await zip.file('word/document.xml')!.async('string')
    const salinan = await simpanSalinan(zip, new Map([['word/document.xml', { asli, doc: parseXml(asli, 'd') }]]))
    const a = await periksaDokumen(await bukaDocx(data), rules)
    const b = await periksaDokumen(await bukaDocx(salinan), rules)
    expect(b).toEqual(a)
  })
})

it('builder: dokumen tanpa header tetap lolos sidik jari', async () => {
  const s = await sidikJari(await zipDari({ body: p('Isi') + sectPr() }))
  expect(Object.keys(s.isi)).toEqual(['word/document.xml'])
})
