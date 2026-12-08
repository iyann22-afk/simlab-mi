# SILABSMI — Rencana Pemulihan Production

**Keputusan sekarang: STOP / BLOCKED untuk perubahan schema/data Supabase.** Environment Vercel Production sudah aktif; commit `6078b63` membuat jadwal gagal tertutup dan menampilkan error schema yang nyata. Supabase Production hanya diperiksa dengan query SELECT/metadata; tidak ada migration, seed, import, SQL write, atau perubahan data.

Scope tampilan yang dikonfirmasi pemilik: direktori dosen dan jadwal boleh tersedia publik; direktori mahasiswa tetap di dashboard berautentikasi. Source lokal menggunakan RPC ber-whitelist untuk dosen/jadwal; tidak mengembalikan NIP/NIDN/email atau nama mahasiswa. Dashboard mahasiswa mengambil jadwal terbit melalui RPC yang sama dengan filter SW1/SW2; akses ke halaman jadwal internal yang membaca tabel dibatasi ke role staff. Belum ada migration, data dosen/jadwal, atau deployment baru di Production.

## 0. Penjagaan sebelum pekerjaan

1. Pertahankan branch `fix/production-migration-reconciliation`; jangan merge ke branch default. Perubahan frontend pada branch ini perlu diuji dan dipublikasikan tersendiri, tetapi jangan jalankan migration/database write.
2. Jangan membaca/menyalin `.env.local`. Pemilik dapat mengelola secret dan environment Vercel/Supabase melalui dashboard resmi; jangan meminta key diposting ke chat/repository.
3. Pertahankan dua laboratorium: semua data dan jadwal tetap memiliki `laboratory_id` SW1/SW2.
4. Jangan membuat data contoh. Sepuluh dokumen SOP draft dan seluruh histori existing harus dianggap data yang wajib dipertahankan.
5. Tidak ada perubahan schema Production sampai poin 1–5 pada tahap 1–3 ditutup dan pemilik memberi persetujuan eksplisit.

## 1. Bukti read-only terbaru dan prasyarat yang masih terbuka

Pemilik/DBA yang berwenang menyiapkan bukti tanpa mengirim credential:

- Body tujuh migration remote kini berhasil dibaca dari kolom `supabase_migrations.schema_migrations.statements` (read-only). Belum seluruh statement dibandingkan terhadap source lokal; tidak ada mapping yang disimpulkan hanya dari nama.
- Catalog lengkap seluruh schema frontend untuk types/enums, indexes, constraints, triggers, routines/overloads dan ACL fungsi. Snapshot tabel/kolom serta catalog jadwal (termasuk enum, constraints, indexes, trigger, grants, dan policy) sudah tersedia; pemeriksaan setara untuk seluruh tabel/modul belum selesai.
- RLS aktif, seluruh `pg_policies`, privilege/grant efektif untuk `anon`, `authenticated`, `service_role`, function ACL dan default privileges. Snapshot sebagian untuk laboratories, profiles, schedules, Storage tersedia; belum mencakup semua tabel/role.
- Daftar buckets, `public`, limit/MIME, serta policy `storage.objects` sudah diperiksa sebagian untuk `lab-media` dan `sop-pdfs`; `loan-forms` tidak ditemukan.
- Read-only counts dan snapshot terbatas atas 10 SOP draft: doc_code, status, versi, revisi, reviewer, approver, timestamp; tanpa mempublikasikan isi dokumen.
- Read-only stok/jumlah tersedia, pinjaman aktif, dan `stock_reserved` bila kolom ada; booking, schedules, labs, category references.
- Status backup/PITR dan bukti backup dapat dipulihkan ke database disposable yang disetujui.
- Uji restore backup belum tersedia melalui tool yang terhubung; status backup/PITR dan restore ke database disposable belum terverifikasi.

Hasil read-only langsung pada sesi ini:

