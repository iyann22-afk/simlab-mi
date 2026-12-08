# SILABSMI — Test Results

**Tanggal audit:** 3 Desember 2026 WIB

**Branch:** `fix/production-migration-reconciliation`

**Deployment Production terbaru:** `6078b63c5382f588b49a3c501591a95a736c9f77` — READY

**Fix jadwal fail-closed dan pesan error schema:** sudah dideploy dan diuji di `/jadwal`

| Tahap | Cakupan/command | Hasil | Catatan |
|---|---|---|---|
| Unit tests | `npm test` | PASS — 7 file, 65 test | Mencakup offline public query, public lecturer/schedule RPC whitelist, fallback jadwal legacy hanya saat RPC tidak ditemukan dengan field publik terpilih, larangan field identitas mahasiswa pada jadwal publik/dashboard, filter lab RPC, mahasiswa tetap mendapat dashboard tanpa akses modul jadwal internal, RPC role gate, error states, fail-closed lab filter, poster SOP/organisasi, visi–misi Profil, ringkasan fasilitas konsisten, form teknisi tanpa provisioning akun, dan pembatasan HTTP Supabase hanya untuk loopback saat development. |
| TypeScript | `npm run build` menjalankan `tsc -b` | PASS | Tidak ada error TypeScript pada build akhir, termasuk perubahan form teknisi. |
| Production build | `npm run build` (Vite) | PASS | Build lokal selesai. PDF pembaruan berada di folder privat dan tidak ada di `public/` maupun `dist/`. Vercel production build commit `6078b63` berstatus READY. |
| Frontend lokal di Laragon | `npm run dev -- --host 127.0.0.1`, process env dari Supabase lokal; HTTP GET `/` | PASS terbatas | Vite menjawab HTTP 200 di `http://127.0.0.1:5173`; hanya bind loopback. `.env.local` tidak dibaca/diubah. Database MySQL bernama `silabsmi` tidak dipakai oleh client Supabase/Postgres aplikasi. |
| Patch hygiene | `git diff --check` | PASS | Hanya warning normal konversi LF/CRLF Windows. |
| Supabase Production metadata/migration bodies | `list_migrations`; SELECT pada `supabase_migrations.schema_migrations.statements`, catalog kolom/enum/constraint/index/trigger/grant/policy/routine | PASS (snapshot); BLOCKED (rehearsal) | 7 body remote berhasil dibaca. Remote initial schema dan seed berbeda dari source lokal pada gedung/jam operasi; tidak semua body/RLS dipetakan satu per satu. `students`, `lecturers`, `technicians` serta RPC directory/jadwal tidak ditemukan. `schedules` berisi 0 baris, `schedule_date NOT NULL`, tanpa `day_of_week`/`workflow_status`; public policy membaca semua status selain `dibatalkan`. Tidak ada SQL write/import. |
| Supabase hosted branch rehearsal | Create branch `schedule-rehearsal` setelah estimasi/izin biaya | BLOCKED | Supabase menolak pembuatan branch: branching hanya tersedia pada paket Pro atau di atasnya. Tidak ada branch atau perubahan Production. |
| Supabase local migration rehearsal | `supabase start`; read-only cek migration ledger, RPC grants, tabel, dan API anonim | PASS (startup lokal); BLOCKED (Production) | Seluruh tujuh migration lokal berhasil diterapkan pada database Docker lokal. `seed.sql` dinonaktifkan melalui `supabase/config.toml`; tidak ada dependency manifest yang diubah. Migration sendiri memasukkan 17 dosen, 1 teknisi, dan 5 SOP diterbitkan yang belum terverifikasi sumbernya; RPC publik mengembalikan 9 dosen. Postgres/REST/Kong/Studio sehat; Vector berulang kali restart akibat koneksi Docker log source. Jangan promosikan data/migration ini ke Production sebelum provenance dan SQL remote direkonsiliasi. |
| Runtime Production public pages | Browser read-only `https://simlab-mi.vercel.app/jadwal` | BLOCKED (frontend lama); data jadwal BLOCKED | Deployment Production yang diperiksa masih menampilkan `[42703] column schedules.workflow_status does not exist`. Source lokal kini memakai `get_public_schedules`, lalu hanya jika RPC hilang memakai query schema lama ber-field publik dan mengikuti policy status Production. Perubahan belum didorong/deploy; jumlah jadwal Production yang tercatat sebelumnya 0. |
| Responsive Production | Viewport 360, 390, 768, 1366, 1440 | PASS terbatas | Tidak ada horizontal overflow pada halaman publik yang diuji. Browser mencatat document width sama dengan viewport layout pada seluruh ukuran. |
| Browser lokal Beranda/Fasilitas | `/` dan `/fasilitas` pada Vite preview hasil build | PASS terbatas | Beranda menampilkan 46 unit terhitung (40 PC + 4 switch + 2 TV), 40/40 PC baik, 10 PC SW1, dan 30 PC SW2. Fasilitas menampilkan jumlah TV satu per lab; filter SW1/SW2 menghasilkan 13/33 unit terhitung dan label ikut berubah. Router tetap tanpa kuantitas karena belum terkonfirmasi. Data dinamis Supabase tidak disertifikasi oleh pemeriksaan ini. |
| Data publik dosen/jadwal dan privasi mahasiswa | Source contracts, migration SQL; `npm test` dan build lokal | PASS (source); BLOCKED (Production) | Dosen dan jadwal disajikan melalui RPC whitelist. Jadwal tidak mengirim `student_name`, penguji, catatan, atau metadata internal; dashboard mahasiswa memakai RPC jadwal terbit dengan filter lab, sedangkan modul jadwal internal dibatasi ke role staff. Tabel mahasiswa tetap ber-RLS untuk pengguna dashboard yang berhak. RPC dan migration baru belum diterapkan di Production. |
| Responsive lokal Beranda/Fasilitas | Viewport 360, 390, 768, 1366, 1440 | PASS | `documentElement.scrollWidth` tidak melebihi viewport pada kedua halaman di seluruh ukuran yang diuji. |
| Navigasi mobile Production | Tombol `Toggle navigasi` 360px | PASS terbatas | Menu dapat dibuka; link publik tampil. |
| Responsive seluruh halaman admin | Viewport target dan menu sidebar | NOT TESTED | Tidak ada sesi terautentikasi yang dipakai. |
| QA Super Admin/Admin Lab/Kepala Lab/Teknisi/Dosen/Mahasiswa | Login dan route per role | NOT TESTED | Tidak ada akun uji sah yang digunakan. |
| RLS dan akses antarlaboratorium | Snapshot policy/grant lokal; request anonim REST ke direktori/jadwal; query per-role pada database terisolasi | PASS terbatas (anon lokal); BLOCKED (role matrix/Production) | RLS aktif pada tabel yang diuji; request anonim langsung ke `students`, `lecturers`, `technicians`, dan `schedules` mendapat HTTP 401. RPC publik dosen/jadwal berfungsi. Skenario role terautentikasi, akses silang SW1/SW2, dan policy efektif Production belum diuji. |
| Booking/pinjaman/import/approval/create/edit | Transactional tests pada database lokal dengan fixture/akun terverifikasi | BLOCKED | Database lokal tersedia, tetapi belum ada fixture operasional atau akun uji terverifikasi. Tidak ada transaksi/import yang dijalankan; Production tidak diubah. |
| Parser jadwal dari sumber lokal | `parseJadwalHtml` pada `jadwal.html` lokal | PASS terbatas | 28 diterima (SW1 13, SW2 15), 114 dikecualikan, 0 perbedaan waktu cross-check Per Dosen. 9 baris perlu verifikasi assignment (SW1 4, SW2 5). Pemeriksaan lokal tidak menggantikan RPC bentrok Production. |
| RPC konflik jadwal | Catalog signature/grant lokal; uji eksekusi dengan role authenticated | PASS (signature/grant lokal); BLOCKED (role test/Production) | `check_lab_schedule_conflicts` tersedia lokal, hanya authenticated yang mendapat execute; belum dipanggil sebagai role authenticated. RPC belum ditemukan di Production dan tidak ada write ke Production. |
| Uji transaksi/import berbasis role | Skenario import, approval, stok, dan booking dengan identitas uji | BLOCKED | Stack schema lokal sudah hidup, tetapi tidak ada fixture operasional/akun uji terverifikasi. Tidak ada import atau transaksi yang dijalankan; jangan mengarang data untuk uji. |
| Sumber DOCX mahasiswa | Pemeriksaan struktur dan identitas duplikat lokal, tanpa menampilkan isi personal | BLOCKED | 366 baris sumber; 352 NPM unik, 14 baris tanpa NPM valid, dan satu NPM berawalan `23` pada berkas gabungan angkatan 2024/2025. Pemilik mengonfirmasi status semua baris valid sebagai aktif dan baris prefix `23` sebagai angkatan 2024. CSV impor lokal dibuat; 14 baris tetap ditunda. Tidak ada data yang dikirim ke Supabase. |
| SOP preservation/publication | Local migration results dibandingkan dengan baseline 10 draft Production | BLOCKED | Local migrations membuat 5 SOP berstatus `diterbitkan` dengan provenance belum terverifikasi. Baseline 10 SOP draft Production tidak ditulis/diubah; jangan terapkan migration SOP tersebut sebelum rekonsiliasi sumber dan SQL. |

