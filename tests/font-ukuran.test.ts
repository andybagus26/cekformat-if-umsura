// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { periksaDokumen, ringkas } from '../src/cek'
import { cekFont, cekUkuran } from '../src/cek/font-ukuran'
import { kelompokkan } from '../src/cek/kelompok'
import { klasifikasi } from '../src/cek/klasifikasi'
import { semuaParagraf } from '../src/cek/paragraf'
import { buatTemuan } from '../src/cek/temuan'
import { bukaDocx } from '../src/docx/baca'
import { aturanUmsIf2020 as rules, cariAturan } from '../src/rules'
import { buatDocx, docDefaults, p, sectPr, style, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelBenar, sampelSalahFontUkuran, stylesPedoman } from './fixtures/sampel'

async function siapkan(o: OpsiDocx) {
  const dok = await bukaDocx(await buatDocx(o))
  const paragraf = semuaParagraf(dok)
  return { dok, paragraf, jenis: klasifikasi(paragraf) }
}

const denganStyle = (body: string): OpsiDocx => ({ styles: stylesPedoman(), body: body + sectPr() })

describe('klasifikasi', () => {
  it('mengenali jenis paragraf pada skripsi sampel', async () => {
    const { paragraf, jenis } = await siapkan(sampelBenar())
    const ringkasan = paragraf.map((x, i) => `${jenis[i].jenis}: ${x.fmt.teks.slice(0, 20)}`)
    expect(ringkasan).toEqual([
      'judul_sampul: RANCANG BANGUN APLIK',
      'tidak_pasti: SKRIPSI',
      'judul_lain: ABSTRAK',
      'isi: Penelitian ini memba',
      'judul_lain: KATA PENGANTAR',
      'isi: Penelitian ini memba',
      'judul_bab: BAB I',
      'judul_bab: PENDAHULUAN',
      'subjudul: 1.1 Latar Belakang',
      'isi: Penelitian ini memba',
      'caption: Tabel 1.1 Jadwal tan',
      'tabel: Bulan',
      'tabel: Kegiatan',
      'tabel: Januari',
      'tabel: Tanam',
      'isi: Penelitian ini memba',
      'kosong: ',
      'caption: Gambar 1.1 Alur kerj',
      'judul_lain: DAFTAR PUSTAKA',
      'daftar_pustaka: Fiktif, A. (2020). B',
    ])
    expect(jenis[10].jenisCaption).toBe('tabel')
    expect(jenis[3].bagian).toBe('abstrak')
  })

  it('teks "Tabel 2.1" tanpa style Caption tidak dianggap caption', async () => {
    const { jenis } = await siapkan(denganStyle(p('Tabel 2.1 Data fiktif')))
    expect(jenis[0].jenis).toBe('tidak_pasti')
  })

  it('subjudul bernomor tanpa style heading dikenali', async () => {
    const { jenis } = await siapkan(denganStyle(p('2.3 Metode Penelitian')))
    expect(jenis[0].jenis).toBe('subjudul')
  })

  it('zona daftar pustaka berakhir di judul berikutnya', async () => {
    const { jenis } = await siapkan(
      denganStyle(p('DAFTAR PUSTAKA') + p('Fiktif, B. (2019). Judul karangan.') + p('LAMPIRAN') + p(ISI)),
    )
    expect(jenis.map((k) => k.jenis)).toEqual(['judul_lain', 'daftar_pustaka', 'judul_lain', 'isi'])
  })

  it('entri daftar isi tidak dianggap isi atau caption', async () => {
    const { jenis } = await siapkan(denganStyle(p('DAFTAR GAMBAR') + p('Gambar 2.1 Alur sistem fiktif ........ 12')))
    expect(jenis[1].jenis).toBe('daftar_isi')
  })
})

describe('cekFont', () => {
  it('Times New Roman sesuai di dokumen benar', async () => {
    const { paragraf, jenis } = await siapkan(sampelBenar())
    const t = cekFont(paragraf, jenis, rules)
    expect(t.every((x) => x.status === 'sesuai')).toBe(true)
  })

  it('font lain salah, dengan sumber nilai', async () => {
    const { paragraf, jenis } = await siapkan(denganStyle(p(ISI, { rPr: '<w:rFonts w:ascii="Arial"/>' })))
    const [t] = cekFont(paragraf, jenis, rules)
    expect(t).toMatchObject({ status: 'salah', ditemukan: 'Arial', diharapkan: 'Times New Roman', sumber: 'format run langsung' })
  })

  it('font campuran dilaporkan semua', async () => {
    const body = `<w:p><w:r><w:t xml:space="preserve">${ISI} </w:t></w:r><w:r><w:rPr><w:rFonts w:ascii="Calibri"/></w:rPr><w:t>lanjut</w:t></w:r></w:p>`
    const { paragraf, jenis } = await siapkan(denganStyle(body))
    expect(cekFont(paragraf, jenis, rules)[0]).toMatchObject({ status: 'salah', ditemukan: 'Times New Roman, Calibri' })
  })

  it('font monospace menjadi cek_manual (kode program)', async () => {
    const { paragraf, jenis } = await siapkan(denganStyle(p('x = 1', { rPr: '<w:rFonts w:ascii="Consolas"/>' })))
    expect(cekFont(paragraf, jenis, rules)[0].status).toBe('cek_manual')
  })

  it('font tidak tercantum menjadi cek_manual', async () => {
    const { paragraf, jenis } = await siapkan({ styles: docDefaults('<w:sz w:val="20"/>'), body: p(ISI) + sectPr() })
    expect(cekFont(paragraf, jenis, rules)[0].status).toBe('cek_manual')
  })
})

