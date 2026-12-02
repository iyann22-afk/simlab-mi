-- SIMLAB MI: Hardened RLS, Security Functions, Transactional RPCs, Triggers, and Storage Policies

-- 1. Role lookup helpers (never trust user_metadata)
create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.is_active = true
  limit 1;
$$;

create or replace function public.has_any_role(variadic allowed public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_app_role() = any(allowed), false);
$$;

-- Policy expressions use this predicate for public and authenticated reads.
-- The underlying role lookup remains internal.
revoke all on function public.current_app_role() from public, anon, authenticated;
revoke all on function public.has_any_role(public.app_role[]) from public, anon, authenticated;
grant execute on function public.has_any_role(public.app_role[]) to anon, authenticated;

-- 2. Auth user sync trigger (always defaults new users to mahasiswa)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    new.email,
    'mahasiswa'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Prevent self role escalation or account deactivation bypass
create or replace function public.prevent_self_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.has_any_role('super_admin') then
    if new.role is distinct from old.role then
      raise exception 'Forbidden: pengguna tidak diizinkan mengubah role sendiri';
    end if;
    if new.is_active is distinct from old.is_active then
      raise exception 'Forbidden: hanya Super Admin yang dapat mengubah status aktif akun';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.prevent_self_role_escalation() from public, anon, authenticated;

drop trigger if exists trg_profiles_role_guard on public.profiles;
create trigger trg_profiles_role_guard
  before update on public.profiles
  for each row execute function public.prevent_self_role_escalation();

-- 4. SOP Workflow & Archive Protections
create or replace function public.prevent_published_sop_delete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.status in ('diterbitkan', 'diarsipkan') then
    raise exception 'SOP yang sudah diterbitkan atau diarsipkan tidak boleh dihapus permanen';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_sop_prevent_delete on public.sop_documents;
create trigger trg_sop_prevent_delete
  before delete on public.sop_documents
  for each row execute function public.prevent_published_sop_delete();

create or replace function public.enforce_sop_status_via_rpc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('simlab.via_sop_rpc', true) = '1' then
    return new;
  end if;

  if new.status is distinct from old.status then
    raise exception 'Forbidden: perubahan status SOP wajib melalui transition_sop_status()';
  end if;

  if old.status in ('diterbitkan', 'diarsipkan') then
    raise exception 'Forbidden: SOP yang sudah diterbitkan atau diarsipkan tidak boleh diubah langsung';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_sop_enforce_workflow on public.sop_documents;
create trigger trg_sop_enforce_workflow
  before update on public.sop_documents
  for each row execute function public.enforce_sop_status_via_rpc();

-- 5. Loan Direct Update Guard (forces status transitions through RPC)
create or replace function public.enforce_loan_status_via_rpc()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_setting('simlab.via_loan_rpc', true) = '1' then
    return new;
  end if;
  raise exception 'Forbidden: pembaruan status peminjaman wajib melalui transition_loan_status()';
end;
$$;

drop trigger if exists trg_loans_enforce_rpc on public.loans;
create trigger trg_loans_enforce_rpc
  before update on public.loans
  for each row execute function public.enforce_loan_status_via_rpc();

-- 6. Inventory Delta & Technician Column Guard + Automatic Asset History
create or replace function public.guard_inventory_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role public.app_role := public.current_app_role();
  v_delta integer;
  v_next_available integer;
begin
  if current_setting('simlab.via_inventory_rpc', true) = '1' then
    return new;
  end if;

  if auth.uid() is not null then
    if v_role is null then
      raise exception 'Forbidden: akun tidak aktif';
    end if;

    if v_role = 'teknisi' then
      if new.kode_inventaris is distinct from old.kode_inventaris
         or new.nama_barang is distinct from old.nama_barang
         or new.category_id is distinct from old.category_id
         or new.laboratory_id is distinct from old.laboratory_id
         or new.merek is distinct from old.merek
         or new.model is distinct from old.model
         or new.nomor_seri is distinct from old.nomor_seri
         or new.spesifikasi is distinct from old.spesifikasi
         or new.jumlah is distinct from old.jumlah
         or new.jumlah_tersedia is distinct from old.jumlah_tersedia
         or new.satuan is distinct from old.satuan
         or new.tanggal_pengadaan is distinct from old.tanggal_pengadaan
         or new.sumber_pengadaan is distinct from old.sumber_pengadaan
         or new.is_individual_unit is distinct from old.is_individual_unit
         or new.is_borrowable is distinct from old.is_borrowable then
        raise exception 'Forbidden: teknisi hanya dapat memperbarui kondisi, lokasi detail, foto, dan keterangan aset';
      end if;
    elsif v_role in ('super_admin', 'admin_lab') then
      if new.jumlah is distinct from old.jumlah then
        v_delta := new.jumlah - old.jumlah;
        v_next_available := old.jumlah_tersedia + v_delta;
        if v_next_available < 0 then
          raise exception 'Tidak dapat mengurangi jumlah di bawah unit yang sedang dipinjam (sedang dipinjam: %)', (old.jumlah - old.jumlah_tersedia);
        end if;
        new.jumlah_tersedia := v_next_available;
      else
        -- Prevent direct REST tampering with jumlah_tersedia; only loan RPCs may modify available stock independently
        new.jumlah_tersedia := old.jumlah_tersedia;
      end if;
    else
      raise exception 'Forbidden: role tidak berwenang memperbarui inventaris';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.guard_inventory_update() from public, anon, authenticated;

