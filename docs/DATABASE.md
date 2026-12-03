# Dokumentasi Database & Keamanan — SILABSMI (Sistem Informasi Laboratorium Software Prodi MI)

## Migration
1. `supabase/migrations/202612020001_initial_schema.sql` — 26 tabel utama (Master Data, Inventaris, Transaksi, Operasional, SOP, Informasi, Sistem), enum, constraint, index, dan trigger `updated_at`.
2. `supabase/migrations/202612020002_rls_and_security.sql` — Row Level Security aktif di seluruh tabel, helper `current_app_role()` yang membaca tabel `profiles` (bukan `user_metadata`), guard anti-eskalasi role, RPC transaksional (`import_inventory_batch`, `transition_loan_status`, `transition_sop_status`, `get_public_lab_summary`, `bootstrap_first_super_admin`), serta policy Storage bucket `sop-pdfs` dan `lab-media`.
3. `supabase/migrations/202612020003_rename_building_sakura.sql` — Mengubah default dan nama gedung SW1/SW2. Migration ini tidak mengubah scope dokumen SOP existing.
4. `supabase/migrations/202612020004_official_sops.sql` — Menambahkan kategori `SOP-LAB-01`–`SOP-LAB-04` dan dokumen secara insert-only; kode kategori legacy `SOP-01`–`SOP-10` tidak dipakai ulang.
5. `supabase/migrations/202612020005_academic_directory.sql` — Menambahkan direktori mahasiswa/dosen serta relasi dan RPC import. Angkatan mahasiswa berupa integer 2000–2100. Baca mahasiswa/dosen dibatasi ke admin dan identitas pemilik yang terhubung.
6. `supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql` — Menambahkan teknisi, workflow jadwal, detail booking, formulir pinjaman, serta reservasi stok saat persetujuan. Kategori SOP K3 menggunakan `SOP-SMK3-016-2026`. Jadwal operasional tidak di-seed; sumber lokal harus diverifikasi pemilik sebelum impor.
7. `supabase/seed.sql` — Master data SW1/SW2, kategori inventaris dan SOP; jam operasional, kapasitas, dan jumlah perangkat dibiarkan kosong sampai dikonfirmasi pengelola.

Urutan dependency untuk database disposable baru: `0001` → `0002` → `0003` → `0004` → `0005` → `0006`, lalu `seed.sql`. Urutan ini tidak boleh langsung diterapkan ke Production SILABSMI: riwayat lokal dan remote belum direkonsiliasi; lihat `docs/PRODUCTION_MIGRATION_RECONCILIATION.md`. Migration `0006` dapat mengurangi `jumlah_tersedia` satu kali untuk pinjaman lama berstatus `disetujui`; ia berhenti jika stok tidak cukup atau konfigurasi bucket `loan-forms` bertentangan. Lakukan verifikasi data baca-saja dan backup sebelum rencana penerapan.

Direktori mahasiswa hanya dapat dibaca penuh oleh Super Admin dan Admin Lab; mahasiswa hanya dapat membaca baris yang ditautkan ke `auth.uid()`. Direktori dosen dan teknisi hanya dapat dibaca penuh oleh Super Admin/Admin Lab, sedangkan dosen/teknisi dapat membaca baris identitas sendiri jika tertaut ke akun. Kepala Lab, Kaprodi, dan Kajur tidak mendapat akses direktori luas. Akses dosen ke mahasiswa kelas belum tersedia karena relasi pengampu-ke-kelas terverifikasi belum tersedia.

## Reservasi stok peminjaman

Migration `202612020006_silabmi_directory_schedules_loans.sql` menambahkan `loans.stock_reserved`. Persetujuan menjadi titik reservasi: RPC mengunci baris inventaris, memeriksa jumlah tersedia, lalu mengurangi stok dalam transaksi yang sama. Serah terima tidak mengurangi stok lagi. Penolakan setelah persetujuan dan pengembalian melepas reservasi satu kali. Migration menandai pinjaman aktif lama dan mencoba mereservasi pinjaman berstatus `disetujui`; migration berhenti dengan error jika stok tidak cukup agar admin dapat merekonsiliasi data sebelum penerapan.

## Kompatibilitas query jadwal publik

Frontend mencoba RPC `get_public_schedules` terlebih dahulu. Hanya jika RPC tidak ditemukan (`PGRST202`), frontend memakai kolom publik dari schema jadwal lama dan mengikuti policy `status <> 'dibatalkan'`; error lain tetap ditampilkan. Schema lama tidak membedakan draft dari jadwal terbit, jadi jangan menyimpan draft ke schema tersebut. Fallback ini memperbaiki mismatch kolom, tetapi bukan pengganti migration/policy workflow publikasi.

## Ringkasan kuantitas fasilitas terverifikasi

Konfirmasi pemilik menetapkan satu Televisi LED Polytron pada SW1 dan satu pada SW2. Ringkasan publik menghitung 40 PC, 4 switch, dan 2 TV (total 46 unit); router tetap tidak dihitung karena jumlah/lokasi belum dikonfirmasi. Angka ini hanya ringkasan fasilitas, bukan catatan inventaris di Supabase.
