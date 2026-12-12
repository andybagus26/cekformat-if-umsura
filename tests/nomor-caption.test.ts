// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { cekPosisiCaption } from '../src/cek/caption'
import { klasifikasi } from '../src/cek/klasifikasi'
import { bacaNomorHalaman, cekFormatNomor, cekPosisiNomor } from '../src/cek/nomor-halaman'
import { semuaParagraf } from '../src/cek/paragraf'
import { bukaDocx } from '../src/docx/baca'
import { bacaSection } from '../src/docx/section'
import { aturanUmsIf2020 as rules } from '../src/rules'
import { buatDocx, cm, gambar, nomorHalaman, p, sectPr, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelBenar, sampelSalahNomorCaption, stylesPedoman } from './fixtures/sampel'

async function periksaNomor(o: OpsiDocx) {
  const dok = await bukaDocx(await buatDocx({ styles: stylesPedoman(), ...o }))
  const sections = bacaSection(dok.document)
  const paragraf = semuaParagraf(dok, sections)
  const jenis = klasifikasi(paragraf)
  const nomor = await bacaNomorHalaman(dok, sections)
  return {
    nomor,
    posisi: cekPosisiNomor(sections, nomor, rules),
    format: cekFormatNomor(sections, nomor, paragraf, jenis, rules),
  }
}

/** Dokumen dua section: bagian awal + BAB I, dengan footer F di kedua section kecuali ditimpa. */
const duaSection = (footer: string, awal: Parameters<typeof sectPr>[0] = {}, bab: Parameters<typeof sectPr>[0] = {}): OpsiDocx => ({
  footers: { F: footer },
  body:
    p('KATA PENGANTAR') +
    p(ISI, { sectPr: sectPr({ footerRef: 'F', formatNomor: 'lowerRoman', ...awal }) }) +
    p('BAB I') +
    p(ISI) +
    sectPr({ footerRef: 'F', formatNomor: 'decimal', mulaiNomor: 1, ...bab }),
})

describe('bacaNomorHalaman', () => {
  it('menemukan field PAGE sederhana dan kompleks', async () => {
    const a = await periksaNomor(duaSection(nomorHalaman({ jc: 'center' })))
    const b = await periksaNomor(duaSection(nomorHalaman({ jc: 'center', kompleks: true })))
    expect(a.nomor[0]).toMatchObject({ letak: 'footer', perataan: { nilai: 'center' } })
    expect(b.nomor[0]).toMatchObject({ letak: 'footer', perataan: { nilai: 'center' } })
  })

  it('NUMPAGES saja tidak dianggap nomor halaman', async () => {
    const { nomor } = await periksaNomor(duaSection(nomorHalaman({ jc: 'center', instr: ' NUMPAGES ' })))
    expect(nomor).toEqual([null, null])
  })

  it('section tanpa footerReference mewarisi footer section sebelumnya', async () => {
    const o: OpsiDocx = {
      footers: { F: nomorHalaman({ jc: 'center' }) },
      body: p(ISI, { sectPr: sectPr({ footerRef: 'F' }) }) + p(ISI) + sectPr(),
    }
    const { nomor } = await periksaNomor(o)
    expect(nomor[1]).not.toBeNull()
  })

  it('nomor di header dikenali', async () => {
    const o: OpsiDocx = { headers: { H: nomorHalaman({ jc: 'center' }) }, body: p(ISI) + sectPr({ headerRef: 'H' }) }
    const { nomor } = await periksaNomor(o)
    expect(nomor[0]!.letak).toBe('header')
  })
})

describe('cekPosisiNomor', () => {
  it('footer rata tengah 1,25 cm sesuai', async () => {
    const { posisi } = await periksaNomor(duaSection(nomorHalaman({ jc: 'center' })))
    expect(posisi.map((t) => t.status)).toEqual(['sesuai', 'sesuai'])
    expect(posisi[0].ditemukan).toBe('footer, rata tengah, 1,25 cm dari tepi bawah')
  })

  it('rata kanan salah', async () => {
    const { posisi } = await periksaNomor(duaSection(nomorHalaman({ jc: 'right' })))
    expect(posisi[0]).toMatchObject({ status: 'salah', ditemukan: 'footer, rata kanan, 1,25 cm dari tepi bawah' })
  })

  it('jarak footer 2 cm salah', async () => {
    const { posisi } = await periksaNomor(duaSection(nomorHalaman({ jc: 'center' }), {}, { footer: cm(2) }))
    expect(posisi[1].status).toBe('salah')
  })

  it('ditengahkan dengan tab menjadi cek_manual', async () => {
    const { posisi } = await periksaNomor(duaSection(nomorHalaman({ tab: true })))
    expect(posisi[0].status).toBe('cek_manual')
    expect(posisi[0].alasan).toMatch(/tab/)
  })

  it('nomor di header salah', async () => {
    const o: OpsiDocx = { headers: { H: nomorHalaman({ jc: 'center' }) }, body: p(ISI) + sectPr({ headerRef: 'H' }) }
    const { posisi } = await periksaNomor(o)
    expect(posisi[0].status).toBe('salah')
  })

  it('tanpa nomor: section pertama cek_manual (sampul), section lain salah', async () => {
    const o: OpsiDocx = { body: p(ISI, { sectPr: sectPr() }) + p(ISI) + sectPr() }
    const { posisi } = await periksaNomor(o)
    expect(posisi.map((t) => t.status)).toEqual(['cek_manual', 'salah'])
  })
})