## Browser runtime observation

Pada QA browser read-only, Supabase terhubung dan halaman publik termuat. QA jadwal memastikan schema Production belum mendukung query jadwal lama:

- request jadwal memakai kolom `day_of_week` dan `workflow_status` yang tidak tersedia di Production;
- frontend sekarang meneruskan pesan `[42703] column schedules.workflow_status does not exist` dan tidak membaca jadwal tanpa filter;
- halaman publik tidak meminta login aplikasi;
- tidak ada halaman admin, akun, token, request header, atau aksi tulis yang digunakan.

Perbaikan frontend lokal sekarang mencoba RPC jadwal ber-whitelist terlebih dahulu. Jika RPC belum tersedia (`PGRST202`), fallback memakai hanya kolom jadwal publik pada schema Production lama, mengecualikan status `dibatalkan`, dan memetakan laboratorium aktif. Fallback tidak memakai `workflow_status`, `student_name`, `examiners`, `notes`, atau metadata internal. Production belum menerima perubahan ini; karena tabel jadwal Production sebelumnya 0 baris, hasil setelah deploy akan berupa empty state, bukan data jadwal.

Konfigurasi Production Vercel sudah tersedia (nilainya tidak dibaca/dicetak). Deployment `6078b63` berhasil dan memuat fix fail-closed serta pesan error. Production table/RPC gaps tetap ada.