drop trigger if exists trg_inventory_guard_update on public.inventory_items;
create trigger trg_inventory_guard_update
  before update on public.inventory_items
  for each row execute function public.guard_inventory_update();

-- 7. Concurrency-Safe Schedule & Room Booking Overlap Guard
create or replace function public.prevent_schedule_booking_overlap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_date date;
  v_conflict_count integer;
begin
  if new.end_time <= new.start_time then
    raise exception 'Jam selesai harus lebih besar dari jam mulai';
  end if;

  if tg_table_name = 'schedules' then
    if new.status = 'dibatalkan' then
      return new;
    end if;
    v_date := new.schedule_date;
  else
    if new.status in ('ditolak', 'dibatalkan') then
      return new;
    end if;
    v_date := new.booking_date;
  end if;

  -- Serialize concurrent writes for the same laboratory and date
  perform pg_advisory_xact_lock(hashtext(new.laboratory_id::text || ':' || v_date::text));

  -- Only active schedules and approved bookings block a slot
  if tg_table_name = 'schedules' or new.status = 'disetujui' then
    select count(*) into v_conflict_count
    from public.schedules s
    where s.laboratory_id = new.laboratory_id
      and s.schedule_date = v_date
      and s.status <> 'dibatalkan'
      and (tg_table_name <> 'schedules' or s.id <> new.id)
      and new.start_time < s.end_time
      and new.end_time > s.start_time;

    if v_conflict_count > 0 then
      raise exception 'Slot waktu bentrok dengan jadwal laboratorium yang sudah ada';
    end if;

    select count(*) into v_conflict_count
    from public.room_bookings b
    where b.laboratory_id = new.laboratory_id
      and b.booking_date = v_date
      and b.status = 'disetujui'
      and (tg_table_name <> 'room_bookings' or b.id <> new.id)
      and new.start_time < b.end_time
      and new.end_time > b.start_time;

    if v_conflict_count > 0 then
      raise exception 'Slot waktu bentrok dengan booking ruangan yang telah disetujui';
    end if;
  elsif tg_table_name = 'room_bookings' and new.status = 'menunggu' then
    -- Prevent submitting pending booking directly on top of active schedule or approved booking
    select count(*) into v_conflict_count
    from public.schedules s
    where s.laboratory_id = new.laboratory_id
      and s.schedule_date = v_date
      and s.status <> 'dibatalkan'
      and new.start_time < s.end_time
      and new.end_time > s.start_time;

    if v_conflict_count > 0 then
      raise exception 'Pengajuan booking bentrok dengan jadwal kegiatan yang sudah terjadwal';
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
  end if;

  return new;
end;
$$;

revoke all on function public.prevent_schedule_booking_overlap() from public, anon, authenticated;

drop trigger if exists trg_schedules_overlap on public.schedules;
create trigger trg_schedules_overlap
  before insert or update on public.schedules
  for each row execute function public.prevent_schedule_booking_overlap();

drop trigger if exists trg_bookings_overlap on public.room_bookings;
create trigger trg_bookings_overlap
  before insert or update on public.room_bookings
  for each row execute function public.prevent_schedule_booking_overlap();

-- 8. Enable RLS on all tables
alter table public.laboratories enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.inventory_categories enable row level security;
alter table public.inventory_items enable row level security;
alter table public.computer_specs enable row level security;
alter table public.software_catalog enable row level security;
alter table public.asset_history enable row level security;
alter table public.inventory_import_batches enable row level security;
alter table public.inventory_import_rows enable row level security;
alter table public.loans enable row level security;
alter table public.loan_items enable row level security;
alter table public.room_bookings enable row level security;
alter table public.schedules enable row level security;
alter table public.maintenance_records enable row level security;
alter table public.helpdesk_tickets enable row level security;
alter table public.sop_categories enable row level security;
alter table public.sop_documents enable row level security;
alter table public.sop_revisions enable row level security;
alter table public.sop_approvals enable row level security;
alter table public.announcements enable row level security;
alter table public.practicum_materials enable row level security;
alter table public.galleries enable row level security;
alter table public.laboratory_rules enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

