-- SIMLAB MI: Initial PostgreSQL Schema
-- Program Studi Manajemen Informatika - Politeknik Negeri Lampung

create extension if not exists pgcrypto;

-- 1. Enum types
create type public.app_role as enum (
  'super_admin',
  'admin_lab',
  'kepala_lab',
  'teknisi',
  'kaprodi',
  'kajur',
  'dosen',
  'mahasiswa'
);

create type public.inventory_condition as enum (
  'baik',
  'rusak_ringan',
  'rusak_berat',
  'dalam_perbaikan',
  'tidak_tersedia'
);

create type public.computer_status as enum (
  'baik',
  'bermasalah',
  'rusak',
  'maintenance'
);

create type public.loan_status as enum (
  'menunggu',
  'disetujui',
  'ditolak',
  'dipinjam',
  'terlambat',
  'dikembalikan'
);

create type public.booking_status as enum (
  'menunggu',
  'disetujui',
  'ditolak',
  'revisi',
  'dibatalkan'
);

create type public.schedule_activity_type as enum (
  'praktikum',
  'penggunaan_lab',
  'sempro_ta',
  'semhas_ta',
  'sidang_ta',
  'booking_lainnya'
);

create type public.schedule_status as enum (
  'terjadwal',
  'berlangsung',
  'selesai',
  'dibatalkan'
);

create type public.sop_status as enum (
  'draft',
  'menunggu_pemeriksaan',
  'perlu_revisi',
  'disetujui',
  'diterbitkan',
  'diarsipkan'
);

create type public.sop_action as enum (
  'ajukan',
  'periksa',
  'revisi',
  'setujui',
  'terbitkan',
  'arsipkan'
);

create type public.helpdesk_status as enum ('menunggu', 'diproses', 'selesai');
create type public.maintenance_status as enum ('terjadwal', 'proses', 'selesai', 'ditunda');
create type public.announcement_status as enum ('draft', 'terjadwal', 'diterbitkan', 'diarsipkan');
create type public.material_type as enum ('pdf', 'jobsheet', 'video', 'source_code', 'dokumentasi', 'instalasi');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. MASTER DATA
create table public.laboratories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('SW1', 'SW2')),
  name text not null,
  building text not null default 'Gedung Sakura',
  floor text not null default 'Lantai 2',
  capacity integer check (capacity is null or capacity >= 0),
  computer_count integer check (computer_count is null or computer_count >= 0),
  description text,
  vision text,
  mission text,
  objectives text,
  functions text,
  operating_hours text,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  nip_nim text,
  role public.app_role not null default 'mahasiswa',
  phone text,
  avatar_url text,
  department text default 'Manajemen Informatika',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.organization_members(id) on delete set null,
  position_title text not null,
  academic_title text,
  full_name text not null,
  role_type text not null check (role_type in ('kajur', 'kaprodi', 'kepala_lab', 'teknisi')),
  laboratory_id uuid references public.laboratories(id) on delete set null,
  duties text,
  official_contact text,
  photo_url text,
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.inventory_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  description text,
  is_borrowable boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

-- 3. INVENTARIS
create table public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  kode_inventaris text not null unique,
  nama_barang text not null,
  category_id uuid not null references public.inventory_categories(id) on delete restrict,
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  merek text,
  model text,
  nomor_seri text,
  spesifikasi text,
  jumlah integer not null default 1 check (jumlah >= 0),
  jumlah_tersedia integer not null default 1 check (jumlah_tersedia >= 0 and jumlah_tersedia <= jumlah),
  satuan text not null default 'unit',
  kondisi public.inventory_condition not null default 'baik',
  tanggal_pengadaan date,
  sumber_pengadaan text,
  lokasi_detail text,
  foto_url text,
  keterangan text,
  is_individual_unit boolean not null default true,
  is_borrowable boolean not null default false,
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.computer_specs (
  id uuid primary key default gen_random_uuid(),
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  kode_komputer text not null,
  nomor_meja text not null,
  processor text,
  ram text,
  storage text,
  gpu text,
  os text,
  ip_address text,
  installed_software text[] not null default '{}',
  status public.computer_status not null default 'baik',
  keterangan text,
  last_checked_by uuid references public.profiles(id) on delete set null,
  last_checked_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (laboratory_id, kode_komputer)
);

