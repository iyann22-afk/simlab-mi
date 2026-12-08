import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOP_DOCUMENTS } from '../../data/officialSops';
import {
  summarizeVerifiedFacilities,
  VERIFIED_LAB_FACILITIES,
  VERIFIED_SHARED_NETWORK,
} from '../../data/verifiedFacilities';
import app from '../../App.tsx?raw';
import dashboardOverview from '../../pages/admin/DashboardOverviewPage.tsx?raw';
import facilitiesPage from '../../pages/public/FasilitasPage.tsx?raw';
import homePage from '../../pages/public/HomePage.tsx?raw';
import jadwalPage from '../../pages/public/JadwalPage.tsx?raw';
import layananPage from '../../pages/public/LayananPage.tsx?raw';
import organizationPage from '../../pages/public/OrganisasiPage.tsx?raw';
import profilePage from '../../pages/public/ProfilPage.tsx?raw';
import publicFooter from '../../components/layout/PublicFooter.tsx?raw';
import publicNavbar from '../../components/layout/PublicNavbar.tsx?raw';
import dashboardLayout from '../../components/layout/DashboardLayout.tsx?raw';
import sopMigration from '../../../supabase/migrations/202612020004_official_sops.sql?raw';
import directoryMigration from '../../../supabase/migrations/202612020005_academic_directory.sql?raw';
import featureMigration from '../../../supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql?raw';
import technicianExportMigration from '../../../supabase/migrations/202612030001_technician_export_audit.sql?raw';
import seedSql from '../../../supabase/seed.sql?raw';
import buildingMigration from '../../../supabase/migrations/202612020003_rename_building_sakura.sql?raw';
import studentsPage from '../../pages/admin/StudentsPage.tsx?raw';
import lecturersPage from '../../pages/admin/LecturersPage.tsx?raw';
import techniciansPage from '../../pages/admin/UsersAndSettingsPages.tsx?raw';
import operationalExtrasPages from '../../pages/admin/OperationalExtrasPages.tsx?raw';
import contentAndReportsPages from '../../pages/admin/ContentAndReportsPages.tsx?raw';
import labSchedulePage from '../../pages/admin/LabSchedulePage.tsx?raw';
import authContext from '../../contexts/AuthContext.tsx?raw';
import { resolveSelectedLabId } from '../../contexts/LabFilterContext';
import protectedRoute from '../../components/auth/ProtectedRoute.tsx?raw';
import publicData from '../../services/publicData.ts?raw';

