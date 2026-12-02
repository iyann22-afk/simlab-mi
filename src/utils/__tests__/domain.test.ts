import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import {
  IMPORT_TEMPLATE_HEADERS,
  parseInventoryRows,
  parseSpreadsheetBuffer,
} from '../importParser';
import { findScheduleConflicts, isValidTimeRange } from '../scheduleConflict';
import {
  canPerformSopAction,
  canPermanentlyDeleteSop,
  isSopPubliclyVisible,
} from '../sopWorkflow';
import { isLoanOverdue, validateLoanRequest } from '../loanValidation';

describe('importParser', () => {
  it('validates headers and parses valid, duplicate, and invalid rows', () => {
    const existing = new Set(['SW1-PC-001']);
    const result = parseInventoryRows(
      [
        {
          kode_inventaris: 'SW1-PC-002',
          nama_barang: 'PC Workstation 2',
          kategori: 'Komputer',
          ruangan: 'Software 1',
          jumlah: 1,
          kondisi: 'Baik',
          tanggal_pengadaan: '2026-02-10',
        },
        {
          kode_inventaris: 'SW1-PC-001',
          nama_barang: 'PC Workstation 1',
          kategori: 'Komputer',
          ruangan: 'SW1',
          jumlah: 1,
          kondisi: 'Baik',
        },
        {
          kode_inventaris: 'SW2-RTR-001',
          nama_barang: '',
          kategori: 'KategoriSalah',
          ruangan: 'Lab 9',
          jumlah: -2,
          kondisi: 'Baik',
          tanggal_pengadaan: '10/02/2026',
        },
        {
          kode_inventaris: 'SW1-PC-002',
          nama_barang: 'Duplicate in same file',
          kategori: 'Komputer',
          ruangan: 'SW1',
          jumlah: 1,
          kondisi: 'Baik',
        },
      ],
      existing
    );

    expect(result.missingHeaders).toEqual([]);
    expect(result.validCount).toBe(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.errorCount).toBe(2);
    expect(result.rows[0].ruangan).toBe('SW1');
    expect(result.rows[1].status).toBe('duplicate');
    expect(result.rows[2].errors.length).toBeGreaterThanOrEqual(4);
    expect(result.rows[3].errors).toContain('kode_inventaris ganda di dalam file');
  });

  it('parses an actual XLSX workbook buffer via SheetJS', () => {
    const row = Object.fromEntries(IMPORT_TEMPLATE_HEADERS.map((h) => [h, '']));
    row.kode_inventaris = 'SW2-IOT-001';
    row.nama_barang = 'ESP32 DevKit';
    row.kategori = 'IoT';
    row.ruangan = 'SW2';
    row.jumlah = '5';
    row.kondisi = 'Baik';
    row.tanggal_pengadaan = '2026-03-01';

    const ws = XLSX.utils.json_to_sheet([row]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const parsed = parseSpreadsheetBuffer(out, new Set());
    expect(parsed.validCount).toBe(1);
    expect(parsed.rows[0].kode_inventaris).toBe('SW2-IOT-001');
    expect(parsed.rows[0].jumlah).toBe(5);
  });
});

describe('scheduleConflict', () => {
  const existing = [
    {
      id: '1',
      laboratory_id: 'lab-1',
      date: '2026-12-03',
      start_time: '08:00',
      end_time: '10:00',
      status: 'terjadwal',
      title: 'Praktikum Pemrograman Web',
    },
    {
      id: '2',
      laboratory_id: 'lab-1',
      date: '2026-12-03',
      start_time: '10:00',
      end_time: '12:00',
      status: 'dibatalkan',
      title: 'Slot Dibatalkan',
    },
  ];

  it('detects overlap in same lab and date, ignores cancelled and back-to-back slots', () => {
    expect(isValidTimeRange('09:00', '11:00')).toBe(true);
    expect(isValidTimeRange('11:00', '09:00')).toBe(false);

    const overlapping = findScheduleConflicts(
      { laboratory_id: 'lab-1', date: '2026-12-03', start_time: '09:30', end_time: '11:00' },
      existing
    );
    expect(overlapping).toHaveLength(1);

    const backToBackAndCancelled = findScheduleConflicts(
      { laboratory_id: 'lab-1', date: '2026-12-03', start_time: '10:00', end_time: '12:00' },
      existing
    );
    expect(backToBackAndCancelled).toHaveLength(0);
  });
});

describe('sopWorkflow', () => {
  it('enforces role boundaries and public visibility rules', () => {
    expect(canPerformSopAction('draft', 'ajukan', 'admin_lab')).toBe(true);
    expect(canPerformSopAction('draft', 'terbitkan', 'admin_lab')).toBe(false);
    expect(canPerformSopAction('menunggu_pemeriksaan', 'setujui', 'kepala_lab')).toBe(true);
    expect(canPerformSopAction('disetujui', 'terbitkan', 'kepala_lab')).toBe(true);
    expect(isSopPubliclyVisible('draft')).toBe(false);
    expect(isSopPubliclyVisible('diterbitkan')).toBe(true);
    expect(canPermanentlyDeleteSop('draft')).toBe(true);
    expect(canPermanentlyDeleteSop('diterbitkan')).toBe(false);
  });
});

describe('loanValidation', () => {
  it('blocks requests exceeding available stock or invalid return dates', () => {
    const errors = validateLoanRequest('2026-12-05', '2026-12-04', [
      {
        inventory_item_id: 'item-1',
        nama_barang: 'Router MikroTik',
        requested_quantity: 3,
        available_quantity: 2,
      },
    ]);
    expect(errors).toHaveLength(2);
    expect(isLoanOverdue('dipinjam', '2026-12-01', '2026-12-02')).toBe(true);
    expect(isLoanOverdue('dikembalikan', '2026-12-01', '2026-12-02')).toBe(false);
  });
});
