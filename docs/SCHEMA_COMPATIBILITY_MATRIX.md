# Matriks Kompatibilitas Schema SILABSMI

**Status Production: BLOCKED untuk perubahan schema/data dan import.** Pemeriksaan read-only terbaru dapat membaca body SQL dari `supabase_migrations.schema_migrations.statements`. Beberapa perbedaan konkret sudah dicocokkan; pemetaan penuh seluruh statement/ACL dan rehearsal masih belum selesai. Tidak ada SQL write, import, atau perubahan Production.

## Migration history

| Sumber | Versi | Nama | Isi SQL dibandingkan? | Status |
|---|---|---|---|---|
| Remote, daftar read-only Supabase | `20261202082334` | `simlab_lockdown_default_api_privileges` | Body tersedia; pencocokan ke aturan default privilege lokal belum tuntas | BLOCKED |
| Remote | `20261202082533` | `simlab_initial_schema` | Dibandingkan dengan lokal 0001; default building berbeda (`Seroja` remote, `Sakura` lokal) | FAIL (difference confirmed) |
| Remote | `20261202082756` | `simlab_rls_security` | Body tersedia; tidak byte-identik dengan lokal 0002, perlu rekonsiliasi detail | BLOCKED |
| Remote | `20261202082854` | `simlab_explicit_api_access` | Body tersedia; counterpart lokal persis belum dibuktikan | BLOCKED |
| Remote | `20261202082925` | `simlab_seed_master_data` | Body tersedia; seed remote berbeda dari seed lokal yang sekarang | FAIL (difference confirmed) |
| Remote | `20261202083059` | `simlab_restrict_internal_function_execution` | Body tersedia; aturan mirip ada di lokal 0002, pencocokan detail belum tuntas | BLOCKED |
| Remote | `20261202083332` | `simlab_clear_unverified_operating_hours` | Body tersedia; mengosongkan jam operasi SW1/SW2 | PASS (statement teridentifikasi) |
| Lokal | `202612020001` | `initial_schema` | Ada di repository; default building `Sakura` berbeda dari SQL remote | FAIL (difference confirmed) |
| Lokal | `202612020002` | `rls_and_security` | Ada di repository; dibandingkan sebagian dengan remote RLS | BLOCKED |
| Lokal | `202612020003` | `rename_building_sakura` | Tidak ada versi remote yang setara; belum diterapkan di Production | BLOCKED |
| Lokal | `202612020004` | `official_sops` | Ada di repository | Tersedia untuk review source |
| Lokal | `202612020005` | `academic_directory` | Ada di repository | Tersedia untuk review source |
| Lokal | `202612020006` | `silabmi_directory_schedules_loans` | Ada di repository | Tersedia untuk review source |
| Lokal (proposal baru) | `202612030001` | `technician_export_audit` | Ada di repository | Belum direkonsiliasi atau diterapkan; bergantung pada schema migration sebelumnya |

**Tujuh versi remote terkonfirmasi dan body SQL-nya dapat dibaca secara read-only.** Kemiripan nama bukan bukti SQL identik: remote `initial_schema` masih menetapkan default `Gedung Seroja`, sedangkan lokal 0001 menetapkan `Gedung Sakura`; seed remote juga memasukkan jam operasi yang belum diverifikasi dan versi remote berikutnya mengosongkannya. `supabase/seed.sql` bukan migration-version entry dan tidak boleh dipakai untuk menyimpulkan remote history.

### Snapshot skema jadwal Production (read-only, 3 Desember 2026)

