-- SIMLAB MI: RLS, Security Functions, Transactional RPCs, and Storage Policies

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

drop trigger if exists trg_profiles_role_guard on public.profiles;
create trigger trg_profiles_role_guard
  before update on public.profiles
  for each row execute function public.prevent_self_role_escalation();

-- 4. Prevent deleting published/archived SOPs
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

-- 5. Enable RLS on all tables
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

-- 6. Policies: laboratories
create policy "laboratories_public_read" on public.laboratories
  for select to anon, authenticated
  using (is_active = true or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "laboratories_admin_write" on public.laboratories
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 7. Policies: profiles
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

-- 8. Policies: organization_members
create policy "org_public_read" on public.organization_members
  for select to anon, authenticated
  using (is_published = true or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "org_admin_write" on public.organization_members
  for all to authenticated
  using (public.has_any_role('super_admin', 'admin_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 9. Policies: inventory_categories & inventory_items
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

-- 10. Policies: computer_specs & software_catalog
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

-- 11. Policies: asset_history & import batches
create policy "asset_history_staff_read" on public.asset_history
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur'));

create policy "asset_history_staff_insert" on public.asset_history
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab', 'teknisi'));

create policy "import_batches_admin_read" on public.inventory_import_batches
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "import_batches_admin_insert" on public.inventory_import_batches
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "import_rows_admin_read" on public.inventory_import_rows
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "import_rows_admin_insert" on public.inventory_import_rows
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab'));

-- 12. Policies: loans & loan_items
create policy "loans_read" on public.loans
  for select to authenticated
  using (
    borrower_id = auth.uid()
    or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur')
  );

create policy "loans_insert" on public.loans
  for insert to authenticated
  with check (
    borrower_id = auth.uid()
    and status = 'menunggu'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa')
  );

create policy "loans_staff_update" on public.loans
  for update to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'));

create policy "loan_items_read" on public.loan_items
  for select to authenticated
  using (
    exists (
      select 1 from public.loans l
      where l.id = loan_items.loan_id
        and (l.borrower_id = auth.uid() or public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'kaprodi', 'kajur'))
    )
  );

create policy "loan_items_insert" on public.loan_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.loans l
      where l.id = loan_items.loan_id and l.borrower_id = auth.uid() and l.status = 'menunggu'
    )
  );

create policy "loan_items_staff_update" on public.loan_items
  for update to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'));

-- 13. Policies: room_bookings & schedules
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

-- 14. Policies: maintenance_records & helpdesk_tickets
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

-- 15. Policies: SOP tables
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
  with check (public.has_any_role('super_admin', 'admin_lab'));

create policy "sop_documents_workflow_update" on public.sop_documents
  for update to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'))
  with check (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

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

create policy "sop_revisions_write" on public.sop_revisions
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "sop_approvals_read" on public.sop_approvals
  for select to authenticated
  using (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi'));

create policy "sop_approvals_insert" on public.sop_approvals
  for insert to authenticated
  with check (public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

-- 16. Policies: announcements, practicum_materials, galleries, laboratory_rules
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

-- 17. Policies: audit_logs & notifications
create policy "audit_logs_read" on public.audit_logs
  for select to authenticated
  using (public.has_any_role('super_admin', 'kepala_lab'));

create policy "audit_logs_insert" on public.audit_logs
  for insert to authenticated
  with check (actor_id = auth.uid());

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

-- 18. Public aggregate summary RPC (no sensitive rows exposed)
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
  software_count bigint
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
    ), 0) as software_count
  from public.laboratories l
  where l.is_active = true
  order by l.code asc;
$$;

grant execute on function public.get_public_lab_summary() to anon, authenticated;

-- 19. Transactional Excel/CSV import RPC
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
  v_role public.app_role := public.current_app_role();
  v_batch_id uuid;
  v_row jsonb;
  v_lab_id uuid;
  v_cat_id uuid;
  v_existing_id uuid;
  v_inserted integer := 0;
  v_updated integer := 0;
  v_skipped integer := 0;
  v_qty integer;
  v_kode text;
begin
  if v_actor is null or v_role not in ('super_admin', 'admin_lab') then
    raise exception 'Forbidden: hanya Admin Lab atau Super Admin yang dapat melakukan import inventaris';
  end if;

  insert into public.inventory_import_batches (
    file_name, file_type, total_rows, valid_rows, error_rows, duplicate_rows, status, imported_by
  )
  values (
    p_file_name, p_file_type, p_total_rows, jsonb_array_length(p_rows), p_error_rows, p_duplicate_rows, 'processing', v_actor
  )
  returning id into v_batch_id;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_kode := trim(v_row ->> 'kode_inventaris');
    v_qty := coalesce((v_row ->> 'jumlah')::integer, 1);

    select id into v_lab_id from public.laboratories where code = (v_row ->> 'ruangan') limit 1;
    select id into v_cat_id from public.inventory_categories where lower(name) = lower(trim(v_row ->> 'kategori')) limit 1;

    if v_lab_id is null or v_cat_id is null then
      v_skipped := v_skipped + 1;
      insert into public.inventory_import_rows (batch_id, row_number, kode_inventaris, raw_data, status, error_reason)
      values (v_batch_id, coalesce((v_row ->> 'rowNumber')::integer, 0), v_kode, v_row, 'skipped', 'Ruangan atau kategori tidak ditemukan di database');
      continue;
    end if;

    select id into v_existing_id from public.inventory_items where kode_inventaris = v_kode limit 1;

    if v_existing_id is not null then
      if p_allow_update then
        update public.inventory_items
        set nama_barang = trim(v_row ->> 'nama_barang'),
            category_id = v_cat_id,
            laboratory_id = v_lab_id,
            merek = nullif(trim(v_row ->> 'merek'), ''),
            model = nullif(trim(v_row ->> 'model'), ''),
            nomor_seri = nullif(trim(v_row ->> 'nomor_seri'), ''),
            spesifikasi = nullif(trim(v_row ->> 'spesifikasi'), ''),
            jumlah = v_qty,
            jumlah_tersedia = least(jumlah_tersedia, v_qty),
            satuan = coalesce(nullif(trim(v_row ->> 'satuan'), ''), 'unit'),
            kondisi = (v_row ->> 'kondisi')::public.inventory_condition,
            tanggal_pengadaan = nullif(v_row ->> 'tanggal_pengadaan', '')::date,
            sumber_pengadaan = nullif(trim(v_row ->> 'sumber_pengadaan'), ''),
            lokasi_detail = nullif(trim(v_row ->> 'lokasi_detail'), ''),
            keterangan = nullif(trim(v_row ->> 'keterangan'), ''),
            updated_by = v_actor
        where id = v_existing_id;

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
        sumber_pengadaan, lokasi_detail, keterangan, created_by, updated_by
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
        v_actor,
        v_actor
      );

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

grant execute on function public.import_inventory_batch(text, text, integer, integer, integer, boolean, jsonb) to authenticated;

-- 20. Transactional Loan Status RPC (prevents over-borrowing stock)
create or replace function public.transition_loan_status(
  p_loan_id uuid,
  p_next_status public.loan_status,
  p_note text default null
)
returns public.loans
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_role public.app_role := public.current_app_role();
  v_loan public.loans;
  v_item record;
begin
  if v_actor is null or v_role not in ('super_admin', 'admin_lab', 'kepala_lab', 'teknisi') then
    raise exception 'Forbidden: tidak memiliki kewenangan memproses peminjaman';
  end if;

  select * into v_loan from public.loans where id = p_loan_id for update;
  if not found then
    raise exception 'Data peminjaman tidak ditemukan';
  end if;

  if p_next_status = 'dipinjam' and v_loan.status in ('menunggu', 'disetujui') then
    for v_item in
      select li.inventory_item_id, li.quantity, ii.nama_barang, ii.jumlah_tersedia
      from public.loan_items li
      join public.inventory_items ii on ii.id = li.inventory_item_id
      where li.loan_id = p_loan_id
      for update of ii
    loop
      if v_item.jumlah_tersedia < v_item.quantity then
        raise exception 'Stok "%" tidak mencukupi (tersedia %, diminta %)', v_item.nama_barang, v_item.jumlah_tersedia, v_item.quantity;
      end if;
      update public.inventory_items
      set jumlah_tersedia = jumlah_tersedia - v_item.quantity,
          updated_by = v_actor
      where id = v_item.inventory_item_id;
    end loop;
  elsif p_next_status = 'dikembalikan' and v_loan.status in ('dipinjam', 'terlambat') then
    for v_item in
      select li.inventory_item_id, li.quantity
      from public.loan_items li
      where li.loan_id = p_loan_id
    loop
      update public.inventory_items
      set jumlah_tersedia = least(jumlah, jumlah_tersedia + v_item.quantity),
          updated_by = v_actor
      where id = v_item.inventory_item_id;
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

grant execute on function public.transition_loan_status(uuid, public.loan_status, text) to authenticated;

-- 21. Transactional SOP Workflow RPC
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
  v_role public.app_role := public.current_app_role();
  v_doc public.sop_documents;
  v_next public.sop_status;
begin
  select * into v_doc from public.sop_documents where id = p_sop_id for update;
  if not found then
    raise exception 'Dokumen SOP tidak ditemukan';
  end if;

  if p_action = 'ajukan' then
    if v_role not in ('super_admin', 'admin_lab') or v_doc.status not in ('draft', 'perlu_revisi') then
      raise exception 'Transisi ajukan tidak diizinkan';
    end if;
    v_next := 'menunggu_pemeriksaan';
  elsif p_action = 'periksa' then
    if v_role not in ('super_admin', 'kepala_lab') or v_doc.status <> 'menunggu_pemeriksaan' then
      raise exception 'Transisi periksa tidak diizinkan';
    end if;
    v_next := 'menunggu_pemeriksaan';
  elsif p_action = 'revisi' then
    if v_role not in ('super_admin', 'kepala_lab') or v_doc.status not in ('menunggu_pemeriksaan', 'disetujui') then
      raise exception 'Transisi revisi tidak diizinkan';
    end if;
    v_next := 'perlu_revisi';
  elsif p_action = 'setujui' then
    if v_role not in ('super_admin', 'kepala_lab') or v_doc.status <> 'menunggu_pemeriksaan' then
      raise exception 'Transisi setujui tidak diizinkan';
    end if;
    v_next := 'disetujui';
  elsif p_action = 'terbitkan' then
    if v_role not in ('super_admin', 'kepala_lab') or v_doc.status <> 'disetujui' then
      raise exception 'Transisi terbitkan tidak diizinkan';
    end if;
    v_next := 'diterbitkan';
  elsif p_action = 'arsipkan' then
    if v_role not in ('super_admin', 'kepala_lab') or v_doc.status not in ('diterbitkan', 'disetujui', 'draft', 'perlu_revisi') then
      raise exception 'Transisi arsipkan tidak diizinkan';
    end if;
    v_next := 'diarsipkan';
  end if;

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

grant execute on function public.transition_sop_status(uuid, public.sop_action, text, date) to authenticated;

-- 22. Secure First Super Admin Bootstrap (SQL Editor / Service Role only, when 0 super_admin exist)
create or replace function public.bootstrap_first_super_admin(target_email text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_count integer;
  v_user_id uuid;
begin
  if auth.uid() is not null then
    raise exception 'Bootstrap Super Admin hanya dapat dijalankan melalui SQL Editor / service role';
  end if;

  select count(*) into v_existing_count from public.profiles where role = 'super_admin' and is_active = true;
  if v_existing_count > 0 then
    raise exception 'Super Admin sudah terdaftar';
  end if;

  select id into v_user_id from auth.users where lower(email) = lower(trim(target_email)) limit 1;
  if v_user_id is null then
    raise exception 'Akun auth.users dengan email % belum dibuat', target_email;
  end if;

  insert into public.profiles (id, full_name, email, role, is_active)
  values (v_user_id, split_part(target_email, '@', 1), lower(trim(target_email)), 'super_admin', true)
  on conflict (id) do update set role = 'super_admin', is_active = true;

  return v_user_id;
end;
$$;

revoke all on function public.bootstrap_first_super_admin(text) from public, anon, authenticated;

-- 23. Storage Buckets & Policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('sop-pdfs', 'sop-pdfs', false, 10485760, array['application/pdf']),
  ('lab-media', 'lab-media', true, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "sop_pdfs_read" on storage.objects
  for select to anon, authenticated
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
  );

create policy "sop_pdfs_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'sop-pdfs' and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'))
  with check (bucket_id = 'sop-pdfs' and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab'));

create policy "lab_media_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'lab-media');

create policy "lab_media_upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'lab-media'
    and public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa')
  );
