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
