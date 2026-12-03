# SILABSMI — Runtime QA & Demo Readiness

**Waktu pemeriksaan:** 3 Desember 2026 WIB
**Branch:** `fix/production-migration-reconciliation`
**Rekomendasi:** **NOT READY untuk demo operasional penuh.** Public shell dapat dibuka dan beberapa halaman publik memuat data, tetapi seluruh halaman internal terlindungi sesi yang tidak tersedia. Login tidak dikirim, transaksi tidak dibuat, dan tidak ada perubahan Supabase.

## Metode dan batas bukti

- Menjalankan Vite lokal di `http://127.0.0.1:5173/` dan memeriksa halaman melalui browser automation yang tersedia. Tidak menambah dependency.
- Membuka halaman publik dan menunggu pemuatan async; mencoba URL internal langsung untuk memastikan perilaku tanpa sesi.
- Tidak mengisi/mengirim login, booking, pinjaman, atau form lain. Tidak memeriksa atau mencetak `.env.local`.
- Browser console/warn-error log: tidak ada pesan error yang tercatat selama navigasi.
- Browser runtime yang tersedia tidak menyediakan pemeriksaan HTTP response/status Network. Karena itu status HTTP/API mentah **NOT TESTED**. Tidak ada PGRST205 atau pesan missing column pada UI/console yang terlihat; hal ini bukan bukti bahwa semua endpoint bebas error.
- Data yang tampil berasal dari konfigurasi lokal aplikasi yang terhubung ke Supabase. Target proyek Supabase tidak diverifikasi dalam QA ini; semua interaksi backend dari halaman yang dikunjungi berupa pemuatan/pembacaan.

## Hasil seluruh halaman yang diminta

| Halaman | Bisa dibuka | Data / API yang terlihat | Console / Network | Fungsi dan status demo |
|---|---|---|---|---|
| Login (`/login`) | PASS | Form email dan kata sandi tampil. Tidak mencoba login. | Console kosong; HTTP status NOT TESTED. | **BLOCKED** untuk uji sesi/role; perlu akun uji dan pemilik memasukkan kredensial sendiri. |
| Dashboard (`/dashboard`) | Redirect ke `/login` | Konten dashboard tidak termuat tanpa sesi. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi authenticated. |
| Informasi Laboratorium (`/profil`) | PASS | Dua lab tampil. Runtime menunjukkan SW1 kapasitas 35, komputer 10; SW2 kapasitas 38, komputer 30; jam 07.00–20.30 WIB. Tata tertib kosong. | Console kosong; HTTP status NOT TESTED. | **PARTIAL**. Konten dapat didemokan setelah pemilik memverifikasi jam operasi yang tampil terhadap sumber resmi. |
| Komputer (`/dashboard/komputer`) | Redirect ke `/login` | Data workstation tidak termuat. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi. |
| Inventaris (`/dashboard/inventaris`) | Redirect ke `/login` | Data aset tidak termuat. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi. |
| Direktori Mahasiswa (`/dashboard/mahasiswa`) | Redirect ke `/login` | Direktori tidak termuat. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi. |
| Direktori Dosen (`/dashboard/dosen`) | Redirect ke `/login` | Direktori tidak termuat. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi. |
| Direktori Teknisi (`/dashboard/teknisi`) | Redirect ke `/login` | Direktori tidak termuat. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi. |
| Jadwal (`/jadwal`, `/dashboard/jadwal-sw1`, `/dashboard/jadwal-sw2`) | Publik PASS; internal redirect ke `/login` | Halaman publik selesai memuat dan menampilkan “Belum Ada Jadwal Sesuai Filter”. Jadwal SW1/SW2 internal tidak dibuka. | Console kosong; HTTP status NOT TESTED. | Publik hanya mendemokan empty state; pengelolaan jadwal **BLOCKED**. Tidak ada data jadwal contoh dibuat. |
| Booking (`/layanan`, `/dashboard/booking`) | Informasi publik PASS; internal redirect ke `/login` | Halaman layanan menjelaskan booking; tidak mengirim pengajuan. | Console kosong pada navigasi; Network status NOT TESTED. | Pengajuan aktual **BLOCKED** tanpa sesi dan tidak diuji. |
| Peminjaman/pengembalian (`/layanan`, `/dashboard/peminjaman`, `/dashboard/pengembalian`) | Informasi publik PASS; internal redirect ke `/login` | Halaman layanan menjelaskan alur; tidak membuat atau mengubah pinjaman. | Console kosong pada navigasi; Network status NOT TESTED. | Transaksi **BLOCKED** tanpa sesi dan tidak diuji. |
| SOP (`/sop`, `/dashboard/sop`) | Snapshot Production sebelumnya: publik PASS; internal redirect ke `/login` | 10 pilihan kategori tampil, tetapi tidak ada SOP berstatus terbit. Perubahan source terbaru mengarahkan `/sop` ke `/layanan`, tempat poster SOP ditautkan; `/dashboard/sop` tetap dipertahankan. | Production belum dideploy ulang; browser QA perubahan redirect NOT TESTED. | Halaman SOP publik dihapus dari source; data draft dan manajemen SOP tetap utuh. |
| Pengaturan dan pengguna (`/dashboard/pengaturan`, `/dashboard/pengguna`) | Redirect ke `/login` | Konten pengaturan/manajemen pengguna tidak termuat. | Console kosong; API halaman tidak terjangkau. | **BLOCKED** tanpa sesi/role. |

