-- SILABSMI Combined Pending Migrations (0003 -> 0004 -> 0005 -> 0006)
-- Jalankan di Supabase SQL Editor (Project: ssnkcjhbbdskletbpsye) setelah backup database.
-- JANGAN jalankan ulang 0001/0002 karena fondasi sudah terpasang di remote.

-- ============================================================================
-- FILE: supabase\migrations\202612020003_rename_building_sakura.sql
-- ============================================================================
-- Update existing building name from Gedung Seroja to Gedung Sakura
alter table public.laboratories
  alter column building set default 'Gedung Sakura';

update public.laboratories
set building = 'Gedung Sakura'
where code in ('SW1', 'SW2')
  and building = 'Gedung Seroja';


-- ============================================================================
-- FILE: supabase\migrations\202612020004_official_sops.sql
-- ============================================================================
-- Menyesuaikan kategori dan dokumen SOP resmi yang dijalankan pada Laboratorium Software
do $$
begin
  insert into public.sop_categories (code, name, description, sort_order)
  values
    ('SOP-LAB-01', 'SOP Pemakaian Komputer Saat Praktikum', 'Prosedur penggunaan komputer laboratorium pada saat kegiatan praktikum berlangsung', 11),
    ('SOP-LAB-02', 'SOP Mengakhiri Penggunaan Komputer', 'Prosedur penyelesaian penggunaan perangkat komputer, pengisian form pemakaian, dan kerapian ruang', 12),
    ('SOP-LAB-03', 'SOP Peminjaman Ruangan', 'Prosedur peminjaman ruangan untuk perkuliahan tidak terjadwal, ujian pegawai, seminar TA, seminar PUM, dan kegiatan lainnya', 13),
    ('SOP-LAB-04', 'SOP Pemeriksaan Perangkat oleh Teknisi', 'Prosedur pemeriksaan histori perangkat, perawatan, dan pengajuan penggantian atau penambahan alat', 14)
  on conflict (code) do nothing;

  if exists (
    select 1 from public.sop_documents
    where doc_code in ('SOP-LAB-01', 'SOP-LAB-02', 'SOP-LAB-03', 'SOP-LAB-04')
  ) then
    raise warning 'Existing SOP-LAB documents were preserved; review their content before any manual update.';
  end if;

  insert into public.sop_documents (
    doc_code, title, category_id, laboratory_id, purpose, scope, person_in_charge,
    related_equipment, related_documents, procedure_steps, version_number, status, published_at
  )
  values
    (
      'SOP-LAB-01',
      'SOP Pemakaian Komputer pada Saat Praktikum',
      (select id from public.sop_categories where code = 'SOP-LAB-01'),
      null,
      'Menjadi pedoman penggunaan komputer di Laboratorium Software saat praktikum agar kegiatan berjalan tertib dan kondisi perangkat tetap terpantau.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Pengguna Laboratorium & Teknisi Laboratorium',
      'CPU, Monitor, Keyboard, Mouse, Meja, Kursi',
      null,
      jsonb_build_array(
        'Pengguna masuk sesuai dengan jadwal perkuliahan.',
        'Pengguna duduk pada tempat praktikum.',
        'Pengguna membersihkan lingkungan kerja (CPU, Keyboard, Monitor, Mouse, Meja, dan Kursi).',
        'Pengguna memeriksa perangkat yang digunakan.',
        'Pengguna menggunakan komputer.',
        'Pengguna melaporkan ke teknisi laboratorium jika terjadi gangguan atau kerusakan.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    ),
    (
      'SOP-LAB-02',
      'SOP Mengakhiri Penggunaan Komputer',
      (select id from public.sop_categories where code = 'SOP-LAB-02'),
      null,
      'Memastikan seluruh perangkat komputer dimatikan dengan prosedur yang benar, ruang kembali rapi, dan pemakaian tercatat pada Form Pemakaian Laboratorium Online.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Pengguna Laboratorium',
      'Komputer Workstation, Meja, Kursi, Form Pemakaian Laboratorium Online',
      'Form Pemakaian Laboratorium Online',
      jsonb_build_array(
        'Pengguna mematikan semua aplikasi yang digunakan.',
        'Pengguna mematikan perangkat dengan prosedur yang baik.',
        'Pengguna merapikan meja, kursi, mouse, keyboard, dan monitor.',
        'Pengguna mengisi Form Pemakaian Laboratorium Online dengan mengunjungi link yang sudah disediakan.',
        'Pengguna meninggalkan ruangan laboratorium tanpa meninggalkan sampah ataupun barang miliknya.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    ),
    (
      'SOP-LAB-03',
      'SOP Peminjaman Ruangan (Perkuliahan Tidak Terjadwal, Ujian Pegawai, Seminar TA, Seminar PUM, dll)',
      (select id from public.sop_categories where code = 'SOP-LAB-03'),
      null,
      'Mengatur alur pengecekan slot jadwal, pengisian form peminjaman ruangan, persetujuan Kepala Lab, dan tindak lanjut balasan oleh Teknisi.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Kepala Laboratorium & Teknisi Laboratorium',
      'Ruang Laboratorium Software 1 & 2, Form Peminjaman Laboratorium Online',
      'Form Peminjaman Laboratorium Online, Surat Permohonan',
      jsonb_build_array(
        'Pengguna memeriksa jadwal peminjaman yang tersedia di link online Form Peminjaman Laboratorium.',
        'Pengguna mengisi slot yang kosong di Form Peminjaman Laboratorium.',
        'Kepala Lab menyetujui atau menolak surat permohonan.',
        'Jika disetujui, pengguna menyiapkan segala hal yang dibutuhkan saat hari peminjaman.',
        'Jika tidak disetujui, Teknisi membuat e-mail balasan kepada peminjam.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    ),
    (
      'SOP-LAB-04',
      'SOP Pemeriksaan Perangkat oleh Teknisi',
      (select id from public.sop_categories where code = 'SOP-LAB-04'),
      null,
      'Menjamin pemeriksaan berkala, perawatan, serta pengajuan penggantian atau penambahan perangkat laboratorium berjalan terdokumentasi hingga ke UTP LAB Polinela.',
      'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura Lantai 2)',
      'Teknisi Laboratorium & Kepala Laboratorium',
      'Workstation, Perangkat Jaringan, Perangkat Pendukung Laboratorium',
      'Form Pemakaian Laboratorium Online, Daftar Pengajuan Alat, Surat Pengajuan Alat ke UTP LAB Polinela',
      jsonb_build_array(
        'Teknisi melihat history perangkat melalui Form Pemakaian Laboratorium Online atau langsung memeriksa keadaan di laboratorium.',
        'Teknisi melakukan perawatan (penggantian, upgrade, dll) sesuai dengan catatan kerusakan pada Form Pemakaian Laboratorium Online maupun laporan secara lisan.',
        'Jika dibutuhkan penggantian atau penambahan perangkat, Teknisi mengajukan daftar pengajuan alat ke Kepala Lab. Kemudian Kepala Lab memeriksa, menerima atau menolak. Jika diterima, maka Kepala Lab mengajukan surat pengajuan alat ke UTP LAB Polinela.'
      ),
      1,
      'diterbitkan',
      timezone('utc', now())
    )
  on conflict (doc_code) do nothing;
end
$$;


-- ============================================================================
-- FILE: supabase\migrations\202612020005_academic_directory.sql
-- ============================================================================
-- SIMLAB MI: Modul Direktori Akademik (Data Mahasiswa & Data Dosen)
-- Migration baru tanpa mengubah migration lama yang sudah diterapkan.

-- 1. Tabel Master Mahasiswa
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  nim text not null,
  full_name text not null,
  cohort_year integer not null,
  class_name text,
  study_program text not null default 'D3 Manajemen Informatika',
  status text not null default 'aktif',
  user_id uuid unique references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint students_nim_not_blank check (btrim(nim) <> ''),
  constraint students_full_name_not_blank check (btrim(full_name) <> ''),
  constraint chk_students_cohort_year check (cohort_year between 2000 and 2100),
  constraint chk_students_status check (status in ('aktif', 'nonaktif', 'lulus'))
);

create unique index if not exists idx_students_nim_unique
  on public.students (lower(btrim(nim)));
create index if not exists idx_students_cohort_status
  on public.students (cohort_year, status);
create index if not exists idx_students_class_name
  on public.students (class_name);
create index if not exists idx_students_full_name_lower
  on public.students (lower(full_name));

-- 2. Tabel Master Dosen
create table if not exists public.lecturers (
  id uuid primary key default gen_random_uuid(),
  nidn text,
  nip text,
  full_name text not null,
  position_title text,
  institutional_email text,
  status text not null default 'aktif',
  user_id uuid unique references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint lecturers_full_name_not_blank check (btrim(full_name) <> ''),
  constraint chk_lecturers_status check (status in ('aktif', 'nonaktif'))
);

create unique index if not exists idx_lecturers_nidn_unique
  on public.lecturers (lower(btrim(nidn)))
  where nidn is not null and btrim(nidn) <> '';
create unique index if not exists idx_lecturers_nip_unique
  on public.lecturers (lower(btrim(nip)))
  where nip is not null and btrim(nip) <> '';
create unique index if not exists idx_lecturers_email_unique
  on public.lecturers (lower(btrim(institutional_email)))
  where institutional_email is not null and btrim(institutional_email) <> '';
create index if not exists idx_lecturers_status
  on public.lecturers (status);
create index if not exists idx_lecturers_full_name_lower
  on public.lecturers (lower(full_name));

-- 3. Trigger updated_at
drop trigger if exists trg_students_updated_at on public.students;
create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

drop trigger if exists trg_lecturers_updated_at on public.lecturers;
create trigger trg_lecturers_updated_at
  before update on public.lecturers
  for each row execute function public.set_updated_at();

-- 4. Relasi opsional untuk integrasi modul SIMLAB berikutnya (tanpa mengubah alur berjalan)
alter table public.loans
  add column if not exists student_id uuid references public.students(id) on delete set null,
  add column if not exists lecturer_id uuid references public.lecturers(id) on delete set null;

alter table public.room_bookings
  add column if not exists lecturer_id uuid references public.lecturers(id) on delete set null;

alter table public.schedules
  add column if not exists lecturer_id uuid references public.lecturers(id) on delete set null,
  add column if not exists student_id uuid references public.students(id) on delete set null;

create index if not exists idx_loans_student_id on public.loans (student_id);
create index if not exists idx_loans_lecturer_id on public.loans (lecturer_id);
create index if not exists idx_room_bookings_lecturer_id on public.room_bookings (lecturer_id);
create index if not exists idx_schedules_lecturer_id on public.schedules (lecturer_id);
create index if not exists idx_schedules_student_id on public.schedules (student_id);

-- 5. Row Level Security: admins manage the directory; students can read only their linked row.
revoke all on table public.students from public, anon;
revoke all on table public.lecturers from public, anon;
grant select, insert, update, delete on table public.students to authenticated;
grant select, insert, update, delete on table public.lecturers to authenticated;
grant all on table public.students to service_role;
grant all on table public.lecturers to service_role;

alter table public.students enable row level security;
alter table public.lecturers enable row level security;

drop policy if exists "students_read" on public.students;
create policy "students_read" on public.students
  for select to authenticated
  using (
    public.has_any_role('super_admin', 'admin_lab')
    or (
      user_id = auth.uid()
      and public.has_any_role('mahasiswa')
    )
  );

drop policy if exists "students_write" on public.students;
create policy "students_write" on public.students
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

drop policy if exists "lecturers_read" on public.lecturers;
create policy "lecturers_read" on public.lecturers
  for select to authenticated
  using (
    public.has_any_role('super_admin', 'admin_lab')
    or (user_id = auth.uid() and public.has_any_role('dosen'))
  );

drop policy if exists "lecturers_write" on public.lecturers;
create policy "lecturers_write" on public.lecturers
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 6. Perluas allowlist audit log client untuk tabel students & lecturers
create or replace function public.log_client_audit(
  p_action text,
  p_entity_table text,
  p_entity_id uuid,
  p_summary text,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;

  if p_entity_table in ('students', 'lecturers') then
    if not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'kaprodi', 'kajur', 'dosen']::public.app_role[])) then
      raise exception 'Forbidden: role tidak diizinkan mencatat log direktori akademik';
    end if;
  else
    if not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen']::public.app_role[])) then
      raise exception 'Forbidden: role tidak diizinkan mencatat log operasi internal';
    end if;
  end if;

  if p_entity_table not in (
    'inventory_items', 'computer_specs', 'schedules', 'room_bookings',
    'organization_members', 'maintenance_records', 'profiles', 'laboratories',
    'students', 'lecturers'
  ) then
    raise exception 'Entity table tidak valid untuk audit log';
  end if;

  if p_action is null or p_action !~ '^[A-Z0-9_]{1,64}$' then
    raise exception 'Action audit tidak valid';
  end if;
  if p_summary is null or btrim(p_summary) = '' or length(p_summary) > 500 then
    raise exception 'Ringkasan audit tidak valid';
  end if;
  if p_metadata is not null and (jsonb_typeof(p_metadata) <> 'object' or pg_column_size(p_metadata) > 8192) then
    raise exception 'Metadata audit harus berupa object maksimal 8 KB';
  end if;
  if not (
    (p_entity_table = 'schedules' and p_action in ('EXPORT_SCHEDULE_SW1', 'EXPORT_SCHEDULE_SW2')) or
    (p_entity_table = 'students' and p_action = 'EXPORT_STUDENTS') or
    (p_entity_table = 'lecturers' and p_action = 'EXPORT_LECTURERS')
  ) then
    raise exception 'Action tidak diizinkan untuk entity audit ini';
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (
    v_actor, v_role::text, p_action, p_entity_table, p_entity_id,
    format('Ekspor %s dicatat dari klien', p_entity_table),
    jsonb_build_object('source', 'client_reported', 'details', p_metadata, 'client_summary', p_summary)
  );
end;
$$;

revoke all on function public.log_client_audit(text, text, uuid, text, jsonb) from public, anon;
grant execute on function public.log_client_audit(text, text, uuid, text, jsonb) to authenticated;

-- 7. RPC Import Batch Mahasiswa (transaksional + audit log)
create or replace function public.import_students_batch(
  p_file_name text,
  p_allow_update boolean,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_row jsonb;
  v_nim text;
  v_cohort_year integer;
  v_existing_id uuid;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_skipped integer := 0;
  v_failed integer := 0;
  v_errors jsonb := '[]'::jsonb;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;
  if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden: hanya Super Admin atau Admin Lab yang dapat mengimpor data mahasiswa';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Payload baris import tidak valid';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_nim := btrim(coalesce(v_row ->> 'nim', ''));
    if v_nim = '' then
      v_failed := v_failed + 1;
      v_errors := v_errors || jsonb_build_object('rowNumber', v_row -> 'rowNumber', 'identifier', v_nim, 'reason', 'NIM kosong');
      continue;
    end if;

    begin
      v_cohort_year := nullif(btrim(coalesce(v_row ->> 'cohort_year', '')), '')::integer;
      if v_cohort_year is null or v_cohort_year not between 2000 and 2100 then
        v_failed := v_failed + 1;
        v_errors := v_errors || jsonb_build_object(
          'rowNumber', v_row -> 'rowNumber',
          'identifier', v_nim,
          'reason', 'Angkatan harus berupa bilangan bulat 2000-2100'
        );
        continue;
      end if;

      select id into v_existing_id
      from public.students
      where lower(btrim(nim)) = lower(v_nim)
      limit 1;

      if v_existing_id is not null then
        if p_allow_update then
          update public.students
          set nim = v_nim,
              full_name = btrim(v_row ->> 'full_name'),
              cohort_year = v_cohort_year,
              class_name = nullif(btrim(coalesce(v_row ->> 'class_name', '')), ''),
              study_program = coalesce(nullif(btrim(coalesce(v_row ->> 'study_program', '')), ''), 'D3 Manajemen Informatika'),
              status = coalesce(nullif(lower(btrim(coalesce(v_row ->> 'status', ''))), ''), 'aktif'),
              updated_by = v_actor
          where id = v_existing_id;
          v_updated := v_updated + 1;
        else
          v_skipped := v_skipped + 1;
        end if;
      else
        insert into public.students (
          nim, full_name, cohort_year, class_name, study_program, status, created_by, updated_by
        ) values (
          v_nim,
          btrim(v_row ->> 'full_name'),
          v_cohort_year,
          nullif(btrim(coalesce(v_row ->> 'class_name', '')), ''),
          coalesce(nullif(btrim(coalesce(v_row ->> 'study_program', '')), ''), 'D3 Manajemen Informatika'),
          coalesce(nullif(lower(btrim(coalesce(v_row ->> 'status', ''))), ''), 'aktif'),
          v_actor,
          v_actor
        );
        v_inserted := v_inserted + 1;
      end if;
    exception
      when others then
        v_failed := v_failed + 1;
        v_errors := v_errors || jsonb_build_object(
          'rowNumber', v_row -> 'rowNumber',
          'identifier', v_nim,
          'reason', SQLERRM
        );
    end;
  end loop;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'IMPORT_STUDENTS',
    'students',
    format('Import mahasiswa %s: %s baru, %s diperbarui, %s dilewati, %s gagal', p_file_name, v_inserted, v_updated, v_skipped, v_failed),
    jsonb_build_object('inserted', v_inserted, 'updated', v_updated, 'skipped', v_skipped, 'failed', v_failed)
  );

  return jsonb_build_object(
    'inserted', v_inserted,
    'updated', v_updated,
    'skipped', v_skipped,
    'failed', v_failed,
    'errors', v_errors
  );
end;
$$;

revoke all on function public.import_students_batch(text, boolean, jsonb) from public, anon;
grant execute on function public.import_students_batch(text, boolean, jsonb) to authenticated;

-- 8. RPC Import Batch Dosen (transaksional + audit log)
create or replace function public.import_lecturers_batch(
  p_file_name text,
  p_allow_update boolean,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_row jsonb;
  v_nidn text;
  v_nip text;
  v_email text;
  v_name text;
  v_existing_id uuid;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_skipped integer := 0;
  v_failed integer := 0;
  v_errors jsonb := '[]'::jsonb;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;
  if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden: hanya Super Admin atau Admin Lab yang dapat mengimpor data dosen';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Payload baris import tidak valid';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_nidn := nullif(btrim(coalesce(v_row ->> 'nidn', '')), '');
    v_nip := nullif(btrim(coalesce(v_row ->> 'nip', '')), '');
    v_email := nullif(lower(btrim(coalesce(v_row ->> 'institutional_email', ''))), '');
    v_name := btrim(coalesce(v_row ->> 'full_name', ''));

    if v_name = '' then
      v_failed := v_failed + 1;
      v_errors := v_errors || jsonb_build_object('rowNumber', v_row -> 'rowNumber', 'identifier', coalesce(v_nidn, v_nip, '-'), 'reason', 'Nama lengkap kosong');
      continue;
    end if;

    begin
      v_existing_id := null;
      if v_nidn is not null then
        select id into v_existing_id from public.lecturers where lower(btrim(nidn)) = lower(v_nidn) limit 1;
      end if;
      if v_existing_id is null and v_nip is not null then
        select id into v_existing_id from public.lecturers where lower(btrim(nip)) = lower(v_nip) limit 1;
      end if;
      if v_existing_id is null and v_email is not null then
        select id into v_existing_id from public.lecturers where lower(btrim(institutional_email)) = v_email limit 1;
      end if;

      if v_existing_id is not null then
        if p_allow_update then
          update public.lecturers
          set nidn = coalesce(v_nidn, nidn),
              nip = coalesce(v_nip, nip),
              full_name = v_name,
              position_title = nullif(btrim(coalesce(v_row ->> 'position_title', '')), ''),
              institutional_email = coalesce(v_email, institutional_email),
              status = coalesce(nullif(lower(btrim(coalesce(v_row ->> 'status', ''))), ''), 'aktif'),
              updated_by = v_actor
          where id = v_existing_id;
          v_updated := v_updated + 1;
        else
          v_skipped := v_skipped + 1;
        end if;
      else
        insert into public.lecturers (
          nidn, nip, full_name, position_title, institutional_email, status, created_by, updated_by
        ) values (
          v_nidn,
          v_nip,
          v_name,
          nullif(btrim(coalesce(v_row ->> 'position_title', '')), ''),
          v_email,
          coalesce(nullif(lower(btrim(coalesce(v_row ->> 'status', ''))), ''), 'aktif'),
          v_actor,
          v_actor
        );
        v_inserted := v_inserted + 1;
      end if;
    exception
      when others then
        v_failed := v_failed + 1;
        v_errors := v_errors || jsonb_build_object(
          'rowNumber', v_row -> 'rowNumber',
          'identifier', coalesce(v_nidn, v_nip, v_name),
          'reason', SQLERRM
        );
    end;
  end loop;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'IMPORT_LECTURERS',
    'lecturers',
    format('Import dosen %s: %s baru, %s diperbarui, %s dilewati, %s gagal', p_file_name, v_inserted, v_updated, v_skipped, v_failed),
    jsonb_build_object('inserted', v_inserted, 'updated', v_updated, 'skipped', v_skipped, 'failed', v_failed)
  );

  return jsonb_build_object(
    'inserted', v_inserted,
    'updated', v_updated,
    'skipped', v_skipped,
    'failed', v_failed,
    'errors', v_errors
  );
end;
$$;

revoke all on function public.import_lecturers_batch(text, boolean, jsonb) from public, anon;
grant execute on function public.import_lecturers_batch(text, boolean, jsonb) to authenticated;


-- ============================================================================
-- FILE: supabase\migrations\202612020006_silabmi_directory_schedules_loans.sql
-- ============================================================================
-- SILABMI: Direktori Dosen & Teknisi, Jadwal SW1/SW2, Booking Detail, dan Formulir Peminjaman
-- Migration baru tanpa mengubah migration lama yang sudah diterapkan.

-- ============================================================
-- 1. PERLUASAN DIREKTORI DOSEN (9 Dosen Awal + 8 Referensi Pengampu)
-- ============================================================
alter table public.lecturers
  add column if not exists lecturer_code text,
  add column if not exists academic_title text,
  add column if not exists education text,
  add column if not exists scientific_field text,
  add column if not exists lecturer_category text not null default 'tetap_prodi',
  add column if not exists needs_verification boolean not null default false,
  add column if not exists verification_note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_lecturers_category'
  ) then
    alter table public.lecturers
      add constraint chk_lecturers_category
      check (lecturer_category in ('tetap_prodi', 'pengampu_jadwal'));
  end if;
end $$;

create unique index if not exists idx_lecturers_code_unique
  on public.lecturers (upper(btrim(lecturer_code)))
  where lecturer_code is not null and btrim(lecturer_code) <> '';

create index if not exists idx_lecturers_position on public.lecturers (position_title);
create index if not exists idx_lecturers_education on public.lecturers (education);
create index if not exists idx_lecturers_category on public.lecturers (lecturer_category);

create or replace function public.get_public_lecturers()
returns table (
  id uuid,
  full_name text,
  position_title text,
  academic_title text,
  education text,
  scientific_field text
)
language sql
stable
security definer
set search_path = ''
as $$
  select l.id, l.full_name, l.position_title, l.academic_title, l.education, l.scientific_field
  from public.lecturers l
  where l.status = 'aktif'
    and l.lecturer_category = 'tetap_prodi'
  order by l.full_name;
$$;

revoke all on function public.get_public_lecturers() from public, anon;
grant execute on function public.get_public_lecturers() to anon, authenticated;

-- Seed idempoten 9 dosen awal + 8 referensi dosen pengampu tambahan
do $$
declare
  v_rec record;
  v_exists uuid;
begin
  for v_rec in
    select * from (
      values
        (null::text, '198601182008121005'::text, 'Tri Sandhika Jaya', 'S.Kom., M.Kom.', 'S2', 'Lektor', 'Sistem Infomasi, Machine Learning, Decision Support System', 'tetap_prodi', true, 'Pertahankan ejaan sumber awal "Sistem Infomasi" untuk verifikasi.'),
        ('DKW', '197206242005012002', 'Dewi Kania Widyawati', 'S.Kom., M.Kom.', 'S2', 'Lektor', 'Ilmu Komputer', 'tetap_prodi', false, null),
        ('RM', '197802192005012001', 'Rima Maulini', 'S.Kom., M.Kom.', 'S2', 'Lektor', 'Sistem Informasi', 'tetap_prodi', false, null),
        ('KS', '197311242005011001', 'Kurniawan Saputra', 'S.Kom., M.Kom.', 'S2', 'Lektor', 'Sistem Informasi', 'tetap_prodi', true, 'NIP dinormalisasi tanpa spasi (197311242005011001) dari sumber awal; perlu verifikasi.'),
        ('DS', '197209202002121001', 'Dwirgo Sahlinal', 'S.T., M.Eng.', 'S2', 'Lektor', 'Teknologi Informasi, Electronics Engineering, Automatic Control System', 'tetap_prodi', false, null),
        (null, '199010082022031005', 'Panji Andhika Pratomo', 'S.Kom., M.T.I.', 'S2', 'Asisten Ahli', 'Software Engineering, IoT, Information System', 'tetap_prodi', false, null),
        ('RR', '198611142024211008', 'M. Reza Redo Islami', 'S.Kom., M.T.I.', 'S2', 'Asisten Ahli', 'Machine learning, Data mining, Algoritma, Statistical learning and modeling', 'tetap_prodi', false, null),
        ('AJ', '199407172024061001', 'Akhmad Jayadi', 'S.Kom., M.Cs.', 'S2', 'Asisten Ahli', 'Robotics, Embedded System, Artificial Intelligence', 'tetap_prodi', false, null),
        ('AR', '199408162025061002', 'Ahmad Rofiâ€™i', 'S.Kom., M.T.I.', 'S2', 'Asisten Ahli', 'Informatika', 'tetap_prodi', false, null),
        -- 8 Referensi Dosen Pengampu Tambahan (draf jadwal)
        ('DM', null, 'Dian Meilantika', 'S.Kom., M.T.I.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('DH', null, 'Dwi Handoko', 'S.Kom., M.T.I.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('GZ', null, 'Gilang Zulfikar', 'M.Pd.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('RW', null, 'Reza Wahyuni', 'M.Pd.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('PYP', null, 'Prisma Yunia Putri', 'S.S., M.A.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('TNL', null, 'Tina Nurzachra Latifah Rizki Liana', 'S.Pd., M.Par.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('ANS', null, 'Ani Novita Sari', 'M.Pd.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.'),
        ('HU', null, 'Helidatasa Utami', 'S.Pd., M.Pd.', null, null, null, 'pengampu_jadwal', false, 'Referensi pengampu jadwal; lengkapi NIP/NIDN/bidang ilmu bila tersedia.')
    ) as t(code, nip, full_name, academic_title, education, position_title, scientific_field, category, needs_ver, ver_note)
  loop
    select id into v_exists
    from public.lecturers l
    where (v_rec.nip is not null and lower(btrim(l.nip)) = lower(v_rec.nip))
       or (v_rec.code is not null and upper(btrim(l.lecturer_code)) = upper(v_rec.code))
       or lower(btrim(l.full_name)) = lower(v_rec.full_name)
    limit 1;

    if v_exists is null then
      insert into public.lecturers (
        lecturer_code, nip, full_name, academic_title, education, position_title,
        scientific_field, lecturer_category, status, needs_verification, verification_note
      ) values (
        v_rec.code, v_rec.nip, v_rec.full_name, v_rec.academic_title, v_rec.education, v_rec.position_title,
        v_rec.scientific_field, v_rec.category, 'aktif', v_rec.needs_ver, v_rec.ver_note
      );
    end if;
  end loop;
end $$;

-- Perbarui RPC import_lecturers_batch agar mendukung kolom lengkap dosen
create or replace function public.import_lecturers_batch(
  p_file_name text,
  p_allow_update boolean,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_row jsonb;
  v_nidn text;
  v_nip text;
  v_code text;
  v_email text;
  v_name text;
  v_existing_id uuid;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_skipped integer := 0;
  v_failed integer := 0;
  v_errors jsonb := '[]'::jsonb;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;
  if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden: hanya Super Admin atau Admin Lab yang dapat mengimpor data dosen';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Payload baris import tidak valid';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_nidn := nullif(btrim(coalesce(v_row ->> 'nidn', '')), '');
    v_nip := nullif(btrim(coalesce(v_row ->> 'nip', '')), '');
    v_code := nullif(upper(btrim(coalesce(v_row ->> 'lecturer_code', ''))), '');
    v_email := nullif(lower(btrim(coalesce(v_row ->> 'institutional_email', ''))), '');
    v_name := btrim(coalesce(v_row ->> 'full_name', ''));

    if v_name = '' then
      v_failed := v_failed + 1;
      v_errors := v_errors || jsonb_build_object('rowNumber', v_row -> 'rowNumber', 'identifier', coalesce(v_nidn, v_nip, v_code, '-'), 'reason', 'Nama lengkap kosong');
      continue;
    end if;

    begin
      v_existing_id := null;
      if v_nidn is not null then
        select id into v_existing_id from public.lecturers where lower(btrim(nidn)) = lower(v_nidn) limit 1;
      end if;
      if v_existing_id is null and v_nip is not null then
        select id into v_existing_id from public.lecturers where lower(btrim(nip)) = lower(v_nip) limit 1;
      end if;
      if v_existing_id is null and v_code is not null then
        select id into v_existing_id from public.lecturers where upper(btrim(lecturer_code)) = v_code limit 1;
      end if;
      if v_existing_id is null and v_email is not null then
        select id into v_existing_id from public.lecturers where lower(btrim(institutional_email)) = v_email limit 1;
      end if;

      if v_existing_id is not null then
        if p_allow_update then
          update public.lecturers
          set nidn = coalesce(v_nidn, nidn),
              nip = coalesce(v_nip, nip),
              lecturer_code = coalesce(v_code, lecturer_code),
              full_name = v_name,
              academic_title = coalesce(nullif(btrim(coalesce(v_row ->> 'academic_title', '')), ''), academic_title),
              education = coalesce(nullif(btrim(coalesce(v_row ->> 'education', '')), ''), education),
              position_title = coalesce(nullif(btrim(coalesce(v_row ->> 'position_title', '')), ''), position_title),
              scientific_field = coalesce(nullif(btrim(coalesce(v_row ->> 'scientific_field', '')), ''), scientific_field),
              institutional_email = coalesce(v_email, institutional_email),
              status = coalesce(nullif(lower(btrim(coalesce(v_row ->> 'status', ''))), ''), 'aktif'),
              updated_by = v_actor
          where id = v_existing_id;
          v_updated := v_updated + 1;
        else
          v_skipped := v_skipped + 1;
        end if;
      else
        insert into public.lecturers (
          nidn, nip, lecturer_code, full_name, academic_title, education, position_title,
          scientific_field, institutional_email, status, created_by, updated_by
        ) values (
          v_nidn,
          v_nip,
          v_code,
          v_name,
          nullif(btrim(coalesce(v_row ->> 'academic_title', '')), ''),
          nullif(btrim(coalesce(v_row ->> 'education', '')), ''),
          nullif(btrim(coalesce(v_row ->> 'position_title', '')), ''),
          nullif(btrim(coalesce(v_row ->> 'scientific_field', '')), ''),
          v_email,
          coalesce(nullif(lower(btrim(coalesce(v_row ->> 'status', ''))), ''), 'aktif'),
          v_actor,
          v_actor
        );
        v_inserted := v_inserted + 1;
      end if;
    exception
      when others then
        v_failed := v_failed + 1;
        v_errors := v_errors || jsonb_build_object(
          'rowNumber', v_row -> 'rowNumber',
          'identifier', coalesce(v_nidn, v_nip, v_code, v_name),
          'reason', SQLERRM
        );
    end;
  end loop;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'IMPORT_LECTURERS',
    'lecturers',
    format('Import dosen %s: %s baru, %s diperbarui, %s dilewati, %s gagal', p_file_name, v_inserted, v_updated, v_skipped, v_failed),
    jsonb_build_object('inserted', v_inserted, 'updated', v_updated, 'skipped', v_skipped, 'failed', v_failed)
  );

  return jsonb_build_object(
    'inserted', v_inserted,
    'updated', v_updated,
    'skipped', v_skipped,
    'failed', v_failed,
    'errors', v_errors
  );
end;
$$;

revoke all on function public.import_lecturers_batch(text, boolean, jsonb) from public, anon;
grant execute on function public.import_lecturers_batch(text, boolean, jsonb) to authenticated;

-- ============================================================
-- 2. MASTER DATA TEKNISI LABORATORIUM (1 Teknisi untuk SW1 & SW2)
-- ============================================================
create table if not exists public.technicians (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  academic_title text,
  nip text,
  personnel_type text not null default 'Teknisi Laboratorium',
  position_title text not null default 'Teknisi Laboratorium',
  building text not null default 'Gedung Sakura',
  room_scopes text[] not null default array['SW1', 'SW2']::text[],
  user_id uuid unique references public.profiles(id) on delete set null,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint technicians_full_name_not_blank check (btrim(full_name) <> '')
);

create unique index if not exists idx_technicians_name_unique
  on public.technicians (lower(btrim(full_name)));

drop trigger if exists trg_technicians_updated_at on public.technicians;
create trigger trg_technicians_updated_at
  before update on public.technicians
  for each row execute function public.set_updated_at();

revoke all on table public.technicians from public, anon;
grant select, insert, update, delete on table public.technicians to authenticated;
grant all on table public.technicians to service_role;

alter table public.technicians enable row level security;

drop policy if exists "technicians_read" on public.technicians;
create policy "technicians_read" on public.technicians
  for select to authenticated
  using (
    public.has_any_role('super_admin', 'admin_lab')
    or (user_id = auth.uid() and public.has_any_role('teknisi'))
  );

drop policy if exists "technicians_write" on public.technicians;
create policy "technicians_write" on public.technicians
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

insert into public.technicians (
  full_name, academic_title, nip, personnel_type, position_title, building, room_scopes, is_active, notes
) values (
  'Muhammad Abyan Hamid Enanie',
  'S.T.',
  null,
  'Teknisi Laboratorium',
  'Teknisi Laboratorium',
  'Gedung Sakura',
  array['SW1', 'SW2']::text[],
  true,
  'Melayani operasional, pemeliharaan, dan dukungan teknis Laboratorium Software 1 (SW1) dan Software 2 (SW2).'
)
on conflict do nothing;

-- Perluas log_client_audit untuk tabel technicians
create or replace function public.log_client_audit(
  p_action text,
  p_entity_table text,
  p_entity_id uuid,
  p_summary text,
  p_metadata jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;

  if p_entity_table = 'students' then
    if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
      raise exception 'Forbidden: hanya Super Admin atau Admin Lab yang diizinkan mencatat log direktori mahasiswa';
    end if;
  elsif p_entity_table in ('lecturers', 'technicians') then
    if not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'kaprodi', 'kajur', 'dosen']::public.app_role[])) then
      raise exception 'Forbidden: role tidak diizinkan mencatat log direktori akademik';
    end if;
  else
    if not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen']::public.app_role[])) then
      raise exception 'Forbidden: role tidak diizinkan mencatat log operasi internal';
    end if;
  end if;

  if p_entity_table not in (
    'inventory_items', 'computer_specs', 'schedules', 'room_bookings',
    'organization_members', 'maintenance_records', 'profiles', 'laboratories',
    'students', 'lecturers', 'technicians'
  ) then
    raise exception 'Entity table tidak valid untuk audit log';
  end if;

  if p_action is null or p_action !~ '^[A-Z0-9_]{1,64}$' then
    raise exception 'Action audit tidak valid';
  end if;
  if p_summary is null or btrim(p_summary) = '' or length(p_summary) > 500 then
    raise exception 'Ringkasan audit tidak valid';
  end if;
  if p_metadata is not null and (jsonb_typeof(p_metadata) <> 'object' or pg_column_size(p_metadata) > 8192) then
    raise exception 'Metadata audit harus berupa object maksimal 8 KB';
  end if;
  if not (
    (p_entity_table = 'schedules' and p_action in ('EXPORT_SCHEDULE_SW1', 'EXPORT_SCHEDULE_SW2')) or
    (p_entity_table = 'students' and p_action = 'EXPORT_STUDENTS') or
    (p_entity_table = 'lecturers' and p_action = 'EXPORT_LECTURERS')
  ) then
    raise exception 'Action tidak diizinkan untuk entity audit ini';
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (
    v_actor, v_role::text, p_action, p_entity_table, p_entity_id,
    format('Ekspor %s dicatat dari klien', p_entity_table),
    jsonb_build_object('source', 'client_reported', 'details', p_metadata, 'client_summary', p_summary)
  );
end;
$$;

revoke all on function public.log_client_audit(text, text, uuid, text, jsonb) from public, anon;
grant execute on function public.log_client_audit(text, text, uuid, text, jsonb) to authenticated;

-- Record database mutations from trusted triggers; client RPC is only for export events.
create or replace function public.log_audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row jsonb;
  v_actor uuid := auth.uid();
  v_role public.app_role;
begin
  if tg_table_schema <> 'public' or tg_table_name not in (
    'inventory_items', 'computer_specs', 'schedules', 'room_bookings',
    'organization_members', 'maintenance_records', 'profiles', 'laboratories',
    'students', 'lecturers', 'technicians'
  ) then
    raise exception 'Tabel audit trigger tidak diizinkan';
  end if;

  if tg_table_name = 'profiles' and tg_op <> 'INSERT' and old.id = v_actor then
    v_role := old.role;
  else
    select p.role into v_role from public.profiles p where p.id = v_actor and p.is_active = true;
  end if;
  v_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'DB_' || upper(tg_op),
    tg_table_name,
    nullif(v_row ->> 'id', '')::uuid,
    format('%s %s', tg_table_name, lower(tg_op)),
    jsonb_build_object('source', 'database_trigger', 'operation', tg_op)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

revoke all on function public.log_audit_row_change() from public, anon, authenticated;

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'inventory_items', 'computer_specs', 'schedules', 'room_bookings',
    'organization_members', 'maintenance_records', 'profiles', 'laboratories',
    'students', 'lecturers', 'technicians'
  ] loop
    execute format('drop trigger if exists trg_audit_row_change on public.%I', v_table);
    execute format(
      'create trigger trg_audit_row_change after insert or update or delete on public.%I for each row execute function public.log_audit_row_change()',
      v_table
    );
  end loop;
end $$;

-- ============================================================
-- 3. MODUL JADWAL LABORATORIUM (HANYA SW1 & SW2) & WORKFLOW
-- ============================================================
alter table public.schedules
  alter column schedule_date drop not null,
  add column if not exists academic_year text,
  add column if not exists academic_semester text,
  add column if not exists semester_number integer,
  add column if not exists cohort_year integer,
  add column if not exists participant_classes text[] not null default '{}'::text[],
  add column if not exists day_of_week integer,
  add column if not exists day_name text,
  add column if not exists session_format text,
  add column if not exists team_lecturer_codes text[] not null default '{}'::text[],
  add column if not exists assigned_lecturer_codes text[] not null default '{}'::text[],
  add column if not exists team_lecturer_names text,
  add column if not exists assigned_lecturer_names text,
  add column if not exists is_combined boolean not null default false,
  add column if not exists is_fixed boolean not null default false,
  add column if not exists workflow_status text not null default 'draft',
  add column if not exists effective_start_date date,
  add column if not exists effective_end_date date,
  add column if not exists needs_verification boolean not null default false,
  add column if not exists verification_note text,
  add column if not exists source_reference text,
  add column if not exists source_slot_key text;

alter table public.schedules
  alter column workflow_status set default 'draft';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'chk_schedules_date_or_day') then
    alter table public.schedules
      add constraint chk_schedules_date_or_day
      check (schedule_date is not null or day_of_week is not null);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_schedules_day_of_week') then
    alter table public.schedules
      add constraint chk_schedules_day_of_week
      check (day_of_week is null or day_of_week between 1 and 7);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_schedules_session_format') then
    alter table public.schedules
      add constraint chk_schedules_session_format
      check (session_format is null or session_format in ('T', 'P', 'T+P'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_schedules_workflow_status') then
    alter table public.schedules
      add constraint chk_schedules_workflow_status
      check (workflow_status in ('draft', 'menunggu_verifikasi', 'disetujui', 'diterbitkan', 'diarsipkan'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'chk_schedules_effective_period') then
    alter table public.schedules
      add constraint chk_schedules_effective_period
      check (
        (effective_start_date is null and effective_end_date is null)
        or (effective_start_date is not null and effective_end_date is not null and effective_end_date >= effective_start_date)
      );
  end if;
end $$;

create unique index if not exists idx_schedules_source_slot_key
  on public.schedules (source_slot_key)
  where source_slot_key is not null;
create index if not exists idx_schedules_lab_day_workflow
  on public.schedules (laboratory_id, day_of_week, workflow_status);

-- Public reads use a narrow SECURITY DEFINER RPC; table reads remain staff-only.
drop policy if exists "schedules_public_read" on public.schedules;
drop policy if exists "schedules_staff_read" on public.schedules;
create policy "schedules_staff_read" on public.schedules
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur', 'dosen'));

revoke select on table public.schedules from public, anon;

create or replace function public.get_public_schedules(
  p_limit integer default 30,
  p_upcoming_only boolean default false,
  p_laboratory_id uuid default null
)
returns table (
  id uuid,
  laboratory_id uuid,
  activity_type public.schedule_activity_type,
  title text,
  course_name text,
  class_name text,
  lecturer_name text,
  schedule_date date,
  start_time time,
  end_time time,
  location_detail text,
  status public.schedule_status,
  academic_year text,
  academic_semester text,
  semester_number integer,
  cohort_year integer,
  participant_classes text[],
  day_of_week integer,
  day_name text,
  session_format text,
  team_lecturer_names text,
  assigned_lecturer_names text,
  is_combined boolean,
  is_fixed boolean,
  effective_start_date date,
  effective_end_date date,
  laboratory jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id, s.laboratory_id, s.activity_type, s.title, s.course_name, s.class_name,
    s.lecturer_name, s.schedule_date, s.start_time, s.end_time, s.location_detail,
    s.status, s.academic_year, s.academic_semester, s.semester_number, s.cohort_year,
    s.participant_classes, s.day_of_week, s.day_name, s.session_format,
    s.team_lecturer_names, s.assigned_lecturer_names, s.is_combined, s.is_fixed,
    s.effective_start_date, s.effective_end_date,
    jsonb_build_object('id', l.id, 'code', l.code, 'name', l.name)
  from public.schedules s
  join public.laboratories l on l.id = s.laboratory_id and l.is_active
  where s.status <> 'dibatalkan'
    and s.workflow_status = 'diterbitkan'
    and (p_laboratory_id is null or s.laboratory_id = p_laboratory_id)
    and (
      not coalesce(p_upcoming_only, false)
      or s.schedule_date >= current_date
      or (
        s.schedule_date is null
        and (s.effective_end_date is null or s.effective_end_date >= current_date)
      )
    )
  order by s.schedule_date nulls last, s.day_of_week nulls last, s.start_time
  limit greatest(1, least(coalesce(p_limit, 30), 120));
$$;

revoke all on function public.get_public_schedules(integer, boolean, uuid) from public, anon;
grant execute on function public.get_public_schedules(integer, boolean, uuid) to anon, authenticated;

-- Jadwal tidak di-seed; sumber lokal perlu diverifikasi pemilik sebelum impor operasional.
-- Gunakan RPC import_lab_schedules_batch setelah sumber resmi diverifikasi; semua baris masuk sebagai draft.
-- Migration ini tidak mengubah atau menghapus jadwal yang sudah dikelola admin.

-- Perbarui trigger bentrok jadwal & booking (memperhitungkan workflow_status + periode berlaku + SW1/SW2 terpisah)
create or replace function public.prevent_schedule_booking_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date;
  v_isodow integer;
  v_conflict_count integer;
begin
  if new.end_time <= new.start_time then
    raise exception 'Jam selesai harus lebih besar dari jam mulai';
  end if;

  if tg_table_name = 'schedules' then
    if new.status = 'dibatalkan' or new.workflow_status in ('draft', 'menunggu_verifikasi', 'diarsipkan') then
      return new;
    end if;

    v_date := new.schedule_date;
    v_isodow := coalesce(new.day_of_week, case when v_date is not null then extract(isodow from v_date)::integer else null end);

    perform pg_advisory_xact_lock(hashtext(new.laboratory_id::text || ':' || coalesce(v_date::text, 'DOW-' || coalesce(v_isodow::text, '0'))));

    if v_date is not null then
      select count(*) into v_conflict_count
      from public.schedules s
      where s.laboratory_id = new.laboratory_id
        and s.id <> new.id
        and s.status <> 'dibatalkan'
        and s.workflow_status in ('disetujui', 'diterbitkan')
        and (
          s.schedule_date = v_date
          or (
            s.day_of_week = v_isodow
            and s.effective_start_date is not null
            and s.effective_end_date is not null
            and v_date between s.effective_start_date and s.effective_end_date
          )
        )
        and new.start_time < s.end_time
        and new.end_time > s.start_time;

      if v_conflict_count > 0 then
        raise exception 'Slot waktu bentrok dengan jadwal laboratorium yang sudah aktif';
      end if;

      select count(*) into v_conflict_count
      from public.room_bookings b
      where b.laboratory_id = new.laboratory_id
        and b.booking_date = v_date
        and b.status = 'disetujui'
        and new.start_time < b.end_time
        and new.end_time > b.start_time;

      if v_conflict_count > 0 then
        raise exception 'Slot waktu bentrok dengan booking ruangan yang telah disetujui';
      end if;
    elsif v_isodow is not null and new.effective_start_date is not null and new.effective_end_date is not null then
      select count(*) into v_conflict_count
      from public.schedules s
      where s.laboratory_id = new.laboratory_id
        and s.id <> new.id
        and s.status <> 'dibatalkan'
        and s.workflow_status in ('disetujui', 'diterbitkan')
        and (
          (
            s.schedule_date is not null
            and extract(isodow from s.schedule_date)::integer = v_isodow
            and s.schedule_date between new.effective_start_date and new.effective_end_date
          )
          or (
            s.day_of_week = v_isodow
            and s.effective_start_date is not null
            and s.effective_end_date is not null
            and new.effective_start_date <= s.effective_end_date
            and new.effective_end_date >= s.effective_start_date
          )
        )
        and new.start_time < s.end_time
        and new.end_time > s.start_time;

      if v_conflict_count > 0 then
        raise exception 'Jadwal mingguan bentrok dengan jadwal aktif pada ruangan dan rentang periode yang sama';
      end if;

      select count(*) into v_conflict_count
      from public.room_bookings b
      where b.laboratory_id = new.laboratory_id
        and b.status = 'disetujui'
        and extract(isodow from b.booking_date)::integer = v_isodow
        and b.booking_date between new.effective_start_date and new.effective_end_date
        and new.start_time < b.end_time
        and new.end_time > b.start_time;

      if v_conflict_count > 0 then
        raise exception 'Jadwal mingguan bentrok dengan booking ruangan yang telah disetujui dalam periode keberlakuan';
      end if;
    end if;

    return new;
  else
    -- room_bookings
    if new.status in ('ditolak', 'dibatalkan') then
      return new;
    end if;
    v_date := new.booking_date;
    v_isodow := extract(isodow from v_date)::integer;

    perform pg_advisory_xact_lock(hashtext(new.laboratory_id::text || ':' || v_date::text));

    select count(*) into v_conflict_count
    from public.schedules s
    where s.laboratory_id = new.laboratory_id
      and s.status <> 'dibatalkan'
      and s.workflow_status in ('disetujui', 'diterbitkan')
      and (
        s.schedule_date = v_date
        or (
          s.day_of_week = v_isodow
          and s.effective_start_date is not null
          and s.effective_end_date is not null
          and v_date between s.effective_start_date and s.effective_end_date
        )
      )
      and new.start_time < s.end_time
      and new.end_time > s.start_time;

    if v_conflict_count > 0 then
      raise exception 'Pengajuan booking bentrok dengan jadwal laboratorium yang sudah aktif';
    end if;

    select count(*) into v_conflict_count
    from public.room_bookings b
    where b.laboratory_id = new.laboratory_id
      and b.booking_date = v_date
      and b.status = 'disetujui'
      and b.id <> new.id
      and new.start_time < b.end_time
      and new.end_time > b.start_time;

    if v_conflict_count > 0 then
      raise exception 'Pengajuan booking bentrok dengan booking ruangan yang telah disetujui';
    end if;

    return new;
  end if;
end;
$$;

revoke all on function public.prevent_schedule_booking_overlap() from public, anon, authenticated;

-- Perbarui get_room_busy_slots agar mencakup jadwal mingguan diterbitkan sesuai periode keberlakuan
create or replace function public.get_room_busy_slots(
  p_laboratory_id uuid default null,
  p_date_from date default current_date
)
returns table (
  source_type text,
  slot_id uuid,
  laboratory_id uuid,
  slot_date date,
  start_time time,
  end_time time,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select 'schedule'::text, s.id, s.laboratory_id, s.schedule_date, s.start_time, s.end_time, s.status::text
  from public.schedules s
  where s.status <> 'dibatalkan'
    and s.workflow_status = 'diterbitkan'
    and s.schedule_date is not null
    and (p_laboratory_id is null or s.laboratory_id = p_laboratory_id)
    and (p_date_from is null or s.schedule_date >= p_date_from)
  union all
  select 'schedule'::text, s.id, s.laboratory_id, d::date as slot_date, s.start_time, s.end_time, s.workflow_status
  from public.schedules s
  cross join lateral generate_series(
    greatest(s.effective_start_date, coalesce(p_date_from, s.effective_start_date)),
    least(s.effective_end_date, coalesce(p_date_from, current_date) + interval '180 days')::date,
    interval '1 day'
  ) as d
  where s.status <> 'dibatalkan'
    and s.workflow_status = 'diterbitkan'
    and s.schedule_date is null
    and s.day_of_week is not null
    and s.effective_start_date is not null
    and s.effective_end_date is not null
    and extract(isodow from d)::integer = s.day_of_week
    and (p_laboratory_id is null or s.laboratory_id = p_laboratory_id)
  union all
  select 'booking'::text, b.id, b.laboratory_id, b.booking_date, b.start_time, b.end_time, b.status::text
  from public.room_bookings b
  where b.status = 'disetujui'
    and (p_laboratory_id is null or b.laboratory_id = p_laboratory_id)
    and (p_date_from is null or b.booking_date >= p_date_from);
$$;

revoke all on function public.get_room_busy_slots(uuid, date) from public, anon;
grant execute on function public.get_room_busy_slots(uuid, date) to authenticated;

-- Backend RPC pemeriksaan seluruh konflik jadwal SW1/SW2 (ruangan, booking, kelas, dosen hadir)
create or replace function public.check_lab_schedule_conflicts(
  p_laboratory_id uuid default null
)
returns table (
  conflict_type text,
  severity text,
  schedule_id_a uuid,
  schedule_id_b uuid,
  booking_id uuid,
  detail text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;
  if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden';
  end if;

  -- 1. Bentrok ruangan yang sama (SW1 vs SW1 atau SW2 vs SW2)
  return query
  select
    'room_overlap'::text,
    'error'::text,
    a.id,
    b.id,
    null::uuid,
    format('Bentrok ruang %s pada %s (%sâ€“%s): "%s" vs "%s"',
      l.code, coalesce(a.day_name, a.schedule_date::text),
      to_char(a.start_time, 'HH24:MI'), to_char(a.end_time, 'HH24:MI'),
      a.title, b.title)
  from public.schedules a
  join public.schedules b on a.id < b.id
  join public.laboratories l on l.id = a.laboratory_id
  where a.laboratory_id = b.laboratory_id
    and a.status <> 'dibatalkan' and b.status <> 'dibatalkan'
    and a.workflow_status <> 'diarsipkan' and b.workflow_status <> 'diarsipkan'
    and (p_laboratory_id is null or a.laboratory_id = p_laboratory_id)
    and (
      (a.day_of_week is not null and b.day_of_week is not null and a.day_of_week = b.day_of_week)
      or (a.schedule_date is not null and b.schedule_date is not null and a.schedule_date = b.schedule_date)
    )
    and a.start_time < b.end_time and a.end_time > b.start_time;

  -- 2. Bentrok jadwal vs booking disetujui
  return query
  select
    'booking_overlap'::text,
    'error'::text,
    s.id,
    null::uuid,
    b.id,
    format('Bentrok booking %s (%s) di %s pada %s (%sâ€“%s)',
      b.booking_code, b.purpose, l.code, b.booking_date::text,
      to_char(b.start_time, 'HH24:MI'), to_char(b.end_time, 'HH24:MI'))
  from public.schedules s
  join public.room_bookings b on b.laboratory_id = s.laboratory_id
  join public.laboratories l on l.id = s.laboratory_id
  where s.status <> 'dibatalkan'
    and s.workflow_status <> 'diarsipkan'
    and b.status = 'disetujui'
    and (p_laboratory_id is null or s.laboratory_id = p_laboratory_id)
    and (
      s.schedule_date = b.booking_date
      or (
        s.day_of_week = extract(isodow from b.booking_date)::integer
        and (s.effective_start_date is null or b.booking_date between s.effective_start_date and s.effective_end_date)
      )
    )
    and s.start_time < b.end_time and s.end_time > b.start_time;

  -- 3. Bentrok kelas peserta lintas SW1 & SW2
  return query
  select
    'class_overlap'::text,
    'error'::text,
    a.id,
    b.id,
    null::uuid,
    format('Kelas bertabrakan pada %s (%sâ€“%s): "%s" (%s) vs "%s" (%s)',
      coalesce(a.day_name, a.schedule_date::text),
      to_char(a.start_time, 'HH24:MI'), to_char(a.end_time, 'HH24:MI'),
      a.title, array_to_string(a.participant_classes, ', '),
      b.title, array_to_string(b.participant_classes, ', '))
  from public.schedules a
  join public.schedules b on a.id < b.id
  where a.status <> 'dibatalkan' and b.status <> 'dibatalkan'
    and a.workflow_status <> 'diarsipkan' and b.workflow_status <> 'diarsipkan'
    and (p_laboratory_id is null or a.laboratory_id = p_laboratory_id or b.laboratory_id = p_laboratory_id)
    and a.participant_classes && b.participant_classes
    and (
      (a.day_of_week is not null and b.day_of_week is not null and a.day_of_week = b.day_of_week)
      or (a.schedule_date is not null and b.schedule_date is not null and a.schedule_date = b.schedule_date)
    )
    and a.start_time < b.end_time and a.end_time > b.start_time;

  -- 4. Bentrok dosen bertugas hadir (Hadir) lintas SW1 & SW2
  return query
  select
    'lecturer_overlap'::text,
    'warning'::text,
    a.id,
    b.id,
    null::uuid,
    format('Dosen hadir bertabrakan (%s) pada %s (%sâ€“%s): "%s" vs "%s"',
      array_to_string(array(select unnest(a.assigned_lecturer_codes) intersect select unnest(b.assigned_lecturer_codes)), ', '),
      coalesce(a.day_name, a.schedule_date::text),
      to_char(a.start_time, 'HH24:MI'), to_char(a.end_time, 'HH24:MI'),
      a.title, b.title)
  from public.schedules a
  join public.schedules b on a.id < b.id
  where a.status <> 'dibatalkan' and b.status <> 'dibatalkan'
    and a.workflow_status <> 'diarsipkan' and b.workflow_status <> 'diarsipkan'
    and (p_laboratory_id is null or a.laboratory_id = p_laboratory_id or b.laboratory_id = p_laboratory_id)
    and a.assigned_lecturer_codes && b.assigned_lecturer_codes
    and (
      (a.day_of_week is not null and b.day_of_week is not null and a.day_of_week = b.day_of_week)
      or (a.schedule_date is not null and b.schedule_date is not null and a.schedule_date = b.schedule_date)
    )
    and a.start_time < b.end_time and a.end_time > b.start_time;
end;
$$;

revoke all on function public.check_lab_schedule_conflicts(uuid) from public, anon;
grant execute on function public.check_lab_schedule_conflicts(uuid) to authenticated;

-- RPC Transisi Workflow Jadwal (Draft -> Menunggu Verifikasi -> Disetujui -> Diterbitkan -> Diarsipkan)
create or replace function public.transition_lab_schedule_workflow(
  p_schedule_id uuid,
  p_next_workflow text,
  p_effective_start_date date default null,
  p_effective_end_date date default null,
  p_note text default null
)
returns public.schedules
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_row public.schedules;
  v_start date;
  v_end date;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;

  if p_next_workflow not in ('draft', 'menunggu_verifikasi', 'disetujui', 'diterbitkan', 'diarsipkan') then
    raise exception 'Status workflow jadwal tidak valid';
  end if;

  select * into v_row from public.schedules where id = p_schedule_id for update;
  if not found then
    raise exception 'Jadwal tidak ditemukan';
  end if;

  if p_next_workflow in ('draft', 'menunggu_verifikasi') then
    if not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab']::public.app_role[])) then
      raise exception 'Forbidden: hanya Admin Lab atau Kepala Lab yang dapat mengubah status draf jadwal';
    end if;
  else
    if not (v_role = any(array['super_admin', 'kepala_lab']::public.app_role[])) then
      raise exception 'Forbidden: persetujuan dan penerbitan jadwal hanya dilakukan Kepala Lab atau Super Admin';
    end if;
  end if;

  v_start := coalesce(p_effective_start_date, v_row.effective_start_date);
  v_end := coalesce(p_effective_end_date, v_row.effective_end_date);

  if p_next_workflow in ('disetujui', 'diterbitkan') and v_row.schedule_date is null then
    if v_start is null or v_end is null then
      raise exception 'Tanggal mulai dan akhir periode keberlakuan wajib diisi sebelum menyetujui atau menerbitkan jadwal mingguan';
    end if;
    if v_end < v_start then
      raise exception 'Tanggal akhir keberlakuan tidak boleh sebelum tanggal mulai';
    end if;
  end if;

  update public.schedules
  set workflow_status = p_next_workflow,
      effective_start_date = v_start,
      effective_end_date = v_end,
      needs_verification = case when p_next_workflow in ('disetujui', 'diterbitkan') then false else needs_verification end,
      notes = case when p_note is not null and btrim(p_note) <> '' then coalesce(notes || E'\n', '') || btrim(p_note) else notes end
  where id = p_schedule_id
  returning * into v_row;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'TRANSITION_SCHEDULE_WORKFLOW',
    'schedules',
    v_row.id,
    format('Status workflow jadwal "%s" diubah ke %s', v_row.title, p_next_workflow),
    jsonb_build_object('workflow_status', p_next_workflow, 'effective_start_date', v_start, 'effective_end_date', v_end)
  );

  return v_row;
end;
$$;

revoke all on function public.transition_lab_schedule_workflow(uuid, text, date, date, text) from public, anon;
grant execute on function public.transition_lab_schedule_workflow(uuid, text, date, date, text) to authenticated;

-- RPC Import Jadwal Draf (Hanya SW1 & SW2, menolak lokasi eksternal)
create or replace function public.import_lab_schedules_batch(
  p_file_name text,
  p_rows jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_row jsonb;
  v_lab_code text;
  v_lab_id uuid;
  v_slot_key text;
  v_inserted integer := 0;
  v_skipped integer := 0;
  v_failed integer := 0;
  v_errors jsonb := '[]'::jsonb;
begin
  if v_actor is null then
    raise exception 'Unauthorized';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif';
  end if;
  if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden: hanya Super Admin atau Admin Lab yang dapat mengimpor jadwal';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'Payload jadwal tidak valid';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_lab_code := upper(btrim(coalesce(v_row ->> 'lab_code', '')));
    if v_lab_code not in ('SW1', 'SW2') then
      v_failed := v_failed + 1;
      v_errors := v_errors || jsonb_build_object('title', v_row ->> 'title', 'reason', 'Lokasi di luar SW1/SW2 ditolak');
      continue;
    end if;

    select id into v_lab_id from public.laboratories where code = v_lab_code limit 1;
    if v_lab_id is null then
      v_failed := v_failed + 1;
      v_errors := v_errors || jsonb_build_object('title', v_row ->> 'title', 'reason', 'Master laboratorium tidak ditemukan');
      continue;
    end if;

    v_slot_key := nullif(btrim(coalesce(v_row ->> 'source_slot_key', '')), '');
    if v_slot_key is not null and exists (select 1 from public.schedules where source_slot_key = v_slot_key) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    begin
      insert into public.schedules (
        laboratory_id, activity_type, title, course_name, class_name, lecturer_name,
        start_time, end_time, location_detail, status, academic_year, academic_semester,
        semester_number, cohort_year, participant_classes, day_of_week, day_name,
        session_format, team_lecturer_codes, assigned_lecturer_codes,
        team_lecturer_names, assigned_lecturer_names, is_combined, is_fixed,
        workflow_status, needs_verification, verification_note, source_reference, source_slot_key,
        created_by
      ) values (
        v_lab_id,
        'praktikum'::public.schedule_activity_type,
        btrim(v_row ->> 'course_name'),
        btrim(v_row ->> 'course_name'),
        array_to_string(array(select jsonb_array_elements_text(coalesce(v_row -> 'participant_classes', '[]'::jsonb))), '/'),
        nullif(btrim(coalesce(v_row ->> 'assigned_lecturer_names', '')), ''),
        (v_row ->> 'start_time')::time,
        (v_row ->> 'end_time')::time,
        case when v_lab_code = 'SW1' then 'Lab SW 1' else 'Lab SW 2' end,
        'terjadwal'::public.schedule_status,
        nullif(btrim(coalesce(v_row ->> 'academic_year', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'academic_semester', '')), ''),
        (v_row ->> 'semester_number')::integer,
        (v_row ->> 'cohort_year')::integer,
        array(select jsonb_array_elements_text(coalesce(v_row -> 'participant_classes', '[]'::jsonb))),
        (v_row ->> 'day_of_week')::integer,
        nullif(btrim(coalesce(v_row ->> 'day_name', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'session_format', '')), ''),
        array(select jsonb_array_elements_text(coalesce(v_row -> 'team_lecturer_codes', '[]'::jsonb))),
        array(select jsonb_array_elements_text(coalesce(v_row -> 'assigned_lecturer_codes', '[]'::jsonb))),
        nullif(btrim(coalesce(v_row ->> 'team_lecturer_names', '')), ''),
        nullif(btrim(coalesce(v_row ->> 'assigned_lecturer_names', '')), ''),
        coalesce((v_row ->> 'is_combined')::boolean, false),
        coalesce((v_row ->> 'is_fixed')::boolean, false),
        'draft',
        coalesce((v_row ->> 'needs_verification')::boolean, false),
        nullif(btrim(coalesce(v_row ->> 'verification_note', '')), ''),
        coalesce(nullif(btrim(coalesce(v_row ->> 'source_reference', '')), ''), p_file_name),
        v_slot_key,
        v_actor
      );
      v_inserted := v_inserted + 1;
    exception
      when others then
        v_failed := v_failed + 1;
        v_errors := v_errors || jsonb_build_object('title', v_row ->> 'title', 'reason', SQLERRM);
    end;
  end loop;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'IMPORT_SCHEDULES',
    'schedules',
    format('Import draf jadwal %s: %s baru, %s dilewati, %s gagal', p_file_name, v_inserted, v_skipped, v_failed),
    jsonb_build_object('inserted', v_inserted, 'skipped', v_skipped, 'failed', v_failed)
  );

  return jsonb_build_object(
    'inserted', v_inserted,
    'skipped', v_skipped,
    'failed', v_failed,
    'errors', v_errors
  );
end;
$$;

revoke all on function public.import_lab_schedules_batch(text, jsonb) from public, anon;
grant execute on function public.import_lab_schedules_batch(text, jsonb) to authenticated;

-- ============================================================
-- 4. BOOKING SLOT DETAIL & FORMULIR PEMINJAMAN ALAT LAB
-- ============================================================
alter table public.room_bookings
  add column if not exists group_leader text,
  add column if not exists group_members text,
  add column if not exists supervisor_name text,
  add column if not exists examiner_names text;

alter table public.loans
  add column if not exists form_document_path text,
  add column if not exists borrower_phone text,
  add column if not exists course_name text,
  add column if not exists use_lab_room boolean not null default false,
  add column if not exists stock_reserved boolean not null default false;

-- Approval reserves stock; existing handed-out loans were already deducted by the old RPC.
do $$
declare
  v_inventory_id uuid;
  v_loan record;
  v_item record;
  v_available integer;
begin
  perform set_config('simlab.via_loan_rpc', '1', true);
  perform set_config('simlab.via_inventory_rpc', '1', true);

  for v_inventory_id in
    select distinct li.inventory_item_id
    from public.loan_items li
    join public.loans l on l.id = li.loan_id
    where l.status = 'disetujui' and not l.stock_reserved
    order by li.inventory_item_id
  loop
    perform 1 from public.inventory_items where id = v_inventory_id for update;
  end loop;

  for v_loan in
    select l.id
    from public.loans l
    where l.status = 'disetujui' and not l.stock_reserved
    order by l.id
    for update
  loop
    for v_item in
      select li.inventory_item_id, sum(li.quantity)::integer as quantity
      from public.loan_items li
      where li.loan_id = v_loan.id
      group by li.inventory_item_id
      order by li.inventory_item_id
    loop
      select jumlah_tersedia into v_available
      from public.inventory_items
      where id = v_item.inventory_item_id;

      if v_available < v_item.quantity then
        raise exception 'Stok % tidak cukup untuk mempertahankan reservasi pinjaman yang telah disetujui', v_item.inventory_item_id;
      end if;

      update public.inventory_items
      set jumlah_tersedia = jumlah_tersedia - v_item.quantity
      where id = v_item.inventory_item_id;
    end loop;

    update public.loans set stock_reserved = true where id = v_loan.id;
  end loop;

  update public.loans
  set stock_reserved = true
  where status in ('dipinjam', 'terlambat') and not stock_reserved;
end $$;

-- Private storage bucket untuk unggahan formulir peminjaman alat yang sudah ditandatangani
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'loan-forms',
  'loan-forms',
  false,
  10485760,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

do $$
begin
  if not exists (
    select 1 from storage.buckets
    where id = 'loan-forms'
      and public = false
      and file_size_limit = 10485760
      and allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']::text[]
  ) then
    raise exception 'Bucket loan-forms sudah ada dengan konfigurasi berbeda; rekonsiliasi manual diperlukan sebelum migration dilanjutkan';
  end if;
end $$;

drop policy if exists "loan_forms_read" on storage.objects;
create policy "loan_forms_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'loan-forms'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi')
    )
  );

drop policy if exists "loan_forms_upload" on storage.objects;
create policy "loan_forms_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'loan-forms'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa')
  );

create or replace function public.transition_loan_status(
  p_loan_id uuid,
  p_next_status public.loan_status,
  p_note text default null,
  p_condition_after text default null
)
returns public.loans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_loan public.loans;
  v_item record;
begin
  if v_actor is null then
    raise exception 'Unauthorized: autentikasi diperlukan';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true or not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'teknisi']::public.app_role[])) then
    raise exception 'Forbidden: tidak memiliki kewenangan memproses peminjaman';
  end if;

  select * into v_loan from public.loans where id = p_loan_id for update;
  if not found then
    raise exception 'Data peminjaman tidak ditemukan';
  end if;

  if not (
    (v_loan.status = 'menunggu' and p_next_status in ('disetujui', 'ditolak'))
    or (v_loan.status = 'disetujui' and p_next_status in ('dipinjam', 'ditolak'))
    or (v_loan.status = 'dipinjam' and p_next_status in ('terlambat', 'dikembalikan'))
    or (v_loan.status = 'terlambat' and p_next_status = 'dikembalikan')
  ) then
    raise exception 'Transisi status peminjaman tidak sah: % -> %', v_loan.status, p_next_status;
  end if;

  perform set_config('simlab.via_loan_rpc', '1', true);
  perform set_config('simlab.via_inventory_rpc', '1', true);

  if p_next_status = 'disetujui' or (p_next_status = 'dipinjam' and not v_loan.stock_reserved) then
    for v_item in
      select li.inventory_item_id, li.quantity, ii.nama_barang, ii.jumlah_tersedia
      from public.loan_items li
      join public.inventory_items ii on ii.id = li.inventory_item_id
      where li.loan_id = p_loan_id
      order by li.inventory_item_id
      for update of ii
    loop
      if v_item.jumlah_tersedia < v_item.quantity then
        raise exception 'Stok "%" tidak mencukupi (tersedia %, diminta %)', v_item.nama_barang, v_item.jumlah_tersedia, v_item.quantity;
      end if;
      update public.inventory_items
      set jumlah_tersedia = jumlah_tersedia - v_item.quantity,
          updated_by = v_actor
      where id = v_item.inventory_item_id;

      insert into public.asset_history (inventory_item_id, action_type, note, changed_by)
      values (
        v_item.inventory_item_id,
        case when p_next_status = 'disetujui' then 'LOAN_RESERVED' else 'LOAN_OUT' end,
        format('%s %s (qty %s)', case when p_next_status = 'disetujui' then 'Direservasi untuk' else 'Diserahkan pada' end, v_loan.loan_code, v_item.quantity),
        v_actor
      );
    end loop;
  elsif p_next_status = 'dipinjam' then
    for v_item in
      select li.inventory_item_id, li.quantity
      from public.loan_items li
      where li.loan_id = p_loan_id
      order by li.inventory_item_id
    loop
      insert into public.asset_history (inventory_item_id, action_type, note, changed_by)
      values (v_item.inventory_item_id, 'LOAN_OUT', format('Diserahkan pada %s (qty %s)', v_loan.loan_code, v_item.quantity), v_actor);
    end loop;
  elsif p_next_status = 'ditolak' and v_loan.stock_reserved then
    for v_item in
      select li.inventory_item_id, li.quantity
      from public.loan_items li
      where li.loan_id = p_loan_id
      order by li.inventory_item_id
    loop
      update public.inventory_items
      set jumlah_tersedia = least(jumlah, jumlah_tersedia + v_item.quantity),
          updated_by = v_actor
      where id = v_item.inventory_item_id;

      insert into public.asset_history (inventory_item_id, action_type, note, changed_by)
      values (v_item.inventory_item_id, 'LOAN_RESERVATION_RELEASED', format('Reservasi %s dibatalkan (qty %s)', v_loan.loan_code, v_item.quantity), v_actor);
    end loop;
  elsif p_next_status = 'dikembalikan' then
    if not v_loan.stock_reserved then
      raise exception 'Stok pinjaman ini tidak tercatat sebagai reservasi aktif';
    end if;
    for v_item in
      select li.id as loan_item_id, li.inventory_item_id, li.quantity
      from public.loan_items li
      where li.loan_id = p_loan_id
      order by li.inventory_item_id
    loop
      update public.inventory_items
      set jumlah_tersedia = least(jumlah, jumlah_tersedia + v_item.quantity),
          updated_by = v_actor
      where id = v_item.inventory_item_id;

      update public.loan_items
      set condition_after = coalesce(nullif(trim(coalesce(p_condition_after, p_note, '')), ''), 'Baik')
      where id = v_item.loan_item_id;

      insert into public.asset_history (inventory_item_id, action_type, note, changed_by)
      values (v_item.inventory_item_id, 'LOAN_RETURN', format('Dikembalikan pada %s (qty %s)', v_loan.loan_code, v_item.quantity), v_actor);
    end loop;
  end if;

  update public.loans
  set status = p_next_status,
      stock_reserved = case when p_next_status in ('disetujui', 'dipinjam') then true when p_next_status in ('ditolak', 'dikembalikan') then false else stock_reserved end,
      approved_by = case when p_next_status in ('disetujui', 'ditolak') then v_actor else approved_by end,
      approved_at = case when p_next_status in ('disetujui', 'ditolak') then timezone('utc', now()) else approved_at end,
      handed_over_by = case when p_next_status = 'dipinjam' then v_actor else handed_over_by end,
      handed_over_at = case when p_next_status = 'dipinjam' then timezone('utc', now()) else handed_over_at end,
      returned_to = case when p_next_status = 'dikembalikan' then v_actor else returned_to end,
      actual_return_date = case when p_next_status = 'dikembalikan' then current_date else actual_return_date end,
      rejection_reason = case when p_next_status = 'ditolak' then p_note else rejection_reason end,
      notes = coalesce(p_note, notes)
  where id = p_loan_id
  returning * into v_loan;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary)
  values (v_actor, v_role::text, 'LOAN_STATUS_' || upper(p_next_status::text), 'loans', p_loan_id, format('Peminjaman %s berubah menjadi %s', v_loan.loan_code, p_next_status));

  return v_loan;