- `public.schedules` ada dan berisi **0 baris**.
- Kolom jadwal memiliki bentuk dasar lama yang sama dengan skema awal: `schedule_date date NOT NULL`, `start_time`, `end_time`, `status`, dan field identitas teks. Tidak ada `day_of_week` atau `workflow_status`.
- Enum `schedule_activity_type` berisi enam nilai yang dipakai source awal; `schedule_status` berisi `terjadwal`, `berlangsung`, `selesai`, `dibatalkan`.
- Constraint hanya PK, FK laboratorium/pembuat, dan `end_time > start_time`; index jadwal hanya PK dan `(laboratory_id, schedule_date)`.
- Trigger bentrok jadwal lama masih terpasang, bersama trigger `updated_at`.
- RLS aktif. `anon` memiliki SELECT; policy `schedules_public_read` mengizinkan semua baris yang statusnya bukan `dibatalkan`. `authenticated` memiliki DML grants, sementara policy admin-write membatasi perubahan ke Super Admin/Admin Lab.
- Dari routines yang diperiksa, `check_lab_schedule_conflicts`, `import_lab_schedules_batch`, dan `transition_lab_schedule_workflow` tidak ada. Ini bukan masalah schema cache semata karena kolom dan RPC juga tidak ada dalam katalog.

## Objek tabel yang dipakai aplikasi

`Ada di Production` mencerminkan snapshot pemilik sebelumnya saja. “Jumlah tercatat” tidak membuktikan definisi kolom, constraint, grant, atau policy. `RLS/grant` adalah rancangan source lokal, bukan ACL efektif yang telah dibuktikan di Production.

