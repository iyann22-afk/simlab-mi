# SILABSMI — Laporan Remediasi Pre-Production

**Keputusan: NOT READY untuk Production.** Perbaikan source selesai dan QA frontend lokal lulus. Pemetaan migration Production dan validasi database masih blocked karena isi SQL remote dan database disposable tidak tersedia.

## Baseline dan batas tindakan

- Branch: `fix/production-migration-reconciliation`
- HEAD/baseline: `917b1b787b3adad82a031b51c9aba03e2033e5c2`
- Perubahan pada branch ini belum di-commit atau di-push.
- Tidak ada koneksi atau perubahan ke Supabase Production, tidak ada deployment, dan tidak ada data lokal yang dihapus.
- `.env.local` tidak dibaca. Audit Git sebelumnya menyatakan file tersebut tidak terlacak; verifikasi ulang statusnya dilakukan tanpa membaca nilainya.

## Remediasi

- Memindahkan kategori SOP baru ke namespace `SOP-LAB-*` dan `SOP-SMK3-016-2026`, menjaga kode kategori legacy dan mencegah pemetaan dokumen baru ke kategori lama.
- Menghapus update massal `sop_documents.scope` dari migration perubahan nama gedung agar draft SOP yang sudah ada tidak ikut diubah.
- Mengganti batas angkatan statis dengan validasi bilangan bulat 2000–2100 pada database, importer, form, dan tampilan; template mahasiswa tidak lagi memuat contoh identitas.
- Mempersempit pembacaan direktori dosen/teknisi menjadi admin yang berwenang dan identitas milik sendiri; memperketat pembacaan jadwal draft dan file pinjaman.
- Menambahkan pembatasan EXECUTE eksplisit untuk helper internal dan trigger `SECURITY DEFINER`, sambil mempertahankan akses helper role yang dipakai policy RLS.
- Mengosongkan jam operasi seed yang belum terverifikasi.
- Menyusun [rekonsiliasi migration Production](PRODUCTION_MIGRATION_RECONCILIATION.md) berisi daftar versi, kandidat pemetaan tanpa klaim kesamaan, dependency, risiko data, dan query pemeriksaan read-only.

## File yang berubah

- Dokumentasi: `docs/DATABASE.md`, `docs/IMPORT_GUIDE.md`, `docs/SETUP.md`, `docs/SOP_GUIDE.md`, `docs/PRODUCTION_MIGRATION_RECONCILIATION.md`.
- Frontend: `src/components/directory/DirectoryImportModal.tsx`, `src/data/officialSops.ts`, `src/pages/admin/StudentsPage.tsx`, `src/utils/academicDirectory.ts`.
- Test: `src/utils/__tests__/academicDirectory.test.ts`, `src/utils/__tests__/criticalRemediation.test.ts`, `src/utils/__tests__/scheduleAndLoans.test.ts`, `src/utils/__tests__/sqlSecurity.test.ts`.
- Supabase source: migrations `202612020002`–`202612020006` dan `supabase/seed.sql`.

## Verifikasi

| Pemeriksaan | Hasil | Bukti |
|---|---|---|
| `npm run test` | PASS | 5 test files, 42/42 test lulus |
| `npx tsc --noEmit` | PASS | Keluar dengan kode 0 |
| `npm run build` | PASS | Vite build selesai, kode 0 |
| `git diff --check` | PASS | Tidak ada whitespace error; Git mengeluarkan peringatan normal konversi LF/CRLF |
| PostgreSQL migration integration | NOT TESTED | Docker, PostgreSQL client, dan Supabase CLI tidak tersedia; tidak ada database disposable yang terverifikasi |
| Browser route/console QA | NOT TESTED | Tidak dilakukan pada putaran remediasi ini |
| Secret dan `.env.local` | PASS terbatas | `.env.local` tidak dibaca dan tidak terlacak menurut status Git; tidak ada kredensial yang sengaja disalin ke dokumentasi |

## Blocker dan risiko yang tersisa

1. Audit sebelumnya mencatat tujuh versi migration remote dan enam migration lokal. SQL body remote tidak tersedia, sehingga tidak ada pemetaan remote/lokal yang terbukti. Snapshot schema Production sebelumnya juga belum diverifikasi ulang.
2. Efek migration berurutan, RLS/ACL aktual, bucket `loan-forms`, reservasi stok, dan concurrency belum diuji pada PostgreSQL sungguhan. Migration `0006` memiliki backfill stok dan pemeriksaan bucket yang dapat menghentikan eksekusi; perlu rehearsal pada salinan terisolasi dan baseline data terlebih dahulu.
3. Provenance seed identitas personel dan SOP harus dikonfirmasi dari sumber resmi sebelum dianggap data operasional.
4. Keamanan fungsi dan policy sudah ditinjau pada source, tetapi hak efektif di Production belum dapat dibuktikan tanpa SQL/catalog Production read-only.
5. Fitur yang memerlukan schema baru tetap membutuhkan rekonsiliasi dan rollout database terkontrol sebelum Production.

## Langkah sebelum keputusan Production

1. Dapatkan export read-only SQL untuk tujuh migration remote dan schema/ACL Production; cocokkan setiap statement dengan source lokal.
2. Jalankan rangkaian migration pada database disposable terisolasi dengan fixture sintetis yang disetujui, termasuk pemeriksaan preservasi SOP, bucket, ACL, RLS, dan concurrency.
3. Verifikasi sumber resmi seed personel/SOP serta baseline Production yang akan dipertahankan.
4. Tinjau ulang laporan dan rencana rollout/backup sebelum menyetujui penerapan Production.

Jangan menandai Production Ready sampai blocker di atas ditutup dengan bukti. Tidak ada migration atau perubahan Production yang dijalankan dalam pekerjaan ini.
