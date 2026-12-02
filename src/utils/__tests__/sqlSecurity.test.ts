import { describe, expect, it } from 'vitest';
import schemaSql from '../../../supabase/migrations/202612020001_initial_schema.sql?raw';
import securitySql from '../../../supabase/migrations/202612020002_rls_and_security.sql?raw';
import featureSql from '../../../supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql?raw';
import edgeSopFn from '../../../supabase/functions/download-published-sop/index.ts?raw';

describe('SQL Security & RLS Regression Assertions (Findings 1-9, 12)', () => {
  it('Finding 1: revokes PUBLIC/anon execute on privileged RPCs and avoids NULL-unsafe NOT IN', () => {
    expect(securitySql).toContain('revoke all on function public.transition_sop_status');
    expect(securitySql).toContain('revoke all on function public.import_inventory_batch');
    expect(securitySql).toContain('revoke all on function public.transition_loan_status');
    expect(securitySql).toContain('revoke all on function public.create_loan_request');
    expect(securitySql).toContain('revoke all on function public.bootstrap_first_super_admin');
    expect(securitySql).toContain('revoke all on function public.log_client_audit');
    expect(securitySql).not.toMatch(/v_role\s+not\s+in\s*\(/i);
  });

  it('keeps role predicates available to policy evaluation and revokes trigger-only SECURITY DEFINER calls', () => {
    expect(securitySql).toContain('revoke all on function public.current_app_role() from public, anon, authenticated;');
    expect(securitySql).toContain('grant execute on function public.has_any_role(public.app_role[]) to anon, authenticated;');
    for (const fn of [
      'handle_new_user',
      'prevent_self_role_escalation',
      'guard_inventory_update',
      'prevent_schedule_booking_overlap',
    ]) {
      expect(securitySql).toContain(`revoke all on function public.${fn}() from public, anon, authenticated;`);
    }
    expect(featureSql).toContain(
      'revoke all on function public.prevent_schedule_booking_overlap() from public, anon, authenticated;'
    );
  });

  it('Finding 2: locks SOP status changes and approvals/revisions behind transition_sop_status RPC', () => {
    expect(securitySql).toContain('trg_sop_enforce_workflow');
    expect(securitySql).toContain("simlab.via_sop_rpc");
    expect(securitySql).not.toContain('create policy "sop_revisions_write"');
    expect(securitySql).not.toContain('create policy "sop_approvals_insert"');
    expect(securitySql).toContain('create policy "sop_documents_draft_update"');
  });

  it('Finding 3: enforces atomic loan creation and RPC-only status transitions', () => {
    expect(securitySql).toContain('create or replace function public.create_loan_request');
    expect(securitySql).toContain('trg_loans_enforce_rpc');
    expect(securitySql).not.toContain('create policy "loans_staff_update"');
    expect(securitySql).not.toContain('create policy "loan_items_insert"');
  });

  it('Finding 4: prevents direct client INSERT into audit_logs', () => {
    expect(securitySql).not.toContain('create policy "audit_logs_insert"');
    expect(securitySql).toContain('create or replace function public.log_client_audit');
  });

  it('Finding 5: enforces advisory-locked overlap prevention on both schedules and room_bookings', () => {
    expect(securitySql).toContain('trg_schedules_overlap');
    expect(securitySql).toContain('trg_bookings_overlap');
    expect(securitySql).toContain('create or replace function public.get_room_busy_slots');
  });

  it('Finding 6: enforces inventory delta adjustment, locks jumlah_tersedia, and restricts teknisi columns in DB trigger', () => {
    expect(securitySql).toContain('trg_inventory_guard_update');
    expect(securitySql).toContain("v_role = 'teknisi'");
    expect(securitySql).toContain('new.jumlah_tersedia := old.jumlah_tersedia;');
  });

  it('Finding 7: hardens bootstrap_first_super_admin with advisory lock, all-record check, JWT claim guard, service_role grant, and audit log', () => {
    expect(securitySql).toContain("pg_advisory_xact_lock(hashtext('simlab_bootstrap_first_super_admin'))");
    expect(securitySql).toContain("from public.profiles where role = 'super_admin';");
    expect(securitySql).toContain("'BOOTSTRAP_SUPER_ADMIN'");
    expect(securitySql).toContain("v_jwt_role in ('anon', 'authenticated')");
    expect(securitySql).toContain('u.deleted_at is null');
    expect(securitySql).toContain('grant execute on function public.bootstrap_first_super_admin(text) to service_role;');
  });

  it('Finding 8 & 9 & 12: keeps sop-pdfs private, validates Edge Function UUID/path, adds lower(kode_inventaris) index, and counts total_confirmed_software', () => {
    expect(securitySql).toContain("('sop-pdfs', 'sop-pdfs', false");
    expect(edgeSopFn).toContain('UUID_RE.test(sopId)');
    expect(edgeSopFn).toContain('isSafeStoragePath(doc.pdf_path)');
    expect(schemaSql).toContain('idx_inventory_items_kode_lower');
    expect(securitySql).toContain('total_confirmed_software');
  });
});