- Metadata remote mencatat tujuh migration (`20261202082334` sampai `20261202083332`); body SQL kini tersedia dari `schema_migrations.statements`. Remote `initial_schema` menetapkan default gedung `Seroja`, sedangkan lokal 0001 menetapkan `Sakura`; remote seed memuat jam operasi awal yang dihapus oleh migration remote terakhir. Body remote RLS dan grant belum seluruhnya direkonsiliasi ke lokal.
- Query `information_schema.columns` menunjukkan `students`, `lecturers`, dan `technicians` tidak ada. `schedules` berisi 0 baris, `schedule_date NOT NULL`, tanpa `day_of_week`/`workflow_status`. Kolom, enum, index, constraint, trigger, grants, dan policy jadwal diperiksa read-only.
- `pg_proc` tidak menemukan `import_students_batch`, `import_lecturers_batch`, `import_lab_schedules_batch`, `check_lab_schedule_conflicts`, atau `log_technician_export`.
- `schedules` memiliki RLS aktif, `anon`/`authenticated` SELECT grant, policy admin-write, serta policy public-read yang predicate-nya mengizinkan baris dengan `status <> 'dibatalkan'`. Tidak ada workflow field terpisah untuk menahan draft; jangan impor jadwal ke schema ini.
- `laboratories` dan `profiles` memiliki RLS aktif dan policies role/self sesuai definisi yang tercantum di matriks. Authenticated DML grants teramati pada beberapa tabel, tetapi policy tetap perlu diperiksa karena grants saja tidak membuktikan hak akses efektif per role.
- Storage memiliki `lab-media` public (5 MiB, PNG/JPEG/WebP) dan `sop-pdfs` private (10 MiB, PDF). Bucket `loan-forms` tidak ditemukan.
- Tidak ada transaksi uji, database disposable, atau backup restore yang diverifikasi.
- Pembuatan branch `schedule-rehearsal` diminta setelah persetujuan biaya terpisah (estimasi US$0,01344/jam), tetapi Supabase menolak karena branching hanya tersedia pada paket Pro atau lebih tinggi. Tidak ada branch yang dibuat; belum ada lingkungan uji untuk rehearsal.
- Project staging terpisah dikutip $0 tetapi pembuatan ditolak karena organisasi sudah mencapai batas dua project Free. Tidak ada project/resource lain yang dihapus atau diubah.
- Pemeriksaan project terbaru menunjukkan dua project aktif di organisasi. Project lain tidak digunakan sebagai staging karena bukan database rehearsal SILABSMI dan tidak boleh disentuh tanpa persetujuan terpisah.

## 2. Rekonsiliasi source dan remote

1. Gunakan body SQL remote yang tersedia untuk mencocokkan statement per statement ke file lokal; tandai migration yang tidak memiliki counterpart, perubahan manual, dan urutan dependency.
2. Tetapkan objek yang sudah ada, hilang, berubah, atau tidak dapat dipastikan. Periksa RLS dan grant efektif, bukan hanya keberadaan tabel.
3. Buktikan semua foreign key/relationship names yang dipakai join PostgREST.
4. Cocokkan seluruh signature overload RPC, argumen, return type, grants, `SECURITY DEFINER`, `search_path`, dan caller.
5. Cocokkan schedule field (`schedule_date`, `day_of_week`, `workflow_status`, effective dates), policies public/draft, trigger overlap, dan RPC konflik/import/approval. Database saat ini memiliki 0 jadwal, tetapi policy publik belum aman untuk draft.
6. Cocokkan storage buckets dan policies. Bila `loan-forms` sudah ada dengan konfigurasi berbeda, hentikan dan minta keputusan manual.
7. Validasi schema cache sesudah bukti katalog didapatkan. Cache refresh bukan solusi untuk SQL yang hilang atau ACL yang salah.
8. Catat pemetaan sebagai terbukti hanya jika SQL-nya setara; nama migration tidak cukup.
9. Source frontend kini menolak query spesifik SW1/SW2 jika master lab tidak dapat di-resolve. Tetap verifikasi filter dan RLS lintas-lab di environment uji; perubahan ini tidak membuktikan isolasi Production.

### Diagnosis untuk PGRST205 dan RPC jadwal yang tidak ditemukan

`PGRST205`/`PGRST202` berarti PostgREST tidak menemukan objek pada schema cache atau signature yang diminta. Pesan tersebut **tidak membuktikan** migration tertentu belum diterapkan: objek mungkin memang belum ada, signature/grant dapat berbeda, atau cache PostgREST tertinggal.

DBA dapat menjalankan pemeriksaan baca-saja berikut pada project yang benar sebelum menyusun tindakan:

