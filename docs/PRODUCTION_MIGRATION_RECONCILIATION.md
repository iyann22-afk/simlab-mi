# Rekonsiliasi Migration Production SILABSMI

**Status: BLOCKED — pemetaan versi remote ke source lokal belum dapat dibuktikan.** Metadata Supabase Production diperiksa secara read-only. Nama/versi migration, target schema, beberapa policy/grant, dan bucket terverifikasi; SQL body remote tidak tersedia. Tidak ada SQL write, import, atau perubahan data/schema Supabase. Environment Vercel Production diperbaiki dan frontend commit `6078b63` berhasil dideploy. Query jadwal kini fail-closed dan menampilkan error schema yang terverifikasi; schema database tetap belum berubah.

## Riwayat migration remote

Daftar migration Production dikonfirmasi melalui tool metadata read-only:

| Versi remote | Nama | Bukti source SQL remote |
|---|---|---|
| `20261202082334` | `simlab_lockdown_default_api_privileges` | Body SQL belum tersedia |
| `20261202082533` | `simlab_initial_schema` | Belum tersedia |
| `20261202082756` | `simlab_rls_security` | Belum tersedia |
| `20261202082854` | `simlab_explicit_api_access` | Belum tersedia |
| `20261202082925` | `simlab_seed_master_data` | Belum tersedia |
| `20261202083059` | `simlab_restrict_internal_function_execution` | Belum tersedia |
| `20261202083332` | `simlab_clear_unverified_operating_hours` | Belum tersedia |

## File migration lokal

Branch `fix/production-migration-reconciliation` memiliki enam migration dasar berikut:

1. `202612020001_initial_schema.sql`
2. `202612020002_rls_and_security.sql`
3. `202612020003_rename_building_sakura.sql`
4. `202612020004_official_sops.sql`
5. `202612020005_academic_directory.sql`
6. `202612020006_silabmi_directory_schedules_loans.sql`

Proposal lokal baru yang belum direkonsiliasi atau diterapkan:

7. `202612030001_technician_export_audit.sql` — bergantung pada schema/audit migration sebelumnya; tidak termasuk bukti migration Production.

`supabase/seed.sql` bukan migration-version entry.

## Pemetaan versi

**Belum ada pasangan remote/lokal yang terbukti identik.** Nama remote dan objek yang tampak serupa hanya memberi kandidat, bukan bukti kesamaan SQL.

| Catatan remote | Kandidat lokal berdasarkan fungsi umum | Status |
|---|---|---|
| `simlab_initial_schema` | `0001_initial_schema.sql` | NEEDS REVIEW — isi remote belum tersedia; jangan dijalankan ulang berdasarkan nama |
| `simlab_rls_security` | `0002_rls_and_security.sql` | NEEDS REVIEW — isi remote belum tersedia; policy dan grant harus dibandingkan |
| `simlab_seed_master_data` | `seed.sql` | NEEDS REVIEW — ini file seed, bukan entry bernomor lokal; perubahan data aktual belum dibandingkan |
| `simlab_explicit_api_access` | Sebagian grant/revoke pada `0002` | NEEDS REVIEW — tidak ada pasangan file terpisah dan SQL remote belum tersedia |
| `simlab_restrict_internal_function_execution` | Sebagian grant/revoke pada `0002`, `0005`, atau `0006` | NEEDS REVIEW — tidak dapat ditentukan fungsi dan ACL yang sama |
| `simlab_lockdown_default_api_privileges` | Tidak ada pasangan lokal eksplisit | BLOCKED — perlu SQL remote dan ACL catalog |
| `simlab_clear_unverified_operating_hours` | Tidak ada file migration lokal khusus; `seed.sql` kini memberi `NULL` | NEEDS REVIEW — perubahan remote dan waktu penerapannya belum dibandingkan |

Migration lokal `0003` sampai `0006` serta proposal `202612030001` tidak memiliki entry remote yang dapat dipasangkan secara eksplisit. Snapshot sebelumnya menyebut tabel `students`, `lecturers`, `technicians`, kolom tambahan `loans`/`schedules`, dan bucket `loan-forms` belum tersedia. Itu mengisyaratkan fitur belum diterapkan, tetapi belum membuktikan bahwa seluruh SQL migration tersebut belum pernah diterapkan sebagian atau diubah manual.

## Perbedaan schema Production yang telah diperiksa read-only

Query `information_schema.columns` tidak menemukan `public.students`, `public.lecturers`, atau `public.technicians`. Query terhadap `public.schedules` menunjukkan schema lama: `schedule_date` `NOT NULL`, serta tidak ada `day_of_week` dan `workflow_status`. Query `pg_proc` tidak menemukan `import_students_batch`, `import_lecturers_batch`, `import_lab_schedules_batch`, `check_lab_schedule_conflicts`, maupun `log_technician_export`.

Metadata lain yang diperiksa:

