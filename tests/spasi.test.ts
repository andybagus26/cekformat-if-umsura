// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { periksaDokumen } from '../src/cek'
import { klasifikasi } from '../src/cek/klasifikasi'
import { semuaParagraf } from '../src/cek/paragraf'
import { cekSpasi, formatSpasi, spasiCocok } from '../src/cek/spasi'
import { bukaDocx } from '../src/docx/baca'
import { aturanUmsIf2020 as rules } from '../src/rules'
import { buatDocx, docDefaults, p, sectPr, style, type OpsiDocx } from './fixtures/builder'
import { ISI, sampelBenar, sampelSalahSpasi, stylesPedoman } from './fixtures/sampel'

async function spasi(o: OpsiDocx) {
  const dok = await bukaDocx(await buatDocx(o))
  const paragraf = semuaParagraf(dok)
  return cekSpasi(paragraf, klasifikasi(paragraf), rules)
}

const denganStyle = (body: string): OpsiDocx => ({ styles: stylesPedoman(), body: body + sectPr() })

describe('formatSpasi dan spasiCocok', () => {
  it('kelipatan dan ukuran pasti', () => {
    expect(formatSpasi({ aturan: 'auto', line: 276 })).toBe('1,15')
    expect(formatSpasi({ aturan: 'auto', line: 240 })).toBe('1')
    expect(formatSpasi({ aturan: 'exact', line: 280 })).toBe('tepat 14 pt')
    expect(formatSpasi({ aturan: 'atLeast', line: 240 })).toBe('minimal 12 pt')
  })

  it('1,15 hanya cocok dengan line 276 lineRule auto', () => {
    expect(spasiCocok({ aturan: 'auto', line: 276 }, 1.15)).toBe(true)
    expect(spasiCocok({ aturan: 'auto', line: 278 }, 1.15)).toBe(false)
    expect(spasiCocok({ aturan: 'exact', line: 276 }, 1.15)).toBe(false)
  })
})

describe('cekSpasi', () => {
  it('isi 1,15 sesuai, dengan sumber nilai', async () => {
    const [t] = await spasi(denganStyle(p(ISI)))
    expect(t).toMatchObject({ aturanId: 'spasi.isi', status: 'sesuai', ditemukan: '1,15', sumber: 'docDefaults' })
  })

  it('isi spasi 1,5 dari format paragraf salah', async () => {
    const [t] = await spasi(denganStyle(p(ISI, { pPr: '<w:spacing w:line="360" w:lineRule="auto"/>' })))
    expect(t).toMatchObject({ status: 'salah', ditemukan: '1,5', diharapkan: '1,15', sumber: 'format paragraf langsung' })
  })

  it('spasi tepat (exact) salah walaupun angkanya mirip', async () => {
    const [t] = await spasi(denganStyle(p(ISI, { pPr: '<w:spacing w:line="276" w:lineRule="exact"/>' })))
    expect(t).toMatchObject({ status: 'salah', ditemukan: 'tepat 13,8 pt' })
  })

  it('daftar pustaka memakai aturan spasi 1', async () => {
    const t = await spasi(denganStyle(p('DAFTAR PUSTAKA') + p('Fiktif, C. (2018). Karangan uji.', { style: 'Bibliography' })))
    expect(t).toHaveLength(1)
    expect(t[0]).toMatchObject({ aturanId: 'spasi.daftar_pustaka', status: 'sesuai', ditemukan: '1', diharapkan: '1' })
  })

  it('abstrak selalu cek_manual, berapa pun spasinya', async () => {
    const t = await spasi(denganStyle(p('ABSTRAK') + p(ISI) + p(ISI, { pPr: '<w:spacing w:line="240"/>' })))
    expect(t.map((x) => [x.aturanId, x.status, x.ditemukan])).toEqual([
      ['spasi.abstrak', 'cek_manual', '1,15'],
      ['spasi.abstrak', 'cek_manual', '1'],
    ])
  })

  it('spasi tidak tercantum menjadi cek_manual', async () => {
    const [t] = await spasi({ styles: docDefaults() + style({ id: 'N', default: true }), body: p(ISI) + sectPr() })
    expect(t.status).toBe('cek_manual')
  })

  it('judul, caption, dan tabel tidak diperiksa spasinya', async () => {
    const t = await spasi(denganStyle(p('BAB I', { style: 'Heading1' }) + p('Tabel 1.1 Uji', { style: 'Caption' })))
    expect(t).toEqual([])
  })
})

describe('periksaDokumen: fixture spasi', () => {
  it('fixture benar tanpa temuan spasi salah', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelBenar())), rules)
    expect(t.filter((x) => x.aturanId.startsWith('spasi.') && x.status === 'salah')).toEqual([])
  })

  it('fixture salah: semua isi (bukan abstrak) dan daftar pustaka tertangkap', async () => {
    const t = await periksaDokumen(await bukaDocx(await buatDocx(sampelSalahSpasi())), rules)
    const salah = t.filter((x) => x.status === 'salah')
    expect(salah.map((x) => x.aturanId).sort()).toEqual([
      'spasi.daftar_pustaka',
      'spasi.isi',
      'spasi.isi',
      'spasi.isi',
    ])
    expect(salah.find((x) => x.aturanId === 'spasi.isi')).toMatchObject({ ditemukan: '1,5', sumber: 'style "Normal"' })
  })
})