```sql
select version
from supabase_migrations.schema_migrations
order by version;

select to_regclass('public.lecturers') as lecturers_table,
       to_regprocedure('public.check_lab_schedule_conflicts(uuid)') as conflict_rpc;

select c.oid::regclass as table_name,
       has_table_privilege('authenticated', c.oid, 'select') as authenticated_can_select
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname = 'lecturers';

select p.oid::regprocedure as function_signature,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'check_lab_schedule_conflicts';
```

Bandingkan riwayat remote dengan isi SQL remote dan lokal. Jika objek ada tetapi PostgREST belum mengenalinya, DBA dapat menangani schema cache melalui prosedur yang disetujui setelah signature dan grants dipastikan. Jika objek tidak ada, jangan menjalankan file `0005`, `0006`, atau proposal `202612030001` langsung: rekonsiliasi remote, backup/restore, rehearsal disposable, dan persetujuan tetap menjadi prasyarat migration forward-only. Aplikasi kini menampilkan diagnosis tanpa menebak migration yang hilang dan memblokir import/transisi jadwal saat pemeriksaan bentrok tidak tersedia.

Hasil tahap ini harus memperbarui [rekonsiliasi migration](PRODUCTION_MIGRATION_RECONCILIATION.md) dan [matriks schema](SCHEMA_COMPATIBILITY_MATRIX.md), tanpa mengeksekusi SQL.

## 3. Sumber resmi dan kualitas data

| Domain | Sumber yang dibutuhkan | Kriteria persetujuan |
|---|---|---|
| Mahasiswa | Dua DOCX yang diberikan pemilik telah dipindahkan ke folder lokal privat; belum merupakan export resmi akademik yang terverifikasi | 352 baris bernomor disiapkan; 14 tanpa NPM valid ditahan. Pemilik mengonfirmasi status aktif dan satu NPM prefix 23 sebagai angkatan 2024. Kelas/email tidak tersedia; koreksi NPM tetap dibutuhkan. |
| Dosen | Daftar sembilan dosen diberikan pemilik; migration lokal 0006 memuat data tersebut | Verifikasi NIP/alias dan email institusi melalui sumber resmi sebelum akun atau relasi dibuat. |
| Teknisi | Nama dan gelar diberikan pemilik; migration lokal 0006 memuat satu teknisi untuk SW1/SW2 | NIP/email/status kepegawaian belum disediakan; gunakan undangan individual hanya setelah email resmi terverifikasi. |
| Inventaris | `private-import-sources/Transkripsi Spesifikasi Sistem dan Perangkat Lab Software Polinela-pembaruan-2026-12-03.pdf` mencantumkan PC (SW1 10, SW2 30), switch per laboratorium (2 tiap lab), dan model TV. Pemilik mengonfirmasi total 2 TV, satu per SW1 dan SW2; semua PC baik dan spesifikasi PC berlaku untuk kedua lab. Router 4-port dan provider internet juga tercantum. | Total 46 mencakup PC, switch, dan TV terkonfirmasi. Jumlah/lokasi router tidak diketahui; jangan menetapkan angka atau kode inventaris untuk router. PDF mentah tidak dipublikasikan karena memuat pengenal akun/perangkat. |
| Komputer | PDF pembaruan memberi spesifikasi umum PC yang pemilik konfirmasi berlaku untuk semua PC SW1/SW2. | Sebelum membuat rekaman komputer per unit, perlu kode komputer/meja/lab dan pencocokan fisik tiap unit; ringkasan web belum diimpor ke Production. |
| Software | Pemeriksaan komputer per ruangan dan sumber lisensi | Nama/versi/OS/license dan ketersediaan SW1/SW2 diverifikasi terpisah. |
| SOP | Dokumen terkendali yang disetujui | Kode, versi, penulis/reviewer/approver, status; draft existing tidak dipublikasikan. |
| Jadwal HTML | `jadwal.html` lokal, dipindahkan dari `public/` ke folder privat yang diabaikan Git | Parser aplikasi menghasilkan 28 sesi SW (SW1 13, SW2 15), mengecualikan 114 sesi luar lingkup, tanpa perbedaan waktu cross-check. Pemilik perlu meninjau 9 assignment `needs_verification` sebelum impor draft. |

### Jadwal