describe('cekFormatNomor', () => {
  it('romawi kecil sebelum BAB I, angka mulai 1 di BAB I: sesuai', async () => {
    const { format } = await periksaNomor(duaSection(nomorHalaman({ jc: 'center' })))
    expect(format.map((t) => t.status)).toEqual(['sesuai', 'sesuai'])
  })

  it('bagian awal memakai angka: salah', async () => {
    const { format } = await periksaNomor(duaSection(nomorHalaman({ jc: 'center' }), { formatNomor: 'decimal' }))
    expect(format[0]).toMatchObject({ status: 'salah', ditemukan: 'angka (1, 2, 3)', diharapkan: 'romawi kecil (i, ii, iii)' })
  })

  it('BAB I tidak dimulai ulang dari 1: salah', async () => {
    const o = duaSection(nomorHalaman({ jc: 'center' }))
    o.body = o.body.replace(' w:start="1"', '')
    const { format } = await periksaNomor(o)
    expect(format[1]).toMatchObject({ status: 'salah', ditemukan: 'angka (1, 2, 3), melanjutkan nomor sebelumnya' })
  })

  it('BAB I tanpa section baru: cek_manual', async () => {
    const o: OpsiDocx = { footers: { F: nomorHalaman({ jc: 'center' }) }, body: p('KATA PENGANTAR') + p('BAB I') + p(ISI) + sectPr({ footerRef: 'F' }) }
    const { format } = await periksaNomor(o)
    expect(format[0].status).toBe('cek_manual')
    expect(format[0].alasan).toMatch(/Section Break/)
  })

  it('tanpa BAB I: cek_manual', async () => {
    const o: OpsiDocx = { footers: { F: nomorHalaman({ jc: 'center' }) }, body: p(ISI) + sectPr({ footerRef: 'F' }) }
    const { format } = await periksaNomor(o)
    expect(format[0].status).toBe('cek_manual')
  })

  it('switch format di field PAGE: cek_manual', async () => {
    const { format } = await periksaNomor(duaSection(nomorHalaman({ jc: 'center', instr: ' PAGE \\* roman ' })))
    expect(format[0].status).toBe('cek_manual')
  })
})

describe('cekPosisiCaption', () => {
  async function caption(body: string) {
    const dok = await bukaDocx(await buatDocx({ styles: stylesPedoman(), body: body + sectPr() }))
    const paragraf = semuaParagraf(dok)
    return cekPosisiCaption(paragraf, klasifikasi(paragraf), rules)
  }
  const tbl = `<w:tbl><w:tr><w:tc>${p('Sel')}</w:tc></w:tr></w:tbl>`
  const capT = p('Tabel 2.1 Data fiktif', { style: 'Caption' })
  const capG = p('Gambar 2.1 Diagram fiktif', { style: 'Caption' })

  it('judul tabel di atas tabel sesuai, di bawah tabel salah', async () => {
    expect((await caption(capT + tbl))[0]).toMatchObject({ aturanId: 'caption.tabel', status: 'sesuai' })
    expect((await caption(tbl + capT))[0]).toMatchObject({ status: 'salah', ditemukan: 'di bawah tabel' })
  })

  it('judul gambar di bawah gambar sesuai, di atas gambar salah', async () => {
    expect((await caption(gambar() + capG))[0]).toMatchObject({ aturanId: 'caption.gambar', status: 'sesuai' })
    expect((await caption(capG + gambar()))[0]).toMatchObject({ status: 'salah', ditemukan: 'di atas gambar' })
  })

  it('paragraf kosong di antara caption dan tabel dilewati', async () => {
    expect((await caption(capT + p('') + tbl))[0].status).toBe('sesuai')
  })

  it('tanpa tabel di sekitarnya: cek_manual', async () => {
    const [t] = await caption(p(ISI) + capT + p(ISI))
    expect(t.status).toBe('cek_manual')
    expect(t.ditemukan).toBe('sebelumnya: teks; sesudahnya: teks')
  })

  it('gambar di dalam tabel tata letak: cek_manual', async () => {
    const tblGambar = `<w:tbl><w:tr><w:tc>${gambar()}</w:tc></w:tr></w:tbl>`
    expect((await caption(tblGambar + capG))[0].status).toBe('cek_manual')
  })

  it('caption di dalam sel tabel: cek_manual', async () => {
    const t = await caption(`<w:tbl><w:tr><w:tc>${gambar()}${capG}</w:tc></w:tr></w:tbl>`)
    expect(t[0]).toMatchObject({ status: 'cek_manual', ditemukan: 'di dalam tabel' })
  })

  it('caption tanpa awalan Tabel/Gambar: cek_manual', async () => {
    expect((await caption(p('Diagram alir', { style: 'Caption' }) + tbl))[0].status).toBe('cek_manual')
  })
})

describe('periksaDokumen: fixture nomor halaman dan caption', () => {
  it('fixture benar: tidak ada temuan salah sama sekali', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelBenar())), rules)
    expect(t.filter((x) => x.status === 'salah')).toEqual([])
    expect(t.filter((x) => x.aturanId.startsWith('caption.')).map((x) => x.status)).toEqual(['sesuai', 'sesuai'])
  })

  it('fixture salah: semua kesalahan sisipan tertangkap, tanpa salah lain', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelSalahNomorCaption())), rules)
    const salah = t.filter((x) => x.status === 'salah').map((x) => `${x.aturanId}@${x.lokasi.split(',')[0]}`)
    expect(salah.sort()).toEqual([
      'caption.gambar@Section 2',
      'caption.tabel@Section 2',
      'nomor_halaman.format@Section 1',
      'nomor_halaman.posisi@Section 2',
    ])
  })
})
