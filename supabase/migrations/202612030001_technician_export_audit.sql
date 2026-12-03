-- Add an auditable, admin-only technician directory export event.
create or replace function public.log_technician_export(
  p_row_count integer,
  p_format text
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

  select p.role, p.is_active
  into v_role, v_active
  from public.profiles p
  where p.id = v_actor;

  if v_role is null
     or not (v_role = any(array['super_admin', 'admin_lab']::public.app_role[]))
     or v_active is distinct from true then
    raise exception 'Forbidden: hanya administrator aktif yang dapat mengekspor direktori teknisi';
  end if;

  if p_row_count is null or p_row_count < 0 then
    raise exception 'Jumlah baris ekspor tidak valid';
  end if;

  if p_format is null or p_format not in ('xlsx', 'csv') then
    raise exception 'Format ekspor tidak valid';
  end if;

  insert into public.audit_logs (
    actor_id, actor_role, action, entity_table, summary, metadata
  )
  values (
    v_actor,
    v_role::text,
    'EXPORT_TECHNICIANS',
    'technicians',
    format('Mengekspor direktori teknisi (%s, %s baris)', upper(p_format), p_row_count),
    jsonb_build_object('format', p_format, 'row_count', p_row_count, 'source', 'client_reported')
  );
end;
$$;

revoke all on function public.log_technician_export(integer, text) from public, anon;
grant execute on function public.log_technician_export(integer, text) to authenticated;