-- 9. Policies: laboratories
create policy "laboratories_public_read" on public.laboratories
  for select to anon, authenticated
  using (is_active = true or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "laboratories_admin_write" on public.laboratories
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 10. Policies: profiles
create policy "profiles_self_or_staff_read" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur')
  );

create policy "profiles_self_update" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "profiles_super_admin_all" on public.profiles
  for all to authenticated
  using (public.has_any_role('super_admin'))
  with check (public.has_any_role('super_admin'));

-- 11. Policies: organization_members
create policy "org_public_read" on public.organization_members
  for select to anon, authenticated
  using (is_published = true or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "org_admin_write" on public.organization_members
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 12. Policies: inventory_categories & inventory_items
create policy "categories_read" on public.inventory_categories
  for select to anon, authenticated using (true);

create policy "categories_admin_write" on public.inventory_categories
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "inventory_staff_and_borrowable_read" on public.inventory_items
  for select to authenticated
  using (
    public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur')
    or (is_borrowable = true and public.has_any_role('dosen', 'mahasiswa'))
  );

create policy "inventory_admin_insert" on public.inventory_items
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "inventory_admin_or_tech_update" on public.inventory_items
  for update to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'teknisi'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'teknisi'));

create policy "inventory_admin_delete" on public.inventory_items
  for delete to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'));

-- 13. Policies: computer_specs & software_catalog
create policy "computers_read" on public.computer_specs
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur', 'dosen'));

create policy "computers_write" on public.computer_specs
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'teknisi'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'teknisi'));

create policy "software_public_read" on public.software_catalog
  for select to anon, authenticated using (true);

create policy "software_write" on public.software_catalog
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'teknisi'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'teknisi'));

-- 14. Policies: asset_history & import batches
create policy "asset_history_staff_read" on public.asset_history
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur'));

create policy "asset_history_staff_insert" on public.asset_history
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab', 'teknisi'));

create policy "import_batches_admin_read" on public.inventory_import_batches
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "import_rows_admin_read" on public.inventory_import_rows
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

-- 15. Policies: loans & loan_items (all writes via create_loan_request / transition_loan_status RPCs)
create policy "loans_read" on public.loans
  for select to authenticated
  using (
    borrower_id = auth.uid()
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur')
  );

create policy "loan_items_read" on public.loan_items
  for select to authenticated
  using (
    exists (
      select 1 from public.loans l
      where l.id = loan_items.loan_id
        and (l.borrower_id = auth.uid() or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur'))
    )
  );

-- 16. Policies: room_bookings & schedules
create policy "bookings_read" on public.room_bookings
  for select to authenticated
  using (
    requester_id = auth.uid()
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur')
  );

create policy "bookings_insert" on public.room_bookings
  for insert to authenticated
  with check (
    requester_id = auth.uid()
    and status = 'menunggu'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'dosen')
  );

create policy "bookings_review_update" on public.room_bookings
  for update to authenticated
  using (
    (requester_id = auth.uid() and status in ('menunggu', 'revisi'))
    or public.has_any_role('super_admin', 'kepala_lab')
  )
  with check (
    (requester_id = auth.uid() and status in ('menunggu', 'revisi', 'dibatalkan'))
    or public.has_any_role('super_admin', 'kepala_lab')
  );

create policy "schedules_public_read" on public.schedules
  for select to anon, authenticated
  using (status <> 'dibatalkan' or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'));

create policy "schedules_admin_write" on public.schedules
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 17. Policies: maintenance_records & helpdesk_tickets
create policy "maintenance_staff_read" on public.maintenance_records
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur'));

create policy "maintenance_tech_write" on public.maintenance_records
  for all to authenticated
  using (public.has_any_role('super_admin', 'teknisi'))
  with check (public.has_any_role('super_admin', 'teknisi'));

create policy "helpdesk_read" on public.helpdesk_tickets
  for select to authenticated
  using (
    reporter_id = auth.uid()
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur')
  );

create policy "helpdesk_insert" on public.helpdesk_tickets
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'menunggu'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa')
  );

create policy "helpdesk_tech_update" on public.helpdesk_tickets
  for update to authenticated
  using (public.has_any_role('super_admin', 'teknisi'))
  with check (public.has_any_role('super_admin', 'teknisi'));

-- 18. Policies: SOP tables (status transitions & approvals/revisions locked behind transition_sop_status RPC)
create policy "sop_categories_read" on public.sop_categories
  for select to anon, authenticated using (true);

create policy "sop_categories_admin_write" on public.sop_categories
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "sop_documents_read" on public.sop_documents
  for select to anon, authenticated
  using (
    status = 'diterbitkan'
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi')
  );

create policy "sop_documents_admin_insert" on public.sop_documents
  for insert to authenticated
  with check (
    status = 'draft'
    and public.has_any_role('super_admin', 'admin_lab')
  );