| Objek | Dibutuhkan aplikasi | Ada di Production | Ada di migration lokal | RLS/grant source lokal | Status | Rekomendasi |
|---|---|---|---|---|---|---|
| `laboratories` | Master SW1/SW2 dan FK untuk data operasional | 2 baris tercatat | 0001; seed master SW1/SW2 | Read-only check: RLS aktif; anon/authenticated SELECT grant; publik membaca lab aktif; DML authenticated dibatasi role Super Admin/Admin Lab | PASS sebagian; isi rows/definisi lainnya belum diverifikasi | Cocokkan kolom, nilai `code`, building dan grants lain yang dipakai aplikasi. |
| `profiles` | Login, role, owner, FK user | 1 baris tercatat | 0001; trigger auth di 0002 | Read-only check: RLS aktif; authenticated SELECT/INSERT/UPDATE/DELETE grants; policy baca self/staff, update self, ALL Super Admin; anon tidak punya SELECT | PASS sebagian; efektif lintas-role belum diuji | Jangan ekstrak PII; cocokkan role/profile yang sah dan privilege tiap operasi. |
| `organization_members` | Manajemen organisasi admin; homepage memakai hierarki/nama resmi dari poster dan halaman organisasi menampilkan poster | Belum ada hasil terverifikasi | 0001 | Published/public read; admin write | BLOCKED untuk modul admin | Cocokkan FK `laboratory_id`, published policy, dan data resmi sebelum menggunakan modul admin; halaman publik tidak bergantung pada tabel ini. |
| `inventory_categories` | Kategori aset dan validasi import | 11 kategori tercatat | 0001; 11 nilai seed | Read anon/auth; admin write | BLOCKED verifikasi schema/grants | Cocokkan kode kategori; jangan menggandakan seed. |
| `inventory_items` | Inventaris, stok, kode, kondisi, location, peminjaman | 0 baris tercatat | 0001; trigger stok di 0002 | Staff/borrowable read; admin insert/delete; admin/teknisi update dibatasi trigger | BLOCKED | Verifikasi unique/index, stok, FK, policies, trigger sebelum import. |
| `computer_specs` | Komputer, spesifikasi, status, lab | 0 baris tercatat | 0001 | Staff dan dosen read; Super Admin/Admin Lab/Teknisi write | BLOCKED | Cocokkan relasi inventory dan kode unik per lab. |
| `software_catalog` | Tidak lagi digunakan oleh frontend setelah fitur katalog dihapus; `computer_specs.installed_software` tetap terpisah | 0 baris tercatat | 0001 | Public read; Super Admin/Admin Lab/Teknisi write | NOT TESTED | Tabel/migration dipertahankan; tidak ada perubahan atau penghapusan data Production. |
| `asset_history` | Riwayat inventaris, import dan transaksi | Tidak diverifikasi | 0001; ditulis RPC/trigger | Staff read; admin/teknisi insert | BLOCKED | Verifikasi trigger/audit historis tanpa write. |
| `inventory_import_batches` | Riwayat import inventaris | Tidak diverifikasi | 0001 | Super Admin/Admin Lab/Kepala Lab read | BLOCKED | Verifikasi schema dan RLS. |
| `inventory_import_rows` | Hasil baris import | Tidak diverifikasi | 0001 | Super Admin/Admin Lab/Kepala Lab read | BLOCKED | Verifikasi schema, policies, dan data sensitif dalam raw JSON. |
| `loans` | Transaksi/persetujuan/return | 0 baris tercatat | 0001; relasi 0005; reservasi/form 0006 | Pemohon sendiri atau staff read; write melalui RPC | BLOCKED | Reconcile `stock_reserved`, fungsi, FK identitas dan bucket sebelum backfill. |
| `loan_items` | Item/qty tiap transaksi | Tidak diverifikasi | 0001 | Pemohon via parent loan atau staff read; tulis melalui RPC | BLOCKED | Cocokkan FK dan quantity; tidak ada uji transaksi. |
| `room_bookings` | Pengajuan, review, collision slots | 1 baris tercatat | 0001; FK akademik 0005; detail 0006 | Pemohon/staff read; insert pending oleh pemohon; review terbatas | BLOCKED | Verifikasi detail kolom, overlap trigger dan role. |
| `schedules` | Jadwal harian/mingguan SW1/SW2 | **0 baris** pada pemeriksaan 2026-12-03 | 0001; kolom/workflow/RPC 0006 | Rancangan source lokal: authenticated SELECT hanya staff; perubahan hanya Super Admin/Admin Lab; SELECT anon/public dicabut. Jadwal publik/dashboard mahasiswa lewat RPC whitelist untuk workflow `diterbitkan`; default jadwal baru `draft`. Production masih memiliki anon SELECT untuk semua status selain `dibatalkan`. | BLOCKED — Production belum memiliki workflow/policy source lokal dan data belum ada | Schema aktual masih `schedule_date NOT NULL`, tanpa `day_of_week`/`workflow_status`. Jangan mengimpor atau menampilkan draft tanpa migration/policy yang direhearse. |
| `maintenance_records` | Pemeliharaan per lab/item/komputer | 0 baris tercatat | 0001 | Staff read; Super Admin/Teknisi write | BLOCKED | Verifikasi policy dan FK. |
| `helpdesk_tickets` | Laporan/penanganan kerusakan | Tidak diverifikasi | 0001 | Reporter/staff read; user tertentu submit; Super Admin/Teknisi update | BLOCKED | Verifikasi ownership dan update grants. |
| `sop_categories` | Kategori SOP | 10 baris tercatat | 0001; kategori seed/migration 0004/0006 | Public read; admin write | BLOCKED verifikasi isi | Cocokkan kategori legacy dan namespace baru tanpa update massal. |
| `sop_documents` | SOP publik dan draft admin | 10 dokumen; semuanya draft tercatat | 0001; insert-only 0004/0006 | Publik hanya `diterbitkan`; admin/role SOP tertentu lihat draft; update workflow via RPC | BLOCKED verifikasi preservasi | Ambil doc_code/status/revisi/approval sebelum perubahan; jangan publish. |
| `sop_revisions` | Histori revisi | Tidak diverifikasi | 0001; RPC 0002 | Baca mengikuti akses SOP | BLOCKED | Verifikasi FK/policy dan hitung revisi existing. |
| `sop_approvals` | Reviewer/approver/action trail | Tidak diverifikasi | 0001; RPC 0002 | Baca internal authenticated role tertentu; perubahan melalui RPC | BLOCKED | Verifikasi approvals dan keterkaitan 10 draft. |
| `announcements` | Pengumuman publik/admin | Tidak diverifikasi | 0001 | Published/public read; admin write | BLOCKED | Verifikasi status dan query join laboratorium. |
| `practicum_materials` | Tidak lagi digunakan oleh frontend setelah fitur materi dihapus | Tidak diverifikasi | 0001 | Authenticated published/staff read; writer terbatas | NOT TESTED | Tabel/migration dipertahankan; tidak ada perubahan atau penghapusan data Production. |
| `galleries` | Galeri publik/admin | Tidak diverifikasi | 0001 | Published/public read; admin write | BLOCKED | Verifikasi bucket/media jika file dikelola di Storage. |
| `laboratory_rules` | Tata tertib publik/admin | Tidak diverifikasi | 0001 | Published/public read; admin write | BLOCKED | Cocokkan filter published dan FK lab. |
| `audit_logs` | Dashboard/audit/RPC/triggers | Tidak diverifikasi | 0001; logger 0002/0005/0006; RPC ekspor teknisi 202612030001 | Super Admin/Kepala Lab read; insert dari trusted RPC/trigger | BLOCKED | Cocokkan RLS, triggers, RPC version; audit RPC client lama masih memiliki caller yang tidak memeriksa error. |
| `notifications` | Tipe didefinisikan; tidak ditemukan query frontend aktif | Tidak diverifikasi | 0001 | User self read/update; staff tertentu insert | NOT TESTED | Jangan jadikan blocker modul yang tidak memakainya. |
| `students` | Directory dan identitas peminjam | Tidak ada di `information_schema` Production pada query read-only | 0005 | Source lokal: RLS; admin CRUD, mahasiswa baca baris sendiri; authenticated grant. ACL remote tidak berlaku karena table tidak ada. | BLOCKED — tabel tidak tersedia | Rekonsiliasi migration 0005, FK loans/schedules, backup, dan rehearsal sebelum import. |
| `lecturers` | Directory, mapping jadwal dan booking/peminjam | Tidak ada di `information_schema` Production pada query read-only | 0005; diperluas dan seed oleh 0006 | Source lokal: RLS; admin CRUD, dosen baca baris sendiri; authenticated grant. ACL remote tidak berlaku karena table tidak ada. | BLOCKED — tabel tidak tersedia | Cocokkan migration SQL/kolom m6 dan sumber resmi data personel. |
| `technicians` | Directory teknisi dan tautan akun | Tidak ada di `information_schema` Production pada query read-only | 0006 | Source lokal: RLS; admin CRUD, teknisi baca baris sendiri; authenticated grant. ACL remote tidak berlaku karena table tidak ada. | BLOCKED — tabel tidak tersedia | Cocokkan migration SQL, FK, grants, provenance seed; create form source belum dapat menyimpan ke Production. |

