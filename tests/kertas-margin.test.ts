// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { periksaDokumen, ringkas } from '../src/cek'
import { cekKertas, cekMargin } from '../src/cek/kertas-margin'
import { dalamToleransi, formatCm } from '../src/cek/satuan'
import { buatTemuan } from '../src/cek/temuan'
import { bukaDocx } from '../src/docx/baca'
import { bacaSection } from '../src/docx/section'
import { aturanUmsIf2020 as rules, cariAturan } from '../src/rules'
import { buatDocx, cm, p, sectPr } from './fixtures/builder'
import { sampelBenar, sampelSalahKertasMargin } from './fixtures/sampel'

async function sections(body: string) {
  const { document } = await bukaDocx(await buatDocx({ body }))
  return bacaSection(document)
}

describe('satuan', () => {
  it('format cm gaya Indonesia', () => {
    expect(formatCm(cm(2.5))).toBe('2,5 cm')
    expect(formatCm(8391)).toBe('14,8 cm')
    expect(formatCm(cm(2))).toBe('2 cm')
  })

  it('toleransi 0,1 cm inklusif', () => {
    expect(dalamToleransi(cm(2.6), 2.5, 0.1)).toBe(true)
    expect(dalamToleransi(cm(2.4), 2.5, 0.1)).toBe(true)
    expect(dalamToleransi(cm(2.61), 2.5, 0.1)).toBe(false)
  })
})

describe('cekKertas', () => {
  it('A5 sesuai', async () => {
    const [t] = cekKertas(await sections(p('Isi') + sectPr()), rules)
    expect(t).toMatchObject({ status: 'sesuai', aturanId: 'kertas.ukuran', halamanPedoman: 35 })
  })

  it('A4 salah, dengan nilai ditemukan dan diharapkan', async () => {
    const [t] = cekKertas(await sections(p('Isi') + sectPr({ lebar: 11906, tinggi: 16838 })), rules)
    expect(t.status).toBe('salah')
    expect(t.ditemukan).toBe('21 cm × 29,7 cm')
    expect(t.diharapkan).toBe('A5 (14,8 cm × 21 cm)')
    expect(t.lokasi).toContain('Section 1')
  })

  it('A5 landscape menjadi cek_manual', async () => {
    const body = p('Tabel lebar') + sectPr({ lebar: 11906, tinggi: 8391 }).replace('<w:pgSz ', '<w:pgSz w:orient="landscape" ')
    const [t] = cekKertas(await sections(body), rules)
    expect(t.status).toBe('cek_manual')
    expect(t.alasan).toMatch(/landscape/)
  })

  it('ukuran tidak tercantum menjadi cek_manual', async () => {
    const [t] = cekKertas(await sections(p('Isi')), rules)
    expect(t.status).toBe('cek_manual')
  })
})

describe('cekMargin', () => {
  it('margin sesuai pedoman di semua sisi', async () => {
    const t = cekMargin(await sections(p('Isi') + sectPr()), rules)
    expect(t).toHaveLength(4)
    expect(t.every((x) => x.status === 'sesuai')).toBe(true)
  })

  it('margin dalam toleransi tetap sesuai, di luar toleransi salah', async () => {
    const t = cekMargin(await sections(p('Isi') + sectPr({ kanan: cm(2.08), bawah: cm(2.3) })), rules)
    expect(t.find((x) => x.aturanId === 'margin.kanan')!.status).toBe('sesuai')
    const bawah = t.find((x) => x.aturanId === 'margin.bawah')!
    expect(bawah).toMatchObject({ status: 'salah', ditemukan: '2,3 cm', diharapkan: '2 cm' })
  })

  it('margin tidak tercantum menjadi cek_manual', async () => {
    const t = cekMargin(await sections(p('Isi') + sectPr({ tanpa: ['left'] })), rules)
    expect(t.find((x) => x.aturanId === 'margin.kiri')!.status).toBe('cek_manual')
  })

  it('gutter membuat margin kiri cek_manual', async () => {
    const body = p('Isi') + sectPr().replace('w:gutter="0"', `w:gutter="${cm(0.5)}"`)
    const kiri = cekMargin(await sections(body), rules).find((x) => x.aturanId === 'margin.kiri')!
    expect(kiri.status).toBe('cek_manual')
    expect(kiri.ditemukan).toContain('gutter 0,5 cm')
  })

  it('section landscape: semua margin cek_manual', async () => {
    const body = p('Isi') + sectPr({ lebar: 11906, tinggi: 8391 }).replace('<w:pgSz ', '<w:pgSz w:orient="landscape" ')
    const t = cekMargin(await sections(body), rules)
    expect(t.every((x) => x.status === 'cek_manual')).toBe(true)
  })
})

describe('model temuan', () => {
  it('cek_manual tanpa alasan ditolak', () => {
    const a = cariAturan(rules, 'margin.atas')
    expect(() => buatTemuan(a, { status: 'cek_manual', ditemukan: '-', diharapkan: '-', lokasi: '-' })).toThrow()
  })

  it('temuan membawa halaman pedoman dan status verifikasi aturan', () => {
    const a = cariAturan(rules, 'margin.atas')
    const t = buatTemuan(a, { status: 'sesuai', ditemukan: '2,5 cm', diharapkan: '2,5 cm', lokasi: 'x' })
    expect(t).toMatchObject({ halamanPedoman: 25, aturanTerverifikasi: false, judul: 'Margin atas' })
  })

  it('ringkasan hanya menghitung tiga status, tanpa status lolos', () => {
    const r = ringkas([])
    expect(Object.keys(r).sort()).toEqual(['cek_manual', 'salah', 'sesuai', 'total'])
  })
})

describe('periksaDokumen dengan fixture', () => {
  const kertasMargin = (id: string) => id === 'kertas.ukuran' || /^margin\.(atas|kiri|kanan|bawah)$/.test(id)

  it('dokumen benar: kertas dan margin sesuai, aturan ambigu tetap cek_manual', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelBenar())), rules)
    const km = t.filter((x) => kertasMargin(x.aturanId))
    expect(km).toHaveLength(10) // 2 section × (1 kertas + 4 margin)
    expect(km.every((x) => x.status === 'sesuai')).toBe(true)
    const manual = t.filter((x) => x.lokasi === 'Seluruh dokumen')
    expect(manual.map((x) => x.aturanId).sort()).toEqual([
      'indentasi.baris_pertama',
      'margin.sampul',
      'spasi.abstrak',
      'spasi.subjudul_sebelum_sesudah',
      'ukuran.subjudul',
    ])
    expect(manual.every((x) => x.status === 'cek_manual')).toBe(true)
  })

  it('dokumen salah: kertas section 2, margin atas dan kiri section 2 tertangkap', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelSalahKertasMargin())), rules)
    const salah = t
      .filter((x) => x.status === 'salah' && kertasMargin(x.aturanId))
      .map((x) => `${x.aturanId}@${x.lokasi.split(',')[0]}`)
    expect(salah.sort()).toEqual(['kertas.ukuran@Section 2', 'margin.atas@Section 2', 'margin.kiri@Section 2'])
  })
})
