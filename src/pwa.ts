import { registerSW } from 'virtual:pwa-register'

/** Nama event yang dikirim saat semua aset sudah tersimpan untuk dipakai offline. */
export const EVENT_OFFLINE_SIAP = 'cekformat:offline-siap'

export function daftarkanServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  registerSW({
    immediate: true,
    onOfflineReady() {
      localStorage.setItem('cekformat:offline', '1')
      window.dispatchEvent(new Event(EVENT_OFFLINE_SIAP))
    },
  })
}

export const sudahSiapOffline = () => {
  try {
    return localStorage.getItem('cekformat:offline') === '1'
  } catch {
    return false
  }
}
