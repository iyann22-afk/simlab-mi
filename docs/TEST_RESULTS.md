# SILABSMI — Test Results

**Tanggal audit:** 3 Desember 2026 WIB

**Branch:** `fix/production-migration-reconciliation`

**Deployment Production terbaru:** `6078b63c5382f588b49a3c501591a95a736c9f77` — READY

**Fix jadwal fail-closed dan pesan error schema:** sudah dideploy dan diuji di `/jadwal`

| Tahap | Cakupan/command | Hasil | Catatan |
|---|---|---|---|
| Unit tests | `npm test` | PASS — 5 file, 58 test | Mencakup offline public query, schedule fallback/offline error, RPC role gate, error states, fail-closed lab filter, kesesuaian poster SOP/organisasi, visi–misi Profil, jumlah fasilitas yang konsisten di Beranda/Fasilitas/Dashboard, filter lab, dan source guard untuk form create teknisi tanpa provisioning akun. |
| TypeScript | `npm run build` menjalankan `tsc -b` | PASS | Tidak ada error TypeScript pada build akhir, termasuk perubahan form teknisi. |
| Production build | `npm run build` (Vite) | PASS | Build lokal selesai. PDF pembaruan berada di folder privat dan tidak ada di `public/` maupun `dist/`. Vercel production build commit `6078b63` berstatus READY. |
| Patch hygiene | `git diff --check` | PASS | Hanya warning normal konversi LF/CRLF Windows. |
| Supabase Production metadata | `list_migrations`; SELECT pada `information_schema.columns`, `pg_proc`, `pg_class`/privilege, `pg_policies`, `storage.buckets` | PASS sebagian; gap kritis terkonfirmasi | 7 migration remote tercatat, tetapi SQL body tidak tersedia untuk pemetaan. `students`, `lecturers`, `technicians` tidak ditemukan; `schedules` ada tanpa `day_of_week`/`workflow_status` dan `schedule_date` wajib. 5 RPC directory/jadwal/ekspor tidak ditemukan. RLS/grant/policy/bucket diperiksa sebagian; kebijakan public schedule mengizinkan baris bukan `dibatalkan`. Tidak ada SQL write, import, atau perubahan. |
| Runtime Production public pages | Browser read-only `https://simlab-mi.vercel.app/jadwal` setelah deployment `6078b63` | PASS (error surfaced); data jadwal BLOCKED | Environment Production terhubung. Query jadwal yang memakai `day_of_week` dan `workflow_status` gagal karena kolom tersebut tidak ada pada schema. Kode kini tidak menjalankan fallback tanpa workflow filter; UI menampilkan `[42703] column schedules.workflow_status does not exist` dan tombol retry. Dua request 400 masih terjadi sebagai hasil pemeriksaan schema; tidak ada lagi query fallback tanpa filter yang mengembalikan empty state. |
| Responsive Production | Viewport 360, 390, 768, 1366, 1440 | PASS terbatas | Tidak ada horizontal overflow pada halaman publik yang diuji. Browser mencatat document width sama dengan viewport layout pada seluruh ukuran. |
| Browser lokal Beranda/Fasilitas | `/` dan `/fasilitas` pada Vite preview hasil build | PASS terbatas | Beranda menampilkan 44 unit terhitung (40 PC + 4 switch), 40/40 PC baik, 10 PC SW1, dan 30 PC SW2. Fasilitas menampilkan spesifikasi, jumlah switch, TV/router tanpa kuantitas rekaan; filter SW1/SW2 menghasilkan 12/32 unit terhitung dan label ikut berubah. Data dinamis Supabase tidak disertifikasi oleh pemeriksaan ini. |
| Jadwal publik fail-closed | `fetchPublicSchedules`; regression test; browser Production | PASS (source/Production) | Jika query memerlukan fallback karena kolom `day_of_week` hilang, query berikutnya tetap memfilter `workflow_status = 'diterbitkan'`. Bila kolom workflow juga hilang, error PostgREST diteruskan dan ditampilkan; tidak ada query legacy tanpa filter. Schema jadwal Production tetap BLOCKED. |
| Responsive lokal Beranda/Fasilitas | Viewport 360, 390, 768, 1366, 1440 | PASS | `documentElement.scrollWidth` tidak melebihi viewport pada kedua halaman di seluruh ukuran yang diuji. |
| Navigasi mobile Production | Tombol `Toggle navigasi` 360px | PASS terbatas | Menu dapat dibuka; link publik tampil. |
| Responsive seluruh halaman admin | Viewport target dan menu sidebar | NOT TESTED | Tidak ada sesi terautentikasi yang dipakai. |
| QA Super Admin/Admin Lab/Kepala Lab/Teknisi/Dosen/Mahasiswa | Login dan route per role | NOT TESTED | Tidak ada akun uji sah yang digunakan. |
| RLS dan akses antarlaboratorium | Snapshot policy/grant Production read-only; query per-role pada database terisolasi | BLOCKED | Metadata menunjukkan RLS aktif pada `laboratories`, `profiles`, `schedules`; belum ada test role/cross-lab. Policy schedule publik tidak membedakan draft/published. Perlu schema terpetakan dan role uji pada database disposable. |
| Booking/pinjaman/import/approval/create/edit | Transactional tests pada database disposable | BLOCKED | Tidak ada DB disposable/backup restore yang tersedia; tidak melakukan write Production. |
| Parser jadwal dari sumber lokal | `parseJadwalHtml` pada `jadwal.html` lokal | PASS terbatas | 28 diterima (SW1 13, SW2 15), 114 dikecualikan, 0 perbedaan waktu cross-check Per Dosen. 9 baris perlu verifikasi assignment (SW1 4, SW2 5). Pemeriksaan lokal tidak menggantikan RPC bentrok Production. |
| RPC konflik jadwal pada database uji | `check_lab_schedule_conflicts` pada schema uji disposable | BLOCKED | RPC tidak ditemukan pada Production, dan tidak ada database rehearsal. Tidak ada write atau RPC transaksi ke Production. |
| Rehearsal migration pada branch Supabase | Membuat branch `recovery-rehearsal` | BLOCKED | Project berada pada paket yang tidak mendukung branching. Tidak ada local `psql`, Docker, atau Supabase CLI yang tersedia; branch tidak dibuat dan tidak ada biaya branch yang dikenakan. |
| Sumber DOCX mahasiswa | Pemeriksaan struktur dan identitas duplikat lokal, tanpa menampilkan isi personal | BLOCKED | 366 baris sumber; 352 NPM unik, 14 baris tanpa NPM valid, dan satu NPM berawalan `23` pada berkas gabungan angkatan 2024/2025. Pemilik mengonfirmasi status semua baris valid sebagai aktif dan baris prefix `23` sebagai angkatan 2024. CSV impor lokal dibuat; 14 baris tetap ditunda. Tidak ada data yang dikirim ke Supabase. |
| SOP preservation/publication | Periksa 10 draft dan workflow pada database uji | BLOCKED | Tidak membaca data SOP Production pada audit ini; tidak ada SOP dipublikasikan. |

