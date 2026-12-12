import { aturanUmsIf2020 } from './rules'

export default function App() {
  const { pedoman, aturan } = aturanUmsIf2020
  const belumDiverifikasi = aturan.filter((a) => !a.verified).length

  return (
    <main className="halaman">
      <h1>Cek Format Skripsi</h1>
      <p className="sub">
        {pedoman.nama} {pedoman.tahun}, Universitas Muhammadiyah Surabaya
      </p>
      <p>File .docx diproses di browser ini dan tidak pernah diunggah.</p>
      <p className="peringatan">
        {aturan.length} aturan dimuat, {belumDiverifikasi} di antaranya belum diverifikasi dengan PDF
        pedoman. Hasil pemeriksaan bukan jaminan lolos.
      </p>
    </main>
  )
}