describe('cekUkuran', () => {
  const cari = (t: ReturnType<typeof cekUkuran>, id: string) => t.filter((x) => x.aturanId === id)

  it('dokumen benar: semua ukuran yang pasti sesuai', async () => {
    const { paragraf, jenis } = await siapkan(sampelBenar())
    const t = cekUkuran(paragraf, jenis, rules)
    expect(t.filter((x) => x.status === 'salah')).toEqual([])
    expect(cari(t, 'ukuran.judul_bab').filter((x) => x.status === 'sesuai')).toHaveLength(2)
    expect(cari(t, 'ukuran.judul_sampul')[0]).toMatchObject({ status: 'sesuai', ditemukan: '14 pt, tebal' })
  })

  it('judul bab tidak tebal salah', async () => {
    const styles = stylesPedoman() + style({ id: 'JudulTipis', basedOn: 'Normal', rPr: '<w:sz w:val="24"/>' })
    const { paragraf, jenis } = await siapkan({ styles, body: p('BAB II', { style: 'JudulTipis' }) + sectPr() })
    const [t] = cari(cekUkuran(paragraf, jenis, rules), 'ukuran.judul_bab')
    expect(t).toMatchObject({ status: 'salah', ditemukan: '12 pt, tidak tebal', diharapkan: '12 pt, tebal' })
  })

  it('ukuran campuran dalam satu paragraf isi salah', async () => {
    const body = `<w:p><w:r><w:t xml:space="preserve">${ISI} </w:t></w:r><w:r><w:rPr><w:sz w:val="21"/></w:rPr><w:t>besar</w:t></w:r></w:p>`
    const { paragraf, jenis } = await siapkan(denganStyle(body))
    const [t] = cari(cekUkuran(paragraf, jenis, rules), 'ukuran.isi')
    expect(t).toMatchObject({ status: 'salah', ditemukan: '10 pt, 10,5 pt' })
  })

  it('paragraf yang jenisnya tidak pasti menjadi cek_manual dengan nilai yang ditemukan', async () => {
    const { paragraf, jenis } = await siapkan(denganStyle(p('Surabaya, 2026')))
    const [t] = cari(cekUkuran(paragraf, jenis, rules), 'ukuran.isi')
    expect(t).toMatchObject({ status: 'cek_manual', ditemukan: '10 pt' })
    expect(t.alasan).toMatch(/tidak bisa dipastikan/)
  })

  it('tanpa style Title, judul sampul menjadi cek_manual', async () => {
    const { paragraf, jenis } = await siapkan(denganStyle(p(ISI)))
    expect(cari(cekUkuran(paragraf, jenis, rules), 'ukuran.judul_sampul')[0].status).toBe('cek_manual')
  })
})

describe('kelompokkan dan ringkas', () => {
  const a = cariAturan(rules, 'ukuran.isi')
  const t = (status: 'salah' | 'sesuai', i: number) =>
    buatTemuan(a, { status, ditemukan: '12 pt', diharapkan: '10 pt', lokasi: `paragraf ${i}` })

  it('sesuai diringkas jadi satu, salah dibatasi lalu sisanya diringkas', () => {
    const hasil = kelompokkan([...Array.from({ length: 5 }, (_, i) => t('sesuai', i)), ...Array.from({ length: 35 }, (_, i) => t('salah', i))])
    expect(hasil.filter((x) => x.status === 'sesuai')).toHaveLength(1)
    expect(hasil.filter((x) => x.status === 'salah')).toHaveLength(31)
    expect(hasil.at(-1)!.lokasi).toMatch(/^5 paragraf lain/)
    expect(ringkas(hasil)).toEqual({ salah: 35, sesuai: 5, cek_manual: 0, total: 40 })
  })
})

describe('periksaDokumen: fixture salah font dan ukuran', () => {
  it('semua kesalahan sisipan tertangkap, tanpa salah lain', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelSalahFontUkuran())), rules)
    const salah = t.filter((x) => x.status === 'salah').map((x) => `${x.aturanId}: ${x.lokasi.split('"')[1].slice(0, 15)}`)
    expect(salah.sort()).toEqual([
      'font.nama: Penelitian ini ',
      'ukuran.caption: Gambar 1.1 Alur',
      'ukuran.caption: Tabel 1.1 Jadwa',
      'ukuran.daftar_pustaka: Fiktif, A. (202',
      'ukuran.judul_bab: BAB I',
      'ukuran.judul_bab: PENDAHULUAN',
    ])
    const kode = t.find((x) => x.aturanId === 'font.nama' && x.lokasi.includes('print('))!
    expect(kode.status).toBe('cek_manual')
  })

  it('dokumen benar tidak punya temuan salah sama sekali', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelBenar())), rules)
    expect(t.filter((x) => x.status === 'salah')).toEqual([])
  })
})
