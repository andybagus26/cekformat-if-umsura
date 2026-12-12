# cekformat-if-umsura

Web pengecek format skripsi (.docx) untuk Program Studi Informatika Universitas Muhammadiyah Surabaya, berdasarkan *Pedoman Penulisan Skripsi Informatika UMSurabaya 2020*.

**Coba:** https://andybagus26.github.io/cekformat-if-umsura/

> **Hasil pemeriksaan bukan jaminan lolos.** Nilai aturan diekstrak otomatis dari PDF pedoman dan **belum diverifikasi manual** (`"verified": false`).

## Masalah

Revisi format (margin, ukuran kertas, font, spasi, posisi judul tabel/gambar) sering memakan waktu bimbingan yang seharusnya dipakai untuk membahas isi. Memeriksanya secara manual di Word rawan terlewat, karena satu paragraf bisa mewarisi format dari style, style induk, dan pengaturan default dokumen.

## Cakupan

- Membaca file `.docx` langsung di browser. **File tidak pernah diunggah ke server mana pun**; tidak ada backend dan tidak ada API AI.
- Memeriksa dengan aturan pasti dari [`rules/umsurabaya-if-2020.json`](rules/umsurabaya-if-2020.json), **bukan AI**.
- Yang diperiksa:
  - ukuran kertas (A5) dan margin, per section;
  - font Times New Roman dan ukuran huruf isi, caption, daftar pustaka, judul bab, judul sampul;
  - spasi baris isi (1,15) dan daftar pustaka (1);
  - posisi nomor halaman (footer, tengah, 1,25 cm dari tepi bawah) dan formatnya (romawi kecil untuk bagian awal, angka mulai BAB I);
  - judul tabel di atas tabel, judul gambar di bawah gambar.
- Setiap temuan berstatus `salah`, `sesuai`, atau `cek_manual`, disertai nilai yang ditemukan, nilai yang diharapkan, cuplikan paragraf, asal nilainya (misalnya `style "Normal"`), dan halaman pedoman.
- Bisa dipakai tanpa internet setelah dibuka sekali (PWA).

## Batasan

- Jika jenis paragraf (judul, isi, caption, daftar pustaka) tidak bisa dipastikan, hasilnya `cek_manual`, bukan ditebak. Contoh: caption tanpa style *Caption*, judul bab yang tidak diawali "BAB" dan angka romawi, paragraf yang sangat pendek.
- Bagian pedoman yang ambigu atau bertentangan selalu `cek_manual`: spasi abstrak, indentasi baris pertama, spasi sebelum/sesudah subjudul, ukuran subjudul, margin sampul.
- Belum ditangani: format dari style tabel dan penomoran otomatis (numbering), kotak teks, serta file `.doc` lama.
- Di luar cakupan: isi daftar pustaka, ejaan, perbaikan otomatis, dan pedoman kampus lain.

## Evaluasi

Pemeriksa diuji pada 78 dokumen sintetis berisi kesalahan yang sengaja disisipkan, termasuk kasus yang memang diperkirakan lolos. Hasil lengkap per jenis kesalahan ada di [`evaluasi/HASIL.md`](evaluasi/HASIL.md).

| | Jumlah |
|---|---:|
| Kesalahan disisipkan | 361 |
| Tertangkap sebagai `salah` | 333 (92,2%) |
| Ditandai `cek_manual` di lokasi yang sama | 15 (4,2%) |
| Terlewat sama sekali | 13 (3,6%) |
| Alarm palsu (temuan `salah` yang bukan kesalahan sisipan) | 0 dari 333 |
| Rata-rata temuan `cek_manual` per dokumen | 11,9 |

Yang terlewat: judul tabel di bawah tabel tanpa style *Caption* (11) dan spasi kalimat isi yang diawali "Tabel 1.1 menunjukkan…" (2).

Baca angka ini dengan hati-hati: dokumen uji **sintetis** dan dibuat oleh pembuat pemeriksa yang sama, dari satu kerangka skripsi. Skripsi asli lebih beragam, jadi akurasi pada dokumen nyata kemungkinan lebih rendah. Pada putaran pertama ada 1 alarm palsu dan 3 kesalahan terlewat yang ternyata berasal dari label kunci evaluasi yang keliru; label diperbaiki, kode pemeriksa tidak diubah. Angka ini juga belum menunjukkan apakah nilai aturannya sudah benar, karena aturan belum diverifikasi dengan PDF.

## Cara kerja

1. File `.docx` dibuka sebagai ZIP dengan JSZip, lalu XML-nya diparse dengan `DOMParser`.
2. Format setiap paragraf dihitung lewat pewarisan Word: `docDefaults` → style paragraf (rantai `basedOn`) → style karakter → format paragraf → format run, ditambah font tema.
3. Jenis paragraf ditentukan dengan aturan pasti (style dan pola teks), lalu dicocokkan dengan aturan pedoman.

Kode utama: [`src/docx/`](src/docx) (pembaca docx dan pewarisan style), [`src/cek/`](src/cek) (pemeriksa).

## Pengembangan

Butuh Node.js 22 atau lebih baru.

```sh
npm install
npm run dev        # server lokal
npm test           # unit test (Vitest)
npm run build      # build produksi + service worker
npm run fixture    # tulis ulang dokumen contoh di tests/fixtures/generated/
npm run evaluasi   # jalankan evaluasi dan tulis ulang evaluasi/HASIL.md
```

Dokumen contoh dan korpus evaluasi dibuat oleh script dengan teks karangan; repo ini tidak menyimpan dokumen mahasiswa maupun PDF pedoman.

## Sumber pedoman

[Pedoman TA Informatika UMSurabaya (PDF)](https://informatika.ft.um-surabaya.ac.id/assets/files/2fda8109-b8e7-11ed-8ce7-da16932944bc_Pedoman%20TA%20IF.pdf).

## Lisensi

[MIT](LICENSE)
