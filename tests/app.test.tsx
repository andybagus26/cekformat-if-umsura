// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import App from '../src/App'
import { buatDocx } from './fixtures/builder'
import { sampelSalahNomorCaption } from './fixtures/sampel'

afterEach(cleanup)

async function fileDocx(nama = 'skripsi-uji.docx') {
  const data = await buatDocx(sampelSalahNomorCaption())
  return new File([data as BlobPart], nama, {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

describe('App', () => {
  it('selalu menampilkan peringatan bahwa hasil bukan jaminan lolos', () => {
    render(<App />)
    expect(screen.getByRole('note')).toHaveTextContent(/bukan jaminan lolos/)
    expect(screen.getByRole('note')).toHaveTextContent(/belum dicocokkan manual/)
  })

  it('memeriksa file, menampilkan ringkasan, dan filter status bekerja', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.upload(screen.getByTestId('input-file'), await fileDocx())

    expect(await screen.findByText('Hasil untuk skripsi-uji.docx')).toBeTruthy()
    const filter = screen.getByRole('group', { name: /saring temuan/i })
    const tombolSalah = within(filter).getByRole('button', { name: /salah/i })
    expect(tombolSalah).toHaveTextContent('4')

    await user.click(tombolSalah)
    expect(tombolSalah).toHaveAttribute('aria-pressed', 'true')
    const kartu = screen.getAllByRole('listitem')
    expect(kartu).toHaveLength(4)
    for (const k of kartu) expect(k).toHaveTextContent('Salah')

    await user.click(within(filter).getByRole('button', { name: /cek manual/i }))
    for (const k of screen.getAllByRole('listitem')) expect(k).toHaveTextContent('Cek manual')
  })

  it('temuan salah tampil lebih dulu, lengkap dengan nilai dan halaman pedoman', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.upload(screen.getByTestId('input-file'), await fileDocx())
    await screen.findByText(/Hasil untuk/)

    const pertama = screen.getAllByRole('listitem')[0]
    expect(pertama).toHaveTextContent('Salah')
    expect(pertama).toHaveTextContent('Ditemukan')
    expect(pertama).toHaveTextContent('Diharapkan')
    expect(within(pertama).getByRole('link')).toHaveAttribute('href', expect.stringMatching(/#page=\d+$/))
  })

  it('file bukan .docx ditolak dengan pesan yang jelas', async () => {
    const user = userEvent.setup({ applyAccept: false })
    render(<App />)
    await user.upload(screen.getByTestId('input-file'), new File(['x'], 'skripsi.doc'))
    expect(await screen.findByRole('alert')).toHaveTextContent(/\.docx/)
  })

  it('.docx yang rusak ditolak tanpa membuat aplikasi macet', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.upload(screen.getByTestId('input-file'), new File(['bukan zip'], 'rusak.docx'))
    expect(await screen.findByRole('alert')).toHaveTextContent(/bukan .docx yang valid/)
  })
})
