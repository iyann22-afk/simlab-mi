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
import {
  canTransitionLoanStatus,
  isLoanOverdue,
  validateLoanRequest,
} from '../loanValidation';
import { hasPermission } from '../rbac';

describe('importParser (Finding 9)', () => {
  it('normalizes kode_inventaris case-insensitively and flags duplicates and invalid rows', () => {
    const existing = new Set(['SW1-PC-001']);
    const result = parseInventoryRows(
      [
        {
          kode_inventaris: 'sw1-pc-002',
          nama_barang: 'PC Workstation 2',
          kategori: 'Komputer',
          ruangan: 'Software 1',
          jumlah: 1,
          kondisi: 'Baik',
          tanggal_pengadaan: '2026-02-10',
        },
        {
          kode_inventaris: 'sw1-pc-001',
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
    expect(result.rows[0].kode_inventaris).toBe('SW1-PC-002');
    expect(result.rows[1].status).toBe('duplicate');
    expect(result.rows[2].errors.length).toBeGreaterThanOrEqual(4);
    expect(result.rows[3].errors).toContain('kode_inventaris ganda di dalam file');
  });

  it('parses real XLSX workbook buffer using SheetJS 0.20.x', () => {
    const row = Object.fromEntries(IMPORT_TEMPLATE_HEADERS.map((h) => [h, '']));
    row.kode_inventaris = 'sw2-iot-001';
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

describe('scheduleConflict (Finding 5 & 10)', () => {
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
      status: 'ditolak',
      title: 'Booking Ditolak',
    },
  ];

  it('blocks exact and partial overlaps, allows back-to-back, different labs, and rejected slots', () => {
    expect(isValidTimeRange('09:00', '11:00')).toBe(true);
    expect(isValidTimeRange('11:00', '09:00')).toBe(false);

    expect(
      findScheduleConflicts(
        { laboratory_id: 'lab-1', date: '2026-12-03', start_time: '08:00', end_time: '10:00' },
        existing
      )
    ).toHaveLength(1);

    expect(
      findScheduleConflicts(
        { laboratory_id: 'lab-1', date: '2026-12-03', start_time: '09:30', end_time: '11:00' },
        existing
      )
    ).toHaveLength(1);

    expect(
      findScheduleConflicts(
        { laboratory_id: 'lab-1', date: '2026-12-03', start_time: '10:00', end_time: '12:00' },
        existing
      )
    ).toHaveLength(0);

    expect(
      findScheduleConflicts(
        { laboratory_id: 'lab-2', date: '2026-12-03', start_time: '08:00', end_time: '10:00' },
        existing
      )
    ).toHaveLength(0);
  });
});

describe('sopWorkflow (Finding 2)', () => {
  it('enforces all role transitions, prevents self-publish by admin_lab, and guards published SOPs', () => {
    expect(canPerformSopAction('draft', 'ajukan', 'admin_lab')).toBe(true);
    expect(canPerformSopAction('draft', 'ajukan', 'mahasiswa')).toBe(false);
    expect(canPerformSopAction('draft', 'ajukan', null)).toBe(false);
    expect(canPerformSopAction('disetujui', 'terbitkan', 'admin_lab')).toBe(false);
    expect(canPerformSopAction('menunggu_pemeriksaan', 'revisi', 'kepala_lab')).toBe(true);
    expect(canPerformSopAction('menunggu_pemeriksaan', 'setujui', 'kepala_lab')).toBe(true);
    expect(canPerformSopAction('disetujui', 'terbitkan', 'kepala_lab')).toBe(true);
    expect(canPerformSopAction('diterbitkan', 'arsipkan', 'kepala_lab')).toBe(true);
    expect(isSopPubliclyVisible('draft')).toBe(false);
    expect(isSopPubliclyVisible('menunggu_pemeriksaan')).toBe(false);
    expect(isSopPubliclyVisible('diterbitkan')).toBe(true);
    expect(canPermanentlyDeleteSop('draft')).toBe(true);
    expect(canPermanentlyDeleteSop('diterbitkan')).toBe(false);
    expect(canPermanentlyDeleteSop('diarsipkan')).toBe(false);
  });
});

describe('loanValidation (Finding 3)', () => {
  it('blocks non-borrowable items, damaged items, over-stock, invalid dates, and illegal transitions', () => {
    const errors = validateLoanRequest('2026-12-05', '2026-12-04', [
      {
        inventory_item_id: 'item-1',
        nama_barang: 'Router MikroTik',
        requested_quantity: 3,
        available_quantity: 2,
        is_borrowable: true,
        kondisi: 'baik',
      },
      {
        inventory_item_id: 'item-2',
        nama_barang: 'Meja Lab',
        requested_quantity: 1,
        available_quantity: 5,
        is_borrowable: false,
        kondisi: 'baik',
      },
      {
        inventory_item_id: 'item-3',
        nama_barang: 'Switch',
        requested_quantity: 1,
        available_quantity: 2,
        is_borrowable: true,
        kondisi: 'rusak_ringan',
      },
    ]);
    expect(errors).toHaveLength(4);

    expect(canTransitionLoanStatus('menunggu', 'disetujui', 'teknisi')).toBe(true);
    expect(canTransitionLoanStatus('menunggu', 'disetujui', 'mahasiswa')).toBe(false);
    expect(canTransitionLoanStatus('dipinjam', 'disetujui', 'teknisi')).toBe(false);
    expect(canTransitionLoanStatus('dikembalikan', 'dipinjam', 'super_admin')).toBe(false);
    expect(canTransitionLoanStatus('menunggu', 'dikembalikan', 'admin_lab')).toBe(false);
    expect(isLoanOverdue('dipinjam', '2026-12-01', '2026-12-02')).toBe(true);
    expect(isLoanOverdue('dikembalikan', '2026-12-01', '2026-12-02')).toBe(false);
  });
});

describe('RBAC 8 roles (Finding 1 & 6)', () => {
  it('enforces separation across all 8 roles', () => {
    expect(hasPermission('super_admin', 'users.manage')).toBe(true);
    expect(hasPermission('admin_lab', 'users.manage')).toBe(false);
    expect(hasPermission('admin_lab', 'inventory.import')).toBe(true);
    expect(hasPermission('teknisi', 'inventory.write')).toBe(false);
    expect(hasPermission('teknisi', 'maintenance.write')).toBe(true);
    expect(hasPermission('kepala_lab', 'sop.approve')).toBe(true);
    expect(hasPermission('kaprodi', 'reports.view')).toBe(true);
    expect(hasPermission('kajur', 'inventory.write')).toBe(false);
    expect(hasPermission('dosen', 'bookings.request')).toBe(true);
    expect(hasPermission('mahasiswa', 'bookings.request')).toBe(false);
  });
});
