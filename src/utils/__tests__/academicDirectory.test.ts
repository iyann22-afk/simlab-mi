import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import directoryMigrationSql from '../../../supabase/migrations/202612020005_academic_directory.sql?raw';
import type { AppRole } from '../../types/database';
import {
  DEFAULT_STUDY_PROGRAM,
  isValidStudentCohort,
  MAX_STUDENT_COHORT_YEAR,
  MIN_STUDENT_COHORT_YEAR,
  parseLecturerImportRows,
  parseLecturerSpreadsheet,
  parseStudentImportRows,
  parseStudentSpreadsheet,
} from '../academicDirectory';
import { hasPermission } from '../rbac';

describe('Academic Directory RBAC Permissions (all 8 roles)', () => {
  const allRoles: AppRole[] = [
    'super_admin',
    'admin_lab',
    'kepala_lab',
    'teknisi',
    'kaprodi',
    'kajur',
    'dosen',
    'mahasiswa',
  ];

  it('grants directory.view only to Super Admin and Admin Lab', () => {
    const allowed = new Set<AppRole>(['super_admin', 'admin_lab']);
    for (const role of allRoles) {
      expect(hasPermission(role, 'directory.view')).toBe(allowed.has(role));
    }
    expect(hasPermission(null, 'directory.view')).toBe(false);
  });

  it('restricts directory.write and directory.import to super_admin and admin_lab', () => {
    const writers = new Set<AppRole>(['super_admin', 'admin_lab']);
    for (const role of allRoles) {
      expect(hasPermission(role, 'directory.write')).toBe(writers.has(role));
      expect(hasPermission(role, 'directory.import')).toBe(writers.has(role));
    }
  });
});

describe('Student Directory Import, Cohort & Duplicate Validation', () => {
  it('accepts integer cohorts from 2000 through 2100 without a static year list', () => {
    expect(MIN_STUDENT_COHORT_YEAR).toBe(2000);
    expect(MAX_STUDENT_COHORT_YEAR).toBe(2100);
    expect(isValidStudentCohort(2000)).toBe(true);
    expect(isValidStudentCohort(2024)).toBe(true);
    expect(isValidStudentCohort(2027)).toBe(true);
    expect(isValidStudentCohort(2100)).toBe(true);
    expect(isValidStudentCohort(1999)).toBe(false);
    expect(isValidStudentCohort(2101)).toBe(false);
    expect(isValidStudentCohort(2027.5)).toBe(false);
  });

  it('validates required fields, cohorts, duplicates in file and existing DB NIMs', () => {
    const existingNims = new Set(['24753001']);
    const result = parseStudentImportRows(
      [
        {
          nim: '25753002',
          nama_lengkap: 'Uji Mahasiswa Satu',
          angkatan: '2025',
          kelas: 'MI 1A',
          status: 'Aktif',
        },
        {
          nim: '24753001',
          nama_lengkap: 'Uji Duplikat DB',
          angkatan: '2024',
          status: 'Lulus',
        },
        {
          nim: '25753002',
          nama_lengkap: 'Uji Duplikat File',
          angkatan: '2025',
        },
        {
          nim: '23753009',
          nama_lengkap: 'Uji Angkatan Salah',
          angkatan: '1999',
        },
        {
          nim: '',
          nama_lengkap: '',
          angkatan: '2026',
          status: 'StatusSalah',
        },
      ],
      existingNims
    );

    expect(result.missingHeaders).toEqual([]);
    expect(result.validCount).toBe(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.errorCount).toBe(3);
    expect(result.rows[0].study_program).toBe(DEFAULT_STUDY_PROGRAM);
    expect(result.rows[0].validationStatus).toBe('valid');
    expect(result.rows[1].validationStatus).toBe('duplicate');
    expect(result.rows[1].status).toBe('lulus');
    expect(result.rows[2].errors).toContain('NIM ganda di dalam file');
    expect(result.rows[3].errors[0]).toContain('2000–2100');
    expect(result.rows[4].errors.length).toBeGreaterThanOrEqual(3);
  });

  it('parses XLSX workbook buffer for students', () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        nim: '26753010',
        nama_lengkap: 'Uji XLSX Mahasiswa',
        angkatan: 2027,
        kelas: 'MI 1B',
        program_studi: DEFAULT_STUDY_PROGRAM,
        status: 'Aktif',
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mahasiswa');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseStudentSpreadsheet(buffer, new Set());
    expect(parsed.validCount).toBe(1);
    expect(parsed.rows[0].nim).toBe('26753010');
    expect(parsed.rows[0].cohort_year).toBe(2027);
  });
});