create table public.software_catalog (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  logo_url text,
  category text not null,
  version text,
  description text,
  license_type text,
  os_support text,
  available_sw1 boolean not null default false,
  available_sw2 boolean not null default false,
  docs_url text,
  confirmed_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.asset_history (
  id uuid primary key default gen_random_uuid(),
  inventory_item_id uuid not null references public.inventory_items(id) on delete cascade,
  action_type text not null,
  previous_data jsonb,
  new_data jsonb,
  note text,
  changed_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.inventory_import_batches (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  file_type text not null,
  total_rows integer not null default 0 check (total_rows >= 0),
  valid_rows integer not null default 0 check (valid_rows >= 0),
  error_rows integer not null default 0 check (error_rows >= 0),
  duplicate_rows integer not null default 0 check (duplicate_rows >= 0),
  inserted_rows integer not null default 0 check (inserted_rows >= 0),
  updated_rows integer not null default 0 check (updated_rows >= 0),
  skipped_rows integer not null default 0 check (skipped_rows >= 0),
  status text not null default 'completed',
  imported_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.inventory_import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.inventory_import_batches(id) on delete cascade,
  row_number integer not null,
  kode_inventaris text,
  raw_data jsonb not null default '{}'::jsonb,
  status text not null,
  error_reason text,
  created_at timestamptz not null default timezone('utc', now())
);

-- 4. TRANSAKSI
create sequence if not exists public.loan_code_seq start 1001;
create sequence if not exists public.booking_code_seq start 1001;

create table public.loans (
  id uuid primary key default gen_random_uuid(),
  loan_code text not null unique,
  borrower_id uuid not null references public.profiles(id) on delete restrict,
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  purpose text not null,
  loan_date date not null,
  planned_return_date date not null,
  actual_return_date date,
  status public.loan_status not null default 'menunggu',
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  handed_over_by uuid references public.profiles(id) on delete set null,
  handed_over_at timestamptz,
  returned_to uuid references public.profiles(id) on delete set null,
  rejection_reason text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (planned_return_date >= loan_date)
);

create table public.loan_items (
  id uuid primary key default gen_random_uuid(),
  loan_id uuid not null references public.loans(id) on delete cascade,
  inventory_item_id uuid not null references public.inventory_items(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  condition_before text,
  condition_after text,
  notes text
);

create table public.room_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_code text not null unique,
  requester_id uuid not null references public.profiles(id) on delete restrict,
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  purpose text not null,
  booking_date date not null,
  start_time time not null,
  end_time time not null,
  participant_count integer not null default 1 check (participant_count > 0),
  status public.booking_status not null default 'menunggu',
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (end_time > start_time)
);

create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  activity_type public.schedule_activity_type not null,
  title text not null,
  course_name text,
  class_name text,
  lecturer_name text,
  student_name text,
  examiners text,
  schedule_date date not null,
  start_time time not null,
  end_time time not null,
  location_detail text,
  status public.schedule_status not null default 'terjadwal',
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (end_time > start_time)
);

-- 5. OPERASIONAL
create table public.maintenance_records (
  id uuid primary key default gen_random_uuid(),
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  computer_spec_id uuid references public.computer_specs(id) on delete set null,
  maintenance_date date not null,
  maintenance_type text not null,
  issue_description text not null,
  action_taken text,
  technician_id uuid references public.profiles(id) on delete set null,
  cost numeric(12, 2) not null default 0 check (cost >= 0),
  status public.maintenance_status not null default 'terjadwal',
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.helpdesk_tickets (
  id uuid primary key default gen_random_uuid(),
  ticket_number text not null unique,
  reporter_id uuid not null references public.profiles(id) on delete restrict,
  laboratory_id uuid not null references public.laboratories(id) on delete restrict,
  inventory_item_id uuid references public.inventory_items(id) on delete set null,
  computer_spec_id uuid references public.computer_specs(id) on delete set null,
  category text not null,
  description text not null,
  photo_url text,
  status public.helpdesk_status not null default 'menunggu',
  assigned_to uuid references public.profiles(id) on delete set null,
  resolution_note text,
  reported_at timestamptz not null default timezone('utc', now()),
  resolved_at timestamptz,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. SOP
create table public.sop_categories (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null unique,
  description text,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.sop_documents (
  id uuid primary key default gen_random_uuid(),
  doc_code text not null unique,
  title text not null,
  category_id uuid not null references public.sop_categories(id) on delete restrict,
  laboratory_id uuid references public.laboratories(id) on delete set null,
  purpose text,
  scope text,
  policy_reference text,
  person_in_charge text,
  related_equipment text,
  related_documents text,
  procedure_steps jsonb not null default '[]'::jsonb,
  pdf_path text,
  version_number integer not null default 1 check (version_number >= 1),
  effective_date date,
  published_at timestamptz,
  status public.sop_status not null default 'draft',
  author_id uuid references public.profiles(id) on delete set null,
  reviewer_id uuid references public.profiles(id) on delete set null,
  approver_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.sop_revisions (
  id uuid primary key default gen_random_uuid(),
  sop_document_id uuid not null references public.sop_documents(id) on delete cascade,
  version_number integer not null,
  summary_of_changes text not null,
  procedure_steps jsonb not null default '[]'::jsonb,
  pdf_path text,
  revised_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.sop_approvals (
  id uuid primary key default gen_random_uuid(),
  sop_document_id uuid not null references public.sop_documents(id) on delete cascade,
  action public.sop_action not null,
  note text,
  actor_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

-- 7. INFORMASI
create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category text not null,
  summary text,
  content text not null,
  laboratory_id uuid references public.laboratories(id) on delete set null,
  status public.announcement_status not null default 'draft',
  publish_at timestamptz,
  published_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.practicum_materials (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  description text,
  laboratory_id uuid references public.laboratories(id) on delete set null,
  material_type public.material_type not null default 'pdf',
  file_url text,
  external_url text,
  is_published boolean not null default true,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table public.galleries (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null,
  description text,
  image_url text not null,
  laboratory_id uuid references public.laboratories(id) on delete set null,
  event_date date,
  is_published boolean not null default true,
  uploaded_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.laboratory_rules (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  laboratory_id uuid references public.laboratories(id) on delete set null,
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 8. SISTEM
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text,
  action text not null,
  entity_table text not null,
  entity_id uuid,
  summary text not null,
  metadata jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);

-- 9. Indexes
create unique index idx_inventory_items_kode_lower on public.inventory_items (lower(kode_inventaris));
create index idx_inventory_items_lab_cond on public.inventory_items(laboratory_id, kondisi);
create index idx_inventory_items_cat on public.inventory_items(category_id);
create index idx_computer_specs_lab_status on public.computer_specs(laboratory_id, status);
create index idx_loans_borrower_status on public.loans(borrower_id, status);
create index idx_loans_lab on public.loans(laboratory_id);
create index idx_schedules_lab_date on public.schedules(laboratory_id, schedule_date);
create index idx_bookings_lab_date on public.room_bookings(laboratory_id, booking_date);
create index idx_helpdesk_lab_status on public.helpdesk_tickets(laboratory_id, status);
create index idx_maintenance_lab_date on public.maintenance_records(laboratory_id, maintenance_date);
create index idx_sop_documents_status on public.sop_documents(status, category_id);
create index idx_announcements_status on public.announcements(status, publish_at);
create index idx_audit_logs_created on public.audit_logs(created_at desc);
create index idx_notifications_user on public.notifications(user_id, is_read);

-- 10. updated_at triggers
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'laboratories',
    'profiles',
    'organization_members',
    'inventory_items',
    'computer_specs',
    'software_catalog',
    'loans',
    'room_bookings',
    'schedules',
    'maintenance_records',
    'helpdesk_tickets',
    'sop_documents',
    'announcements',
    'practicum_materials',
    'laboratory_rules'
  ]
  loop
    execute format(
      'create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();',
      tbl, tbl
    );
  end loop;
end;
$$;
