import type { Ringkasan as DataRingkasan, Status } from '../cek'
import { LABEL_STATUS } from './status'

export type Filter = Status | 'semua'

interface Props {
  data: DataRingkasan
  filter: Filter
  onFilter: (f: Filter) => void
}

const URUTAN: Filter[] = ['semua', 'salah', 'cek_manual', 'sesuai']

export function Ringkasan({ data, filter, onFilter }: Props) {
  return (
    <div className="ringkasan" role="group" aria-label="Saring temuan menurut status">
      {URUTAN.map((f) => (
        <button
          key={f}
          type="button"
          className={`ringkasan__kartu ringkasan__kartu--${f}`}
          aria-pressed={filter === f}
          onClick={() => onFilter(f)}
        >
          <span className="ringkasan__angka">{f === 'semua' ? data.total : data[f]}</span>
          <span className="ringkasan__label">{f === 'semua' ? 'Semua' : LABEL_STATUS[f]}</span>
        </button>
      ))}
    </div>
  )
}
