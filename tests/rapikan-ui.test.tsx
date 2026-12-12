// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App'
import { namaRapi } from '../src/rapi/nama'
import { Rapikan } from '../src/ui/Rapikan'
import { aturanVerified } from './fixtures/aturan-verified'
import { buatDocx, p, sectPr, type OpsiDocx } from './fixtures/builder'
import { sampelBenar, sampelSalahFontUkuran, stylesPedoman } from './fixtures/sampel'

const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

async function fileDari(o: OpsiDocx, nama = 'skripsi-uji.docx') {
  return new File([(await buatDocx(o)) as BlobPart], nama, { type: MIME })
}

beforeEach(() => {
  // jsdom belum punya URL.createObjectURL.
  URL.createObjectURL = vi.fn(() => 'blob:uji')
  URL.revokeObjectURL = vi.fn()
})
afterEach(cleanup)

describe('namaRapi', () => {
  it('menambahkan akhiran -rapi', () => {
    expect(namaRapi('Skripsi Andi.docx')).toBe('Skripsi Andi-rapi.docx')
    expect(namaRapi('bab1.DOCX')).toBe('bab1-rapi.docx')
  })
})

describe('App: aturan asli belum diverifikasi', () => {
  it('tombol Rapikan otomatis nonaktif dengan penjelasan', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.upload(screen.getByTestId('input-file'), await fileDari(sampelSalahFontUkuran()))
    const tombol = await screen.findByRole('button', { name: 'Rapikan otomatis' })
    expect(tombol).toBeDisabled()
    expect(tombol).toHaveAccessibleDescription(/belum ada aturan yang dicocokkan dengan PDF pedoman/)
  })
})

describe('Rapikan dengan aturan verified', () => {
  const rules = aturanVerified()

  it('menampilkan ringkasan perubahan, peringatan, tautan unduh, dan hasil pemeriksaan ulang', async () => {
    const user = userEvent.setup()
    render(<Rapikan file={await fileDari(sampelSalahFontUkuran())} rules={rules} />)
    await user.click(screen.getByRole('button', { name: 'Rapikan otomatis' }))

    const daftarDi = (judul: HTMLElement) => judul.nextElementSibling as HTMLElement
    const ubah = daftarDi(await screen.findByText('Yang akan diubah di salinan'))
    expect(within(ubah).getByText(/Judul bab 12 pt tebal: 2 lokasi/)).toBeTruthy()
    expect(within(ubah).getByText(/Jenis huruf Times New Roman: 1 lokasi/)).toBeTruthy()
    // Kode Courier tidak diubah, jadi muncul di daftar manual.
    const manual = daftarDi(screen.getByText('Perlu dibetulkan manual'))
    expect(within(manual).getByText(/Jenis huruf Times New Roman: 1 lokasi/)).toBeTruthy()
    expect(screen.getByText('Buka hasilnya di Word dan cek tata letaknya sebelum dikumpulkan.')).toBeTruthy()

    const unduh = screen.getByRole('link', { name: /Unduh skripsi-uji-rapi.docx/ })
    expect(unduh).toHaveAttribute('download', 'skripsi-uji-rapi.docx')
    expect(unduh).toHaveAttribute('href', 'blob:uji')
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob
    expect(blob.type).toBe(MIME)

    expect(screen.getByTestId('sisa-ringkasan')).toHaveTextContent(/^0 salah/)
  })

  it('rincian perubahan memuat lokasi dan nilai dari → ke', async () => {
    const user = userEvent.setup()
    render(<Rapikan file={await fileDari(sampelSalahFontUkuran())} rules={rules} />)
    await user.click(screen.getByRole('button', { name: 'Rapikan otomatis' }))
    const ringkasan = await screen.findByText(/Ukuran huruf judul tabel dan gambar: 2 lokasi/)
    const rincian = within(ringkasan.closest('details')!).getAllByRole('listitem')
    expect(rincian[0]).toHaveTextContent(/11 pt → 10 pt/)
  })

  it('dokumen yang sudah benar: tidak ada tautan unduh', async () => {
    const user = userEvent.setup()
    render(<Rapikan file={await fileDari(sampelBenar())} rules={rules} />)
    await user.click(screen.getByRole('button', { name: 'Rapikan otomatis' }))
    expect(await screen.findByText(/Tidak ada yang perlu dirapikan/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /Unduh/ })).toBeNull()
  })

  it('dokumen dengan tracked changes ditolak dengan pesan Accept All', async () => {
    const user = userEvent.setup()
    const body = '<w:p><w:ins w:id="1" w:author="Penguji"><w:r><w:t>baru</w:t></w:r></w:ins></w:p>'
    render(<Rapikan file={await fileDari({ styles: stylesPedoman(), body: p('BAB I', { style: 'Heading1' }) + body + sectPr() })} rules={rules} />)
    await user.click(screen.getByRole('button', { name: 'Rapikan otomatis' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/Accept All/)
    expect(screen.queryByRole('link', { name: /Unduh/ })).toBeNull()
  })
})
