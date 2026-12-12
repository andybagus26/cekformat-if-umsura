import { useRef, useState, type DragEvent } from 'react'

interface Props {
  onPilih: (file: File) => void
  sibuk: boolean
}

export function Unggah({ onPilih, sibuk }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [diatas, setDiatas] = useState(false)

  const lepas = (e: DragEvent) => {
    e.preventDefault()
    setDiatas(false)
    const file = e.dataTransfer.files[0]
    if (file && !sibuk) onPilih(file)
  }

  return (
    <div
      className={`unggah${diatas ? ' unggah--diatas' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDiatas(true)
      }}
      onDragLeave={() => setDiatas(false)}
      onDrop={lepas}
    >
      <p className="unggah__judul">Pilih file skripsi (.docx)</p>
      <p className="unggah__catatan">File dibaca di perangkat ini dan tidak diunggah ke mana pun.</p>
      <button type="button" className="tombol" disabled={sibuk} onClick={() => input.current?.click()}>
        {sibuk ? 'Memeriksa…' : 'Pilih file'}
      </button>
      <input
        ref={input}
        type="file"
        accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        hidden
        data-testid="input-file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onPilih(file)
          e.target.value = ''
        }}
      />
    </div>
  )
}
