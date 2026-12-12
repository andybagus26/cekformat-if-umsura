import { useEffect, useMemo, useState } from 'react'
import { periksaDokumen, ringkas, type Temuan } from '../cek'
import { bukaDocx } from '../docx/baca'
import { adaAturanVerified, rapikan, type Catatan } from '../rapi'
import { namaRapi } from '../rapi/nama'
import type { FileAturan } from '../rules'
import { DaftarTemuan } from './DaftarTemuan'

interface Props {
  file: File
  rules: FileAturan
}

type Keadaan =
  | { tahap: 'awal' }
  | { tahap: 'proses' }
  | { tahap: 'gagal'; pesan: string }
  | { tahap: 'selesai'; data: Uint8Array; catatan: Catatan; sisa: Temuan[] }

export function Rapikan({ file, rules }: Props) {
  const [keadaan, setKeadaan] = useState<Keadaan>({ tahap: 'awal' })
  const [url, setUrl] = useState<string | null>(null)
  const bisa = adaAturanVerified(rules)
  const label = useMemo(() => new Map(rules.aturan.map((a) => [a.id, a.deskripsi])), [rules])

  // URL unduhan menunjuk salinan di memori; dibersihkan saat diganti atau komponen dilepas.
  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  const mulai = async () => {
    setKeadaan({ tahap: 'proses' })
    try {
      const h = await rapikan(await file.arrayBuffer(), rules)
      if (!h.ok) return setKeadaan({ tahap: 'gagal', pesan: h.pesan })
      const sisa = await periksaDokumen(await bukaDocx(h.data), rules)
      setUrl(
        h.perubahan.length === 0
          ? null
          : URL.createObjectURL(
              new Blob([h.data as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }),
            ),
      )
      setKeadaan({ tahap: 'selesai', data: h.data, catatan: { perubahan: h.perubahan, dilewati: h.dilewati }, sisa })
    } catch (e) {
      console.error(e)
      setKeadaan({ tahap: 'gagal', pesan: 'Terjadi kesalahan saat merapikan. File asli tidak berubah.' })
    }
  }

  const grup = (daftar: { aturanId: string }[]) => {
    const m = new Map<string, number>()
    for (const x of daftar) m.set(x.aturanId, (m.get(x.aturanId) ?? 0) + 1)
    return [...m.entries()]
  }

  return (
    <section className="rapikan" aria-labelledby="judul-rapikan">
      <h2 id="judul-rapikan" className="hasil__judul">
        Rapikan otomatis
      </h2>
      <p className="rapikan__catatan">
        Membuat <strong>salinan</strong> dengan format yang dibetulkan (kertas, margin, font, ukuran huruf, spasi). File asli
        tidak diubah dan tetap di perangkat ini.
      </p>

      {!bisa && (
        <p className="rapikan__nonaktif" id="rapikan-nonaktif">
          Belum tersedia: belum ada aturan yang dicocokkan dengan PDF pedoman. Rapikan otomatis hanya memakai aturan yang
          sudah diverifikasi.
        </p>
      )}

      {(keadaan.tahap === 'awal' || keadaan.tahap === 'proses' || keadaan.tahap === 'gagal') && (
        <button
          type="button"
          className="tombol"
          disabled={!bisa || keadaan.tahap === 'proses'}
          aria-describedby={bisa ? undefined : 'rapikan-nonaktif'}
          onClick={mulai}
        >
          {keadaan.tahap === 'proses' ? 'Merapikan…' : 'Rapikan otomatis'}
        </button>
      )}

      {keadaan.tahap === 'gagal' && (
        <p className="galat" role="alert">
          {keadaan.pesan}
        </p>
      )}

      {keadaan.tahap === 'selesai' && (
        <div aria-live="polite">
          {keadaan.catatan.perubahan.length === 0 ? (
            <p>Tidak ada yang perlu dirapikan untuk aturan yang sudah diverifikasi.</p>
          ) : (
            <>
              <h3 className="rapikan__sub">Yang akan diubah di salinan</h3>
              <ul className="rapikan__daftar">
                {grup(keadaan.catatan.perubahan).map(([id, n]) => (
                  <li key={id}>
                    <details>
                      <summary>
                        {label.get(id) ?? id}: {n} lokasi
                      </summary>
                      <ul>
                        {keadaan.catatan.perubahan
                          .filter((x) => x.aturanId === id)
                          .map((x, i) => (
                            <li key={i}>
                              {x.lokasi}: {x.dari} → {x.ke}
                            </li>
                          ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>

              <p className="peringatan">Buka hasilnya di Word dan cek tata letaknya sebelum dikumpulkan.</p>
              {url && (
                <a className="tombol tombol--tautan" href={url} download={namaRapi(file.name)}>
                  Unduh {namaRapi(file.name)}
                </a>
              )}
            </>
          )}

          {keadaan.catatan.dilewati.length > 0 && (
            <>
              <h3 className="rapikan__sub">Perlu dibetulkan manual</h3>
              <ul className="rapikan__daftar">
                {grup(keadaan.catatan.dilewati).map(([id, n]) => (
                  <li key={id}>
                    <details>
                      <summary>
                        {label.get(id) ?? id}: {n} lokasi
                      </summary>
                      <ul>
                        {keadaan.catatan.dilewati
                          .filter((x) => x.aturanId === id)
                          .map((x, i) => (
                            <li key={i}>
                              {x.lokasi}: {x.alasan}
                            </li>
                          ))}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}

          <h3 className="rapikan__sub">Hasil pemeriksaan ulang salinan</h3>
          <SisaTemuan sisa={keadaan.sisa} sumber={rules.pedoman.sumber} />
        </div>
      )}
    </section>
  )
}

function SisaTemuan({ sisa, sumber }: { sisa: Temuan[]; sumber: string }) {
  const r = ringkas(sisa)
  const salah = sisa.filter((t) => t.status === 'salah')
  return (
    <>
      <p data-testid="sisa-ringkasan">
        {r.salah} salah, {r.cek_manual} cek manual, {r.sesuai} sesuai.
      </p>
      {salah.length > 0 && <DaftarTemuan temuan={salah} sumberPedoman={sumber} />}
    </>
  )
}
