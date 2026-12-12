/**
 * Pastikan hasil build bisa dipakai offline: service worker menyimpan index.html dan
 * semua aset, dan setiap ikon di manifest benar-benar ada. Jalankan setelah build.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dist = join(import.meta.dirname, '..', 'dist')
const galat: string[] = []

const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
const precache = new Set([...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]))

for (const wajib of ['index.html', 'manifest.webmanifest', ...readdirSync(join(dist, 'assets')).map((f) => `assets/${f}`)]) {
  if (!precache.has(wajib)) galat.push(`tidak ada di precache: ${wajib}`)
}

const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'))
for (const ikon of manifest.icons as { src: string }[]) {
  if (!existsSync(join(dist, ikon.src))) galat.push(`ikon manifest tidak ada: ${ikon.src}`)
}
if (!(manifest.icons as { sizes: string }[]).some((i) => i.sizes === '512x512')) galat.push('manifest butuh ikon 512x512')

const html = readFileSync(join(dist, 'index.html'), 'utf8')
if (!html.includes('manifest.webmanifest')) galat.push('index.html tidak menautkan manifest')

if (galat.length > 0) {
  console.error(galat.join('\n'))
  process.exit(1)
}
console.log(`PWA oke: ${precache.size} file di precache, ${manifest.icons.length} ikon.`)