## Perubahan source yang dites

- `src/services/publicData.ts`, `src/pages/public/JadwalPage.tsx`, dan `src/pages/admin/DashboardOverviewPage.tsx`: jadwal publik/mahasiswa memakai loader bersama. Loader menggunakan RPC ber-whitelist; hanya saat RPC tidak ditemukan ia memakai fallback schema lama dengan allowlist field, status non-batal sesuai RLS lama, dan lab aktif. Error lain tetap diteruskan.
- `src/pages/public/DosenPage.tsx`, `src/App.tsx`, dan `src/components/layout/PublicNavbar.tsx`: route `/dosen` publik menampilkan nama dan ringkasan akademik, tanpa NIP, NIDN, email, atau data akun.
- `src/services/publicData.ts`, `src/pages/public/JadwalPage.tsx`, `src/pages/public/HomePage.tsx`, dan migration `0006`: jadwal publik memakai RPC ber-whitelist yang hanya mengembalikan jadwal terbit dan tidak mengungkap nama mahasiswa; publikasi baru default-nya `draft`.
- `src/pages/admin/LabSchedulePage.tsx`: tidak memanggil conflict RPC admin-only untuk role baca/approval.
- `src/pages/admin/LabSchedulePage.tsx`: menampilkan error koneksi ketika Supabase client tidak tersedia; halaman jadwal tidak lagi berakhir dalam tampilan kosong tanpa diagnosis.
- `src/pages/admin/UsersAndSettingsPages.tsx`: tidak menampilkan empty state jika directory query gagal.
- `src/pages/admin/UsersAndSettingsPages.tsx`: form create direktori teknisi dibatasi role `directory.write`, validasi nama/lab, dan hanya menautkan akun yang sudah ada; tidak membuat akun/password. Test memeriksa kontrak source, bukan menulis ke database.
- `src/contexts/AuthContext.tsx` dan `src/components/auth/ProtectedRoute.tsx`: error profil autentikasi terlihat dan dapat di-retry.
- `src/contexts/LabFilterContext.tsx` dan pemanggil di halaman dashboard, inventaris, booking, komputer, jadwal, pinjaman, laporan, maintenance, dan helpdesk: query filter SW1/SW2 fail-closed jika master lab gagal di-resolve; error ditangkap loader.
- `src/data/officialSops.ts` dan `src/pages/public/OrganisasiPage.tsx`: konten SOP fallback diselaraskan dengan poster dan halaman organisasi menampilkan poster struktur saja.
- `src/pages/public/ProfilPage.tsx`: visi dan lima misi Program Studi yang diberikan ditampilkan terpisah dari data dinamis laboratorium.
- `src/data/verifiedFacilities.ts`, `src/pages/public/HomePage.tsx`, `src/pages/public/FasilitasPage.tsx`, dan `src/pages/admin/DashboardOverviewPage.tsx`: memakai jumlah fasilitas terkonfirmasi yang sama; Home/Fasilitas/Dashboard membedakan ringkasan dokumen dari catatan aset Supabase, dan filter Fasilitas membatasi angka/keterangan ke lab yang dipilih.
- `src/pages/admin/LabSchedulePage.tsx` dan `src/pages/admin/LecturersPage.tsx`: error schema tidak lagi menyatakan migration tertentu pasti belum diterapkan; operasi jadwal diblokir saat pemeriksaan konflik gagal dan retry tersedia.
- `src/pages/admin/UsersAndSettingsPages.tsx` dan migration proposal `202612030001_technician_export_audit.sql`: ekspor teknisi XLSX/CSV menulis audit event admin-only terlebih dahulu; belum diterapkan ke Production.
- `src/utils/__tests__/criticalRemediation.test.ts`: regression tests untuk behavior di atas, termasuk teks visi dan lima misi.

