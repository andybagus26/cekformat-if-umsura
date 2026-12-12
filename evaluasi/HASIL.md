# Hasil evaluasi

> Dibuat otomatis oleh `npm run evaluasi` (seed 2020). Jangan diedit manual; CI memeriksa file ini sama dengan hasil menjalankan ulang.

## Ringkasan

- Korpus: **78 dokumen sintetis** (1 dasar, 7 kontrol tanpa kesalahan, 30 dengan satu kesalahan, 40 dengan 2–4 kesalahan acak).
- Kesalahan yang disisipkan: **361** (satu kesalahan = satu pasangan aturan dan lokasi).
- Tertangkap sebagai `salah`: **333** (92,2%).
- Tidak dinyatakan salah, tetapi ditandai `cek_manual` di lokasi yang sama: **15** (4,2%).
- Terlewat sama sekali: **13** (3,6%).
- Alarm palsu (temuan `salah` yang bukan kesalahan sisipan): **0** dari 333 temuan `salah`, di 0 dari 78 dokumen. Presisi: 100,0%.
- Rata-rata temuan `cek_manual` per dokumen: 11,9.

## Per jenis kesalahan

Angka dihitung per kesalahan pada setiap dokumen yang memuat mutasi itu.

| ID | Kesalahan | Disisipkan | Tertangkap | Cek manual | Terlewat |
|---|---|---:|---:|---:|---:|
| M01 | Kertas A4 (section 2) | 7 | 7 | 0 | 0 |
| M02 | Kertas Letter (section 1) | 5 | 5 | 0 | 0 |
| M03 | Margin kiri 3 cm | 5 | 5 | 0 | 0 |
| M04 | Margin atas 3 cm | 7 | 7 | 0 | 0 |
| M05 | Margin kanan 2,5 cm | 6 | 6 | 0 | 0 |
| M06 | Margin bawah 2,5 cm | 4 | 4 | 0 | 0 |
| M07 | Satu paragraf isi Arial | 7 | 7 | 0 | 0 |
| M08 | Isi tabel Arial | 16 | 16 | 0 | 0 |
| M09 | Style Normal Calibri (seluruh dokumen) | 109 | 109 | 0 | 0 |
| M10 | Judul bab 14 pt | 20 | 20 | 0 | 0 |
| M11 | Judul bab tidak tebal | 23 | 22 | 1 | 0 |
| M12 | Caption 11 pt | 9 | 9 | 0 | 0 |
| M13 | Daftar pustaka 12 pt | 8 | 8 | 0 | 0 |
| M14 | Satu paragraf isi 11 pt | 2 | 2 | 0 | 0 |
| M15 | Satu paragraf isi spasi 1,5 | 6 | 6 | 0 | 0 |
| M16 | Satu paragraf isi spasi tepat 14 pt | 5 | 5 | 0 | 0 |
| M17 | Daftar pustaka spasi 1,15 | 10 | 10 | 0 | 0 |
| M18 | Style Normal spasi 2 (semua isi) | 46 | 44 | 0 | 2 |
| M19 | Nomor halaman rata kanan | 3 | 3 | 0 | 0 |
| M20 | Footer 2 cm dari tepi bawah | 2 | 2 | 0 | 0 |
| M21 | Nomor halaman di header | 2 | 2 | 0 | 0 |
| M22 | Bagian awal bernomor angka | 5 | 5 | 0 | 0 |
| M23 | Nomor BAB I tidak mulai dari 1 | 4 | 4 | 0 | 0 |
| M24 | Judul tabel di bawah tabel | 6 | 5 | 0 | 1 |
| M25 | Judul gambar di atas gambar | 7 | 7 | 0 | 0 |
| M26 | Judul tabel di bawah tabel, tanpa style Caption *(sulit)* | 11 | 0 | 0 | 11 |
| M27 | Judul "Bab 1 Pendahuluan" (angka Arab) 14 pt *(sulit)* | 4 | 0 | 4 | 0 |
| M28 | Paragraf isi pendek 12 pt *(sulit)* | 7 | 0 | 7 | 0 |
| M29 | Judul memakai font tema Calibri Light | 14 | 14 | 0 | 0 |
| M30 | Gutter 1 cm (margin kiri efektif 3,5 cm) *(sulit)* | 4 | 0 | 4 | 0 |

## Alarm palsu

Tidak ada temuan `salah` di luar kesalahan yang disisipkan.

## Kontrol (bukan kesalahan)

- K1: Margin kiri 2,55 cm (dalam toleransi)
- K2: Times New Roman lewat font tema
- K3: Spasi 1,15 lewat style Normal, docDefaults spasi 1
- K4: Kode program Courier New
- K5: Kalimat isi diawali "Tabel 1.1 menunjukkan"
- K6: Lampiran di section landscape
- K7: Subjudul bernomor tanpa style heading

## Batasan evaluasi

- Dokumen uji **sintetis** dan dibuat oleh pembuat pemeriksa yang sama, dari satu kerangka skripsi. Skripsi asli lebih beragam (template kampus, hasil salin-tempel, style bernama lokal, tabel tata letak), jadi akurasi pada dokumen nyata kemungkinan lebih rendah.
- Mutasi bertanda *(sulit)* sengaja dipilih sebagai kasus yang diperkirakan lolos dari aturan pasti, agar angka tidak hanya berisi kasus mudah.
- Pada putaran pertama ada 1 alarm palsu dan 3 kesalahan terlewat yang ternyata berasal dari **label kunci evaluasi yang keliru**, bukan dari pemeriksa: nomor halaman di section lampiran yang mewarisi footer section 2 memang salah, dan caption tanpa style Caption tidak terkena perubahan ukuran style Caption. Label diperbaiki di `korpus.ts`; kode pemeriksa tidak diubah untuk evaluasi ini.
- Rata-rata 11,9 temuan `cek_manual` per dokumen berarti pengguna tetap harus memeriksa sebagian hal sendiri. Sebagian besar berasal dari aturan pedoman yang ambigu (5 per dokumen) dan paragraf pendek yang jenisnya tidak pasti.
- Nilai aturan sendiri belum diverifikasi dengan PDF pedoman (`verified: false`); evaluasi ini mengukur apakah pemeriksa menerapkan aturan di file aturan, bukan apakah aturan itu benar.