- Gunakan `parseJadwalHtml`/parser yang sudah ada; jangan menulis parser kedua.
- Validasi lokal aktual: 28 sesi diterima (13 SW1, 15 SW2); 114 dikecualikan; nol perbedaan waktu cross-check `#pd`; 9 assignment tetap `needs_verification`.
- Pemeriksaan parser lokal bukan validasi database. Konflik jadwal server/RPC dan transaction rehearsal tetap BLOCKED sampai schema disposable siap.
- Validasi ruang, kelas lintas SW1/SW2, dosen hadir, kelas, rentang waktu, source slot key, dan RPC bentrok pada database disposable.
- Simpan sebagai draft saja setelah schema tervalidasi dan pemilik memberi persetujuan import. Tidak ada impor saat ini.

## 4. Backup, rehearsal, dan usulan forward-only

1. Setelah pemetaan, buat backup konsisten baru melalui proses DBA resmi dan buktikan restore ke database disposable terisolasi. Jangan menyimpan dump di repository/session.
2. Rehearsal versi yang diusulkan pada disposable yang merepresentasikan schema dan data relevan. Gunakan hanya fixture sintetis yang tidak menyerupai identitas nyata; jangan copy data Production ke lingkungan yang tidak disetujui.
3. Rehearse hal-hal berikut secara terpisah:
   - Preservasi 10 SOP draft beserta revision/approval counts.
   - Perubahan gedung hanya untuk SW1/SW2.
   - Grants, RLS, function ACL, dan akses `anon`/masing-masing role.
   - Relasi FK/PostgREST, seluruh RPC overload, schema cache setelah DDL.
   - Trigger overlap jadwal/booking untuk tanggal tetap dan jadwal mingguan.
   - Reservasi stok: snapshot sebelum/sesudah, approved vs borrowed, rejection, return, locking/concurrency, stok kurang, rollback.
   - Konflik bucket `loan-forms` dan kebijakan file ownership.
4. Buat usulan migration forward-only yang hanya mengisi gap terbukti; jangan mengubah migration historis yang sudah diterapkan remote.
5. Review kode SQL, data effects, dan hasil rehearsal oleh DBA/security owner. Berikan diff, rollback/recovery plan, query verifikasi read-only, maintenance window dan owner.
6. Hanya setelah persetujuan pemilik dan kesiapan rollback, lakukan rollout melalui prosedur organisasi. Scope audit ini tidak mengizinkan eksekusi atau deployment tersebut.

## 5. Rencana QA setelah schema siap

Urutan wajib:

1. Unit test, TypeScript, production build.
2. Read-only schema/query verifikasi pada schema yang telah dipetakan.
3. Browser QA halaman publik; pastikan koneksi nyata, error/empty state, dan navigasi.
4. QA Super Admin, Admin Lab, Kepala Lab, Teknisi, Dosen, Mahasiswa dengan akun uji sah di environment non-Production.
5. Verifikasi akses lintas SW1/SW2, anon vs authenticated, RLS dan grants.
6. Alur create/edit/import/approval/return pada database uji disposable.
7. Responsive dan mobile nav pada 360, 390, 768, 1366, 1440.
8. Catat hasil, query/route, role, bukti dan status tanpa secret/PII; jangan klaim PASS untuk alur yang tidak diuji.

## Gerbang keputusan

| Gerbang | Status |
|---|---|
| Metadata tabel/kolom target, lima RPC, policy/grant sebagian, bucket Production diperiksa read-only | PASS sebagian; gap schema/RPC terkonfirmasi |
| SQL migration remote dicocokkan statement-per-statement | BLOCKED |
| Seluruh schema, RLS, grants, RPC, Storage Production diverifikasi | BLOCKED |
| Backup Production dan restore disposable terverifikasi | BLOCKED |
| Provenance master data personel/aset/software/SOP disahkan | BLOCKED |
| Migration 0006 stock/bucket rehearsal lulus | BLOCKED |
| QA per-role dan cross-lab pada environment uji lulus | NOT TESTED |
| Persetujuan pemilik untuk Production | BLOCKED |

Sampai seluruh gerbang yang relevan ditutup, **jangan jalankan** `supabase db push`, `supabase migration repair`, `supabase db reset`, `apply_migration`, seed, import atau SQL write Production.
