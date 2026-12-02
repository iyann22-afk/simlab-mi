import * as XLSX from 'xlsx';
import type { InventoryCondition } from '../types/database';

export const IMPORT_TEMPLATE_HEADERS = [
  'kode_inventaris',
  'nama_barang',
  'kategori',
  'ruangan',
  'merek',
  'model',
  'nomor_seri',
  'spesifikasi',
  'jumlah',
  'satuan',
  'kondisi',
  'tanggal_pengadaan',
  'sumber_pengadaan',
  'lokasi_detail',
  'keterangan',
] as const;

export const VALID_CATEGORIES = [
  'Komputer',
  'Monitor',
  'Periferal',
  'Jaringan',
  'Hardware',
  'Elektronika',
  'IoT',
  'Alat Laboratorium',
  'Furnitur',
  'Software',
  'Lainnya',
] as const;

export const CONDITION_MAP: Record<string, InventoryCondition> = {
  baik: 'baik',
  'rusak ringan': 'rusak_ringan',
  rusak_ringan: 'rusak_ringan',
  'rusak berat': 'rusak_berat',
  rusak_berat: 'rusak_berat',
  'dalam perbaikan': 'dalam_perbaikan',
  dalam_perbaikan: 'dalam_perbaikan',
  'tidak tersedia': 'tidak_tersedia',
  tidak_tersedia: 'tidak_tersedia',
};

export interface ParsedImportRow {
  rowNumber: number;
  kode_inventaris: string;
  nama_barang: string;
  kategori: string;
  ruangan: 'SW1' | 'SW2' | '';
  merek: string;
  model: string;
  nomor_seri: string;
  spesifikasi: string;
  jumlah: number;
  satuan: string;
  kondisi: InventoryCondition;
  tanggal_pengadaan: string | null;
  sumber_pengadaan: string;
  lokasi_detail: string;
  keterangan: string;
  status: 'valid' | 'error' | 'duplicate';
  errors: string[];
  isExistingInDb: boolean;
  selected: boolean;
}

export interface ImportParseResult {
  missingHeaders: string[];
  rows: ParsedImportRow[];
  validCount: number;
  errorCount: number;
  duplicateCount: number;
}

function normalizeHeader(h: string): string {
  return h.trim().toLowerCase().replace(/\s+/g, '_');
}

export function normalizeRoomCode(raw: string): 'SW1' | 'SW2' | '' {
  const v = raw.trim().toUpperCase();
  if (v === 'SW1' || v === 'LAB SOFTWARE 1' || v === 'LABORATORIUM SOFTWARE 1' || v === 'SOFTWARE 1') {
    return 'SW1';
  }
  if (v === 'SW2' || v === 'LAB SOFTWARE 2' || v === 'LABORATORIUM SOFTWARE 2' || v === 'SOFTWARE 2') {
    return 'SW2';
  }
  return '';
}

