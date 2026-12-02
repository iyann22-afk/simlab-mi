import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import directoryMigrationSql from '../../../supabase/migrations/202612020005_academic_directory.sql?raw';
import type { AppRole } from '../../types/database';
import {
  DEFAULT_STUDY_PROGRAM,
  isValidStudentCohort,
  parseLecturerImportRows,
  parseLecturerSpreadsheet,
  parseStudentImportRows,
  parseStudentSpreadsheet,
  STUDENT_COHORTS,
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
  it('supports only cohorts 2024, 2025, 2026 by default', () => {
    expect([...STUDENT_COHORTS]).toEqual([2024, 2025, 2026]);
    expect(isValidStudentCohort(2024)).toBe(true);
    expect(isValidStudentCohort(2025)).toBe(true);
    expect(isValidStudentCohort(2026)).toBe(true);
    expect(isValidStudentCohort(2023)).toBe(false);
    expect(isValidStudentCohort(2027)).toBe(false);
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
          angkatan: '2023',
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
    expect(result.rows[3].errors[0]).toContain('2024, 2025, 2026');
    expect(result.rows[4].errors.length).toBeGreaterThanOrEqual(3);
  });

  it('parses XLSX workbook buffer for students', () => {
    const ws = XLSX.utils.json_to_sheet([
      {
        nim: '26753010',
        nama_lengkap: 'Uji XLSX Mahasiswa',
        angkatan: 2026,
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
    expect(parsed.rows[0].cohort_year).toBe(2026);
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
    expect(directoryMigrationSql).toContain('on delete set null');
    expect(directoryMigrationSql).toContain('constraint chk_students_cohort_year check (cohort_year in (2024, 2025, 2026))');
    expect(directoryMigrationSql).toContain('revoke all on function public.import_students_batch');
    expect(directoryMigrationSql).toContain('revoke all on function public.import_lecturers_batch');
    expect(directoryMigrationSql).toContain("'students', 'lecturers'");
  });
});
