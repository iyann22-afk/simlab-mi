import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import migration0006Sql from '../../../supabase/migrations/202612020006_silabmi_directory_schedules_loans.sql?raw';
import indexHtml from '../../../index.html?raw';
import loginPageSource from '../../pages/auth/LoginPage.tsx?raw';
import publicNavbarSource from '../../components/layout/PublicNavbar.tsx?raw';
import publicFooterSource from '../../components/layout/PublicFooter.tsx?raw';
import dashboardLayoutSource from '../../components/layout/DashboardLayout.tsx?raw';
import {
  formatSupabaseError,
  isMissingSchemaObjectError,
} from '../format';
import {
  parseScheduleSpreadsheet,
  resolveAllowedLabCode,
} from '../scheduleImport';

describe('SILABMI Lab Scope Filter (Only SW1 & SW2)', () => {
  it('accepts Lab SW 1 / SW1 and Lab SW 2 / SW2 variants', () => {
    expect(resolveAllowedLabCode('SW1')).toBe('SW1');
    expect(resolveAllowedLabCode('SW 1')).toBe('SW1');
    expect(resolveAllowedLabCode('Lab SW 1')).toBe('SW1');
    expect(resolveAllowedLabCode('Lab SW1')).toBe('SW1');
    expect(resolveAllowedLabCode('Software 1')).toBe('SW1');
    expect(resolveAllowedLabCode('Lab Software 1')).toBe('SW1');
    expect(resolveAllowedLabCode('Laboratorium Software 1')).toBe('SW1');

    expect(resolveAllowedLabCode('SW2')).toBe('SW2');
    expect(resolveAllowedLabCode('SW 2')).toBe('SW2');
    expect(resolveAllowedLabCode('Lab SW 2')).toBe('SW2');
    expect(resolveAllowedLabCode('Lab SW2')).toBe('SW2');
    expect(resolveAllowedLabCode('Software 2')).toBe('SW2');
    expect(resolveAllowedLabCode('Lab Software 2')).toBe('SW2');
    expect(resolveAllowedLabCode('Laboratorium Software 2')).toBe('SW2');
  });

  it('rejects all external classrooms, generic Sakura, SFS, GSG, CB1, and Daring', () => {
    const externalLocations = [
      'Daring',
      'SFS 2.4',
      'Lab SFS 3.1',
      'Lab SFS 3.2',
      'Lab SFS 3.3',
      'Lab SFS 3.6',
      'GSG',
      'CB1',
      'Gd. Sakura',
      'Ruang Kelas 201',
      '',
    ];

    for (const loc of externalLocations) {
      expect(resolveAllowedLabCode(loc)).toBeNull();
    }
  });
});

describe('SILABMI Schedule Spreadsheet Parser & Deduplication', () => {
  it('filters out external locations and deduplicates combined sessions across classes', () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        ruangan: 'Lab SW 1',
        hari: 'Senin',
        jam_mulai: '07:30',
        jam_selesai: '11:30',
        mata_kuliah: 'Pemrograman Web Lanjut',
        kelas: '3A',
        semester: 3,
        angkatan: 2025,
        jenis: 'P',
        tim_dosen: 'DKW/RR',
        dosen_hadir: 'RR',
        gabungan: 'Ya',
      },
      {
        ruangan: 'SW1',
        hari: 'Senin',
        jam_mulai: '07:30',
        jam_selesai: '11:30',
        mata_kuliah: 'Pemrograman Web Lanjut',
        kelas: '3B',
        semester: 3,
        angkatan: 2025,
        jenis: 'P',
        tim_dosen: 'DKW/RR',
        dosen_hadir: 'RR',
        gabungan: 'Ya',
      },
      {
        ruangan: 'Lab SW 2',
        hari: 'Selasa',
        jam_mulai: '13:00',
        jam_selesai: '17:00',
        mata_kuliah: 'Struktur Data',
        kelas: '3A',
        semester: 3,
        angkatan: 2025,
        jenis: 'P',
        tim_dosen: 'RM',
        dosen_hadir: '',
      },
      {
        ruangan: 'SFS 2.4',
        hari: 'Rabu',
        jam_mulai: '09:30',
        jam_selesai: '11:30',
        mata_kuliah: 'Matematika Diskrit',
        kelas: '1A',
        semester: 1,
      },
      {
        ruangan: 'Gd. Sakura',
        hari: 'Kamis',
        jam_mulai: '07:30',
        jam_selesai: '09:30',
        mata_kuliah: 'Pendidikan Pancasila',
        kelas: '1A',
        semester: 1,
      },
    ]);

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Jadwal');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const summary = parseScheduleSpreadsheet(buffer, 'uji-jadwal.xlsx');
    expect(summary.accepted).toHaveLength(2);
    expect(summary.deduplicatedCount).toBe(1);
    expect(summary.excluded).toHaveLength(2);
    expect(summary.excludedByLocation['SFS 2.4']).toBe(1);
    expect(summary.excludedByLocation['Gd. Sakura']).toBe(1);

    const combined = summary.accepted[0];
    expect(combined.lab_code).toBe('SW1');
    expect(combined.participant_classes).toEqual(['3A', '3B']);
    expect(combined.is_combined).toBe(true);

    const unverified = summary.accepted[1];
    expect(unverified.lab_code).toBe('SW2');
    expect(unverified.needs_verification).toBe(true);
    expect(unverified.assigned_lecturer_codes).toEqual(['RM']);
  });

  it('parses the supplied timetable layout without inventing lecturer or cohort data', () => {
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Jadwal Pemakaian Lab SW 1 dan Lab SW 2 — Ganjil TA 2026/2027'],
      ['Program Studi Manajemen Informatika'],
      [],
      ['Hari', 'Lab', 'Jam', 'Kelas', 'Matakuliah'],
      ['Senin', 'SW 1', '07.30–11.30', '3C', 'Contoh Mata Kuliah'],
      ['Selasa', 'SW 2', '13.00–16.00', '2A', 'Contoh Mata Kuliah Lain'],
    ]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Jadwal');
    const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const summary = parseScheduleSpreadsheet(buffer, 'jadwal-uji.xlsx');

    expect(summary.accepted).toHaveLength(2);
    expect(new Set(summary.accepted.map((row) => row.lab_code))).toEqual(new Set(['SW1', 'SW2']));
    expect(new Set(summary.accepted.map((row) => row.source_slot_key)).size).toBe(2);
    expect(summary.excluded).toHaveLength(0);
    expect(summary.accepted.every((row) => row.academic_year === '2026/2027')).toBe(true);
    expect(summary.accepted.every((row) => row.academic_semester === 'Ganjil')).toBe(true);
    expect(summary.accepted.every((row) => row.semester_number === null)).toBe(true);
    expect(summary.accepted.every((row) => row.cohort_year === null)).toBe(true);
    expect(summary.accepted.every((row) => row.session_format === null)).toBe(true);
    expect(summary.accepted.every((row) => row.assigned_lecturer_codes.length === 0)).toBe(true);
    expect(summary.accepted.every((row) => row.needs_verification)).toBe(true);
    expect(summary.accepted[0].start_time).toBe('07:30');
    expect(summary.accepted[0].end_time).toBe('11:30');
  });
});

