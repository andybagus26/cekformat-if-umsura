import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import { describe, expect, it } from 'vitest'
import schema from '../rules/rules.schema.json'
import { aturanUmsIf2020, cariAturan } from '../src/rules'

function buatValidator() {
  const ajv = new Ajv({ allErrors: true })
  addFormats(ajv)
  return ajv.compile(schema)
}

describe('file aturan umsurabaya-if-2020', () => {
  const validasi = buatValidator()

  it('lolos JSON Schema', () => {
    const lolos = validasi(aturanUmsIf2020)
    expect(validasi.errors ?? []).toEqual([])
    expect(lolos).toBe(true)
  })

  it('id aturan unik', () => {
    const ids = aturanUmsIf2020.aturan.map((a) => a.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('memuat semua aturan yang dipakai pemeriksa', () => {
    const wajib = [
      'kertas.ukuran',
      'margin.atas',
      'margin.kiri',
      'margin.kanan',
      'margin.bawah',
      'nomor_halaman.posisi',
      'nomor_halaman.format',
      'font.nama',
      'ukuran.isi',
      'ukuran.caption',
      'ukuran.daftar_pustaka',
      'ukuran.judul_bab',
      'ukuran.judul_sampul',
      'spasi.isi',
      'spasi.daftar_pustaka',
      'caption.tabel',
      'caption.gambar',
    ]
    for (const id of wajib) expect(cariAturan(aturanUmsIf2020, id).mode).toBe('otomatis')
  })

  it('bagian pedoman yang ambigu selalu cek_manual', () => {
    const ambigu = [
      'spasi.abstrak',
      'indentasi.baris_pertama',
      'spasi.subjudul_sebelum_sesudah',
      'ukuran.subjudul',
      'margin.sampul',
    ]
    for (const id of ambigu) {
      const a = cariAturan(aturanUmsIf2020, id)
      expect(a.mode).toBe('cek_manual')
      expect(a.catatan).toBeTruthy()
    }
  })

  it('cariAturan melempar error untuk id yang tidak ada', () => {
    expect(() => cariAturan(aturanUmsIf2020, 'tidak.ada')).toThrow()
  })
})

describe('JSON Schema menolak file aturan yang rusak', () => {
  const validasi = buatValidator()
  const salin = () => structuredClone(aturanUmsIf2020) as unknown as { aturan: Record<string, unknown>[] }

  it('aturan otomatis tanpa nilai', () => {
    const f = salin()
    f.aturan[0].nilai = null
    expect(validasi(f)).toBe(false)
  })

  it('aturan otomatis tanpa halaman', () => {
    const f = salin()
    f.aturan[0].halaman = null
    expect(validasi(f)).toBe(false)
  })

  it('aturan cek_manual tanpa catatan', () => {
    const f = salin()
    const manual = f.aturan.find((a) => a.mode === 'cek_manual')!
    delete manual.catatan
    expect(validasi(f)).toBe(false)
  })

  it('aturan tanpa penanda verified', () => {
    const f = salin()
    delete f.aturan[0].verified
    expect(validasi(f)).toBe(false)
  })

  it('mode yang tidak dikenal', () => {
    const f = salin()
    f.aturan[0].mode = 'tebak'
    expect(validasi(f)).toBe(false)
  })
})
