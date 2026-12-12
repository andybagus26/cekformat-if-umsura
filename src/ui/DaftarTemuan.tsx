import type { Temuan } from '../cek'
import { LABEL_STATUS } from './status'

interface Props {
  temuan: Temuan[]
  sumberPedoman: string
}

export function DaftarTemuan({ temuan, sumberPedoman }: Props) {
  if (temuan.length === 0) return <p className="kosong">Tidak ada temuan untuk filter ini.</p>

  return (
    <ul className="daftar">
      {temuan.map((t, i) => (
        <li key={i} className={`temuan temuan--${t.status}`}>
          <div className="temuan__kepala">
            <span className={`lencana lencana--${t.status}`}>{LABEL_STATUS[t.status]}</span>
            <h3 className="temuan__judul">{t.judul}</h3>
          </div>

          <dl className="temuan__nilai">
            <div>
              <dt>Ditemukan</dt>
              <dd>{t.ditemukan}</dd>
            </div>
            <div>
              <dt>Diharapkan</dt>
              <dd>{t.diharapkan}</dd>
            </div>
          </dl>

          <p className="temuan__lokasi">{t.lokasi}</p>
          {t.sumber && <p className="temuan__info">Asal nilai: {t.sumber}</p>}
          {t.alasan && <p className="temuan__info">{t.alasan}</p>}

          <p className="temuan__kaki">
            {t.halamanPedoman ? (
              <a href={`${sumberPedoman}#page=${t.halamanPedoman}`} target="_blank" rel="noreferrer">
                Pedoman hlm. {t.halamanPedoman}
              </a>
            ) : (
              <span>Halaman pedoman belum diketahui</span>
            )}
            {!t.aturanTerverifikasi && <span className="tag">aturan belum diverifikasi</span>}
          </p>
        </li>
      ))}
    </ul>
  )
}