## Kolom, relasi, dan query yang harus cocok

| Query/relasi frontend | Schema lokal yang diharapkan | Catatan Production |
|---|---|---|
| `profiles!students_user_id_fkey` | FK `students.user_id -> profiles.id` (0005) | Table students dilaporkan missing; FK actual tidak diketahui. |
| `profiles!lecturers_user_id_fkey` | FK `lecturers.user_id -> profiles.id` (0005) | Table lecturers dilaporkan missing; FK actual tidak diketahui. |
| `profiles!technicians_user_id_fkey` | FK `technicians.user_id -> profiles.id` (0006) | Table technicians dilaporkan missing; FK actual tidak diketahui. |
| `schedules.day_of_week` / `schedule_date` | 0001 `schedule_date NOT NULL`; 0006 membuat nullable dan menambah `day_of_week` 1–7 | Runtime terdahulu menyatakan `day_of_week` tidak ada. |
| `schedules.workflow_status` | Text dengan check workflow di 0006; default lokal `draft` dan publikasi eksplisit | Tidak ada di Production. Migration mengubah default untuk mencegah jadwal baru terbit tanpa persetujuan. |
| `loans.stock_reserved`, `form_document_path`, `borrower_phone`, `course_name`, `use_lab_room` | Ditambahkan oleh 0006 | Tidak terverifikasi; operasi backfill stok berisiko. |
| `room_bookings.group_leader`, `group_members`, `supervisor_name`, `examiner_names` | Ditambahkan oleh 0006 | Tidak terverifikasi. |
| Inventory importer | `inventory_items.category_id`, `laboratory_id`; `inventory_categories.name`, `is_borrowable`; RPC kontrak JSON di 0002 | Nama/kolom dan ACL Production tidak diketahui. |
| Jadwal publik | join `laboratories(id, code, name)`, filter `workflow_status`, `status` | Source fail-closed: bila kolom workflow tidak ada, error ditampilkan; tidak ada fallback tanpa filter publikasi. |
| SOP publik | join category/laboratory; hanya status `diterbitkan`; Edge Function mengecek `pdf_path` | RLS, bucket dan deployment Edge Function remote tidak diperiksa. |