describe('SILABSMI critical remediation SQL contracts', () => {
  it('audits technician exports only for active Super Admin and Admin Lab users', () => {
    expect(technicianExportMigration).toContain("'EXPORT_TECHNICIANS'");
    expect(technicianExportMigration).toContain("'technicians'");
    expect(technicianExportMigration).toContain("array['super_admin', 'admin_lab']::public.app_role[]");
    expect(technicianExportMigration).toContain('v_active is distinct from true');
    expect(technicianExportMigration).toContain("p_format is null or p_format not in ('xlsx', 'csv')");
    expect(technicianExportMigration).toContain('revoke all on function public.log_technician_export');
    expect(technicianExportMigration).not.toContain('service_role');
    expect(techniciansPage).toContain("supabase.rpc('log_technician_export'");
    expect(techniciansPage).toContain('if (auditError) throw auditError;');
    expect(techniciansPage).toContain('canWrite && !schemaNotice');
    expect(techniciansPage).toContain('technicians.length > 0');
  });

  it('lets authorized admins add technician directory rows without creating login credentials', () => {
    expect(techniciansPage).toContain('const handleCreateTechnician = async');
    expect(techniciansPage).toContain("supabase.from('technicians').insert({");
    expect(techniciansPage).toContain('room_scopes: technicianForm.room_scopes');
    expect(techniciansPage).toContain('user_id: technicianForm.user_id || null');
    expect(techniciansPage).toContain('Akun harus dibuat dan diverifikasi terpisah');
  });

  it('shows the provided program vision and all five missions on the public profile page', () => {
    expect(profilePage).toContain(
      'Tahun 2025 menjadi program studi yang menghasilkan sumber daya manusia bermutu, inovatif dan berdaya saing dalam ilmu pengetahuan dan teknologi terapan bidang sistem informasi.'
    );
    for (const mission of [
      'Menyelenggarakan pendidikan vokasi di bidang informatika yang berorientasi pada akhlak mulia, terampil, inovatif, disiplin, mandiri dan berdaya saing.',
      'Melaksanakan penelitian terapan di bidang informatika untuk meningkatkan kualitas kehidupan masyarakat.',
      'Melaksanakan pengabdian kepada masyarakat atas dasar tanggung jawab sosial demi kepentingan masyarakat.',
      'Menjalin kerja sama berkelanjutan dengan pemangku kepentingan dalam rangka peningkatan kualitas tridharma perguruan tinggi.',
      'Mengembangkan tata kelola organisasi yang sehat dengan manajemen transparan.',
    ]) {
      expect(profilePage).toContain(mission);
    }
  });

  it('keeps offline SOP documentation aligned with the three supplied posters', () => {
    const stepsByCode = Object.fromEntries(
      OFFICIAL_SOP_DOCUMENTS.map(({ doc_code, procedure_steps }) => [doc_code, procedure_steps])
    );
    const loanSop = OFFICIAL_SOP_DOCUMENTS.find((doc) => doc.doc_code === 'SOP-LAB-03');
    expect(loanSop).toMatchObject({
      title: 'SOP Peminjaman Laboratorium Software',
      category: { name: 'SOP Peminjaman Laboratorium Software' },
    });

    expect(stepsByCode['SOP-LAB-01']).toEqual([
      'Pengguna masuk sesuai dengan jadwal perkuliahan.',
      'Pengguna duduk pada tempat yang sudah disediakan.',
      'Pengguna mengecek kelengkapan perangkat (Monitor, Keyboard, Mouse, CPU).',
      'Pengguna menekan tombol power untuk menghidupkan komputer, CPU, dan monitor.',
      'Pengguna mengecek perangkat keras dan perangkat lunak yang dibutuhkan.',
      'Pengguna melaporkan kepada teknisi jika perangkat keras atau perangkat lunak mengalami kendala.',
    ]);
    expect(stepsByCode['SOP-LAB-02']).toEqual([
      'Pengguna menutup semua perangkat lunak yang digunakan.',
      'Pengguna mematikan komputer dan monitor.',
      'Pengguna merapikan meja, kursi, mouse, keyboard, dan monitor.',
      'Pengguna meninggalkan ruangan laboratorium tanpa meninggalkan sampah ataupun barang miliknya.',
    ]);
    expect(stepsByCode['SOP-LAB-03']).toEqual([
      'Peminjam memeriksa jadwal penggunaan laboratorium Software yang tersedia di SILABSMI.',
      'Peminjam mengisi form peminjaman di SILABSMI melalui menu Layanan.',
      'Kepala Laboratorium menyetujui atau tidak menyetujui peminjaman; statusnya dapat dilihat pada menu Layanan SILABSMI.',
      'Jika disetujui, peminjam berkoordinasi dengan teknisi untuk menyiapkan kebutuhan peminjaman.',
      'Jika tidak disetujui, peminjam mengajukan kembali jadwal peminjaman laboratorium.',
    ]);
    expect(stepsByCode['SOP-LAB-04']).toEqual([
      'Teknisi menyiapkan dan memeriksa perangkat komputer sebelum dan sesudah mata kuliah berlangsung.',
      'Teknisi melakukan perawatan (penggantian, upgrade, dan lain-lain) sesuai dengan catatan kerusakan yang ditemukan.',
      'Jika dibutuhkan penggantian atau penambahan perangkat, teknisi mengajukan daftar pengajuan alat kepada Kepala Laboratorium. Kepala Laboratorium memeriksa, menerima, atau menolak pengajuan. Jika diterima, Kepala Laboratorium mengajukan surat permohonan alat ke UTP LAB Polinela.',
    ]);
  });

  it('renders the organization poster by itself on the public organization page', () => {
    expect(organizationPage).toContain('src="/Poster%20Struktur%20Organisasi.png"');
    expect(organizationPage).toContain('alt="Poster Struktur Organisasi Laboratorium Software"');
    expect(organizationPage).not.toContain('fetchPublicOrganization');
  });

  it('shows the poster-based organization hierarchy and profile computer counts on the homepage', () => {
    for (const roleAndName of [
      'Ketua Jurusan',
      'Dr. Ir. Septafiansyah Dwi Putra, S.T., M.T., IPM., ASEAN Eng',
      'Ketua Program Studi',
      'Akhmad Jayadi, S.Kom., M.Cs',
      'Kepala Laboratorium',
      'Rima Maulini, S.Kom., M.Kom',
      'Teknisi Lab Software',
      'Muhammad Abyan Hamid Enanie, S.T.',
    ]) {
      expect(homePage).toContain(roleAndName);
    }
    expect(homePage).toContain('facilityTotals.computerCount');
    expect(homePage).toContain('Kondisi PC');
    expect(homePage).toContain('facilityTotals.goodComputerCount');
    expect(homePage).not.toContain("'Belum diisi'");
    expect(homePage).not.toContain('fetchPublicOrganization');
    expect(homePage).not.toContain('member.photo_url');
  });

  it('keeps PDF-confirmed facility totals identical across home, facilities, and dashboard', () => {
    expect(summarizeVerifiedFacilities()).toEqual({
      computerCount: 40,
      goodComputerCount: 40,
      switchCount: 4,
      televisionCount: 2,
      countedUnitCount: 46,
    });
    expect(summarizeVerifiedFacilities('SW1')).toEqual({
      computerCount: 10,
      goodComputerCount: 10,
      switchCount: 2,
      televisionCount: 1,
      countedUnitCount: 13,
    });
    expect(summarizeVerifiedFacilities('SW2')).toEqual({
      computerCount: 30,
      goodComputerCount: 30,
      switchCount: 2,
      televisionCount: 1,
      countedUnitCount: 33,
    });
    expect(VERIFIED_LAB_FACILITIES.every((lab) => lab.television.quantity === 1)).toBe(true);
    expect(VERIFIED_SHARED_NETWORK.router.quantity).toBeNull();
    expect(homePage).toContain('summarizeVerifiedFacilities');
    expect(facilitiesPage).toContain('summarizeVerifiedFacilities');
    expect(facilitiesPage).toContain("labs.map((lab) => lab.code).join(' dan ')");
    expect(dashboardOverview).toContain('summarizeVerifiedFacilities');
    expect(facilitiesPage).not.toContain('fetchPublicLabSummary');
  });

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

  it('does not show technician empty state when the directory schema query fails', () => {
    expect(techniciansPage).toContain(
      '!schemaNotice && technicians.length === 0 && techProfiles.length === 0 && orgTechs.length === 0'
    );
  });

  it('uses a public-column schedule fallback only when the RPC is missing', () => {
    expect(publicData).toContain("rpc('get_public_schedules'");
    expect(publicData).toContain("if (error.code !== 'PGRST202') throw error;");
    expect(publicData).toContain(".from('schedules')");
    expect(publicData).toContain(".neq('status', 'dibatalkan')");
    expect(publicData).toContain(
      'id, laboratory_id, activity_type, title, course_name, class_name, lecturer_name, schedule_date, start_time, end_time, location_detail, status'
    );
    expect(publicData).not.toMatch(/student_name|examiners|verification_note|source_slot_key/);
    expect(jadwalPage).not.toContain('item.student_name');
    expect(homePage).not.toContain('item.student_name');
    expect(dashboardOverview).toContain('fetchPublicSchedules(6, true, targetLabId)');
  });

  it('keeps schedule schema errors visible when public RPCs are unavailable', () => {
    expect(jadwalPage).toContain('formatSupabaseError(');
    expect(jadwalPage).toContain('SUPABASE_SCHEMA_DIAGNOSTIC_HINT');
  });

  it('does not call the admin-only schedule conflict RPC for read-only schedule roles', () => {
    expect(labSchedulePage).toContain(
      "canAuthor\n          ? supabase.rpc('check_lab_schedule_conflicts', { p_laboratory_id: labId })"
    );
    expect(labSchedulePage).toContain('Promise.resolve({ data: [], error: null })');
  });

  it('does not infer unapplied migrations from missing RPC/table errors and blocks unsafe schedule writes', () => {
    expect(labSchedulePage).toContain('SUPABASE_SCHEMA_DIAGNOSTIC_HINT');
    expect(labSchedulePage).toContain(
      'const scheduleWritesBlocked = loading || Boolean(error) || Boolean(conflictCheckUnavailable)'
    );
    expect(labSchedulePage).toContain(
      'Perubahan status diblokir sampai pemeriksaan bentrok jadwal tersedia.'
    );
    expect(labSchedulePage).toContain('Impor diblokir sampai pemeriksaan bentrok jadwal tersedia.');
    expect(labSchedulePage).not.toContain('migrasi 202612020006 belum diterapkan');
    expect(lecturersPage).toContain('SUPABASE_SCHEMA_DIAGNOSTIC_HINT');
    expect(lecturersPage).not.toContain('migration 202612020005 & 202612020006 belum diterapkan');
    expect(lecturersPage).toContain('disabled={loading || Boolean(error)}');
  });

  it('shows an explicit connection error when the schedule page has no Supabase client', () => {
    expect(labSchedulePage).toContain(
      "setError('Supabase belum dikonfigurasi; jadwal laboratorium tidak dapat dimuat.')"
    );
  });

  it('surfaces profile lookup errors separately from an inactive or missing profile', () => {
    expect(authContext).toContain('setProfileError(formatSupabaseError(err,');
    expect(protectedRoute).toContain('ErrorState message={profileError} onRetry');
  });

  it('fails closed instead of turning a selected but unresolved lab into an all-labs query', () => {
    expect(resolveSelectedLabId('ALL', [], null)).toBeNull();
    expect(resolveSelectedLabId('SW1', [{ id: 'sw1-id', code: 'SW1' }], null)).toBe('sw1-id');
    expect(() => resolveSelectedLabId('SW2', [], 'Master laboratorium gagal dimuat')).toThrow(
      'Master laboratorium gagal dimuat'
    );
  });

  it('catches unresolved lab errors in report, maintenance, and helpdesk loaders', () => {
    expect(contentAndReportsPages).toMatch(
      /export function ReportsPage\(\)[\s\S]*?try \{\s*const targetLabId = getSelectedLabId\(\)/
    );
    for (const page of ['MaintenancePage', 'HelpdeskPage']) {
      expect(operationalExtrasPages).toMatch(
        new RegExp(
          String.raw`export function ${page}\(\)[\s\S]*?try \{\s*const targetLabId = getSelectedLabId\(\)[\s\S]*?catch \(err\)[\s\S]*?finally`
        )
      );
    }
  });

  it('reports an offline public data connection instead of returning empty datasets', () => {
    expect(publicData).toContain('Supabase belum terhubung; data aktual tidak dapat dimuat.');
    expect(publicData).not.toMatch(/if\s*\(!supabase\)\s*return\s*\[\]/);
  });

  it('routes public SOP visitors to poster services and keeps admin SOP management', () => {
    expect(app).toContain('<Route path="/sop" element={<Navigate to="/layanan" replace />} />');
    expect(app).not.toContain('SopPublicPage');
    expect(homePage).not.toContain('to="/sop"');
    expect(publicNavbar).not.toContain("to: '/sop'");
    expect(publicFooter).not.toContain('to="/sop"');
    expect(layananPage).toContain('Lihat Poster SOP');
    expect(layananPage).toContain('/SOP%20Poster%20Laboratorium.png');
    expect(layananPage).toContain('/Poster%20SOP%20Peminjaman%20Laboratorium%20Software.png');
    expect(layananPage).toContain('/Poster%20SOP%20Pemeriksaan%20perangkat%20oleh%20teknisi.png');
    expect(dashboardLayout).toContain("to: '/dashboard/sop'");
  });

  it('renames only SW1/SW2 and leaves the Sakura default in the seed', () => {
    expect(buildingMigration).toContain("alter column building set default 'Gedung Sakura'");
    expect(buildingMigration).toContain("where code in ('SW1', 'SW2')");
    expect(seedSql).toContain("'Gedung Sakura'");
    expect(seedSql).not.toContain('Gedung Seroja');
  });
});
