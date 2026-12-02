import { describe, expect, it } from 'vitest';
import schemaSql from '../../../supabase/migrations/202612020001_initial_schema.sql?raw';
import securitySql from '../../../supabase/migrations/202612020002_rls_and_security.sql?raw';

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

  it('Finding 6: enforces inventory delta adjustment and restricts teknisi columns in DB trigger', () => {
    expect(securitySql).toContain('trg_inventory_guard_update');
    expect(securitySql).toContain("v_role = 'teknisi'");
  });

  it('Finding 7: hardens bootstrap_first_super_admin with advisory lock, all-record check, and audit log', () => {
    expect(securitySql).toContain("pg_advisory_xact_lock(hashtext('simlab_bootstrap_first_super_admin'))");
    expect(securitySql).toContain("from public.profiles where role = 'super_admin';");
    expect(securitySql).toContain("'BOOTSTRAP_SUPER_ADMIN'");
  });

  it('Finding 8 & 9 & 12: keeps sop-pdfs private, adds lower(kode_inventaris) index, and counts total_confirmed_software', () => {
    expect(securitySql).toContain("('sop-pdfs', 'sop-pdfs', false");
    expect(schemaSql).toContain('idx_inventory_items_kode_lower');
    expect(securitySql).toContain('total_confirmed_software');
  });
});
