import { useEffect, useState, type ChangeEvent } from 'react';
import { AlertTriangle, CheckCircle2, Download, Upload } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  downloadLecturerTemplate,
  downloadStudentTemplate,
  exportDirectoryRows,
  LECTURER_STATUS_LABELS,
  parseLecturerSpreadsheet,
  parseStudentSpreadsheet,
  STUDENT_STATUS_LABELS,
  type ExistingLecturerIdentities,
  type LecturerImportParseResult,
  type ParsedLecturerImportRow,
  type ParsedStudentImportRow,
  type StudentImportParseResult,
} from '../../utils/academicDirectory';
import { ModalDialog } from '../common/ModalDialog';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTS = new Set(['xlsx', 'xls', 'csv']);

interface ImportReport {
  inserted: number;
  updated: number;
  skipped: number;
  failed: number;
  errors: Array<{ rowNumber?: number; identifier?: string; reason?: string }>;
}

interface DirectoryImportModalProps {
  open: boolean;
  kind: 'students' | 'lecturers';
  existingStudentNims?: Set<string>;
  existingLecturerIdentities?: ExistingLecturerIdentities;
  onClose: () => void;
  onImported: () => Promise<void> | void;
}

export function DirectoryImportModal({
  open,
  kind,
  existingStudentNims,
  existingLecturerIdentities,
  onClose,
  onImported,
}: DirectoryImportModalProps) {
  const isStudents = kind === 'students';
  const [fileName, setFileName] = useState('');
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [allowUpdateDuplicates, setAllowUpdateDuplicates] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);

  const [studentResult, setStudentResult] = useState<StudentImportParseResult | null>(null);
  const [studentRows, setStudentRows] = useState<ParsedStudentImportRow[]>([]);
  const [lecturerResult, setLecturerResult] = useState<LecturerImportParseResult | null>(null);
  const [lecturerRows, setLecturerRows] = useState<ParsedLecturerImportRow[]>([]);

  useEffect(() => {
    if (open) {
      setFileName('');
      setParsing(false);
      setSubmitting(false);
      setAllowUpdateDuplicates(false);
      setError(null);
      setReport(null);
      setStudentResult(null);
      setStudentRows([]);
      setLecturerResult(null);
      setLecturerRows([]);
    }
  }, [open, kind]);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setReport(null);

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTS.has(ext)) {
      setError('Format file tidak didukung. Gunakan .xlsx, .xls, atau .csv.');
      return;
    }
    if (file.size === 0 || file.size > MAX_IMPORT_BYTES) {
      setError('Ukuran file harus antara 1 byte hingga 5 MB.');
      return;
    }

    setParsing(true);
    setFileName(file.name);
    try {
      const buffer = await file.arrayBuffer();
      if (isStudents) {
        const parsed = parseStudentSpreadsheet(buffer, existingStudentNims ?? new Set());
        setStudentResult(parsed);
        setStudentRows(parsed.rows);
      } else {
        const parsed = parseLecturerSpreadsheet(
          buffer,
          existingLecturerIdentities ?? {
            nidns: new Set(),
            nips: new Set(),
            emails: new Set(),
          }
        );
        setLecturerResult(parsed);
        setLecturerRows(parsed.rows);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file spreadsheet.');
    } finally {
      setParsing(false);
    }
  };

  const toggleDuplicateSelection = (checked: boolean) => {
    setAllowUpdateDuplicates(checked);
    if (isStudents) {
      setStudentRows((prev) =>
        prev.map((row) =>
          row.validationStatus === 'duplicate' ? { ...row, selected: checked } : row
        )
      );
    } else {
      setLecturerRows((prev) =>
        prev.map((row) =>
          row.validationStatus === 'duplicate' ? { ...row, selected: checked } : row
        )
      );
    }
  };

  const toggleRow = (rowNumber: number) => {
    if (isStudents) {
      setStudentRows((prev) =>
        prev.map((row) =>
          row.rowNumber === rowNumber && row.validationStatus !== 'error'
            ? { ...row, selected: !row.selected }
            : row
        )
      );
    } else {
      setLecturerRows((prev) =>
        prev.map((row) =>
          row.rowNumber === rowNumber && row.validationStatus !== 'error'
            ? { ...row, selected: !row.selected }
            : row
        )
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!supabase) return;
    setError(null);
    setSubmitting(true);
    try {
      const selectedRows = isStudents
        ? studentRows.filter((r) => r.selected && r.validationStatus !== 'error')
        : lecturerRows.filter((r) => r.selected && r.validationStatus !== 'error');

      if (selectedRows.length === 0) {
        setError('Tidak ada baris valid yang dipilih untuk disimpan.');
        setSubmitting(false);
        return;
      }

      const rpcName = isStudents ? 'import_students_batch' : 'import_lecturers_batch';
      const { data, error: rpcErr } = await supabase.rpc(rpcName, {
        p_file_name: fileName || 'import',
        p_allow_update: allowUpdateDuplicates,
        p_rows: selectedRows,
      });
      if (rpcErr) throw rpcErr;

      const parsedReport = data as ImportReport;
      setReport(parsedReport);
      await onImported();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan hasil import ke database.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportValidation = () => {
    if (isStudents) {
      exportDirectoryRows(
        studentRows.map((r) => ({
          baris: r.rowNumber,
          nim: r.nim,
          nama_lengkap: r.full_name,
          angkatan: r.cohort_year || '',
          kelas: r.class_name,
          program_studi: r.study_program,
          status: STUDENT_STATUS_LABELS[r.status],
          validasi: r.validationStatus,
          keterangan:
            r.errors.join('; ') || (r.isExistingInDb ? 'NIM sudah ada di database' : 'Siap impor'),
        })),
        `validasi-import-mahasiswa-${fileName || 'preview'}`,
        'Validasi_Mahasiswa',
        'xlsx'
      );
    } else {
      exportDirectoryRows(
        lecturerRows.map((r) => ({
          baris: r.rowNumber,
          nidn: r.nidn,
          nip: r.nip,
          nama_lengkap: r.full_name,
          jabatan: r.position_title,
          email_institusi: r.institutional_email,
          status: LECTURER_STATUS_LABELS[r.status],
          validasi: r.validationStatus,
          keterangan: r.errors.join('; ') || r.duplicateReason || 'Siap impor',
        })),
        `validasi-import-dosen-${fileName || 'preview'}`,
        'Validasi_Dosen',
        'xlsx'
      );
    }
  };

  const activeResult = isStudents ? studentResult : lecturerResult;
  const rowsCount = isStudents ? studentRows.length : lecturerRows.length;
  const selectedCount = isStudents
    ? studentRows.filter((r) => r.selected && r.validationStatus !== 'error').length
    : lecturerRows.filter((r) => r.selected && r.validationStatus !== 'error').length;

  return (
    <ModalDialog
      open={open}
      title={isStudents ? 'Import Data Mahasiswa (XLSX / CSV)' : 'Import Data Dosen (XLSX / CSV)'}
      onClose={onClose}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
          <span className="text-slate-300">
            Gunakan template resmi agar struktur kolom sesuai standar validasi.
          </span>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                isStudents ? downloadStudentTemplate('xlsx') : downloadLecturerTemplate('xlsx')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <Download className="h-3.5 w-3.5" /> Template .XLSX
            </button>
            <button
              type="button"
              onClick={() =>
                isStudents ? downloadStudentTemplate('csv') : downloadLecturerTemplate('csv')
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-semibold text-slate-200 hover:border-cyan-400/40"
            >
              <Download className="h-3.5 w-3.5" /> Template .CSV
            </button>
          </div>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/40 p-6 text-center transition hover:border-cyan-400/60">
          <Upload className="h-6 w-6 text-cyan-400" />
          <p className="font-display text-sm font-semibold text-white">
            {fileName
              ? `File dipilih: ${fileName}`
              : 'Pilih file .xlsx, .xls, atau .csv (maksimal 5 MB)'}
          </p>
          <p className="text-[11px] text-slate-400">
            {isStudents
              ? 'Kolom wajib: nim, nama_lengkap, angkatan (bilangan bulat 2000–2100). Opsional: kelas, program_studi, status.'
              : 'Kolom wajib: nama_lengkap. Opsional: kode_dosen, nip, nidn, gelar_akademik, pendidikan, jabatan_akademik, bidang_ilmu, email_institusi, status.'}
          </p>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {parsing ? <p className="text-cyan-300">Memvalidasi isi spreadsheet...</p> : null}

        {error ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        ) : null}

        {report ? (
          <div className="space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-4 text-emerald-200">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Laporan Hasil Import</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              <div>Berhasil Ditambah: <strong>{report.inserted}</strong></div>
              <div>Diperbarui: <strong>{report.updated}</strong></div>
              <div>Dilewati: <strong>{report.skipped}</strong></div>
              <div className={report.failed > 0 ? 'text-rose-300' : ''}>
                Gagal: <strong>{report.failed}</strong>
              </div>
            </div>
            {report.errors && report.errors.length > 0 ? (
              <ul className="mt-2 list-inside list-disc space-y-1 text-[11px] text-rose-300">
                {report.errors.map((errItem, idx) => (
                  <li key={idx}>
                    Baris {errItem.rowNumber ?? '-'} ({errItem.identifier ?? '-'}): {errItem.reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {activeResult ? (
          activeResult.missingHeaders.length > 0 ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-rose-200">
              <p className="font-semibold">Header Kolom Tidak Lengkap</p>
              <p className="mt-1">
                Kolom wajib berikut belum ditemukan:{' '}
                <code>{activeResult.missingHeaders.join(', ')}</code>
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                <div className="flex flex-wrap gap-3">
                  <span>Total: <strong className="text-white">{rowsCount}</strong></span>
                  <span className="text-emerald-300">Valid: <strong>{activeResult.validCount}</strong></span>
                  <span className="text-amber-300">Duplikat DB: <strong>{activeResult.duplicateCount}</strong></span>
                  <span className="text-rose-300">Error: <strong>{activeResult.errorCount}</strong></span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 text-slate-300">
                    <input
                      type="checkbox"
                      checked={allowUpdateDuplicates}
                      onChange={(e) => toggleDuplicateSelection(e.target.checked)}
                      className="rounded border-slate-600"
                    />
                    Perbarui data duplikat yang sudah ada
                  </label>
                  <button
                    type="button"
                    onClick={handleExportValidation}
                    className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-200 hover:border-cyan-400/50"
                  >
                    Ekspor Hasil Validasi
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-800">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Pilih</th>
                      <th className="px-3 py-2">Baris</th>
                      {isStudents ? (
                        <>
                          <th className="px-3 py-2">NIM</th>
                          <th className="px-3 py-2">Nama Lengkap</th>
                          <th className="px-3 py-2">Angkatan</th>
                          <th className="px-3 py-2">Kelas</th>
                        </>
                      ) : (
                        <>
                          <th className="px-3 py-2">NIDN / NIP</th>
                          <th className="px-3 py-2">Nama Lengkap</th>
                          <th className="px-3 py-2">Jabatan</th>
                          <th className="px-3 py-2">Email</th>
                        </>
                      )}
                      <th className="px-3 py-2">Status</th>
                      <th className="px-3 py-2">Keterangan Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {isStudents
                      ? studentRows.map((r) => (
                          <tr key={r.rowNumber} className="hover:bg-slate-900/40">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={r.selected}
                                disabled={r.validationStatus === 'error'}
                                onChange={() => toggleRow(r.rowNumber)}
                              />
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-400">{r.rowNumber}</td>
                            <td className="px-3 py-2 font-mono text-cyan-300">{r.nim || '—'}</td>
                            <td className="px-3 py-2 text-white">{r.full_name || '—'}</td>
                            <td className="px-3 py-2 font-mono text-slate-300">{r.cohort_year || '—'}</td>
                            <td className="px-3 py-2 text-slate-300">{r.class_name || '—'}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] ${
                                  r.validationStatus === 'valid'
                                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                    : r.validationStatus === 'duplicate'
                                    ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                                    : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                                }`}
                              >
                                {r.validationStatus}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              {r.errors.join('; ') || (r.isExistingInDb ? 'NIM sudah ada di DB' : 'Siap impor')}
                            </td>
                          </tr>
                        ))
                      : lecturerRows.map((r) => (
                          <tr key={r.rowNumber} className="hover:bg-slate-900/40">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={r.selected}
                                disabled={r.validationStatus === 'error'}
                                onChange={() => toggleRow(r.rowNumber)}
                              />
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-400">{r.rowNumber}</td>
                            <td className="px-3 py-2 font-mono text-cyan-300">
                              {[r.lecturer_code && `[${r.lecturer_code}]`, r.nidn && `NIDN: ${r.nidn}`, r.nip && `NIP: ${r.nip}`]
                                .filter(Boolean)
                                .join(' | ') || '—'}
                            </td>
                            <td className="px-3 py-2 text-white">
                              {[r.full_name, r.academic_title].filter(Boolean).join(', ') || '—'}
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              {[r.position_title, r.education].filter(Boolean).join(' · ') || '—'}
                            </td>
                            <td className="px-3 py-2 text-slate-300">{r.institutional_email || '—'}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-block rounded-full border px-2 py-0.5 text-[10px] ${
                                  r.validationStatus === 'valid'
                                    ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
                                    : r.validationStatus === 'duplicate'
                                    ? 'border-amber-500/30 bg-amber-500/15 text-amber-300'
                                    : 'border-rose-500/30 bg-rose-500/15 text-rose-300'
                                }`}
                              >
                                {r.validationStatus}
                              </span>
                            </td>
                            <td className="px-3 py-2 text-slate-300">
                              {r.errors.join('; ') || r.duplicateReason || 'Siap impor'}
                            </td>
                          </tr>
                        ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={submitting || selectedCount === 0}
                  onClick={handleConfirmImport}
                  className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-40"
                >
                  {submitting
                    ? 'Menyimpan...'
                    : `Konfirmasi Import (${selectedCount} baris)`}
                </button>
              </div>
            </div>
          )
        ) : null}
      </div>
    </ModalDialog>
  );
}
