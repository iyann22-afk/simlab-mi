import * as XLSX from 'xlsx';
import type { LecturerStatus, StudentStatus } from '../types/database';

/**
 * Daftar angkatan resmi yang didukung saat ini.
 * Untuk menambah angkatan baru di masa depan, tambahkan tahun pada array ini
 * dan perbarui constraint chk_students_cohort_year di database.
 */
export const STUDENT_COHORTS = [2024, 2025, 2026] as const;

export const DEFAULT_STUDY_PROGRAM = 'D3 Manajemen Informatika';

export const STUDENT_STATUS_LABELS: Record<StudentStatus, string> = {
  aktif: 'Aktif',
  nonaktif: 'Nonaktif',
  lulus: 'Lulus',
};

export const LECTURER_STATUS_LABELS: Record<LecturerStatus, string> = {
  aktif: 'Aktif',
  nonaktif: 'Nonaktif',
};

export const STUDENT_TEMPLATE_HEADERS = [
  'nim',
  'nama_lengkap',
  'angkatan',
  'kelas',
  'program_studi',
  'status',
] as const;

export const LECTURER_TEMPLATE_HEADERS = [
  'kode_dosen',
  'nip',
  'nidn',
  'nama_lengkap',
  'gelar_akademik',
  'pendidikan',
  'jabatan_akademik',
  'bidang_ilmu',
  'email_institusi',
  'status',
] as const;

export interface ParsedStudentImportRow {
  rowNumber: number;
  nim: string;
  full_name: string;
  cohort_year: number;
  class_name: string;
  study_program: string;
  status: StudentStatus;
  validationStatus: 'valid' | 'error' | 'duplicate';
  errors: string[];
  isExistingInDb: boolean;
  selected: boolean;
}

export interface StudentImportParseResult {
  missingHeaders: string[];
  rows: ParsedStudentImportRow[];
  validCount: number;
  errorCount: number;
  duplicateCount: number;
}

export interface ParsedLecturerImportRow {
  rowNumber: number;
  lecturer_code: string;
  nidn: string;
  nip: string;
  full_name: string;
  academic_title: string;
  education: string;
  position_title: string;
  scientific_field: string;
  institutional_email: string;
  status: LecturerStatus;
  validationStatus: 'valid' | 'error' | 'duplicate';
  errors: string[];
  duplicateReason: string;
  isExistingInDb: boolean;
  selected: boolean;
}

export interface LecturerImportParseResult {
  missingHeaders: string[];
  rows: ParsedLecturerImportRow[];
  validCount: number;
  errorCount: number;
  duplicateCount: number;
}

export interface ExistingLecturerIdentities {
  nidns: Set<string>;
  nips: Set<string>;
  emails: Set<string>;
  codes?: Set<string>;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/\s+/g, '_');
}

function normalizeRowKeys(raw: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[normalizeHeader(k)] = v;
  }
  return out;
}

function pickField(row: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    if (key in row && row[key] !== undefined && row[key] !== null) {
      const str = String(row[key]).trim();
      if (str !== '') return str;
    }
  }
  return '';
}

export function isValidStudentCohort(year: number): boolean {
  return (STUDENT_COHORTS as readonly number[]).includes(year);
}

export function isValidInstitutionalEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

function mapStudentStatus(raw: string): StudentStatus | null {
  const v = raw.trim().toLowerCase();
  if (!v || v === 'aktif') return 'aktif';
  if (v === 'nonaktif' || v === 'non-aktif' || v === 'tidak aktif') return 'nonaktif';
  if (v === 'lulus') return 'lulus';
  return null;
}

function mapLecturerStatus(raw: string): LecturerStatus | null {
  const v = raw.trim().toLowerCase();
  if (!v || v === 'aktif') return 'aktif';
  if (v === 'nonaktif' || v === 'non-aktif' || v === 'tidak aktif') return 'nonaktif';
  return null;
}

