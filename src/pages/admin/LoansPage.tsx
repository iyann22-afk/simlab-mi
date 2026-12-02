import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, Plus, RotateCcw, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import type { InventoryItem, Loan, LoanStatus } from '../../types/database';
import { formatDateId, getStatusBadgeClass, LOAN_STATUS_LABELS } from '../../utils/format';
import { isLoanOverdue, validateLoanRequest } from '../../utils/loanValidation';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

export function LoansPage({ mode = 'peminjaman' }: { mode?: 'peminjaman' | 'pengembalian' }) {
  const { profile, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const canProcess = can('loans.process');

  const [loans, setLoans] = useState<Loan[]>([]);
  const [borrowableItems, setBorrowableItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [labId, setLabId] = useState('');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [loanDate, setLoanDate] = useState(new Date().toISOString().slice(0, 10));
  const [plannedReturnDate, setPlannedReturnDate] = useState(new Date().toISOString().slice(0, 10));
  const [purpose, setPurpose] = useState('');
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
      let loanQuery = supabase
        .from('loans')
        .select(
          '*, laboratory:laboratories(id, code, name), borrower:profiles!loans_borrower_id_fkey(id, full_name, email, nip_nim, role), items:loan_items(*, inventory_item:inventory_items(id, kode_inventaris, nama_barang, satuan, jumlah_tersedia))'
        )
        .order('created_at', { ascending: false });

      if (targetLabId) loanQuery = loanQuery.eq('laboratory_id', targetLabId);
      if (mode === 'pengembalian') {
        loanQuery = loanQuery.in('status', ['dipinjam', 'terlambat', 'dikembalikan']);
      }

      const [loanRes, itemRes] = await Promise.all([
        loanQuery,
        supabase
          .from('inventory_items')
          .select('*, laboratory:laboratories(id, code, name)')
          .eq('is_borrowable', true)
          .gt('jumlah_tersedia', 0)
          .order('nama_barang', { ascending: true }),
      ]);
      if (loanRes.error) throw loanRes.error;
      if (itemRes.error) throw itemRes.error;

      setLoans((loanRes.data ?? []) as Loan[]);
      setBorrowableItems((itemRes.data ?? []) as InventoryItem[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data peminjaman');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedLab, mode, laboratories.length]);

  const openModal = () => {
    const defaultLab = (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '';
    setLabId(defaultLab);
    const firstItem = borrowableItems.find((i) => !defaultLab || i.laboratory_id === defaultLab);
    setSelectedItemId(firstItem?.id ?? '');
    setQuantity(1);
    setPurpose('');
    setFormErrors([]);
    setModalOpen(true);
  };

  const handleSubmitLoan = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    const itemObj = borrowableItems.find((i) => i.id === selectedItemId);
    const validationErrors = validateLoanRequest(
      loanDate,
      plannedReturnDate,
      itemObj
        ? [
            {
              inventory_item_id: itemObj.id,
              nama_barang: itemObj.nama_barang,
              requested_quantity: quantity,
              available_quantity: itemObj.jumlah_tersedia,
            },
          ]
        : []
    );

    if (validationErrors.length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSaving(true);
    setFormErrors([]);
    try {
      const loanCode = `PJM-${Date.now().toString().slice(-6)}`;
      const { data: createdLoan, error: loanErr } = await supabase
        .from('loans')
        .insert({
          loan_code: loanCode,
          borrower_id: profile.id,
          laboratory_id: itemObj?.laboratory_id ?? labId,
          purpose: purpose.trim(),
          loan_date: loanDate,
          planned_return_date: plannedReturnDate,
          status: 'menunggu',
        })
        .select('id')
        .single();
      if (loanErr) throw loanErr;

      const { error: itemErr } = await supabase.from('loan_items').insert({
        loan_id: createdLoan.id,
        inventory_item_id: itemObj!.id,
        quantity,
        condition_before: itemObj!.kondisi,
      });
      if (itemErr) throw itemErr;

      setModalOpen(false);
      await load();
    } catch (err) {
      setFormErrors([err instanceof Error ? err.message : 'Gagal mengajukan peminjaman']);
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (loanId: string, nextStatus: LoanStatus) => {
    if (!supabase) return;
    let note: string | null = null;
    if (nextStatus === 'ditolak') {
      note = window.prompt('Alasan penolakan peminjaman:');
      if (note === null) return;
    } else if (nextStatus === 'dikembalikan') {
      note = window.prompt('Catatan kondisi barang setelah dikembalikan:', 'Kondisi baik') ?? 'Kondisi baik';
    }
    const { error: rpcErr } = await supabase.rpc('transition_loan_status', {
      p_loan_id: loanId,
      p_next_status: nextStatus,
      p_note: note,
    });
    if (rpcErr) setError(rpcErr.message);
    else await load();
  };

  const filteredItemsForLab = borrowableItems.filter((i) => !labId || i.laboratory_id === labId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            {mode === 'pengembalian' ? 'Pengembalian & Pemeriksaan Aset' : 'Sistem Peminjaman Barang'}
          </h1>
          <p className="text-xs text-slate-400">
            Stok diverifikasi otomatis di frontend dan dikunci secara transaksional di PostgreSQL.
          </p>
        </div>

        {mode === 'peminjaman' ? (
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajukan Peminjaman
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : loans.length === 0 ? (
        <EmptyState
          title="Belum Ada Transaksi Peminjaman"
          description="Pengajuan peminjaman perangkat laboratorium akan tampil di sini."
        />
      ) : (
        <div className="space-y-3">
          {loans.map((loan) => {
            const overdue = isLoanOverdue(loan.status, loan.planned_return_date);
            return (
              <div key={loan.id} className="surface-admin flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-xs">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-cyan-300">{loan.loan_code}</span>
                    <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-200">
                      {loan.laboratory?.code}
                    </span>
                    <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(overdue ? 'terlambat' : loan.status)}`}>
                      {overdue ? 'Terlambat' : LOAN_STATUS_LABELS[loan.status]}
                    </span>
                  </div>
                  <p className="font-display text-sm font-bold text-white">{loan.purpose}</p>
                  <p className="text-slate-400">
                    Peminjam: {loan.borrower?.full_name ?? '—'} · Pinjam {formatDateId(loan.loan_date)} → Rencana Kembali{' '}
                    {formatDateId(loan.planned_return_date)}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(loan.items ?? []).map((li) => (
                      <span key={li.id} className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-200">
                        {li.inventory_item?.nama_barang} × {li.quantity} {li.inventory_item?.satuan}
                      </span>
                    ))}
                  </div>
                </div>

                {canProcess ? (
                  <div className="flex flex-wrap gap-2">
                    {loan.status === 'menunggu' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTransition(loan.id, 'disetujui')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <Check className="h-3.5 w-3.5" /> Setujui
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTransition(loan.id, 'ditolak')}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/30"
                        >
                          <X className="h-3.5 w-3.5" /> Tolak
                        </button>
                      </>
                    ) : null}
                    {loan.status === 'disetujui' ? (
                      <button
                        type="button"
                        onClick={() => handleTransition(loan.id, 'dipinjam')}
                        className="rounded-lg bg-cyan-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-300"
                      >
                        Serahkan Barang
                      </button>
                    ) : null}
                    {loan.status === 'dipinjam' || loan.status === 'terlambat' ? (
                      <button
                        type="button"
                        onClick={() => handleTransition(loan.id, 'dikembalikan')}
                        className="inline-flex items-center gap-1 rounded-lg bg-teal-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-teal-300"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Proses Pengembalian
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="surface-admin w-full max-w-lg rounded-2xl p-6 text-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-lg font-bold text-white">Ajukan Peminjaman Barang</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formErrors.length > 0 ? (
              <div className="mb-3 space-y-1 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
                {formErrors.map((err, i) => (
                  <p key={i} className="flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    {err}
                  </p>
                ))}
              </div>
            ) : null}

            <form onSubmit={handleSubmitLoan} className="space-y-3">
              <label className="block space-y-1">
                <span>Ruangan / Lokasi Barang</span>
                <select
                  value={labId}
                  onChange={(e) => {
                    setLabId(e.target.value);
                    const next = borrowableItems.find((i) => i.laboratory_id === e.target.value);
                    setSelectedItemId(next?.id ?? '');
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {laboratories.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.name} ({lab.code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span>Barang yang Dipinjam *</span>
                <select
                  required
                  value={selectedItemId}
                  onChange={(e) => setSelectedItemId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {filteredItemsForLab.length === 0 ? (
                    <option value="">Tidak ada barang tersedia untuk dipinjam</option>
                  ) : (
                    filteredItemsForLab.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama_barang} ({item.kode_inventaris}) — Tersedia: {item.jumlah_tersedia} {item.satuan}
                      </option>
                    ))
                  )}
                </select>
              </label>

              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1">
                  <span>Jumlah *</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span>Tgl Pinjam *</span>
                  <input
                    type="date"
                    required
                    value={loanDate}
                    onChange={(e) => setLoanDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span>Rencana Kembali *</span>
                  <input
                    type="date"
                    required
                    value={plannedReturnDate}
                    onChange={(e) => setPlannedReturnDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span>Keperluan Peminjaman *</span>
                <textarea
                  required
                  rows={2}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="Contoh: Praktikum IoT / Penelitian Tugas Akhir"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950"
                >
                  {saving ? 'Mengajukan...' : 'Kirim Pengajuan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