## Browser runtime observation

Pada QA browser setelah deployment `6078b63`, Supabase terhubung dan halaman publik termuat. QA jadwal memastikan schema Production belum mendukung query jadwal:

- request jadwal memakai kolom `day_of_week` dan `workflow_status` yang tidak tersedia di Production;
- frontend sekarang meneruskan pesan `[42703] column schedules.workflow_status does not exist` dan tidak membaca jadwal tanpa filter;
- halaman publik tidak meminta login aplikasi;
- tidak ada halaman admin, akun, token, request header, atau aksi tulis yang digunakan.

Konfigurasi Production Vercel sudah tersedia (nilainya tidak dibaca/dicetak). Deployment `6078b63` berhasil dan memuat fix fail-closed serta pesan error. Production table/RPC gaps tetap ada.

## Perubahan source yang dites

- `src/services/publicData.ts` dan `src/pages/public/JadwalPage.tsx`: error koneksi; jadwal publik fail-closed dan menampilkan detail error schema tanpa query fallback yang menghapus filter workflow.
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

Hasil PASS lokal membuktikan test suite dan build source pada commit `6078b63`, bukan kecocokan schema Production, policy efektif, validitas data, performa backup, atau keberhasilan alur transaksi. Hasil browser merujuk deployment Production `6078b63` yang diuji secara read-only.