- `schedules` memiliki RLS aktif dan grants SELECT untuk `anon`/`authenticated`; policy public-read yang ada mengizinkan baris berstatus bukan `dibatalkan`. Karena tidak ada workflow field terpisah, jadwal draft belum terlindungi oleh filter published yang dibutuhkan frontend.
- Policy `laboratories` membolehkan public read untuk lab aktif dan membatasi DML kepada Super Admin/Admin Lab; `profiles` membatasi read ke self/staff, update self, dan ALL untuk Super Admin. Ini snapshot predicate/grant, bukan uji request efektif sebagai tiap role.
- Bucket `lab-media` ada dan public (5 MiB, PNG/JPEG/WebP); `sop-pdfs` ada dan private (10 MiB, PDF). Bucket `loan-forms` tidak ditemukan.
- Isi SQL remote, ACL seluruh object/function, dan seluruh catalog enum/index/trigger belum diverifikasi.

Catatan snapshot audit sebelumnya juga menyebut:

- Gedung SW1/SW2 masih `Gedung Seroja`.
- Kategori legacy `SOP-01`–`SOP-10` sudah ada; empat kategori baru tidak boleh memakai ulang kode itu.
- Ada 10 dokumen SOP draft yang harus dipertahankan.
- Belum ada jadwal, inventaris, atau transaksi pinjaman operasional yang dapat dijadikan fixture migrasi.

Revisi source pada branch ini menjaga kode kategori SOP legacy, membuat namespace baru untuk SOP Lab/K3, menghapus mutasi massal `scope` SOP dari migration gedung, dan mengosongkan jam operasional seed yang pernah dinyatakan tidak terverifikasi. Tidak ada data Production yang dibaca atau ditulis.

## Dependency lokal

| File | Dependency dan objek utama | Catatan risiko |
|---|---|---|
| `0001` | Enum role/status; sequence kode pinjaman/booking; 26 tabel inti; index; fungsi dan trigger `updated_at` | DDL `CREATE TYPE`/`CREATE TABLE` tidak dirancang untuk dijalankan ulang pada schema yang sudah ada |
| `0002` | Memerlukan tabel dan enum `0001`; RLS/policy seluruh tabel inti; trigger workflow, role, inventaris, overlap; RPC; bucket/policy `sop-pdfs` dan `lab-media` | `CREATE POLICY`/trigger dapat gagal jika objek sudah ada; jangan jalankan ulang sebagai migration repair |
| `0003` | `laboratories`, `sop_documents` | Mengubah default gedung dan baris SW1/SW2 yang masih `Gedung Seroja`; source yang diperbaiki tidak lagi mengubah dokumen SOP |
| `0004` | `sop_categories`, `sop_documents` | Insert-only kategori/dokumen; konflik dokumen menggunakan `ON CONFLICT (doc_code) DO NOTHING` |
| `0005` | `profiles`, `loans`, `room_bookings`, `schedules`, helper `has_any_role`, logger audit | Membuat tabel/index/trigger/RLS directory; menambah FK; RPC import; constraint angkatan 2000–2100 |
| `0006` | `0005` lecturers, `laboratories`, `schedules`, `room_bookings`, `loans`, `loan_items`, `inventory_items`, `audit_logs`, Storage | Banyak kolom/policy/RPC; rekonsiliasi stok dapat mengurangi `jumlah_tersedia`; bucket bertentangan membuat migration berhenti |
| `seed.sql` | Tabel labs, kategori inventory/SOP, SOP documents | `ON CONFLICT DO NOTHING`; jam, kapasitas, dan jumlah unit tidak ditebak |

## Risiko pengulangan dan perubahan data

- Jangan jalankan `0001` atau `0002` ulang hanya karena nomor lokal tidak sama dengan nomor remote. `0001` membuat enum/tabel tanpa guard umum; `0002` membuat policy dan trigger yang dapat bentrok.
- `0003` mengubah data gedung SW1/SW2 yang cocok dengan nilai lama. Versi source branch ini tidak lagi memperbarui `sop_documents.scope` agar draft existing tidak disentuh.
- `0004` menambah kategori dan SOP; kode kategori legacy tidak diubah. Dokumen existing dengan kode sama dilewati.
- `0005` membuat objek directory dan memperluas relasi transaksi. Jangan menjalankan sampai schema/constraint existing diverifikasi.
- Bagian backfill `0006` mengunci inventory/loan dan mengurangi `jumlah_tersedia` untuk pinjaman `disetujui` yang belum `stock_reserved`. Ia berhenti bila stok tidak mencukupi. Walau ada guard idempotensi, ini tetap operasi data yang harus dipreview dan diuji pada salinan terisolasi.
- `0006` menambahkan bucket private `loan-forms`; konfigurasi yang sudah ada tetapi berbeda menyebabkan exception. Jangan mengubah bucket otomatis untuk mengatasi konflik.
- Source berisi seed personel dan SOP. Verifikasi provenance resmi seluruh identitas/dokumen tersebut sebelum menerapkan migration pada Production.

