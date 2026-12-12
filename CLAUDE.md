# CLAUDE.md: cekformat-if-umsura

Web pengecek format skripsi (.docx) Prodi Informatika UMSurabaya. Proyek portofolio. Jelaskan keputusan teknis singkat dalam bahasa Indonesia.

## Cara kerja (wajib)

1. Kerjakan langkah **berurutan, satu per satu**.
2. Setiap langkah: implementasi, jalankan test dan build yang relevan, commit, `git push`, lalu pastikan `git status` menunjukkan branch `main` sama dengan `origin/main`.
3. Baru lanjut ke langkah berikutnya **setelah push berhasil**. Tulis ringkasan 2-3 baris dan hash commit.
4. Kalau test gagal atau push gagal, berhenti dan laporkan. Jangan lanjut.
5. Satu langkah minimal satu commit yang berisi pekerjaan nyata. Jangan membuat commit kosong, commit pengisi, mengubah tanggal commit, atau `git push --force`.
6. Pakai format commit `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
7. Jangan commit dokumen mahasiswa asli, data pribadi, token, atau PDF pedoman. Fixture .docx untuk test dibuat oleh script dengan isi teks karangan.
8. Jangan minta atau menyimpan password/token. Kalau butuh login, minta pengguna menjalankan sendiri `gh auth login`.

## Prinsip produk

- Semua pemrosesan di browser. Tanpa backend, tanpa API AI, file tidak pernah diunggah.
- Pemeriksaan memakai aturan pasti dari `rules/`, bukan AI.
- Status temuan: `salah`, `sesuai`, `cek_manual`. Jangan pernah menyatakan dokumen "pasti lolos".
- Jenis paragraf yang tidak pasti → `cek_manual`.
- Aturan bertanda `"verified": false` sampai pengguna mencocokkannya dengan PDF pedoman.
