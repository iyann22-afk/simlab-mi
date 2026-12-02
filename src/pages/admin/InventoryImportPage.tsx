import { useEffect, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  downloadInventoryTemplate,
  exportRowsToExcel,
  parseSpreadsheetBuffer,
  type ImportParseResult,
  type ParsedImportRow,
} from '../../utils/importParser';
import { CONDITION_LABELS, formatDateTimeId } from '../../utils/format';
import { EmptyState, ErrorState } from '../../components/common/StateViews';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const ALLOWED_EXTS = new Set(['xlsx', 'xls', 'csv']);

interface ImportBatch {
  id: string;
  file_name: string;
  file_type: string;
  total_rows: number;
  valid_rows: number;
  error_rows: number;
  duplicate_rows: number;
  inserted_rows: number;
  updated_rows: number;
  skipped_rows: number;
  created_at: string;
}

export function InventoryImportPage() {
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [parseResult, setParseResult] = useState<ImportParseResult | null>(null);
  const [rows, setRows] = useState<ParsedImportRow[]>([]);
  const [allowUpdateDuplicates, setAllowUpdateDuplicates] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitReport, setSubmitReport] = useState<{
    inserted: number;
    updated: number;
    skipped: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);

  const loadBatches = async () => {
    if (!supabase) return;
    setBatchError(null);
    const { data, error: err } = await supabase
      .from('inventory_import_batches')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(10);
    if (err) setBatchError(err.message);
    else setBatches((data ?? []) as ImportBatch[]);
  };

  useEffect(() => {
    void loadBatches();
  }, []);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setSubmitReport(null);

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_EXTS.has(ext)) {
      setError('Tipe file tidak didukung. Gunakan file .xlsx, .xls, atau .csv.');
      return;
    }
    if (file.size === 0 || file.size > MAX_IMPORT_BYTES) {
      setError('Ukuran file harus antara 1 byte hingga 5 MB.');
      return;
    }

    setParsing(true);
    setFileName(file.name);
    setFileType(ext);

    try {
      const existingCodes = new Set<string>();
      let validCategories: string[] | undefined;

      if (supabase) {
        const [codeRes, catRes] = await Promise.all([
          supabase.rpc('get_existing_inventory_codes'),
          supabase.from('inventory_categories').select('name'),
        ]);
        if (codeRes.error) throw codeRes.error;
        if (catRes.error) throw catRes.error;

        if (codeRes.data) {
          for (const row of codeRes.data as Array<{ kode_inventaris: string }>) {
            existingCodes.add(String(row.kode_inventaris).trim().toUpperCase());
          }
        }
        if (catRes.data && catRes.data.length > 0) {
          validCategories = catRes.data.map((c) => String(c.name));
        }
      }

      const buffer = await file.arrayBuffer();
      const parsed = parseSpreadsheetBuffer(buffer, existingCodes, validCategories);
      setParseResult(parsed);
      setRows(parsed.rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file spreadsheet.');
    } finally {
      setParsing(false);
    }
  };

  const toggleRowSelection = (rowNumber: number) => {
    setRows((prev) =>
      prev.map((row) =>
        row.rowNumber === rowNumber && row.status !== 'error'
          ? { ...row, selected: !row.selected }
          : row
      )
    );
  };

  const toggleDuplicateSelection = (checked: boolean) => {
    setAllowUpdateDuplicates(checked);
    setRows((prev) =>
      prev.map((row) =>
        row.status === 'duplicate' ? { ...row, selected: checked } : row
      )
    );
  };

  const handleConfirmImport = async () => {
    if (!supabase || !parseResult) return;
    const selectedRows = rows.filter((r) => r.selected && r.status !== 'error');
    if (selectedRows.length === 0) {
      setError('Tidak ada baris valid yang dipilih untuk disimpan.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc('import_inventory_batch', {
        p_file_name: fileName,
        p_file_type: fileType,
        p_total_rows: rows.length,
        p_error_rows: parseResult.errorCount,
        p_duplicate_rows: parseResult.duplicateCount,
        p_allow_update: allowUpdateDuplicates,
        p_rows: selectedRows,
      });
      if (rpcErr) throw rpcErr;

      const report = data as { inserted: number; updated: number; skipped: number };
      setSubmitReport(report);
      await loadBatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaksi import ke database gagal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportPreview = () => {
    exportRowsToExcel(
      rows.map((r) => ({
        baris: r.rowNumber,
        kode_inventaris: r.kode_inventaris,
        nama_barang: r.nama_barang,
        kategori: r.kategori,
        ruangan: r.ruangan,
        jumlah: r.jumlah,
        kondisi: CONDITION_LABELS[r.kondisi],
        status_validasi: r.status,
        alasan_error: r.errors.join('; ') || (r.isExistingInDb ? 'Kode sudah ada di database' : ''),
      })),
      `hasil-validasi-${fileName || 'import'}.xlsx`,
      'Hasil_Validasi'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Import Excel &amp; CSV Inventaris</h1>
          <p className="text-xs text-slate-400">
            Validasi struktur, deteksi duplikat case-insensitive penuh, dan konfirmasi transaksi database.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadInventoryTemplate('xlsx')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh Template .XLSX
          </button>
          <button
            type="button"
            onClick={() => downloadInventoryTemplate('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/40"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh Template .CSV
          </button>
        </div>
      </div>

      <div className="surface-admin rounded-2xl p-6">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/40 p-8 text-center transition hover:border-cyan-400/60">
          <Upload className="h-8 w-8 text-cyan-400" />
          <div>
            <p className="font-display text-sm font-semibold text-white">
              {fileName ? `File dipilih: ${fileName}` : 'Pilih atau seret file .xlsx, .xls, atau .csv (maks. 5 MB)'}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Kolom wajib: kode_inventaris, nama_barang, kategori, ruangan (SW1/SW2), jumlah, kondisi
            </p>
          </div>
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            aria-label="Unggah file spreadsheet inventaris"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        {parsing ? <p className="mt-3 text-xs text-cyan-300">Mem-parsing dan memvalidasi spreadsheet...</p> : null}
        {error ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        ) : null}
      </div>

      {parseResult ? (
        <div className="space-y-4">
          {parseResult.missingHeaders.length > 0 ? (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/30 p-5 text-xs text-rose-200">
              <p className="font-bold">Struktur Kolom Tidak Sesuai</p>
              <p className="mt-1">
                Kolom berikut tidak ditemukan: <code>{parseResult.missingHeaders.join(', ')}</code>
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 text-xs sm:grid-cols-4">
                <div className="surface-admin rounded-xl p-4">
                  <span className="text-slate-400">Total Baris</span>
                  <p className="mt-1 font-display text-xl font-bold text-white">{rows.length}</p>
                </div>
                <div className="surface-admin rounded-xl p-4">
                  <span className="text-slate-400">Baris Valid</span>
                  <p className="mt-1 font-display text-xl font-bold text-emerald-300">{parseResult.validCount}</p>
                </div>
                <div className="surface-admin rounded-xl p-4">
                  <span className="text-slate-400">Kode Duplikat DB</span>
                  <p className="mt-1 font-display text-xl font-bold text-amber-300">{parseResult.duplicateCount}</p>
                </div>
                <div className="surface-admin rounded-xl p-4">
                  <span className="text-slate-400">Baris Error</span>
                  <p className="mt-1 font-display text-xl font-bold text-rose-300">{parseResult.errorCount}</p>
                </div>
              </div>

              <div className="surface-admin flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 text-xs">
                <label className="flex items-center gap-2 text-slate-200">
                  <input
                    type="checkbox"
                    checked={allowUpdateDuplicates}
                    onChange={(e) => toggleDuplicateSelection(e.target.checked)}
                  />
                  Perbarui data lama di database untuk kode yang sudah ada (jika tidak dicentang, duplikat dilewati)
                </label>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleExportPreview}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-2 text-slate-200"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Ekspor Hasil Validasi
                  </button>
                  <button
                    type="button"
                    disabled={submitting || !supabase}
                    onClick={handleConfirmImport}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {submitting ? 'Memproses Transaksi...' : 'Konfirmasi & Simpan ke Database'}
                  </button>
                </div>
              </div>

              {submitReport ? (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/30 p-4 text-xs text-emerald-200">
                  <strong>Import Selesai:</strong> {submitReport.inserted} barang baru ditambahkan,{' '}
                  {submitReport.updated} diperbarui, {submitReport.skipped} dilewati.
                </div>
              ) : null}

              <div className="surface-admin overflow-hidden rounded-2xl">
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 border-b border-slate-800 bg-slate-900 text-slate-400">
                      <tr>
                        <th className="px-3 py-2.5">Pilih</th>
                        <th className="px-3 py-2.5">Baris</th>
                        <th className="px-3 py-2.5">Kode</th>
                        <th className="px-3 py-2.5">Nama Barang</th>
                        <th className="px-3 py-2.5">Kategori / Lab</th>
                        <th className="px-3 py-2.5">Qty</th>
                        <th className="px-3 py-2.5">Status &amp; Alasan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {rows.map((r) => (
                        <tr key={r.rowNumber} className="hover:bg-slate-900/40">
                          <td className="px-3 py-2">
                            <input
                              type="checkbox"
                              aria-label={`Pilih baris ${r.rowNumber}`}
                              disabled={r.status === 'error'}
                              checked={r.selected}
                              onChange={() => toggleRowSelection(r.rowNumber)}
                            />
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-400">{r.rowNumber}</td>
                          <td className="px-3 py-2 font-mono text-cyan-300">{r.kode_inventaris || '—'}</td>
                          <td className="px-3 py-2 text-white">{r.nama_barang || '—'}</td>
                          <td className="px-3 py-2 text-slate-300">
                            {r.kategori} · {r.ruangan || '?'}
                          </td>
                          <td className="px-3 py-2 font-mono text-slate-200">{r.jumlah}</td>
                          <td className="px-3 py-2">
                            {r.status === 'valid' ? (
                              <span className="text-emerald-300">Valid</span>
                            ) : r.status === 'duplicate' ? (
                              <span className="text-amber-300">
                                Duplikat di DB ({allowUpdateDuplicates ? 'akan diperbarui' : 'akan dilewati'})
                              </span>
                            ) : (
                              <span className="text-rose-300">{r.errors.join('; ')}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      ) : null}

      <div className="space-y-3">
        <h2 className="font-display text-lg font-bold text-white">Riwayat Import</h2>
        {batchError ? (
          <ErrorState message={batchError} onRetry={loadBatches} />
        ) : batches.length === 0 ? (
          <EmptyState title="Belum Ada Riwayat Import" description="Riwayat import massal akan tercatat di sini." />
        ) : (
          <div className="surface-admin overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Waktu</th>
                  <th className="px-4 py-3">Nama File</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3">Baru</th>
                  <th className="px-4 py-3">Update</th>
                  <th className="px-4 py-3">Dilewati</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {batches.map((b) => (
                  <tr key={b.id}>
                    <td className="px-4 py-3 text-slate-400">{formatDateTimeId(b.created_at)}</td>
                    <td className="px-4 py-3 font-medium text-white">{b.file_name}</td>
                    <td className="px-4 py-3 font-mono">{b.total_rows}</td>
                    <td className="px-4 py-3 font-mono text-emerald-300">{b.inserted_rows}</td>
                    <td className="px-4 py-3 font-mono text-cyan-300">{b.updated_rows}</td>
                    <td className="px-4 py-3 font-mono text-amber-300">{b.skipped_rows}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
