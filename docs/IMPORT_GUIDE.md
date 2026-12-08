# Panduan Import Excel & CSV — SILABSMI (Sistem Informasi Laboratorium Software Prodi MI)

1. Buka menu **Import Excel/CSV** (`/dashboard/import`).
2. Unduh template `.xlsx` atau `.csv`.
3. Isi kolom wajib: `kode_inventaris`, `nama_barang`, `kategori`, `ruangan` (`SW1` atau `SW2`), `jumlah`, dan `kondisi`.
4. Unggah file — sistem mem-parsing data menggunakan SheetJS tanpa langsung menyimpan ke database.
5. Periksa preview tabel, jumlah baris valid, baris error, dan deteksi duplikat `kode_inventaris`.
6. Centang opsi pembaruan data lama hanya jika memang ingin memperbarui aset berkode sama, lalu klik **Konfirmasi & Simpan ke Database**.
7. Penyimpanan berjalan transaksional melalui RPC PostgreSQL `import_inventory_batch` dan tercatat di riwayat import serta audit log.

## Direktori mahasiswa dan dosen

Template direktori mahasiswa hanya berisi header. Isi angkatan dengan bilangan bulat 2000–2100; NIM, nama, duplikat, dan status tetap divalidasi sebelum import. Tahun filter dan ringkasan mengikuti data existing serta tahun berjalan dan berikutnya. Angkatan lama tetap dibaca apa adanya.

Sumber mahasiswa berformat DOCX bukan format impor aplikasi; ubah ke XLSX/CSV dengan kolom `nim`, `nama_lengkap`, `angkatan`, `kelas`, `program_studi`, dan `status`. Jangan taruh berkas sumber pribadi di `public/`; berkas yang ditemukan dipindahkan ke `private-import-sources/` (diabaikan Git). CSV impor lokal berisi 352 baris dengan kolom `nim`; pemeriksaan menemukan 352 NIM tidak kosong dan unik. Empat belas baris terpisah yang belum siap tetap ditunda untuk koreksi. Validasi ini tidak menggantikan pemeriksaan resmi format NIM. Berkas DOCX tidak menyediakan email atau kelas.

Impor direktori tidak membuat akun autentikasi. Login SILABSMI menggunakan email; NPM bukan username yang didukung saat ini. Pembuatan akun memerlukan alamat email institusi yang terverifikasi dan sebaiknya memakai undangan/reset individual. Jangan gunakan NPM sebagai password atau membuat/menyimpan daftar password plaintext.

## Jadwal SW1 dan SW2

Parser juga menerima workbook `Jadwal Lab SW 1 dan SW 2.xlsx` dengan kolom `Hari`, `Lab`, `Jam`, `Kelas`, dan `Matakuliah`. Tahun akademik dan semester dibaca dari judul workbook. Nilai yang tidak disediakan sumber (angkatan, nomor semester, jenis sesi, dan dosen) tidak ditebak; baris tanpa penugasan dosen ditandai perlu verifikasi dan tetap masuk sebagai draf. Setiap baris mendapat `source_slot_key` deterministik agar impor ulang tidak membuat duplikat. Verifikasi dosen dan rentang tanggal berlaku sebelum menyetujui atau menerbitkan jadwal.
