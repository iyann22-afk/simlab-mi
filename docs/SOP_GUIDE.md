# Panduan Manajemen SOP — SILABSMI (Sistem Informasi Laboratorium Software Prodi MI)

1. **Penyusunan Draft (Admin Lab)**: Buat draft baru atau perbarui dokumen SOP (`SOP-LAB-01` s.d. `SOP-LAB-04`), unggah PDF bila ada, lalu klik **Ajukan Pemeriksaan**. Kategori SOP laboratorium memakai namespace `SOP-LAB-*`; kode kategori legacy `SOP-01`–`SOP-10` dipertahankan dan tidak dipakai ulang.
2. **Pemeriksaan & Pengesahan (Kepala Lab)**: Kepala Lab dapat memeriksa, mengembalikan dengan status **Perlu Revisi**, menyetujui (**Disetujui**), atau menerbitkan (**Diterbitkan**).
3. **Publikasi**: Status `diterbitkan` tetap menjadi status pengesahan dokumen di database. Halaman publik `/sop` telah dihapus; poster SOP yang disediakan tersedia pada halaman `/layanan`.
4. **Perlindungan Arsip**: SOP yang sudah diterbitkan atau diarsipkan tidak dapat dihapus permanen.

## Materi yang diselaraskan dengan poster

Konten SOP offline di `src/data/officialSops.ts` mengikuti urutan pada poster yang tersedia di `public/`:

| Dokumen | Poster | Langkah yang ditampilkan |
|---|---|---|
| `SOP-LAB-01` — Pemakaian Komputer pada Saat Praktikum | `SOP Poster Laboratorium.png` | Masuk sesuai jadwal; duduk di tempat yang disediakan; periksa kelengkapan monitor, keyboard, mouse, dan CPU; nyalakan komputer/CPU/monitor; periksa perangkat keras dan lunak yang dibutuhkan; laporkan kendala kepada teknisi. |
| `SOP-LAB-02` — Mengakhiri Penggunaan Komputer | `SOP Poster Laboratorium.png` | Tutup perangkat lunak; matikan komputer dan monitor; rapikan meja, kursi, mouse, keyboard, dan monitor; tinggalkan ruang tanpa sampah atau barang pribadi. |
| `SOP-LAB-03` — Peminjaman Laboratorium Software | `Poster SOP Peminjaman Laboratorium Software.png` | Periksa jadwal di SILABSMI; isi form pada menu Layanan; pantau persetujuan Kepala Laboratorium; jika disetujui, koordinasikan persiapan dengan teknisi; jika ditolak, ajukan kembali jadwal. |
| `SOP-LAB-04` — Pemeriksaan Perangkat oleh Teknisi | `Poster SOP Pemeriksaan perangkat oleh teknisi.png` | Teknisi menyiapkan dan memeriksa perangkat sebelum/sesudah mata kuliah; merawat sesuai catatan kerusakan; ajukan kebutuhan penggantian/penambahan kepada Kepala Laboratorium untuk ditinjau dan, jika diterima, diteruskan ke UTP LAB Polinela. |

Perubahan ini menyelaraskan data fallback lokal yang diberi label offline. Dokumen SOP, status publikasi, revisi, dan approval pada database tidak diubah; verifikasi atau pembaruan konten database tetap memerlukan persetujuan dan proses resmi.

Halaman **Layanan** kini mengikuti tiga poster SOP di atas. URL lama `/sop` mengarah ke `/layanan`. Manajemen SOP dan seluruh dokumen draft tetap dipertahankan. Pusat Materi Praktikum dan Katalog Software dihapus dari navigasi serta UI aplikasi; tabel dan migration database terkait sengaja tidak dihapus atau diubah.