describe('SQL Migration 202612020006 SILABSMI Integrity & RLS', () => {
  it('seeds lecturers accurately without public access to technician records', () => {
    expect(migration0006Sql).toContain('Sistem Infomasi, Machine Learning, Decision Support System');
    expect(migration0006Sql).toContain('197311242005011001');
    expect(migration0006Sql).toContain("'Muhammad Abyan Hamid Enanie'");
    expect(migration0006Sql).toContain("'S.T.'");
    expect(migration0006Sql).toContain('grant select, insert, update, delete on table public.technicians to authenticated;');
    expect(migration0006Sql).toContain('alter table public.technicians enable row level security;');
    const technicianReadStart = migration0006Sql.indexOf('create policy "technicians_read"');
    const technicianWriteStart = migration0006Sql.indexOf('drop policy if exists "technicians_write"', technicianReadStart);
    const technicianReadPolicy = migration0006Sql.slice(technicianReadStart, technicianWriteStart);
    expect(technicianReadPolicy).toContain("public.has_any_role('super_admin', 'admin_lab')");
    expect(technicianReadPolicy).toContain('user_id = auth.uid()');
    expect(technicianReadPolicy).toContain("public.has_any_role('teknisi')");
    for (const disallowedRole of ['kepala_lab', 'kaprodi', 'kajur', 'dosen']) {
      expect(technicianReadPolicy).not.toContain(`'${disallowedRole}'`);
    }
    expect(migration0006Sql).not.toMatch(
      /grant\s+(?:select|all)\s+on\s+(?:table\s+)?public\.technicians\s+to\s+(?:public|anon)/i
    );
  });

  it('hardens workflow RPCs and loan-forms while leaving schedule rows to verified imports', () => {
    expect(migration0006Sql).toContain('revoke all on function public.check_lab_schedule_conflicts');
    expect(migration0006Sql).toContain('revoke all on function public.transition_lab_schedule_workflow');
    expect(migration0006Sql).toContain('revoke all on function public.import_lab_schedules_batch');
    expect(migration0006Sql).toContain('revoke all on function public.create_loan_request');
    expect(migration0006Sql).toContain("'loan-forms'");
    expect(migration0006Sql).toContain("'SOP-SMK3-016-2026'");
    expect(migration0006Sql).toContain("status = 'diterbitkan'");

    expect(migration0006Sql).toContain('Jadwal tidak di-seed; sumber lokal perlu diverifikasi pemilik sebelum impor operasional.');
    expect(migration0006Sql).toContain('create or replace function public.import_lab_schedules_batch');
    expect(migration0006Sql).not.toContain('Seed idempoten 28 sesi');
    expect(migration0006Sql).not.toContain('jadwal.html (Draf Semester Ganjil 2026/2027)');
    expect(migration0006Sql).not.toMatch(/2026-2027-GANJIL-(?:SW1|SW2)-/);
  });
});

describe('Supabase Error Formatting & Schema Compatibility Helpers', () => {
  it('detects missing schema objects (PGRST205/PGRST202/42703) and preserves PostgREST message', () => {
    const postgrestErr = {
      code: 'PGRST205',
      message: "Could not find the table 'public.students' in the schema cache",
    };
    expect(isMissingSchemaObjectError(postgrestErr)).toBe(true);
    const formatted = formatSupabaseError(
      postgrestErr,
      'Fallback error',
      'Terapkan migration 202612020005.'
    );
    expect(formatted).toContain('[PGRST205]');
    expect(formatted).toContain('public.students');
    expect(formatted).toContain('202612020005');
  });
});

describe('SILABSMI Active Branding Migration', () => {
  it('uses SILABSMI and Sistem Informasi Laboratorium Software Prodi MI without SIMLAB MI or SILABMI', () => {
    for (const content of [
      indexHtml,
      loginPageSource,
      publicNavbarSource,
      publicFooterSource,
      dashboardLayoutSource,
    ]) {
      expect(content).toContain('SILABSMI');
      expect(content).not.toMatch(/SIMLAB\s*MI/);
      expect(content).not.toContain('SILABMI');
    }
    expect(indexHtml).toContain('Sistem Informasi Laboratorium Software Prodi MI');
    expect(publicFooterSource).toContain('Sistem Informasi Laboratorium Software Prodi MI');
  });
});
