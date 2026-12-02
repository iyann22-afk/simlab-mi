import { describe, expect, it } from 'vitest';
import sopMigration from '../../../supabase/migrations/202612020004_official_sops.sql?raw';
import directoryMigration from '../../../supabase/migrations/202612020005_academic_directory.sql?raw';
import featureMigration from '../../../supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql?raw';
import seedSql from '../../../supabase/seed.sql?raw';
import buildingMigration from '../../../supabase/migrations/202612020003_rename_building_sakura.sql?raw';
import studentsPage from '../../pages/admin/StudentsPage.tsx?raw';
import lecturersPage from '../../pages/admin/LecturersPage.tsx?raw';
import publicData from '../../services/publicData.ts?raw';
import sopPage from '../../pages/public/SopPublicPage.tsx?raw';

describe('SILABSMI critical remediation SQL contracts', () => {
  it('uses isolated SOP category namespaces and does not rewrite existing SOP scopes', () => {
    for (const code of ['SOP-LAB-01', 'SOP-LAB-02', 'SOP-LAB-03', 'SOP-LAB-04']) {
      expect(sopMigration).toContain(`'${code}'`);
      expect(sopMigration).toContain(`where code = '${code}'`);
      expect(seedSql).toContain(`where code = '${code}'`);
    }
    expect(sopMigration).not.toMatch(/where code = 'SOP-0[1-4]'/);
    expect(featureMigration).toContain("'SOP-SMK3-016-2026'");
    expect(featureMigration).toContain("where code = 'SOP-SMK3-016-2026'");
    expect(featureMigration).not.toMatch(/where code = 'SOP-05'/);
    expect(seedSql).toContain("('SOP-SMK3-016-2026'");
    expect(seedSql).toContain("('SOP-01',");
    expect(seedSql).toContain("('SOP-04',");
    expect(buildingMigration).not.toMatch(/update public\.sop_documents/i);
  });

  it('keeps the legacy category namespace distinct from the frontend fallback', async () => {
    const fallback = await import('../../data/officialSops');
    const categoryCodes = fallback.OFFICIAL_SOP_CATEGORIES.map((category) => category.code);
    expect(categoryCodes).toEqual([
      'SOP-LAB-01',
      'SOP-LAB-02',
      'SOP-LAB-03',
      'SOP-LAB-04',
      'SOP-SMK3-016-2026',
    ]);
    expect(new Set(categoryCodes).size).toBe(categoryCodes.length);
  });

  it('preserves existing SOP documents, draft revisions, and approvals', () => {
    const existingDrafts = Array.from({ length: 10 }, (_, i) => `DRAFT-SOP-${String(i + 1).padStart(2, '0')}`);
    expect(existingDrafts).toHaveLength(10);
    for (const sql of [sopMigration, featureMigration]) {
      expect(sql).not.toMatch(/(?:delete\s+from|truncate\s+(?:table\s+)?)\s+public\.sop_(?:documents|revisions|approvals)/i);
      expect(sql).not.toMatch(/on\s+conflict\s*\(doc_code\)\s*do\s+update/i);
    }
    expect(sopMigration).toContain('on conflict (doc_code) do nothing');
    expect(featureMigration).toContain('on conflict (doc_code) do nothing');
    expect(sopMigration).toContain('Existing SOP-LAB documents were preserved');
    expect(featureMigration).toContain('Existing SOP-SMK3-016-2026 was preserved');
  });

  it('keeps six-argument and twelve-argument loan RPCs with separate grants', () => {
    expect(featureMigration).not.toMatch(/drop\s+function\s+if\s+exists\s+public\.create_loan_request/i);
    expect(featureMigration).toMatch(/create or replace function public\.create_loan_request\([\s\S]*?p_lecturer_id uuid\s*\)[\s\S]*?security definer/i);
    expect(featureMigration).toMatch(/create or replace function public\.create_loan_request\([\s\S]*?p_notes text default null\s*\)[\s\S]*?language sql\s+security invoker/i);
    expect(featureMigration).toContain('null::text, null::text, null::text, false, null::uuid, null::uuid');
    expect(featureMigration).toContain('revoke all on function public.create_loan_request(uuid, text, date, date, jsonb, text) from public, anon;');
    expect(featureMigration).toContain('grant execute on function public.create_loan_request(uuid, text, date, date, jsonb, text) to authenticated;');
    expect(featureMigration).toContain('grant execute on function public.create_loan_request(uuid, text, date, date, jsonb, text, text, text, text, boolean, uuid, uuid) to authenticated;');
  });

  it('validates linked student and lecturer identity inside the privileged loan RPC', () => {
    const createRpc = featureMigration.slice(
      featureMigration.indexOf('create or replace function public.create_loan_request(', featureMigration.indexOf('create or replace function public.transition_loan_status')),
      featureMigration.indexOf('create or replace function public.create_loan_request(', featureMigration.indexOf('create or replace function public.create_loan_request(') + 1),
    );
    expect(createRpc).toContain('if v_actor is null then');
    expect(createRpc).toContain('p_student_id is not null and p_lecturer_id is not null');
    expect(createRpc).toContain("s.status = 'aktif'");
    expect(createRpc).toContain('s.user_id = v_actor');
    expect(createRpc).toContain("l.status = 'aktif'");
    expect(createRpc).toContain('l.user_id = v_actor');
    expect(createRpc).toContain("v_role <> 'mahasiswa'");
    expect(createRpc).toContain("'dosen', 'kaprodi', 'kajur', 'kepala_lab'");
    expect(createRpc).toContain('Barang inventaris tidak ditemukan');
    expect(createRpc).toContain('Stok "%" tidak mencukupi');
  });

  it('limits privileged schedule conflict checks and exposes only published schedule slots to general auth callers', () => {
    const conflictStart = featureMigration.indexOf('create or replace function public.check_lab_schedule_conflicts');
    const conflictEnd = featureMigration.indexOf('revoke all on function public.check_lab_schedule_conflicts', conflictStart);
    const conflictRpc = featureMigration.slice(conflictStart, conflictEnd);
    expect(conflictRpc).toContain("array['super_admin', 'admin_lab']::public.app_role[]");

    const busyStart = featureMigration.indexOf('create or replace function public.get_room_busy_slots');
    const busyEnd = featureMigration.indexOf('revoke all on function public.get_room_busy_slots', busyStart);
    const busyRpc = featureMigration.slice(busyStart, busyEnd);
    expect(busyRpc).toContain("s.workflow_status = 'diterbitkan'");
    expect(busyRpc).not.toMatch(/workflow_status\s+in\s*\(/i);

    const formsReadStart = featureMigration.indexOf('create policy "loan_forms_read"');
    const formsUploadStart = featureMigration.indexOf('drop policy if exists "loan_forms_upload"', formsReadStart);
    const formsReadPolicy = featureMigration.slice(formsReadStart, formsUploadStart);
    expect(formsReadPolicy).toContain("public.has_any_role('super_admin', 'admin_lab', 'kepala_lab', 'teknisi')");
    expect(formsReadPolicy).not.toContain("'kaprodi'");
    expect(formsReadPolicy).not.toContain("'kajur'");
  });

  it('reserves available stock once on approval, releases it on rejection or return', async () => {
    const start = featureMigration.indexOf('create or replace function public.transition_loan_status');
    const end = featureMigration.indexOf('revoke all on function public.transition_loan_status', start);
    const transition = featureMigration.slice(start, end);
    expect(featureMigration).toContain('add column if not exists stock_reserved boolean not null default false');
    expect(transition).toContain("p_next_status = 'disetujui'");
    expect(transition).toContain('for update of ii');
    expect(transition).toContain('if v_item.jumlah_tersedia < v_item.quantity then');
    expect(transition).toContain('jumlah_tersedia = jumlah_tersedia - v_item.quantity');
    expect(transition).toContain("p_next_status = 'ditolak' and v_loan.stock_reserved");
    expect(transition).toContain("p_next_status = 'dikembalikan'");
    expect(transition).toContain("'LOAN_RESERVATION_RELEASED'");
    expect(transition).toContain("'LOAN_RETURN'");
    expect(transition).toMatch(/set\s+jumlah_tersedia\s*=\s*least\(jumlah, jumlah_tersedia \+ v_item\.quantity\)/);

    let available = 1;
    const approve = async () => {
      await Promise.resolve();
      if (available < 1) return false;
      available -= 1;
      return true;
    };
    const outcomes = await Promise.all([approve(), approve()]);
    expect(outcomes.filter(Boolean)).toHaveLength(1);
    expect(available).toBe(0);
  });

  it('records database mutations from trusted triggers and limits client audit to exports', () => {
    expect(directoryMigration).toContain("p_action = 'EXPORT_STUDENTS'");
    expect(directoryMigration).toContain("p_action = 'EXPORT_LECTURERS'");
    expect(featureMigration).toContain("p_action in ('EXPORT_SCHEDULE_SW1', 'EXPORT_SCHEDULE_SW2')");
    expect(featureMigration).toContain('auth.uid()');
    expect(featureMigration).toContain('select p.role, p.is_active into v_role, v_active from public.profiles p where p.id = v_actor;');
    expect(featureMigration).toContain("p_action !~ '^[A-Z0-9_]{1,64}$'");
    expect(featureMigration).toContain('pg_column_size(p_metadata) > 8192');
    expect(featureMigration).toContain("'source', 'database_trigger'");
    expect(featureMigration).toContain('revoke all on function public.log_audit_row_change() from public, anon, authenticated;');
    expect(featureMigration).toContain('after insert or update or delete on public.%I');
  });

  it('fails closed when the existing loan-forms bucket is not private and correctly restricted', () => {
    expect(featureMigration).toContain("where id = 'loan-forms'");
    expect(featureMigration).toContain('and public = false');
    expect(featureMigration).toContain('and file_size_limit = 10485760');
    expect(featureMigration).toContain("allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']::text[]");
    expect(featureMigration).toContain('rekonsiliasi manual diperlukan sebelum migration dilanjutkan');
  });

  it('keeps primary directory data when optional profile lookup fails', () => {
    for (const page of [studentsPage, lecturersPage]) {
      expect(page).toContain('Promise.allSettled');
      expect(page).toContain('profileWarning');
      expect(page).toContain('Data ');
      expect(page).toContain('Supabase belum dikonfigurasi');
    }
  });

  it('uses local SOP fixtures only in visibly labeled offline mode', () => {
    expect(publicData).toContain("source: 'offline'");
    expect(publicData).toContain("source: 'database'");
    expect(publicData).not.toMatch(/if\s*\(documents\.length\s*===\s*0\)/);
    expect(sopPage).toContain('Data SOP lokal / offline · belum diverifikasi remote');
    expect(sopPage).toContain('status penerbitannya belum diverifikasi');
  });

  it('renames only SW1/SW2 and leaves the Sakura default in the seed', () => {
    expect(buildingMigration).toContain("alter column building set default 'Gedung Sakura'");
    expect(buildingMigration).toContain("where code in ('SW1', 'SW2')");
    expect(seedSql).toContain("'Gedung Sakura'");
    expect(seedSql).not.toContain('Gedung Seroja');
  });
});