export function parseStudentImportRows(
  rawObjects: Record<string, unknown>[],
  existingNims: Set<string>
): StudentImportParseResult {
  if (rawObjects.length === 0) {
    return {
      missingHeaders: ['nim', 'nama_lengkap', 'angkatan'],
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }

  const firstKeys = new Set(Object.keys(rawObjects[0]).map(normalizeHeader));
  const missingHeaders: string[] = [];
  if (!firstKeys.has('nim')) missingHeaders.push('nim');
  if (!firstKeys.has('nama_lengkap') && !firstKeys.has('full_name')) {
    missingHeaders.push('nama_lengkap');
  }
  if (!firstKeys.has('angkatan') && !firstKeys.has('cohort_year')) {
    missingHeaders.push('angkatan');
  }

  if (missingHeaders.length > 0) {
    return {
      missingHeaders,
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }

  const normalizedExisting = new Set(Array.from(existingNims, (n) => n.trim().toLowerCase()));
  const seenNims = new Set<string>();

  const rows: ParsedStudentImportRow[] = rawObjects.map((raw, index) => {
    const normalized = normalizeRowKeys(raw);
    const errors: string[] = [];

    const nim = pickField(normalized, ['nim']);
    const fullName = pickField(normalized, ['nama_lengkap', 'full_name', 'nama']);
    const cohortRaw = pickField(normalized, ['angkatan', 'cohort_year']);
    const cohortNum = Number(cohortRaw);
    const className = pickField(normalized, ['kelas', 'class_name']);
    const studyProgram = pickField(normalized, ['program_studi', 'study_program', 'prodi']) || DEFAULT_STUDY_PROGRAM;
    const statusRaw = pickField(normalized, ['status']);
    const mappedStatus = mapStudentStatus(statusRaw);

    if (!nim) errors.push('NIM wajib diisi');
    if (!fullName) errors.push('Nama lengkap wajib diisi');
    if (!cohortRaw || !Number.isInteger(cohortNum) || !isValidStudentCohort(cohortNum)) {
      errors.push(`Angkatan wajib salah satu dari: ${STUDENT_COHORTS.join(', ')}`);
    }
    if (!mappedStatus) {
      errors.push(`Status "${statusRaw}" tidak valid (gunakan Aktif, Nonaktif, atau Lulus)`);
    }

    const nimKey = nim.toLowerCase();
    const isDuplicateInFile = Boolean(nim) && seenNims.has(nimKey);
    if (isDuplicateInFile) {
      errors.push('NIM ganda di dalam file');
    }
    if (nim) seenNims.add(nimKey);

    const isExistingInDb = Boolean(nim) && normalizedExisting.has(nimKey);

    let validationStatus: ParsedStudentImportRow['validationStatus'] = 'valid';
    if (errors.length > 0) {
      validationStatus = 'error';
    } else if (isExistingInDb) {
      validationStatus = 'duplicate';
    }

    return {
      rowNumber: index + 2,
      nim,
      full_name: fullName,
      cohort_year: Number.isInteger(cohortNum) ? cohortNum : 0,
      class_name: className,
      study_program: studyProgram,
      status: mappedStatus ?? 'aktif',
      validationStatus,
      errors,
      isExistingInDb,
      selected: validationStatus === 'valid',
    };
  });

  return {
    missingHeaders: [],
    rows,
    validCount: rows.filter((r) => r.validationStatus === 'valid').length,
    errorCount: rows.filter((r) => r.validationStatus === 'error').length,
    duplicateCount: rows.filter((r) => r.validationStatus === 'duplicate').length,
  };
}

export function parseLecturerImportRows(
  rawObjects: Record<string, unknown>[],
  existing: ExistingLecturerIdentities
): LecturerImportParseResult {
  if (rawObjects.length === 0) {
    return {
      missingHeaders: ['nama_lengkap'],
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }

  const firstKeys = new Set(Object.keys(rawObjects[0]).map(normalizeHeader));
  const missingHeaders: string[] = [];
  if (!firstKeys.has('nama_lengkap') && !firstKeys.has('full_name') && !firstKeys.has('nama')) {
    missingHeaders.push('nama_lengkap');
  }

  if (missingHeaders.length > 0) {
    return {
      missingHeaders,
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }

  const dbNidns = new Set(Array.from(existing.nidns, (v) => v.trim().toLowerCase()).filter(Boolean));
  const dbNips = new Set(Array.from(existing.nips, (v) => v.trim().toLowerCase()).filter(Boolean));
  const dbEmails = new Set(Array.from(existing.emails, (v) => v.trim().toLowerCase()).filter(Boolean));
  const dbCodes = new Set(Array.from(existing.codes ?? [], (v) => v.trim().toUpperCase()).filter(Boolean));

  const seenNidns = new Set<string>();
  const seenNips = new Set<string>();
  const seenEmails = new Set<string>();
  const seenCodes = new Set<string>();

  const rows: ParsedLecturerImportRow[] = rawObjects.map((raw, index) => {
    const normalized = normalizeRowKeys(raw);
    const errors: string[] = [];

    const lecturerCode = pickField(normalized, ['kode_dosen', 'lecturer_code', 'kode']).toUpperCase();
    const nidn = pickField(normalized, ['nidn']);
    const nip = pickField(normalized, ['nip']).replace(/\s+/g, '');
    const fullName = pickField(normalized, ['nama_lengkap', 'full_name', 'nama']);
    const academicTitle = pickField(normalized, ['gelar_akademik', 'academic_title', 'gelar']);
    const education = pickField(normalized, ['pendidikan', 'education', 'pendidikan_terakhir']);
    const positionTitle = pickField(normalized, ['jabatan_akademik', 'jabatan', 'position_title']);
    const scientificField = pickField(normalized, ['bidang_ilmu', 'scientific_field']);
    const institutionalEmail = pickField(normalized, ['email_institusi', 'institutional_email', 'email']).toLowerCase();
    const statusRaw = pickField(normalized, ['status']);
    const mappedStatus = mapLecturerStatus(statusRaw);

    if (!fullName) errors.push('Nama lengkap wajib diisi');
    if (institutionalEmail && !isValidInstitutionalEmail(institutionalEmail)) {
      errors.push('Format email institusi tidak valid');
    }
    if (!mappedStatus) {
      errors.push(`Status "${statusRaw}" tidak valid (gunakan Aktif atau Nonaktif)`);
    }

    const nidnKey = nidn.toLowerCase();
    const nipKey = nip.toLowerCase();
    const emailKey = institutionalEmail.toLowerCase();

    if (nidnKey && seenNidns.has(nidnKey)) errors.push('NIDN ganda di dalam file');
    if (nipKey && seenNips.has(nipKey)) errors.push('NIP ganda di dalam file');
    if (emailKey && seenEmails.has(emailKey)) errors.push('Email institusi ganda di dalam file');
    if (lecturerCode && seenCodes.has(lecturerCode)) errors.push('Kode dosen ganda di dalam file');

    if (nidnKey) seenNidns.add(nidnKey);
    if (nipKey) seenNips.add(nipKey);
    if (emailKey) seenEmails.add(emailKey);
    if (lecturerCode) seenCodes.add(lecturerCode);

    const dupReasons: string[] = [];
    if (nidnKey && dbNidns.has(nidnKey)) dupReasons.push('NIDN sudah terdaftar');
    if (nipKey && dbNips.has(nipKey)) dupReasons.push('NIP sudah terdaftar');
    if (lecturerCode && dbCodes.has(lecturerCode)) dupReasons.push('Kode dosen sudah terdaftar');
    if (emailKey && dbEmails.has(emailKey)) dupReasons.push('Email sudah terdaftar');
    const isExistingInDb = dupReasons.length > 0;

    let validationStatus: ParsedLecturerImportRow['validationStatus'] = 'valid';
    if (errors.length > 0) {
      validationStatus = 'error';
    } else if (isExistingInDb) {
      validationStatus = 'duplicate';
    }

    return {
      rowNumber: index + 2,
      lecturer_code: lecturerCode,
      nidn,
      nip,
      full_name: fullName,
      academic_title: academicTitle,
      education,
      position_title: positionTitle,
      scientific_field: scientificField,
      institutional_email: institutionalEmail,
      status: mappedStatus ?? 'aktif',
      validationStatus,
      errors,
      duplicateReason: dupReasons.join(', '),
      isExistingInDb,
      selected: validationStatus === 'valid',
    };
  });

  return {
    missingHeaders: [],
    rows,
    validCount: rows.filter((r) => r.validationStatus === 'valid').length,
    errorCount: rows.filter((r) => r.validationStatus === 'error').length,
    duplicateCount: rows.filter((r) => r.validationStatus === 'duplicate').length,
  };
}

function readFirstSheetRows(buffer: ArrayBuffer): Record<string, unknown>[] | null {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return null;
  const sheet = workbook.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
}

export function parseStudentSpreadsheet(
  buffer: ArrayBuffer,
  existingNims: Set<string>
): StudentImportParseResult {
  const raw = readFirstSheetRows(buffer);
  return parseStudentImportRows(raw ?? [], existingNims);
}

export function parseLecturerSpreadsheet(
  buffer: ArrayBuffer,
  existing: ExistingLecturerIdentities
): LecturerImportParseResult {
  const raw = readFirstSheetRows(buffer);
  return parseLecturerImportRows(raw ?? [], existing);
}

export function downloadStudentTemplate(format: 'xlsx' | 'csv' = 'xlsx'): void {
  const sampleRow = {
    nim: 'CONTOH-24753001',
    nama_lengkap: 'Contoh Nama Mahasiswa (Ganti dengan data aktual)',
    angkatan: 2024,
    kelas: 'MI 1A',
    program_studi: DEFAULT_STUDY_PROGRAM,
    status: 'Aktif',
  };
  const ws = XLSX.utils.json_to_sheet([sampleRow], {
    header: [...STUDENT_TEMPLATE_HEADERS],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Mahasiswa');
  if (format === 'csv') {
    XLSX.writeFile(wb, 'template-mahasiswa-silabsmi.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'template-mahasiswa-silabsmi.xlsx');
  }
}

export function downloadLecturerTemplate(format: 'xlsx' | 'csv' = 'xlsx'): void {
  const sampleRow = {
    kode_dosen: 'CONTOH',
    nip: 'CONTOH-NIP',
    nidn: 'CONTOH-NIDN',
    nama_lengkap: 'Contoh Nama Dosen (Ganti dengan data aktual)',
    gelar_akademik: 'S.Kom., M.Kom.',
    pendidikan: 'S2',
    jabatan_akademik: 'Lektor',
    bidang_ilmu: 'Sistem Informasi',
    email_institusi: 'contoh.dosen@polinela.ac.id',
    status: 'Aktif',
  };
  const ws = XLSX.utils.json_to_sheet([sampleRow], {
    header: [...LECTURER_TEMPLATE_HEADERS],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Dosen');
  if (format === 'csv') {
    XLSX.writeFile(wb, 'template-dosen-silabsmi.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'template-dosen-silabsmi.xlsx');
  }
}

export function exportDirectoryRows<T extends Record<string, unknown>>(
  rows: T[],
  baseFileName: string,
  sheetName: string,
  format: 'xlsx' | 'csv'
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  const cleanName = baseFileName.replace(/\.(xlsx|csv)$/i, '');
  if (format === 'csv') {
    XLSX.writeFile(wb, `${cleanName}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${cleanName}.xlsx`);
  }
}
