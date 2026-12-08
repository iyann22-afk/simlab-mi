import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { AlertTriangle, Check, FileText, Plus, RotateCcw, Upload, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import type { InventoryItem, Loan, LoanStatus } from '../../types/database';
import { formatDateId, formatSupabaseError, getStatusBadgeClass, LOAN_STATUS_LABELS } from '../../utils/format';
import {
  canTransitionLoanStatus,
  isLoanOverdue,
  validateLoanRequest,
} from '../../utils/loanValidation';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';
import { LoanFormTemplateModal } from '../../components/loans/LoanFormTemplateModal';

const MAX_FORM_BYTES = 10 * 1024 * 1024;
const ALLOWED_FORM_EXTS = new Set(['pdf', 'png', 'jpg', 'jpeg', 'webp']);

export function LoansPage({ mode = 'peminjaman' }: { mode?: 'peminjaman' | 'pengembalian' }) {
  const { profile, role } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode, getSelectedLabId } = useLabFilter();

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
  const [borrowerPhone, setBorrowerPhone] = useState('');
  const [courseName, setCourseName] = useState('');
  const [useLabRoom, setUseLabRoom] = useState(false);
  const [formFile, setFormFile] = useState<File | null>(null);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [pendingAction, setPendingAction] = useState<{
    loan: Loan;
    nextStatus: LoanStatus;
  } | null>(null);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetLabId = getSelectedLabId();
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
          .eq('kondisi', 'baik')
          .gt('jumlah_tersedia', 0)
          .order('nama_barang', { ascending: true }),
      ]);
      if (loanRes.error) throw loanRes.error;
      if (itemRes.error) throw itemRes.error;

      setLoans((loanRes.data ?? []) as Loan[]);
      setBorrowableItems((itemRes.data ?? []) as InventoryItem[]);
    } catch (err) {
      setError(formatSupabaseError(err, 'Gagal memuat data peminjaman'));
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
    setBorrowerPhone(profile?.phone ?? '');
    setCourseName('');
    setUseLabRoom(false);
    setFormFile(null);
    setFormErrors([]);
    setModalOpen(true);
  };

  const handleFormFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setFormFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!ALLOWED_FORM_EXTS.has(ext)) {
      setFormErrors(['Formulir peminjaman harus berformat PDF, PNG, JPG, atau WEBP.']);
      setFormFile(null);
      return;
    }
    if (file.size === 0 || file.size > MAX_FORM_BYTES) {
      setFormErrors(['Ukuran file formulir harus antara 1 byte hingga 10 MB.']);
      setFormFile(null);
      return;
    }
    setFormErrors([]);
    setFormFile(file);
  };

  const handleViewLoanForm = async (loan: Loan) => {
    if (!supabase || !loan.form_document_path) return;
    const { data, error: urlErr } = await supabase.storage
      .from('loan-forms')
      .createSignedUrl(loan.form_document_path, 300);
    if (urlErr || !data?.signedUrl) {
      setError(urlErr?.message ?? 'Gagal membuka tautan formulir peminjaman.');
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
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
              is_borrowable: itemObj.is_borrowable,
              kondisi: itemObj.kondisi,
            },
          ]
        : []
    );

    if (!formFile) {
      validationErrors.push('Wajib mengunggah formulir peminjaman alat yang telah diisi & ditandatangani (PDF/gambar).');
    }

    if (validationErrors.length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSaving(true);
    setFormErrors([]);
    try {
      const safeFileName = formFile!.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const storagePath = `${profile.id}/${Date.now()}-${safeFileName}`;
      const { error: upErr } = await supabase.storage
        .from('loan-forms')
        .upload(storagePath, formFile!, { upsert: false });
      if (upErr) throw upErr;

      const { error: rpcErr } = await supabase.rpc('create_loan_request', {
        p_laboratory_id: itemObj!.laboratory_id,
        p_purpose: purpose.trim(),
        p_loan_date: loanDate,
        p_planned_return_date: plannedReturnDate,
        p_items: [{ inventory_item_id: itemObj!.id, quantity }],
        p_notes: null,
        p_form_document_path: storagePath,
        p_borrower_phone: borrowerPhone.trim() || null,
        p_course_name: courseName.trim() || null,
        p_use_lab_room: useLabRoom,
        p_student_id: null,
        p_lecturer_id: null,
      });
      if (rpcErr) throw rpcErr;

      setModalOpen(false);
      await load();
    } catch (err) {
      setFormErrors([
        formatSupabaseError(
          err,
          'Gagal mengajukan peminjaman',
          'Pastikan migrasi 202612020006 (bucket loan-forms & RPC create_loan_request) sudah diterapkan di Supabase.'
        ),
      ]);
    } finally {
      setSaving(false);
    }
  };

  const confirmTransition = async (note: string) => {
    if (!supabase || !pendingAction) return;
    const { loan, nextStatus } = pendingAction;
    const { error: rpcErr } = await supabase.rpc('transition_loan_status', {
      p_loan_id: loan.id,
      p_next_status: nextStatus,
      p_note: note || null,
      p_condition_after: nextStatus === 'dikembalikan' ? note || 'Baik' : null,
    });
    if (rpcErr) throw new Error(rpcErr.message);
    await load();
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
            Pengajuan dan perubahan status diproses atomik di PostgreSQL dengan penguncian stok.
          </p>
        </div>

        {mode === 'peminjaman' ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTemplateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <FileText className="h-3.5 w-3.5" />
              Formulir Peminjaman (Polinela)
            </button>
            <button
              type="button"
              onClick={openModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Ajukan Peminjaman
            </button>
          </div>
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
                  {loan.course_name || loan.borrower_phone ? (
                    <p className="text-[11px] text-slate-400">
                      {loan.course_name ? `Mata Kuliah/Penelitian: ${loan.course_name}` : ''}
                      {loan.course_name && loan.borrower_phone ? ' · ' : ''}
                      {loan.borrower_phone ? `HP: ${loan.borrower_phone}` : ''}
                      {loan.use_lab_room ? ' · Menggunakan ruang lab' : ''}
                    </p>
                  ) : null}
                  {loan.form_document_path ? (
                    <button
                      type="button"
                      onClick={() => void handleViewLoanForm(loan)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"
                    >
                      <FileText className="h-3 w-3" /> Lihat Formulir Peminjaman Terlampir
                    </button>
                  ) : null}
                  {loan.rejection_reason ? (
                    <p className="text-rose-300">Alasan penolakan: {loan.rejection_reason}</p>
                  ) : null}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(loan.items ?? []).map((li) => (
                      <span key={li.id} className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-200">
                        {li.inventory_item?.nama_barang} × {li.quantity} {li.inventory_item?.satuan}
                        {li.condition_after ? ` (kembali: ${li.condition_after})` : ''}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canTransitionLoanStatus(loan.status, 'disetujui', role) ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ loan, nextStatus: 'disetujui' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-500/30"
                    >
                      <Check className="h-3.5 w-3.5" /> Setujui
                    </button>
                  ) : null}
                  {canTransitionLoanStatus(loan.status, 'ditolak', role) ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ loan, nextStatus: 'ditolak' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-300 hover:bg-rose-500/30"
                    >
                      <X className="h-3.5 w-3.5" /> Tolak
                    </button>
                  ) : null}
                  {canTransitionLoanStatus(loan.status, 'dipinjam', role) ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ loan, nextStatus: 'dipinjam' })}
                      className="rounded-lg bg-cyan-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-cyan-300"
                    >
                      Serahkan Barang
                    </button>
                  ) : null}
                  {canTransitionLoanStatus(loan.status, 'dikembalikan', role) ? (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ loan, nextStatus: 'dikembalikan' })}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-400 px-3 py-1.5 font-semibold text-slate-950 hover:bg-teal-300"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Proses Pengembalian
                    </button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ModalDialog open={modalOpen} title="Ajukan Peminjaman Barang" onClose={() => setModalOpen(false)}>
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

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span>No. HP / WhatsApp</span>
              <input
                value={borrowerPhone}
                onChange={(e) => setBorrowerPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span>Mata Kuliah / Penelitian</span>
              <input
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
                placeholder="Opsional"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={useLabRoom}
              onChange={(e) => setUseLabRoom(e.target.checked)}
            />
            Peminjaman sekaligus menggunakan ruang Laboratorium Software (SW1/SW2)
          </label>

          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-200">
                Upload Formulir Peminjaman Bertanda Tangan *
              </span>
              <button
                type="button"
                onClick={() => setTemplateOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-300 hover:underline"
              >
                <FileText className="h-3 w-3" /> Cetak / Unduh Template Formulir
              </button>
            </div>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 bg-slate-900 px-3 py-2.5 text-slate-300 hover:border-cyan-400/50">
              <Upload className="h-4 w-4 text-cyan-400" />
              <span>{formFile ? formFile.name : 'Pilih file PDF / JPG / PNG (maks. 10 MB)'}</span>
              <input
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp"
                onChange={handleFormFileChange}
                className="hidden"
              />
            </label>
          </div>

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
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(pendingAction)}
        title={
          pendingAction
            ? `${LOAN_STATUS_LABELS[pendingAction.nextStatus]} — ${pendingAction.loan.loan_code}`
            : 'Konfirmasi Peminjaman'
        }
        description={
          pendingAction?.nextStatus === 'dipinjam'
            ? 'Stok barang akan dikurangi secara otomatis saat serah terima.'
            : pendingAction?.nextStatus === 'dikembalikan'
              ? 'Stok barang akan dikembalikan setelah pemeriksaan kondisi.'
              : undefined
        }
        label={
          pendingAction?.nextStatus === 'ditolak'
            ? 'Alasan Penolakan'
            : pendingAction?.nextStatus === 'dikembalikan'
              ? 'Kondisi Barang Saat Dikembalikan'
              : 'Catatan Petugas (Opsional)'
        }
        required={
          pendingAction?.nextStatus === 'ditolak' || pendingAction?.nextStatus === 'dikembalikan'
        }
        defaultValue={pendingAction?.nextStatus === 'dikembalikan' ? 'Kondisi baik' : ''}
        danger={pendingAction?.nextStatus === 'ditolak'}
        confirmLabel="Simpan Status"
        onClose={() => setPendingAction(null)}
        onConfirm={confirmTransition}
      />

      <LoanFormTemplateModal
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        defaultBorrowerName={profile?.full_name}
        defaultBorrowerIdNumber={profile?.nip_nim ?? ''}
        defaultLabName={
          laboratories.find((l) => l.id === labId)?.name ??
          'Laboratorium Software 1 / Software 2 (Gedung Sakura)'
        }
      />
    </div>
  );
}