## Halaman publik pendukung yang diperiksa

| Halaman | Hasil | Temuan |
|---|---|---|
| Beranda (`/`) | PASS | Halaman terbuka. Ringkasan menampilkan 0 aset, 0 unit kondisi baik, 0 workstation, dan 0 software. SW1/SW2 menampilkan data ringkas; agenda dan pengumuman kosong. |
| Fasilitas & software (`/fasilitas`) | PASS | Dua laboratorium termuat dengan ringkasan 0 aset/komputer; katalog software kosong dengan pesan empty state. |
| Struktur organisasi (`/organisasi`) | PASS | Empty state “Data Pengurus Belum Diterbitkan”. Tidak ada personel contoh. |
| Layanan (`/layanan`) | PASS | Informasi layanan dan tautan masuk tampil; tidak mencoba tindakan yang memerlukan sesi. |

## Error, penyebab, prioritas

| Temuan | Bukti runtime | Penyebab yang dapat dipastikan | Prioritas |
|---|---|---|---|
| Fitur internal tidak dapat diuji | Semua URL `/dashboard/*` yang dicoba kembali ke `/login`. | Browser tidak memiliki sesi authenticated dan tidak tersedia akun uji yang dapat dipakai tanpa memasukkan kredensial. | **P0 untuk melanjutkan QA** — pemilik menjalankan sesi uji atau menyediakan akun uji; kredensial tidak dimasukkan ke log/laporan. |
| Jam operasi tampil di profil | UI memuat “07.00–20.30 WIB” untuk kedua lab. | Asal/provenance nilai tidak dapat dibuktikan dari tampilan runtime; target Supabase juga tidak dikonfirmasi. | **P1** — verifikasi dengan sumber resmi sebelum menjadikan informasi ini bagian demo publik. |
| Banyak bagian publik kosong | Jadwal, software, organisasi, SOP terbit, dan tata tertib menampilkan empty state setelah load. | UI menerima kondisi tanpa baris yang ditampilkan; tidak ada pesan error UI/console. Penyebab akhirnya tidak dikonfirmasi melalui HTTP response. | **P1 untuk demo konten** — tampilkan hanya jika empty state memang pantas diperlihatkan; jangan isi dengan data fiktif. |
| Status HTTP / error API tidak terinspeksi | Tool browser menyediakan DOM dan console log, bukan panel Network/status response pada sesi ini. | Keterbatasan observabilitas QA, bukan bukti sukses atau gagal endpoint. | **P1 untuk verifikasi teknis** — ulangi pemeriksaan HTTP/API secara read-only dan sanitasi header/token. |
| Tidak terlihat crash halaman | Seluruh halaman publik yang dibuka menghasilkan DOM/title; halaman internal diarahkan ke login; tidak ada console error/warning tercatat. | Tidak ada crash yang teramati pada cakupan navigasi ini. | **PASS terbatas** — bukan pengganti uji fitur dengan role. |

## Keputusan demonstrasi

- **Layak untuk demo terbatas:** beranda, profil laboratorium setelah verifikasi jam operasi, halaman layanan sebagai informasi, dan fasilitas dengan empty state yang disengaja.
- **Bisa ditampilkan hanya dengan narasi keterbatasan:** jadwal kosong, katalog software kosong, struktur organisasi belum diterbitkan, dan belum ada SOP resmi yang terbit.
- **Belum layak untuk demo operasional:** dashboard, komputer, inventaris, seluruh direktori, jadwal internal, booking, peminjaman/pengembalian, manajemen SOP, pengaturan, dan pengguna. Semua terhalang login/role dan belum diuji dengan akun yang sah.
- **Tidak ada data fiktif yang dibuat.** Tidak ada transaksi atau perubahan backend yang dilakukan.

## Langkah berikutnya

1. Pemilik memverifikasi jam operasi yang terlihat di profil dengan sumber resmi.
2. Jalankan sesi QA terjadwal menggunakan akun uji resmi yang dimasukkan langsung oleh pemilik, lalu ulangi halaman dashboard sesuai role tanpa submit transaksi.
3. Ulangi pemeriksaan HTTP/API read-only untuk mencatat status dan pesan schema error yang benar-benar diterima; jangan menyalin header/token.
4. Jika halaman kosong memang diharapkan, pastikan pemilik menyetujui empty state untuk presentasi. Jangan menambah data contoh untuk menutupinya.

**Status keseluruhan: NOT READY untuk demo operasional penuh; READY terbatas untuk presentasi halaman publik setelah jam operasi dikonfirmasi.** Tidak ada commit, push, merge, deployment, atau perubahan Supabase pada QA ini.