## Enum, index, constraint, trigger

| Kelas | Objek yang diharapkan lokal | Migration | Status Production |
|---|---|---|---|
| Enum inti | `app_role`, `inventory_condition`, `computer_status`, `loan_status`, `booking_status`, `schedule_activity_type`, `schedule_status`, `sop_status`, `sop_action`, `helpdesk_status`, `maintenance_status`, `announcement_status`, `material_type` | 0001 | BLOCKED — hanya enum jadwal diverifikasi; katalog enum seluruh aplikasi belum lengkap. |
| Unique/index inventaris | exact dan case-insensitive `kode_inventaris`; lab/kondisi; kategori | 0001 | BLOCKED — index jadwal diverifikasi; katalog index seluruh aplikasi belum lengkap. |
| Unique/index komputer | unique `(laboratory_id, kode_komputer)`; index lab/status | 0001 | BLOCKED |
| Jadwal | `idx_schedules_lab_date`; source slot unique; lab/day/workflow | 0001/0006 | BLOCKED |
| Directory | NIM; NIDN/NIP/email; lecturer code; status/year/class indexes | 0005/0006 | BLOCKED |
| Constraints stok | quantity >= 0; available antara 0 dan jumlah; workflow/date/session/day constraints | 0001/0006 | BLOCKED |
| Triggers update | `set_updated_at` pada tabel utama dan directory/technicians | 0001/0005/0006 | BLOCKED |
| Triggers keamanan | profil role guard, SOP/loan RPC-only, stok inventory, overlap schedule/booking, row audit | 0002/0006 | BLOCKED |

## RPC, grant, dan Edge Function

| Objek | Pemanggil frontend | Signature/izin source yang diharapkan | Production |
|---|---|---|---|
| `get_public_lab_summary` | Home/fasilitas | `SECURITY DEFINER` agregat, execute `anon, authenticated` | BLOCKED |
| `get_public_lecturers` | Halaman publik `/dosen` | `SECURITY DEFINER`; nama, jabatan, pendidikan, bidang ilmu untuk dosen tetap aktif saja; tidak mengembalikan NIP/NIDN/email | BLOCKED — belum ditemukan di Production; source lokal ditambahkan |
| `get_public_schedules` | Beranda, halaman publik `/jadwal`, dan ringkasan dashboard mahasiswa | `SECURITY DEFINER`; jadwal terbit saja; whitelist field tanpa nama mahasiswa, penguji, catatan, atau metadata internal; filter lab opsional | BLOCKED — belum ditemukan di Production; source lokal ditambahkan |
| `get_room_busy_slots` | Booking/jadwal | `p_laboratory_id`, `p_date_from`; execute authenticated; hanya slot publik/approved | BLOCKED |
| `get_existing_inventory_codes` | Import inventaris | no args; Super Admin/Admin Lab di dalam function | BLOCKED |
| `import_inventory_batch` | Import inventaris | tujuh parameter; Super Admin/Admin Lab; transaksi dan audit | BLOCKED |
| `import_students_batch` | Import direktori | file, allow-update, rows; Super Admin/Admin Lab | BLOCKED — tidak ditemukan di `pg_proc` Production |
| `import_lecturers_batch` | Import direktori | file, allow-update, rows; Super Admin/Admin Lab | BLOCKED — tidak ditemukan di `pg_proc` Production |
| `check_lab_schedule_conflicts` | Admin jadwal | `p_laboratory_id`; Super Admin/Admin Lab | BLOCKED — read-only `pg_proc` tidak menemukan RPC ini; frontend menampilkan diagnosis dan memblokir impor/transisi. |
| `transition_lab_schedule_workflow` | Workflow jadwal | id, next status, dates, note; role check server | BLOCKED |
| `import_lab_schedules_batch` | Import draft jadwal | file, rows; hanya SW1/SW2; admin | BLOCKED — tidak ditemukan di `pg_proc` Production |
| `create_loan_request` | Form pinjaman | overload enam dan dua belas argumen; user aktif dan identity link tervalidasi | BLOCKED |
| `transition_loan_status` | Review/serah-terima/return | id/status/note/condition; staff tertentu; stok dan audit transaksional | BLOCKED |
| `transition_sop_status` | Approval SOP | id/action/note/date; role workflow | BLOCKED |
| `log_client_audit` | Export dan sejumlah mutation frontend | source 0006 membatasi action export tertentu; mutation juga ditangani trigger | BLOCKED; caller tidak memeriksa error |
| `log_technician_export` | Ekspor direktori teknisi | `p_row_count`, `p_format`; hanya Super Admin/Admin Lab aktif; audit metadata tidak menyimpan PII | BLOCKED — read-only `pg_proc` tidak menemukan RPC; migration `202612030001` lokal belum direkonsiliasi/diterapkan |
| `download-published-sop` | Download publik | Edge Function `verify_jwt=false`; status harus diterbitkan; signed URL 60 detik | NOT TESTED deployment/secret config |

