# Dokumentasi Database & Keamanan — SILABSMI (Sistem Informasi Laboratorium Software Prodi MI)

## Migration
1. `supabase/migrations/202612020001_initial_schema.sql` — 26 tabel utama (Master Data, Inventaris, Transaksi, Operasional, SOP, Informasi, Sistem), enum, constraint, index, dan trigger `updated_at`.
2. `supabase/migrations/202612020002_rls_and_security.sql` — Row Level Security aktif di seluruh tabel, helper `current_app_role()` yang membaca tabel `profiles` (bukan `user_metadata`), guard anti-eskalasi role, RPC transaksional (`import_inventory_batch`, `transition_loan_status`, `transition_sop_status`, `get_public_lab_summary`, `bootstrap_first_super_admin`), serta policy Storage bucket `sop-pdfs` dan `lab-media`.
3. `supabase/migrations/202612020003_rename_building_sakura.sql` — Mengubah default dan data gedung hanya untuk SW1/SW2.
4. `supabase/migrations/202612020004_official_sops.sql` — Menambahkan kategori dan SOP resmi secara insert-only; dokumen existing tetap utuh.
5. `supabase/migrations/202612020005_academic_directory.sql` — Menambahkan direktori mahasiswa/dosen serta relasi dan RPC import. Baca mahasiswa dibatasi untuk Super Admin/Admin Lab dan akun mahasiswa hanya pada baris identitas yang terhubung.
6. `supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql` — Menambahkan teknisi, workflow jadwal, detail booking, formulir pinjaman, serta reservasi stok saat persetujuan. Jadwal operasional tidak di-seed karena sumber `jadwal.html` resmi belum tersedia untuk diverifikasi; gunakan impor jadwal setelah sumber resmi disahkan.
7. `supabase/seed.sql` — Master data SW1/SW2, kategori inventaris dan SOP; konflik kategori tidak menimpa nilai existing.

Urutan dependency migration lokal: `0001` → `0002` → `0003` → `0004` → `0005` → `0006`. Migration `0006` berhenti jika konfigurasi bucket `loan-forms` berbeda atau stok tidak cukup untuk mempertahankan pinjaman berstatus `disetujui`; rekonsiliasi data harus dilakukan sebelum mencoba kembali. Migration tersebut tidak memasukkan atau menghapus jadwal yang sudah ada.

Direktori mahasiswa hanya dapat dibaca penuh oleh Super Admin dan Admin Lab; akun mahasiswa hanya dapat membaca baris yang ditautkan ke `auth.uid()`. Dosen belum memiliki daftar mahasiswa kelas: relasi pengampu-ke-kelas yang dapat diverifikasi belum tersedia. Jika dibutuhkan, implementasikan akses terbatas berdasarkan kelas dari jadwal yang benar-benar diajar setelah relasi tersebut dipastikan, bukan membuka tabel `students` secara luas. Kepala Lab, Kaprodi, Kajur, dan Teknisi juga tidak memperoleh akses baca direktori dari policy ini.

## Reservasi stok peminjaman

Migration `202612020006_silabmi_directory_schedules_loans.sql` menambahkan `loans.stock_reserved`. Persetujuan menjadi titik reservasi: RPC mengunci baris inventaris, memeriksa jumlah tersedia, lalu mengurangi stok dalam transaksi yang sama. Serah terima tidak mengurangi stok lagi. Penolakan setelah persetujuan dan pengembalian melepas reservasi satu kali. Migration menandai pinjaman aktif lama dan mencoba mereservasi pinjaman berstatus `disetujui`; migration berhenti dengan error jika stok tidak cukup agar admin dapat merekonsiliasi data sebelum penerapan.
