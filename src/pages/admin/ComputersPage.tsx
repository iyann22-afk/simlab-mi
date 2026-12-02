import { useEffect, useState, type FormEvent } from 'react';
import { Monitor, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { ComputerSpec, ComputerStatus } from '../../types/database';
import { COMPUTER_STATUS_LABELS, formatDateTimeId, getStatusBadgeClass } from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';

const EMPTY_FORM = {
  laboratory_id: '',
  kode_komputer: '',
  nomor_meja: '',
  processor: '',
  ram: '',
  storage: '',
  gpu: '',
  os: '',
  ip_address: '',
  installed_software: '',
  status: 'baik' as ComputerStatus,
  keterangan: '',
};

export function ComputersPage() {
  const { profile, role, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const canWrite = can('computers.write');

  const [items, setItems] = useState<ComputerSpec[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ComputerSpec | null>(null);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
      let query = supabase
        .from('computer_specs')
        .select('*, laboratory:laboratories(id, code, name)')
        .order('nomor_meja', { ascending: true });
      if (targetLabId) query = query.eq('laboratory_id', targetLabId);
      const { data, error: err } = await query;
      if (err) throw err;
      setItems((data ?? []) as ComputerSpec[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data komputer');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedLab, laboratories.length]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      laboratory_id: (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (comp: ComputerSpec) => {
    setEditingId(comp.id);
    setForm({
      laboratory_id: comp.laboratory_id,
      kode_komputer: comp.kode_komputer,
      nomor_meja: comp.nomor_meja,
      processor: comp.processor ?? '',
      ram: comp.ram ?? '',
      storage: comp.storage ?? '',
      gpu: comp.gpu ?? '',
      os: comp.os ?? '',
      ip_address: comp.ip_address ?? '',
      installed_software: (comp.installed_software ?? []).join(', '),
      status: comp.status,
      keterangan: comp.keterangan ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        laboratory_id: form.laboratory_id,
        kode_komputer: form.kode_komputer.trim(),
        nomor_meja: form.nomor_meja.trim(),
        processor: form.processor.trim() || null,
        ram: form.ram.trim() || null,
        storage: form.storage.trim() || null,
        gpu: form.gpu.trim() || null,
        os: form.os.trim() || null,
        ip_address: form.ip_address.trim() || null,
        installed_software: form.installed_software
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        status: form.status,
        keterangan: form.keterangan.trim() || null,
        last_checked_by: profile?.id ?? null,
        last_checked_at: new Date().toISOString(),
      };

      if (editingId) {
        const { error: err } = await supabase.from('computer_specs').update(payload).eq('id', editingId);
        if (err) throw err;
      } else {
        const { error: err } = await supabase.from('computer_specs').insert(payload);
        if (err) throw err;
      }

      await recordAuditLog({
        actorId: profile?.id,
        actorRole: role,
        action: editingId ? 'UPDATE_COMPUTER' : 'CREATE_COMPUTER',
        entityTable: 'computer_specs',
        entityId: editingId,
        summary: `${editingId ? 'Memperbarui' : 'Menambah'} workstation ${payload.kode_komputer} (Meja ${payload.nomor_meja})`,
      });
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data workstation');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!supabase || !deleteTarget) return;
    const { error: err } = await supabase.from('computer_specs').delete().eq('id', deleteTarget.id);
    if (err) throw new Error(err.message);
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Data Komputer &amp; Denah Workstation</h1>
          <p className="text-xs text-slate-400">
            Status workstation dicatat berdasarkan pemeriksaan aktual admin/teknisi (bukan klaim telemetry otomatis).
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Workstation
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Komputer"
          description="Admin atau teknisi dapat menambahkan unit workstation untuk Software 1 dan Software 2."
        />
      ) : (
        <div className="space-y-8">
          {(['SW1', 'SW2'] as const)
            .filter((code) => selectedLab === 'ALL' || selectedLab === code)
            .map((code) => {
              const roomComputers = items.filter((c) => c.laboratory?.code === code);
              return (
                <section key={code} className="surface-admin space-y-4 rounded-2xl p-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-white">
                      Denah Workstation — {code === 'SW1' ? 'Laboratorium Software 1' : 'Laboratorium Software 2'}
                    </h2>
                    <span className="font-mono text-xs text-cyan-300">{roomComputers.length} unit terdata</span>
                  </div>

                  {roomComputers.length === 0 ? (
                    <p className="text-xs text-slate-400">Belum ada workstation tercatat di {code}.</p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                      {roomComputers.map((comp) => (
                        <div
                          key={comp.id}
                          className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs"
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-white">
                                <Monitor className="h-3.5 w-3.5 text-cyan-400" />
                                {comp.kode_komputer}
                              </span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] ${getStatusBadgeClass(comp.status)}`}>
                                {COMPUTER_STATUS_LABELS[comp.status]}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-teal-300">Meja {comp.nomor_meja}</p>
                            <p className="mt-2 text-[11px] text-slate-300">
                              {[comp.processor, comp.ram, comp.storage].filter(Boolean).join(' · ') || 'Spesifikasi belum diisi'}
                            </p>
                            {comp.os ? <p className="mt-1 text-[11px] text-slate-400">OS: {comp.os}</p> : null}
                            {comp.last_checked_at ? (
                              <p className="mt-1 text-[10px] text-slate-500">
                                Dicek: {formatDateTimeId(comp.last_checked_at)}
                              </p>
                            ) : null}
                          </div>

                          {canWrite ? (
                            <div className="mt-3 flex justify-end gap-1 border-t border-slate-800 pt-2">
                              <button
                                type="button"
                                onClick={() => openEdit(comp)}
                                className="rounded p-1 text-cyan-300 hover:bg-slate-800"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Hapus workstation ${comp.kode_komputer}`}
                                onClick={() => setDeleteTarget(comp)}
                                className="rounded p-1 text-rose-300 hover:bg-slate-800"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Edit Workstation' : 'Tambah Workstation'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        {formError ? (
          <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
            {formError}
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span>Laboratorium *</span>
                <select
                  required
                  value={form.laboratory_id}
                  onChange={(e) => setForm({ ...form, laboratory_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {laboratories.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.name} ({lab.code})
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span>Kode Komputer *</span>
                <input
                  required
                  value={form.kode_komputer}
                  onChange={(e) => setForm({ ...form, kode_komputer: e.target.value })}
                  placeholder="SW1-WS-01"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Nomor Meja *</span>
                <input
                  required
                  value={form.nomor_meja}
                  onChange={(e) => setForm({ ...form, nomor_meja: e.target.value })}
                  placeholder="A1"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Status Pemeriksaan *</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as ComputerStatus })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {Object.entries(COMPUTER_STATUS_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span>Processor</span>
                <input
                  value={form.processor}
                  onChange={(e) => setForm({ ...form, processor: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>RAM</span>
                <input
                  value={form.ram}
                  onChange={(e) => setForm({ ...form, ram: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Storage</span>
                <input
                  value={form.storage}
                  onChange={(e) => setForm({ ...form, storage: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>GPU / VGA</span>
                <input
                  value={form.gpu}
                  onChange={(e) => setForm({ ...form, gpu: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Sistem Operasi</span>
                <input
                  value={form.os}
                  onChange={(e) => setForm({ ...form, os: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>IP Address</span>
                <input
                  value={form.ip_address}
                  onChange={(e) => setForm({ ...form, ip_address: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span>Software Terpasang (pisahkan dengan koma)</span>
                <input
                  value={form.installed_software}
                  onChange={(e) => setForm({ ...form, installed_software: e.target.value })}
                  placeholder="VS Code, Node.js, PostgreSQL"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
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
                  {saving ? 'Menyimpan...' : 'Simpan'}
                </button>
              </div>
        </form>
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(deleteTarget)}
        title="Hapus Workstation?"
        description={deleteTarget ? `Workstation ${deleteTarget.kode_komputer} akan dihapus.` : undefined}
        danger
        confirmLabel="Hapus"
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