## Backup dan pemulihan yang disarankan

1. Hentikan perubahan aplikasi dan jadwalkan maintenance window setelah pemetaan migration selesai.
2. Pastikan backup/PITR Production tersedia dan buat backup konsisten terbaru di lokasi terenkripsi yang aksesnya dibatasi. Jangan simpan dump di repository.
3. Verifikasi backup dapat dipulihkan ke database disposable yang sudah disetujui; jangan membuat Supabase staging branch/resource berbayar sebagai bagian pekerjaan ini.
4. Simpan baseline read-only: versi migration, daftar object/schema, jumlah 10 SOP draft beserta status/revisi/approval, nilai gedung, stok, dan transaksi pinjaman.
5. Terapkan hanya migration forward-only yang belum diterapkan dan telah dibandingkan SQL-nya. Setelah tiap tahap, jalankan query verifikasi read-only di bawah.
6. Jika hasil tidak sesuai, hentikan rollout dan pulihkan dari backup/PITR menggunakan prosedur operasi database yang telah disetujui. Jangan menjalankan `db reset`, `migration repair`, atau SQL kompensasi ad hoc.

## SQL verifikasi read-only

Jalankan hanya setelah mendapatkan akses audit Production yang disetujui. Semua query berikut bersifat `SELECT`; tidak ada query yang menerapkan perubahan.

```sql
-- Riwayat migration remote; cocokkan versi dan statements dengan file lokal.
select *
from supabase_migrations.schema_migrations
order by version;

-- Keberadaan tabel dan kolom target.
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('students', 'lecturers', 'technicians', 'loans', 'schedules')
order by table_name, ordinal_position;

-- Constraint, index, trigger, dan RLS policy target.
select conrelid::regclass as table_name, conname, contype, pg_get_constraintdef(oid) as definition
from pg_constraint
where connamespace = 'public'::regnamespace
  and conrelid in (
    to_regclass('public.students'), to_regclass('public.lecturers'),
    to_regclass('public.technicians'), to_regclass('public.loans'), to_regclass('public.schedules')
  )
order by 1, 2;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
  and tablename in ('students', 'lecturers', 'technicians', 'loans', 'schedules', 'objects')
order by schemaname, tablename, policyname;

-- Kode kategori lama/baru dan dokumen SOP draft.
select code, name, sort_order
from public.sop_categories
where code ~ '^SOP-(0[1-9]|10)$'
   or code in ('SOP-LAB-01', 'SOP-LAB-02', 'SOP-LAB-03', 'SOP-LAB-04', 'SOP-SMK3-016-2026')
order by code;

select doc_code, status, version_number, updated_at
from public.sop_documents
where status = 'draft'
order by doc_code, version_number;

-- Gedung dan jam operasi; NULL menunjukkan sumber jam belum disahkan.
select code, building, operating_hours
from public.laboratories
where code in ('SW1', 'SW2')
order by code;

-- Bucket dan konfigurasi aktual.
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('sop-pdfs', 'lab-media', 'loan-forms')
order by id;

-- SECURITY DEFINER dan ACL saat ini.
select p.oid::regprocedure as function_signature,
       p.prosecdef as security_definer,
       p.proconfig as function_settings,
       x.grantee,
       x.privilege_type,
       x.is_grantable
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
left join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) x on true
where n.nspname = 'public' and p.prosecdef
order by function_signature::text, x.grantee, x.privilege_type;

-- Baseline ringkasan transaksi/stok sebelum menilai backfill reservasi.
select status, count(*) as loan_count
from public.loans
group by status
order by status;

select id, kode_inventaris, jumlah, jumlah_tersedia
from public.inventory_items
order by kode_inventaris;
```

Query ACL dapat menghasilkan `grantee = 0` untuk `PUBLIC`. Simpan hasil secara terbatas karena sebagian metadata schema dan data bisnis dapat sensitif.

## Bukti yang masih diperlukan

- Ekspor read-only isi tujuh migration remote (SQL statements) beserta metadata versi.
- Schema-only dump Production saat ini dan hasil query object/ACL/storage di atas.
- Konfirmasi baseline 10 SOP draft: `doc_code`, status, jumlah revisi dan approval sebelum perubahan.
- Snapshot stok dan pinjaman aktif untuk membuktikan hasil reservasi `0006` tanpa mengubahnya.
- Konfirmasi konfigurasi bucket `loan-forms` dan kebijakan Storage aktual.
- Sumber resmi untuk seed identitas dosen/teknisi dan SOP sebelum baris itu dianggap data operasional.

Sampai bukti ini tersedia, jangan jalankan `supabase db push`, `migration repair`, `apply_migration`, SQL migration, seed, atau perubahan Production lainnya.