## Storage buckets

| Bucket | Dibutuhkan | Source migration lokal | Production |
|---|---|---|---|
| `sop-pdfs` | Upload/download PDF SOP privat | 0002; policy role/relasi status dokumen | Read-only check: ada, private, max 10 MiB, PDF only; policies authenticated/read-upload-update teramati. Effective role flow NOT TESTED. |
| `lab-media` | Media lab publik | 0002; bucket public, upload authenticated role terbatas | Read-only check: ada, public, max 5 MiB, PNG/JPEG/WebP; policies public read dan authenticated upload teramati. Role flow NOT TESTED. |
| `loan-forms` | Dokumen pinjaman privat | 0006; 10 MiB, MIME PDF/PNG/JPEG/WebP; folder user dan staff read | Tidak ada di `storage.buckets` Production; BLOCKED, migration berkonflik bila konfigurasi lain nanti ditemukan. |

## Dependency migration lokal dan perubahan data berisiko

| Versi | Prasyarat | Objek utama | Risiko/ketentuan |
|---|---|---|---|
| 0001 | Database kosong/disposable | Enum, 26 tabel inti, index, trigger update | Banyak `CREATE TYPE/TABLE` tidak idempotent untuk Production parsial. |
| 0002 | 0001 | RLS/policies, helpers, role guard, overlap, RPC, Storage | `CREATE POLICY`/trigger dapat bentrok; grant efektif remote harus diperiksa. |
| 0003 | laboratories | Rename Gedung SW1/SW2 dan default | Mengubah baris yang cocok dengan nilai gedung lama. |
| 0004 | SOP tables/categories | Insert-only kategori dan dokumen SOP | `ON CONFLICT DO NOTHING`; source content tidak membuktikan status resmi Production. |
| 0005 | profiles, loans, bookings, schedules, helpers | Students/lecturers, FK dan import RPC | Tabel `IF NOT EXISTS` tidak menjamin schema existing kompatibel. |
| 0006 | 0005, inventory/loans/schedules/storage | Technicians, schedule workflow, booking/loan fields, RPC | Menyisipkan identitas; backfill `jumlah_tersedia` untuk approved loans; memastikan bucket private. Harus direhearse. |
| 202612030001 | 0001, 0002, 0006 | RPC audit ekspor direktori teknisi | Proposal forward-only lokal; belum diterapkan. Verifikasi urutan/version dan uji role pada database disposable setelah migration remote direkonsiliasi. |
| `seed.sql` | 0001 dan SOP migration | SW1/SW2, kategori inventaris, SOP categories/documents | Bukan migration. Tidak boleh dijalankan di Production pada tahap ini. |

## Schema cache

PGRST205/PGRST202 dan pesan `schema cache` bisa menunjuk schema cache PostgREST yang belum memuat objek, tetapi bukan bukti bahwa tabel/kolom ada atau tidak ada di katalog PostgreSQL. Error `column schedules.day_of_week does not exist` juga bisa berasal dari schema yang tidak sesuai. Perlu query read-only katalog database dan keadaan cache yang disetujui; jangan menganggap cache refresh sebagai pengganti rekonsiliasi migration.