create policy "sop_documents_draft_update" on public.sop_documents
  for update to authenticated
  using (
    public.has_any_role('super_admin', 'admin_lab')
    and status in ('draft', 'perlu_revisi')
  )
  with check (
    public.has_any_role('super_admin', 'admin_lab')
    and status in ('draft', 'perlu_revisi')
  );

create policy "sop_documents_delete" on public.sop_documents
  for delete to authenticated
  using (
    public.has_any_role('super_admin', 'admin_lab')
    and status not in ('diterbitkan', 'diarsipkan')
  );

create policy "sop_revisions_read" on public.sop_revisions
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.sop_documents d
      where d.id = sop_revisions.sop_document_id
        and (d.status = 'diterbitkan' or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'))
    )
  );

create policy "sop_approvals_read" on public.sop_approvals
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'));

-- 19. Policies: announcements, practicum_materials, galleries, laboratory_rules
create policy "announcements_read" on public.announcements
  for select to anon, authenticated
  using (
    status = 'diterbitkan'
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab')
  );

create policy "announcements_write" on public.announcements
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "materials_read" on public.practicum_materials
  for select to authenticated
  using (is_published = true or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'dosen'));

create policy "materials_write" on public.practicum_materials
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'dosen'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'dosen'));

create policy "galleries_read" on public.galleries
  for select to anon, authenticated
  using (is_published = true or public.has_any_role('super_admin', 'admin_lab'));

create policy "galleries_write" on public.galleries
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "rules_read" on public.laboratory_rules
  for select to anon, authenticated
  using (is_published = true or public.has_any_role('super_admin', 'admin_lab'));

create policy "rules_write" on public.laboratory_rules
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 20. Policies: audit_logs & notifications (no direct INSERT/UPDATE/DELETE on audit_logs)
create policy "audit_logs_read" on public.audit_logs
  for select to authenticated
  using (public.has_any_role('super_admin', 'kepala_lab'));

create policy "notifications_self_read" on public.notifications
  for select to authenticated
  using (user_id = auth.uid());

create policy "notifications_self_update" on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_staff_insert" on public.notifications
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'));