end;
$$;

revoke all on function public.transition_loan_status(uuid, public.loan_status, text, text) from public, anon;
grant execute on function public.transition_loan_status(uuid, public.loan_status, text, text) to authenticated;

create or replace function public.create_loan_request(
  p_laboratory_id uuid,
  p_purpose text,
  p_loan_date date,
  p_planned_return_date date,
  p_items jsonb,
  p_notes text,
  p_form_document_path text,
  p_borrower_phone text,
  p_course_name text,
  p_use_lab_room boolean,
  p_student_id uuid,
  p_lecturer_id uuid
)
returns public.loans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_loan public.loans;
  v_loan_code text;
  v_item record;
  v_inv public.inventory_items;
begin
  if v_actor is null then
    raise exception 'Unauthorized: autentikasi diperlukan';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true or not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa']::public.app_role[])) then
    raise exception 'Forbidden: role tidak berwenang mengajukan peminjaman';
  end if;

  if p_student_id is not null and p_lecturer_id is not null then
    raise exception 'Identitas mahasiswa dan dosen tidak boleh dipasangkan sekaligus';
  end if;
  if p_student_id is not null then
    if v_role <> 'mahasiswa' then
      raise exception 'Hanya akun mahasiswa yang dapat mengaitkan identitas mahasiswanya sendiri';
    end if;
    if not exists (
      select 1 from public.students s
      where s.id = p_student_id and s.status = 'aktif' and s.user_id = v_actor
    ) then
      raise exception 'Identitas mahasiswa aktif tidak ditemukan atau tidak terhubung ke akun pemohon';
    end if;
  end if;
  if p_lecturer_id is not null then
    if not (v_role = any(array['dosen', 'kaprodi', 'kajur', 'kepala_lab']::public.app_role[])) then
      raise exception 'Hanya akun dosen yang dapat mengaitkan identitas dosennya sendiri';
    end if;
    if not exists (
      select 1 from public.lecturers l
      where l.id = p_lecturer_id and l.status = 'aktif' and l.user_id = v_actor
    ) then
      raise exception 'Identitas dosen aktif tidak ditemukan atau tidak terhubung ke akun pemohon';
    end if;
  end if;

  if p_planned_return_date < p_loan_date then
    raise exception 'Tanggal rencana pengembalian tidak boleh sebelum tanggal peminjaman';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Minimal pilih 1 barang untuk dipinjam';
  end if;
  if p_form_document_path is not null and btrim(p_form_document_path) <> '' then
    if split_part(p_form_document_path, '/', 1) <> v_actor::text then
      raise exception 'Path formulir peminjaman harus berada di folder pemohon';
    end if;
  end if;

  v_loan_code := format('PJM-%s-%s', to_char(current_date, 'YYYY'), lpad(nextval('public.loan_code_seq')::text, 6, '0'));

  insert into public.loans (
    loan_code, borrower_id, laboratory_id, purpose, loan_date, planned_return_date, status, notes,
    form_document_path, borrower_phone, course_name, use_lab_room, student_id, lecturer_id
  )
  values (
    v_loan_code,
    v_actor,
    p_laboratory_id,
    trim(p_purpose),
    p_loan_date,
    p_planned_return_date,
    'menunggu',
    nullif(trim(coalesce(p_notes, '')), ''),
    nullif(trim(coalesce(p_form_document_path, '')), ''),
    nullif(trim(coalesce(p_borrower_phone, '')), ''),
    nullif(trim(coalesce(p_course_name, '')), ''),
    coalesce(p_use_lab_room, false),
    p_student_id,
    p_lecturer_id
  )
  returning * into v_loan;

  for v_item in
    select
      (elem ->> 'inventory_item_id')::uuid as inventory_item_id,
      sum((elem ->> 'quantity')::integer) as total_qty
    from jsonb_array_elements(p_items) as elem
    group by (elem ->> 'inventory_item_id')::uuid
    order by (elem ->> 'inventory_item_id')::uuid
  loop
    if v_item.total_qty is null or v_item.total_qty <= 0 then
      raise exception 'Jumlah barang yang dipinjam harus lebih dari 0';
    end if;

    select * into v_inv
    from public.inventory_items ii
    where ii.id = v_item.inventory_item_id
    for update;

    if not found then
      raise exception 'Barang inventaris tidak ditemukan';
    end if;
    if v_inv.laboratory_id <> p_laboratory_id then
      raise exception 'Barang "%" bukan milik ruangan yang dipilih', v_inv.nama_barang;
    end if;
    if v_inv.is_borrowable is distinct from true then
      raise exception 'Barang "%" tidak berstatus dapat dipinjam', v_inv.nama_barang;
    end if;
    if v_inv.kondisi <> 'baik' then
      raise exception 'Barang "%" sedang tidak dalam kondisi baik', v_inv.nama_barang;
    end if;
    if v_inv.jumlah_tersedia < v_item.total_qty then
      raise exception 'Stok "%" tidak mencukupi (tersedia %, diminta %)', v_inv.nama_barang, v_inv.jumlah_tersedia, v_item.total_qty;
    end if;

    insert into public.loan_items (loan_id, inventory_item_id, quantity, condition_before)
    values (v_loan.id, v_inv.id, v_item.total_qty, v_inv.kondisi::text);
  end loop;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary)
  values (v_actor, v_role::text, 'CREATE_LOAN_REQUEST', 'loans', v_loan.id, format('Pengajuan peminjaman %s dibuat', v_loan.loan_code));

  return v_loan;