function normalizeDate(raw: unknown): { value: string | null; valid: boolean } {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { value: null, valid: true };
  }
  if (typeof raw === 'number') {
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (!parsed) return { value: null, valid: false };
    const yyyy = String(parsed.y).padStart(4, '0');
    const mm = String(parsed.m).padStart(2, '0');
    const dd = String(parsed.d).padStart(2, '0');
    return { value: `${yyyy}-${mm}-${dd}`, valid: true };
  }
  const str = String(raw).trim();
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
  if (!isoMatch) return { value: null, valid: false };
  const date = new Date(`${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== str) {
    return { value: null, valid: false };
  }
  return { value: str, valid: true };
}

export function parseInventoryRows(
  rawObjects: Record<string, unknown>[],
  existingCodes: Set<string>,
  validCategories: string[] = [...VALID_CATEGORIES]
): ImportParseResult {
  if (rawObjects.length === 0) {
    return {
      missingHeaders: [...IMPORT_TEMPLATE_HEADERS],
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }

  const normalizedCategoryMap = new Map(
    validCategories.map((cat) => [cat.trim().toLowerCase(), cat])
  );

  const firstKeys = new Set(Object.keys(rawObjects[0]).map(normalizeHeader));
  const requiredHeaders = ['kode_inventaris', 'nama_barang', 'kategori', 'ruangan', 'jumlah', 'kondisi'];
  const missingHeaders = requiredHeaders.filter((h) => !firstKeys.has(h));

  if (missingHeaders.length > 0) {
    return {
      missingHeaders,
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }

  const seenInFile = new Set<string>();
  const rows: ParsedImportRow[] = rawObjects.map((raw, index) => {
    const normalized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) {
      normalized[normalizeHeader(k)] = v;
    }

    const errors: string[] = [];
    const kode = String(normalized.kode_inventaris ?? '').trim().toUpperCase();
    const nama = String(normalized.nama_barang ?? '').trim();
    const katRaw = String(normalized.kategori ?? '').trim();
    const matchedCat = normalizedCategoryMap.get(katRaw.toLowerCase()) ?? '';
    const room = normalizeRoomCode(String(normalized.ruangan ?? ''));
    const jumlahRaw = normalized.jumlah;
    const jumlahNum =
      jumlahRaw === undefined || jumlahRaw === null || String(jumlahRaw).trim() === ''
        ? 1
        : Number(jumlahRaw);
    const kondisiRaw = String(normalized.kondisi ?? 'baik').trim().toLowerCase();
    const kondisiMapped = CONDITION_MAP[kondisiRaw];
    const dateParsed = normalizeDate(normalized.tanggal_pengadaan);

    if (!kode) errors.push('kode_inventaris wajib diisi');
    if (!nama) errors.push('nama_barang wajib diisi');
    if (!matchedCat) errors.push(`kategori "${katRaw || '-'}" tidak valid`);
    if (!room) errors.push('ruangan wajib Software 1 (SW1) atau Software 2 (SW2)');
    if (!Number.isInteger(jumlahNum) || jumlahNum < 0) errors.push('jumlah harus bilangan bulat >= 0');
    if (!kondisiMapped) errors.push(`kondisi "${String(normalized.kondisi ?? '-')}" tidak valid`);
    if (!dateParsed.valid) errors.push('tanggal_pengadaan harus berformat YYYY-MM-DD');

    const normalizedCodeKey = kode.toUpperCase();
    const isDuplicateInFile = Boolean(kode) && seenInFile.has(normalizedCodeKey);
    if (isDuplicateInFile) {
      errors.push('kode_inventaris ganda di dalam file');
    }
    if (kode) seenInFile.add(normalizedCodeKey);

    const isExistingInDb = Boolean(kode) && existingCodes.has(normalizedCodeKey);

    let status: ParsedImportRow['status'] = 'valid';
    if (errors.length > 0) {
      status = 'error';
    } else if (isExistingInDb) {
      status = 'duplicate';
    }

    return {
      rowNumber: index + 2,
      kode_inventaris: kode,
      nama_barang: nama,
      kategori: matchedCat || katRaw,
      ruangan: room,
      merek: String(normalized.merek ?? '').trim(),
      model: String(normalized.model ?? '').trim(),
      nomor_seri: String(normalized.nomor_seri ?? '').trim(),
      spesifikasi: String(normalized.spesifikasi ?? '').trim(),
      jumlah: Number.isFinite(jumlahNum) ? jumlahNum : 0,
      satuan: String(normalized.satuan ?? 'unit').trim() || 'unit',
      kondisi: kondisiMapped ?? 'baik',
      tanggal_pengadaan: dateParsed.value,
      sumber_pengadaan: String(normalized.sumber_pengadaan ?? '').trim(),
      lokasi_detail: String(normalized.lokasi_detail ?? '').trim(),
      keterangan: String(normalized.keterangan ?? '').trim(),
      status,
      errors,
      isExistingInDb,
      selected: status === 'valid',
    };
  });

  return {
    missingHeaders: [],
    rows,
    validCount: rows.filter((r) => r.status === 'valid').length,
    errorCount: rows.filter((r) => r.status === 'error').length,
    duplicateCount: rows.filter((r) => r.status === 'duplicate').length,
  };
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  existingCodes: Set<string>,
  validCategories?: string[]
): ImportParseResult {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) {
    return {
      missingHeaders: [...IMPORT_TEMPLATE_HEADERS],
      rows: [],
      validCount: 0,
      errorCount: 0,
      duplicateCount: 0,
    };
  }
  const sheet = workbook.Sheets[firstSheet];
  const rawObjects = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  return parseInventoryRows(rawObjects, existingCodes, validCategories);
}

export function downloadInventoryTemplate(format: 'xlsx' | 'csv' = 'xlsx'): void {
  const sampleRow = {
    kode_inventaris: 'SW1-PC-001',
    nama_barang: 'Contoh Workstation Praktikum',
    kategori: 'Komputer',
    ruangan: 'SW1',
    merek: 'Contoh Merek',
    model: 'Contoh Model',
    nomor_seri: 'SN-CONTOH-001',
    spesifikasi: 'CPU / RAM / Storage',
    jumlah: 1,
    satuan: 'unit',
    kondisi: 'Baik',
    tanggal_pengadaan: '2026-01-15',
    sumber_pengadaan: 'Hibah / Pengadaan Institusi',
    lokasi_detail: 'Meja A1',
    keterangan: 'Baris contoh — ganti dengan data aktual laboratorium',
  };

  const ws = XLSX.utils.json_to_sheet([sampleRow], {
    header: [...IMPORT_TEMPLATE_HEADERS],
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Inventaris');

  if (format === 'csv') {
    XLSX.writeFile(wb, 'template-inventaris-simlab-mi.csv', { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, 'template-inventaris-simlab-mi.xlsx');
  }
}

export function exportRowsToExcel<T extends Record<string, unknown>>(
  rows: T[],
  fileName: string,
  sheetName = 'Data'
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}