-- 21. Public aggregate summary RPC (returns unique confirmed software count + per-lab aggregates)
create or replace function public.get_public_lab_summary()
returns table (
  laboratory_id uuid,
  code text,
  name text,
  building text,
  floor text,
  capacity integer,
  computer_count integer,
  total_inventory_items bigint,
  total_inventory_units bigint,
  good_condition_units bigint,
  recorded_computers bigint,
  good_computers bigint,
  software_count bigint,
  total_confirmed_software bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    l.id as laboratory_id,
    l.code,
    l.name,
    l.building,
    l.floor,
    l.capacity,
    l.computer_count,
    coalesce((select count(*) from public.inventory_items ii where ii.laboratory_id = l.id), 0) as total_inventory_items,
    coalesce((select sum(ii.jumlah) from public.inventory_items ii where ii.laboratory_id = l.id), 0) as total_inventory_units,
    coalesce((select sum(ii.jumlah) from public.inventory_items ii where ii.laboratory_id = l.id and ii.kondisi = 'baik'), 0) as good_condition_units,
    coalesce((select count(*) from public.computer_specs cs where cs.laboratory_id = l.id), 0) as recorded_computers,
    coalesce((select count(*) from public.computer_specs cs where cs.laboratory_id = l.id and cs.status = 'baik'), 0) as good_computers,
    coalesce((
      select count(*) from public.software_catalog sc
      where (l.code = 'SW1' and sc.available_sw1 = true)
         or (l.code = 'SW2' and sc.available_sw2 = true)
    ), 0) as software_count,
    coalesce((
      select count(*) from public.software_catalog sc
      where sc.available_sw1 = true or sc.available_sw2 = true
    ), 0) as total_confirmed_software
  from public.laboratories l
  where l.is_active = true
  order by l.code asc;
$$;

revoke all on function public.get_public_lab_summary() from public;
grant execute on function public.get_public_lab_summary() to anon, authenticated;

-- 22. Privacy-safe Room Availability RPC (hides requester identity/purpose from other users)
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
    and (p_laboratory_id is null or s.laboratory_id = p_laboratory_id)
    and (p_date_from is null or s.schedule_date >= p_date_from)
  union all
  select 'booking'::text, b.id, b.laboratory_id, b.booking_date, b.start_time, b.end_time, b.status::text
  from public.room_bookings b
  where b.status = 'disetujui'
    and (p_laboratory_id is null or b.laboratory_id = p_laboratory_id)
    and (p_date_from is null or b.booking_date >= p_date_from);
$$;

revoke all on function public.get_room_busy_slots(uuid, date) from public, anon;
grant execute on function public.get_room_busy_slots(uuid, date) to authenticated;

-- 23. Fetch all existing inventory codes without 1000-row PostgREST truncation
create or replace function public.get_existing_inventory_codes()
returns table (kode_inventaris text)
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
  if v_role is null or v_active is distinct from true or not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden';
  end if;
  return query select lower(ii.kode_inventaris) from public.inventory_items ii;
end;
$$;

revoke all on function public.get_existing_inventory_codes() from public, anon;
grant execute on function public.get_existing_inventory_codes() to authenticated;

-- 24. Trusted Server-Side Audit Logger RPC (never trusts client-supplied actor_role)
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
  if not (v_role = any(array['super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen']::public.app_role[])) then
    raise exception 'Forbidden: role tidak diizinkan mencatat log operasi internal';
  end if;

  if p_entity_table not in (
    'inventory_items', 'computer_specs', 'schedules', 'room_bookings',
    'organization_members', 'maintenance_records', 'profiles', 'laboratories'
  ) then
    raise exception 'Entity table tidak valid untuk audit log';
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (v_actor, v_role::text, p_action, p_entity_table, p_entity_id, p_summary, p_metadata);
end;
$$;

revoke all on function public.log_client_audit(text, text, uuid, text, jsonb) from public, anon;
grant execute on function public.log_client_audit(text, text, uuid, text, jsonb) to authenticated;

-- 25. Transactional Excel/CSV Import RPC (NULL-safe auth, case-insensitive lookup, category is_borrowable, asset_history)
create or replace function public.import_inventory_batch(
  p_file_name text,
  p_file_type text,
  p_total_rows integer,
  p_error_rows integer,
  p_duplicate_rows integer,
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
  v_batch_id uuid;
  v_row jsonb;
  v_lab_id uuid;
  v_cat_id uuid;
  v_cat_borrowable boolean;
  v_existing_id uuid;
  v_existing_total integer;
  v_existing_avail integer;
  v_next_avail integer;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_skipped integer := 0;
  v_qty integer;
  v_kode text;
begin
  if v_actor is null then
    raise exception 'Unauthorized: autentikasi diperlukan';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true or not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) then
    raise exception 'Forbidden: hanya Admin Lab atau Super Admin aktif yang dapat melakukan import inventaris';
  end if;

  perform set_config('simlab.via_inventory_rpc', '1', true);

  insert into public.inventory_import_batches (
    file_name, file_type, total_rows, valid_rows, error_rows, duplicate_rows, status, imported_by
  )
  values (
    p_file_name, p_file_type, p_total_rows, jsonb_array_length(p_rows), p_error_rows, p_duplicate_rows, 'processing', v_actor
  )
  returning id into v_batch_id;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_kode := upper(trim(v_row ->> 'kode_inventaris'));
    v_qty := coalesce((v_row ->> 'jumlah')::integer, 1);

    select id into v_lab_id from public.laboratories where code = upper(trim(v_row ->> 'ruangan')) limit 1;
    select id, is_borrowable into v_cat_id, v_cat_borrowable
    from public.inventory_categories
    where lower(name) = lower(trim(v_row ->> 'kategori'))
    limit 1;

    if v_lab_id is null or v_cat_id is null or v_qty < 0 or v_kode = '' then
      v_skipped := v_skipped + 1;
      insert into public.inventory_import_rows (batch_id, row_number, kode_inventaris, raw_data, status, error_reason)
      values (v_batch_id, coalesce((v_row ->> 'rowNumber')::integer, 0), v_kode, v_row, 'skipped', 'Data ruangan/kategori/jumlah/kode tidak valid');
      continue;
    end if;

    select id, jumlah, jumlah_tersedia
    into v_existing_id, v_existing_total, v_existing_avail
    from public.inventory_items
    where lower(kode_inventaris) = lower(v_kode)
    for update
    limit 1;

    if v_existing_id is not null then
      if p_allow_update then
        v_next_avail := v_existing_avail + (v_qty - v_existing_total);
        if v_next_avail < 0 then
          raise exception 'Import gagal pada %: jumlah baru (%) lebih kecil dari unit yang sedang dipinjam (%)', v_kode, v_qty, (v_existing_total - v_existing_avail);
        end if;

        update public.inventory_items
        set kode_inventaris = v_kode,
            nama_barang = trim(v_row ->> 'nama_barang'),
            category_id = v_cat_id,
            laboratory_id = v_lab_id,
            merek = nullif(trim(v_row ->> 'merek'), ''),
            model = nullif(trim(v_row ->> 'model'), ''),
            nomor_seri = nullif(trim(v_row ->> 'nomor_seri'), ''),
            spesifikasi = nullif(trim(v_row ->> 'spesifikasi'), ''),
            jumlah = v_qty,
            jumlah_tersedia = v_next_avail,
            satuan = coalesce(nullif(trim(v_row ->> 'satuan'), ''), 'unit'),
            kondisi = (v_row ->> 'kondisi')::public.inventory_condition,
            tanggal_pengadaan = nullif(v_row ->> 'tanggal_pengadaan', '')::date,
            sumber_pengadaan = nullif(trim(v_row ->> 'sumber_pengadaan'), ''),
            lokasi_detail = nullif(trim(v_row ->> 'lokasi_detail'), ''),
            keterangan = nullif(trim(v_row ->> 'keterangan'), ''),
            updated_by = v_actor
        where id = v_existing_id;

        insert into public.asset_history (inventory_item_id, action_type, new_data, note, changed_by)
        values (v_existing_id, 'IMPORT_UPDATE', v_row, format('Diperbarui melalui import %s', p_file_name), v_actor);

        v_updated := v_updated + 1;
        insert into public.inventory_import_rows (batch_id, row_number, kode_inventaris, raw_data, status)
        values (v_batch_id, coalesce((v_row ->> 'rowNumber')::integer, 0), v_kode, v_row, 'updated');
      else
        v_skipped := v_skipped + 1;
        insert into public.inventory_import_rows (batch_id, row_number, kode_inventaris, raw_data, status, error_reason)
        values (v_batch_id, coalesce((v_row ->> 'rowNumber')::integer, 0), v_kode, v_row, 'skipped', 'Kode inventaris sudah ada (opsi lewati duplikat)');
      end if;
    else
      insert into public.inventory_items (
        kode_inventaris, nama_barang, category_id, laboratory_id, merek, model, nomor_seri,
        spesifikasi, jumlah, jumlah_tersedia, satuan, kondisi, tanggal_pengadaan,
        sumber_pengadaan, lokasi_detail, keterangan, is_borrowable, created_by, updated_by
      ) values (
        v_kode,
        trim(v_row ->> 'nama_barang'),
        v_cat_id,
        v_lab_id,
        nullif(trim(v_row ->> 'merek'), ''),
        nullif(trim(v_row ->> 'model'), ''),
        nullif(trim(v_row ->> 'nomor_seri'), ''),
        nullif(trim(v_row ->> 'spesifikasi'), ''),
        v_qty,
        v_qty,
        coalesce(nullif(trim(v_row ->> 'satuan'), ''), 'unit'),
        (v_row ->> 'kondisi')::public.inventory_condition,
        nullif(v_row ->> 'tanggal_pengadaan', '')::date,
        nullif(trim(v_row ->> 'sumber_pengadaan'), ''),
        nullif(trim(v_row ->> 'lokasi_detail'), ''),
        nullif(trim(v_row ->> 'keterangan'), ''),
        coalesce(v_cat_borrowable, false),
        v_actor,
        v_actor
      )
      returning id into v_existing_id;

      insert into public.asset_history (inventory_item_id, action_type, new_data, note, changed_by)
      values (v_existing_id, 'IMPORT_CREATE', v_row, format('Ditambahkan melalui import %s', p_file_name), v_actor);

      v_inserted := v_inserted + 1;
      insert into public.inventory_import_rows (batch_id, row_number, kode_inventaris, raw_data, status)
      values (v_batch_id, coalesce((v_row ->> 'rowNumber')::integer, 0), v_kode, v_row, 'imported');
    end if;
  end loop;

  update public.inventory_import_batches
  set inserted_rows = v_inserted,
      updated_rows = v_updated,
      skipped_rows = v_skipped,
      status = 'completed'
  where id = v_batch_id;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (
    v_actor,
    v_role::text,
    'IMPORT_INVENTORY',
    'inventory_import_batches',
    v_batch_id,
    format('Import %s: %s baru, %s diperbarui, %s dilewati', p_file_name, v_inserted, v_updated, v_skipped),
    jsonb_build_object('inserted', v_inserted, 'updated', v_updated, 'skipped', v_skipped)
  );

  return jsonb_build_object(
    'batch_id', v_batch_id,
    'inserted', v_inserted,
    'updated', v_updated,
    'skipped', v_skipped
  );
end;
$$;

revoke all on function public.import_inventory_batch(text, text, integer, integer, integer, boolean, jsonb) from public, anon;
grant execute on function public.import_inventory_batch(text, text, integer, integer, integer, boolean, jsonb) to authenticated;

-- 26. Atomic Loan Request Creation RPC (validates borrowability, stock with locking, and generates sequence code)
create or replace function public.create_loan_request(
  p_laboratory_id uuid,
  p_purpose text,
  p_loan_date date,
  p_planned_return_date date,
  p_items jsonb,
  p_notes text default null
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

  if p_planned_return_date < p_loan_date then
    raise exception 'Tanggal rencana pengembalian tidak boleh sebelum tanggal peminjaman';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Minimal pilih 1 barang untuk dipinjam';
  end if;

  v_loan_code := format('PJM-%s-%s', to_char(current_date, 'YYYY'), lpad(nextval('public.loan_code_seq')::text, 6, '0'));

  insert into public.loans (
    loan_code, borrower_id, laboratory_id, purpose, loan_date, planned_return_date, status, notes
  )
  values (
    v_loan_code, v_actor, p_laboratory_id, trim(p_purpose), p_loan_date, p_planned_return_date, 'menunggu', nullif(trim(coalesce(p_notes, '')), '')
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

revoke all on function public.create_loan_request(uuid, text, date, date, jsonb, text) from public, anon;
grant execute on function public.create_loan_request(uuid, text, date, date, jsonb, text) to authenticated;

-- 27. Transactional Loan Status RPC (strict transition whitelist, NULL-safe auth, atomic stock lock)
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

  -- Enforce strict loan state machine transitions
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

  if p_next_status = 'dipinjam' then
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
      values (v_item.inventory_item_id, 'LOAN_OUT', format('Diserahkan pada %s (qty %s)', v_loan.loan_code, v_item.quantity), v_actor);
    end loop;
  elsif p_next_status = 'dikembalikan' then
    for v_item in
      select li.id as loan_item_id, li.inventory_item_id, li.quantity
      from public.loan_items li
      where li.loan_id = p_loan_id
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
  values (
    v_actor,
    v_role::text,
    'LOAN_STATUS_' || upper(p_next_status::text),
    'loans',
    p_loan_id,
    format('Peminjaman %s berubah menjadi %s', v_loan.loan_code, p_next_status)
  );

  return v_loan;
end;
$$;

revoke all on function public.transition_loan_status(uuid, public.loan_status, text, text) from public, anon;
grant execute on function public.transition_loan_status(uuid, public.loan_status, text, text) to authenticated;

-- 28. Transactional SOP Workflow RPC (NULL-safe auth + exclusive RPC status lock)
create or replace function public.transition_sop_status(
  p_sop_id uuid,
  p_action public.sop_action,
  p_note text default null,
  p_effective_date date default null
)
returns public.sop_documents
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role;
  v_active boolean;
  v_doc public.sop_documents;
  v_next public.sop_status;
begin
  if v_actor is null then
    raise exception 'Unauthorized: autentikasi diperlukan';
  end if;
  select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;
  if v_role is null or v_active is distinct from true then
    raise exception 'Forbidden: akun tidak aktif atau belum terdaftar';
  end if;

  select * into v_doc from public.sop_documents where id = p_sop_id for update;
  if not found then
    raise exception 'Dokumen SOP tidak ditemukan';
  end if;

  if p_action = 'ajukan' then
    if not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[])) or not (v_doc.status = any(array['draft', 'perlu_revisi']::public.sop_status[])) then
      raise exception 'Forbidden: transisi ajukan tidak diizinkan';
    end if;
    v_next := 'menunggu_pemeriksaan';
  elsif p_action = 'periksa' then
    if not (v_role = any(array['super_admin', 'kepala_lab']::public.app_role[])) or v_doc.status <> 'menunggu_pemeriksaan' then
      raise exception 'Forbidden: transisi periksa tidak diizinkan';
    end if;
    v_next := 'menunggu_pemeriksaan';
  elsif p_action = 'revisi' then
    if not (v_role = any(array['super_admin', 'kepala_lab']::public.app_role[])) or not (v_doc.status = any(array['menunggu_pemeriksaan', 'disetujui']::public.sop_status[])) then
      raise exception 'Forbidden: transisi revisi tidak diizinkan';
    end if;
    v_next := 'perlu_revisi';
  elsif p_action = 'setujui' then
    if not (v_role = any(array['super_admin', 'kepala_lab']::public.app_role[])) or v_doc.status <> 'menunggu_pemeriksaan' then
      raise exception 'Forbidden: transisi setujui tidak diizinkan';
    end if;
    v_next := 'disetujui';
  elsif p_action = 'terbitkan' then
    if not (v_role = any(array['super_admin', 'kepala_lab']::public.app_role[])) or v_doc.status <> 'disetujui' then
      raise exception 'Forbidden: transisi terbitkan tidak diizinkan';
    end if;
    v_next := 'diterbitkan';
  elsif p_action = 'arsipkan' then
    if not (v_role = any(array['super_admin', 'kepala_lab']::public.app_role[])) or not (v_doc.status = any(array['diterbitkan', 'disetujui', 'draft', 'perlu_revisi']::public.sop_status[])) then
      raise exception 'Forbidden: transisi arsipkan tidak diizinkan';
    end if;
    v_next := 'diarsipkan';
  else
    raise exception 'Aksi SOP tidak valid';
  end if;

  perform set_config('simlab.via_sop_rpc', '1', true);

  update public.sop_documents
  set status = v_next,
      reviewer_id = case when p_action in ('periksa', 'revisi', 'setujui') then v_actor else reviewer_id end,
      approver_id = case when p_action in ('setujui', 'terbitkan') then v_actor else approver_id end,
      effective_date = case when p_action = 'terbitkan' then coalesce(p_effective_date, effective_date, current_date) else effective_date end,
      published_at = case when p_action = 'terbitkan' then timezone('utc', now()) else published_at end
  where id = p_sop_id
  returning * into v_doc;

  insert into public.sop_approvals (sop_document_id, action, note, actor_id)
  values (p_sop_id, p_action, p_note, v_actor);

  if p_action in ('terbitkan', 'revisi') then
    insert into public.sop_revisions (sop_document_id, version_number, summary_of_changes, procedure_steps, pdf_path, revised_by)
    values (
      p_sop_id,
      v_doc.version_number,
      coalesce(nullif(trim(p_note), ''), format('Status berubah menjadi %s', v_next)),
      v_doc.procedure_steps,
      v_doc.pdf_path,
      v_actor
    );
  end if;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary)
  values (
    v_actor,
    v_role::text,
    'SOP_' || upper(p_action::text),
    'sop_documents',
    p_sop_id,
    format('SOP %s (%s) -> %s', v_doc.doc_code, v_doc.title, v_next)
  );

  return v_doc;
