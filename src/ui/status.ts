import type { Status } from '../cek'

export const LABEL_STATUS: Record<Status, string> = {
  salah: 'Salah',
  cek_manual: 'Cek manual',
  sesuai: 'Sesuai',
}

export const URUTAN_STATUS: Record<Status, number> = { salah: 0, cek_manual: 1, sesuai: 2 }