## Pemeriksaan sumber data lokal

Dokumen mahasiswa, HTML jadwal, dan PDF spesifikasi dipindahkan dari `public/` ke `private-import-sources/` yang diabaikan Git agar tidak ikut tersaji sebagai aset web. PDF memuat pengenal perangkat/akun yang tidak digunakan pada UI; hanya spesifikasi umum yang disetujui pemilik ditampilkan. Pemeriksaan dilakukan lokal tanpa mengirim data atau menulis ke Supabase. CSV mahasiswa lokal berisi 352 baris dengan cohort 2024: 100, 2025: 100, dan 2026: 152; 14 baris tanpa NPM valid tercatat terpisah untuk koreksi. Berkas DOCX tidak menyediakan email. Jadwal berhasil diparse oleh fungsi aplikasi yang sudah ada; 9 baris berstatus `needs_verification` harus ditinjau sebelum disimpan sebagai draft.

## Batas kesimpulan

Hasil PASS lokal membuktikan test suite/build source yang tercatat serta bahwa tujuh migration lokal dapat diterapkan pada database Docker kosong; hasil tersebut bukan bukti kecocokan schema Production, provenance data migration, policy efektif untuk tiap role/laboratorium, performa backup, atau keberhasilan alur transaksi. Hasil browser merujuk deployment Production `6078b63` yang diuji secara read-only. Tidak ada migration, seed, import, atau write ke Production.