end;
$$;

revoke all on function public.transition_sop_status(uuid, public.sop_action, text, date) from public, anon;
grant execute on function public.transition_sop_status(uuid, public.sop_action, text, date) to authenticated;

-- 29. Secure First Super Admin Bootstrap (SQL Editor postgres / Service Role only, atomic lock, once ever, audited)
create or replace function public.bootstrap_first_super_admin(target_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(target_email, '')));
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_existing_count integer;
  v_user_id uuid;
  v_full_name text;
begin
  if auth.uid() is not null or v_jwt_role in ('anon', 'authenticated') then
    raise exception 'Bootstrap Super Admin hanya dapat dijalankan melalui SQL Editor (role postgres) atau service_role server';
  end if;

  if v_email = '' then
    raise exception 'Email target wajib diisi';
  end if;

  perform pg_advisory_xact_lock(hashtext('simlab_bootstrap_first_super_admin'));

  -- Check ALL super_admin records (including deactivated ones) so bootstrap is strictly one-time
  select count(*) into v_existing_count from public.profiles where role = 'super_admin';
  if v_existing_count > 0 then
    raise exception 'Super Admin sudah pernah dibuat; bootstrap satu kali telah selesai';
  end if;

  select
    u.id,
    coalesce(nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''), split_part(v_email, '@', 1))
  into v_user_id, v_full_name
  from auth.users u
  where lower(u.email) = v_email
    and u.deleted_at is null
  limit 1;

  if v_user_id is null then
    raise exception 'Akun aktif auth.users dengan email % belum dibuat', v_email;
  end if;

  insert into public.profiles (id, full_name, email, role, is_active)
  values (v_user_id, v_full_name, v_email, 'super_admin', true)
  on conflict (id) do update set role = 'super_admin', is_active = true;

  insert into public.audit_logs (actor_id, actor_role, action, entity_table, entity_id, summary, metadata)
  values (
    null,
    case when v_jwt_role = 'service_role' then 'service_role' else 'sql_editor_admin' end,
    'BOOTSTRAP_SUPER_ADMIN',
    'profiles',
    v_user_id,
    format('Bootstrap Super Admin pertama untuk %s', v_email),
    jsonb_build_object(
      'target_user_id', v_user_id,
      'target_email', v_email,
      'invoked_by_db_user', session_user
    )
  );

  return v_user_id;
