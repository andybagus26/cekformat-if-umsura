import { useEffect, useMemo, useState } from 'react'
import { ringkas, type Temuan } from './cek'
import { periksaFile } from './periksa'
import { EVENT_OFFLINE_SIAP, sudahSiapOffline } from './pwa'
import { aturanUmsIf2020 } from './rules'
import { DaftarTemuan } from './ui/DaftarTemuan'
import { Rapikan } from './ui/Rapikan'
import { Ringkasan, type Filter } from './ui/Ringkasan'
import { URUTAN_STATUS } from './ui/status'
import { Unggah } from './ui/Unggah'

type Keadaan =
  | { tahap: 'awal' }
  | { tahap: 'memeriksa'; nama: string }
  | { tahap: 'selesai'; nama: string; file: File; temuan: Temuan[] }
  | { tahap: 'gagal'; nama: string; pesan: string }

export default function App() {
  const rules = aturanUmsIf2020
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: 'awal' })
  const [filter, setFilter] = useState<Filter>('semua')
  const belumDiverifikasi = rules.aturan.filter((a) => !a.verified).length
  const [offline, setOffline] = useState(sudahSiapOffline)

  useEffect(() => {
    const siap = () => setOffline(true)
    window.addEventListener(EVENT_OFFLINE_SIAP, siap)
    return () => window.removeEventListener(EVENT_OFFLINE_SIAP, siap)
  }, [])

  const periksa = async (file: File) => {
    setKeadaan({ tahap: 'memeriksa', nama: file.name })
    setFilter('semua')
    const hasil = await periksaFile(file, rules)
    setKeadaan(
      hasil.ok
        ? { tahap: 'selesai', nama: file.name, file, temuan: hasil.temuan }
        : { tahap: 'gagal', nama: file.name, pesan: hasil.pesan },
    )
  }

  const temuan = useMemo(() => (keadaan.tahap === 'selesai' ? keadaan.temuan : []), [keadaan])
  // Salah dulu, lalu cek manual, lalu sesuai; urutan asli dipertahankan di dalam tiap status.
  const terurut = useMemo(
    () =>
      temuan
        .map((t, i) => ({ t, i }))
        .sort((a, b) => URUTAN_STATUS[a.t.status] - URUTAN_STATUS[b.t.status] || a.i - b.i)
        .map((x) => x.t),
    [temuan],
  )
  const tampil = filter === 'semua' ? terurut : terurut.filter((t) => t.status === filter)

  return (
    <main className="halaman">
      <header>
        <h1>Cek Format Skripsi</h1>
        <p className="sub">
          {rules.pedoman.nama} {rules.pedoman.tahun}, Universitas Muhammadiyah Surabaya
        </p>
      </header>

      <aside className="peringatan" role="note">
        <strong>Hasil ini bukan jaminan lolos.</strong> Pemeriksaan memakai aturan pasti dan hanya mencakup sebagian
        pedoman (kertas, margin, font, ukuran, spasi, nomor halaman, posisi judul tabel/gambar). Keputusan akhir ada
        pada dosen pembimbing.{' '}
        {belumDiverifikasi > 0 && (
          <>
            {belumDiverifikasi} dari {rules.aturan.length} aturan belum dicocokkan manual dengan PDF pedoman.
          </>
        )}
      </aside>

      <Unggah onPilih={periksa} sibuk={keadaan.tahap === 'memeriksa'} />

      <section aria-live="polite" className="hasil">
        {keadaan.tahap === 'memeriksa' && <p>Memeriksa {keadaan.nama}…</p>}
        {keadaan.tahap === 'gagal' && (
          <p className="galat" role="alert">
            {keadaan.nama}: {keadaan.pesan}
          </p>
        )}
        {keadaan.tahap === 'selesai' && (
          <>
            <h2 className="hasil__judul">Hasil untuk {keadaan.nama}</h2>
            <Ringkasan data={ringkas(temuan)} filter={filter} onFilter={setFilter} />
            <DaftarTemuan temuan={tampil} sumberPedoman={rules.pedoman.sumber} />
            {/* key: komponen dipasang ulang (state bersih) setiap file baru diperiksa. */}
            <Rapikan key={`${keadaan.nama}-${keadaan.file.lastModified}-${keadaan.file.size}`} file={keadaan.file} rules={rules} />
          </>
        )}
      </section>

      <footer className="kaki">
        {offline && <p className="kaki__offline">Sudah bisa dipakai tanpa internet di perangkat ini.</p>}
        Sumber terbuka ·{' '}
        <a href="https://github.com/andybagus26/cekformat-if-umsura" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </main>
  )
}