end;
$$;

create or replace function public.create_loan_request(
  p_laboratory_id uuid,
  p_purpose text,
  p_loan_date date,
  p_planned_return_date date,
  p_items jsonb,
  p_notes text default null
)
returns public.loans
language sql
security invoker
set search_path = ''
as $$
  select public.create_loan_request(
    p_laboratory_id, p_purpose, p_loan_date, p_planned_return_date, p_items, p_notes,
    null::text, null::text, null::text, false, null::uuid, null::uuid
  );
$$;

revoke all on function public.create_loan_request(uuid, text, date, date, jsonb, text) from public, anon;
grant execute on function public.create_loan_request(uuid, text, date, date, jsonb, text) to authenticated;
revoke all on function public.create_loan_request(uuid, text, date, date, jsonb, text, text, text, text, boolean, uuid, uuid) from public, anon;
grant execute on function public.create_loan_request(uuid, text, date, date, jsonb, text, text, text, text, boolean, uuid, uuid) to authenticated;

-- ============================================================
-- 5. DOKUMEN SOP PENDUKUNG POLINELA (SOP-SMK3-016-2026)
-- ============================================================
do $$
begin
  insert into public.sop_categories (code, name, description, sort_order)
  values (
    'SOP-SMK3-016-2026',
    'SOP Pengelolaan & K3 Laboratorium Polinela',
    'SOP Payung SMK3 Pengelolaan Laboratorium di lingkungan Politeknik Negeri Lampung',
    15
  )
  on conflict (code) do nothing;

  if exists (select 1 from public.sop_documents where doc_code = 'SOP-SMK3-016-2026') then
    raise warning 'Existing SOP-SMK3-016-2026 was preserved; review its content before any manual update.';
  end if;

  insert into public.sop_documents (
    doc_code, title, category_id, laboratory_id, purpose, scope, policy_reference,
    person_in_charge, related_equipment, related_documents, procedure_steps,
    version_number, effective_date, status, published_at
  ) values (
    'SOP-SMK3-016-2026',
    'SOP Pengelolaan Laboratorium Politeknik Negeri Lampung',
    (select id from public.sop_categories where code = 'SOP-SMK3-016-2026'),
    null,
    'Menetapkan kerangka pengelolaan laboratorium di Politeknik Negeri Lampung yang terencana, terdokumentasi, aman (SMK3/P2K3), dan berkelanjutan.',
    'Laboratorium Software 1 dan Laboratorium Software 2 (Gedung Sakura) sebagai unit di bawah Jurusan Teknologi Informasi Polinela.',
    'UU No. 1 Tahun 1970; UU No. 12 Tahun 2012; PP No. 50 Tahun 2012; Permenristekdikti No. 47 Tahun 2017; Permendiktisaintek No. 39 Tahun 2025; SPMI Polinela.',
    'Ketua Jurusan, Kepala Laboratorium, PLP/Teknisi, dan Tim SMK3 (P2K3)',
    'Sarana K3 (APAR, Kotak P3K, APD, Jalur Evakuasi), Inventaris BMN & Perangkat Lab',
    'F-SMK3-016-01 (Daftar Inventaris), F-SMK3-016-02 (Jadwal Penggunaan Lab), F-SMK3-016-03 (Daftar Periksa Kesiapan), F-SMK3-016-04 (Laporan Kinerja Semester)',
    jsonb_build_array(
      'Kepala Laboratorium menyusun rencana kerja laboratorium semester (4 minggu sebelum semester) dan diajukan ke Ketua Jurusan.',
      'Ketua Jurusan menelaah dan menyetujui rencana kerja laboratorium.',
      'PLP/Teknisi melaksanakan inventarisasi, pelabelan, pemutakhiran data alat (F-SMK3-016-01), serta menyusun jadwal penggunaan laboratorium (F-SMK3-016-02).',
      'Kepala Laboratorium memastikan kesiapan sarana dan dokumen K3 (F-SMK3-016-03) minimal 1 minggu sebelum semester dimulai.',
      'PLP/Teknisi melaksanakan layanan operasional laboratorium sesuai SOP turunan dan merekap data penggunaan bulanan.',
      'Tim SMK3 (P2K3) melaksanakan inspeksi K3 berkala setiap bulan dan Kepala Laboratorium menindaklanjuti temuan.',
      'Kepala Laboratorium menyusun laporan kinerja semester (F-SMK3-016-04) untuk ditelaah Ketua Jurusan dan direkap Tim SMK3.'
    ),
    1,
    '2026-11-02'::date,
    'diterbitkan',
    timezone('utc', now())
  )
  on conflict (doc_code) do nothing;
end $$;