end;
$$;

revoke all on function public.bootstrap_first_super_admin(text) from public, anon, authenticated;
grant execute on function public.bootstrap_first_super_admin(text) to service_role;

-- 30. Storage Buckets & Policies (sop-pdfs remains private; published SOPs downloaded via Edge Function or authenticated policy)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('sop-pdfs', 'sop-pdfs', false, 10485760, array['application/pdf']),
  ('lab-media', 'lab-media', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "sop_pdfs_read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'sop-pdfs'
    and (
      public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi')
      or exists (
        select 1 from public.sop_documents d
        where d.pdf_path = storage.objects.name and d.status = 'diterbitkan'
      )
    )
  );

create policy "sop_pdfs_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'sop-pdfs'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab')
    and not exists (
      select 1 from public.sop_documents d
      where d.pdf_path = storage.objects.name and d.status in ('diterbitkan', 'diarsipkan')
    )
  );

create policy "sop_pdfs_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'sop-pdfs'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab')
    and not exists (
      select 1 from public.sop_documents d
      where d.pdf_path = storage.objects.name and d.status in ('diterbitkan', 'diarsipkan')
    )
  )
  with check (
    bucket_id = 'sop-pdfs'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab')
    and not exists (
      select 1 from public.sop_documents d
      where d.pdf_path = storage.objects.name and d.status in ('diterbitkan', 'diarsipkan')
    )
  );

create policy "lab_media_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'lab-media');

create policy "lab_media_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lab-media'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa')
  );