describe('Lecturer Directory Import & Identity Duplication', () => {
  it('validates required full_name, email format, and NIDN/NIP/email duplicates', () => {
    const existing = {
      nidns: new Set(['0011223344']),
      nips: new Set(['199001012020121001']),
      emails: new Set(['terdaftar@polinela.ac.id']),
    };

    const result = parseLecturerImportRows(
      [
        {
          nidn: '0099887766',
          nip: '199202022021121002',
          nama_lengkap: 'Uji Dosen Valid',
          jabatan: 'Dosen',
          email_institusi: 'valid.dosen@polinela.ac.id',
          status: 'Aktif',
        },
        {
          nidn: '0011223344',
          nip: '',
          nama_lengkap: 'Uji Dosen Duplikat DB',
          email_institusi: '',
          status: 'Nonaktif',
        },
        {
          nidn: '0099887766',
          nip: '199202022021121002',
          nama_lengkap: 'Uji Dosen Duplikat File',
          email_institusi: 'email-tidak-valid',
        },
        {
          nidn: '',
          nip: '',
          nama_lengkap: '',
        },
      ],
      existing
    );

    expect(result.missingHeaders).toEqual([]);
    expect(result.validCount).toBe(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.errorCount).toBe(2);
    expect(result.rows[0].validationStatus).toBe('valid');
    expect(result.rows[1].validationStatus).toBe('duplicate');
    expect(result.rows[1].duplicateReason).toContain('NIDN sudah terdaftar');
    expect(result.rows[2].errors).toContain('NIDN ganda di dalam file');
    expect(result.rows[2].errors).toContain('NIP ganda di dalam file');
    expect(result.rows[2].errors).toContain('Format email institusi tidak valid');
    expect(result.rows[3].errors).toContain('Nama lengkap wajib diisi');
  });

  it('parses CSV/XLSX workbook buffer for lecturers', () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        nidn: '',
        nip: '199505052022031001',
        nama_lengkap: 'Uji Dosen CSV',
        jabatan: 'Lektor',
        email_institusi: 'uji.csv@polinela.ac.id',
        status: 'Aktif',
      },
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Dosen');
    const buffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseLecturerSpreadsheet(buffer, {
      nidns: new Set(),
      nips: new Set(),
      emails: new Set(),
    });
    expect(parsed.validCount).toBe(1);
    expect(parsed.rows[0].nip).toBe('199505052022031001');
  });
});

describe('SQL Migration & RLS Hardening (202612020005_academic_directory)', () => {
  it('enables RLS, scopes student reads to admins or a linked student, and locks writes to admins', () => {
    expect(directoryMigrationSql).toContain('alter table public.students enable row level security;');
    expect(directoryMigrationSql).toContain('alter table public.lecturers enable row level security;');
    expect(directoryMigrationSql).not.toMatch(/to\s+anon/i);
    const readPolicyStart = directoryMigrationSql.indexOf('create policy "students_read"');
    const writePolicyStart = directoryMigrationSql.indexOf('drop policy if exists "students_write"', readPolicyStart);
    const studentsReadPolicy = directoryMigrationSql.slice(readPolicyStart, writePolicyStart);
    expect(studentsReadPolicy).toContain("public.has_any_role('super_admin', 'admin_lab')");
    expect(studentsReadPolicy).toContain('user_id = auth.uid()');
    expect(studentsReadPolicy).toContain("public.has_any_role('mahasiswa')");
    for (const disallowedRole of ['dosen', 'teknisi', 'kepala_lab', 'kaprodi', 'kajur']) {
      expect(studentsReadPolicy).not.toContain(`'${disallowedRole}'`);
    }
    expect(directoryMigrationSql).toContain("public.has_any_role('super_admin', 'admin_lab')");
    expect(directoryMigrationSql).toContain('create policy "students_write"');
    expect(directoryMigrationSql).toContain('for all to authenticated');
    const lecturerReadStart = directoryMigrationSql.indexOf('create policy "lecturers_read"');
    const lecturerWriteStart = directoryMigrationSql.indexOf('drop policy if exists "lecturers_write"', lecturerReadStart);
    const lecturersReadPolicy = directoryMigrationSql.slice(lecturerReadStart, lecturerWriteStart);
    expect(lecturersReadPolicy).toContain("public.has_any_role('super_admin', 'admin_lab')");
    expect(lecturersReadPolicy).toContain('user_id = auth.uid()');
    expect(lecturersReadPolicy).toContain("public.has_any_role('dosen')");
    for (const disallowedRole of ['kepala_lab', 'kaprodi', 'kajur', 'teknisi']) {
      expect(lecturersReadPolicy).not.toContain(`'${disallowedRole}'`);
    }
    expect(directoryMigrationSql).toContain('on delete set null');
    expect(directoryMigrationSql).toContain('constraint chk_students_cohort_year check (cohort_year between 2000 and 2100)');
    expect(directoryMigrationSql).toContain('Angkatan harus berupa bilangan bulat 2000-2100');
    expect(directoryMigrationSql).toContain('revoke all on function public.import_students_batch');
    expect(directoryMigrationSql).toContain('revoke all on function public.import_lecturers_batch');
    expect(directoryMigrationSql).toContain("'students', 'lecturers'");
  });
});
