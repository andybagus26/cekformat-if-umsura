# cekformat-if-umsura

Web pengecek format skripsi (.docx) untuk Program Studi Informatika Universitas Muhammadiyah Surabaya, berdasarkan *Pedoman Penulisan Skripsi Informatika UMSurabaya 2020*.

> **Status:** dalam pengembangan. Belum bisa dipakai.

## Masalah

Revisi format (margin, ukuran kertas, font, spasi, posisi judul tabel/gambar) sering memakan waktu bimbingan yang seharusnya dipakai untuk membahas isi. Memeriksanya secara manual di Word rawan terlewat, karena satu paragraf bisa mewarisi format dari style, style induk, dan pengaturan default dokumen.

## Cakupan

- Membaca file `.docx` langsung di browser. **File tidak pernah diunggah ke server mana pun.**
- Memeriksa dengan aturan pasti yang tertulis di file aturan (`rules/`), **bukan AI**.
- Pemeriksaan yang direncanakan: ukuran kertas, margin, font, ukuran huruf, spasi, nomor halaman, dan posisi judul tabel/gambar.
- Setiap temuan berstatus `salah`, `sesuai`, atau `cek_manual`, disertai nilai yang ditemukan, nilai yang diharapkan, cuplikan paragraf, dan halaman pedoman.
- Bisa dipakai tanpa internet setelah dibuka sekali (PWA).

## Batasan

- **Hasil pemeriksaan bukan jaminan lolos.** Keputusan akhir ada pada dosen pembimbing dan pihak prodi.
- Nilai aturan diekstrak otomatis dari PDF pedoman dan **belum diverifikasi manual** (`"verified": false`) sampai dicocokkan dengan dokumen aslinya.
- Jika jenis paragraf (judul, isi, caption, daftar pustaka) tidak bisa dipastikan, hasilnya `cek_manual`, bukan ditebak.
- Bagian pedoman yang ambigu atau bertentangan (spasi abstrak, indentasi baris pertama, spasi sebelum/sesudah subjudul, ukuran subjudul, margin sampul) selalu `cek_manual`.
- Di luar cakupan: isi daftar pustaka, ejaan, perbaikan otomatis, dan pedoman kampus lain.

## Sumber pedoman

[Pedoman TA Informatika UMSurabaya (PDF)](https://informatika.ft.um-surabaya.ac.id/assets/files/2fda8109-b8e7-11ed-8ce7-da16932944bc_Pedoman%20TA%20IF.pdf). PDF pedoman sengaja tidak disimpan di repo ini.

## Lisensi

[MIT](LICENSE)
