import { useEffect, useState, type FormEvent } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type {
  HelpdeskTicket,
  InventoryCategory,
  MaintenanceRecord,
  SoftwareCatalogItem,
} from '../../types/database';
import { formatDateId, getStatusBadgeClass, HELPDESK_STATUS_LABELS } from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

export function CategoriesPage() {
  const { can } = useAuth();
  const canWrite = can('inventory.write');
  const [items, setItems] = useState<InventoryCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [isBorrowable, setIsBorrowable] = useState(true);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from('inventory_categories').select('*').order('sort_order');
    if (err) setError(err.message);
    else setItems((data ?? []) as InventoryCategory[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    const { error: err } = await supabase.from('inventory_categories').insert({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      is_borrowable: isBorrowable,
      sort_order: items.length + 1,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setCode('');
    setName('');
    await load();
  };

  if (loading) return <LoadingState />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Kategori Barang Inventaris</h1>
        <p className="text-xs text-slate-400">Kategori standar SIMLAB MI untuk pengelompokan dan validasi import.</p>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {canWrite ? (
        <form onSubmit={handleAdd} className="surface-admin flex flex-wrap items-center gap-3 rounded-2xl p-4 text-xs">
          <input
            required
            aria-label="Kode kategori"
            placeholder="Kode (cth: IOT)"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <input
            required
            aria-label="Nama kategori"
            placeholder="Nama Kategori *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <label className="flex items-center gap-2 text-slate-300">
            <input type="checkbox" checked={isBorrowable} onChange={(e) => setIsBorrowable(e.target.checked)} />
            Dapat dipinjam
          </label>
          <button type="submit" className="inline-flex items-center gap-1 rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
            <Plus className="h-3.5 w-3.5" /> Tambah
          </button>
        </form>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title="Belum Ada Kategori Barang" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((cat) => (
            <div key={cat.id} className="surface-admin flex items-center justify-between rounded-2xl p-4 text-xs">
              <div>
                <span className="font-mono text-cyan-300">{cat.code}</span>
                <p className="font-display text-sm font-bold text-white">{cat.name}</p>
                <span className="text-[11px] text-slate-400">
                  {cat.is_borrowable ? 'Dapat dipinjam' : 'Aset tetap ruangan'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SoftwareCatalogPage() {
  const { profile, can } = useAuth();
  const canWrite = can('software.write');
  const [items, setItems] = useState<SoftwareCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    category: 'Pemrograman',
    version: '',
    license_type: 'Open Source / Edukasi',
    os_support: 'Windows / Linux',
    available_sw1: false,
    available_sw2: false,
    docs_url: '',
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from('software_catalog').select('*').order('name');
    if (err) setError(err.message);
    else setItems((data ?? []) as SoftwareCatalogItem[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    const { error: err } = await supabase.from('software_catalog').insert({
      ...form,
      name: form.name.trim(),
      version: form.version.trim() || null,
      docs_url: form.docs_url.trim() || null,
      confirmed_by: profile?.id ?? null,
      confirmed_at: new Date().toISOString(),
    });
    if (err) {
      setError(err.message);
      return;
    }
    setForm({ ...form, name: '', version: '', docs_url: '' });
    await load();
  };

  if (loading) return <LoadingState />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Katalog Software Praktikum</h1>
        <p className="text-xs text-slate-400">
          Daftar aplikasi terkonfirmasi oleh admin/teknisi untuk Software 1 dan Software 2.
        </p>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : null}

      {canWrite ? (
        <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
          <input
            required
            aria-label="Nama Software"
            placeholder="Nama Software *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <select
            aria-label="Kategori Software"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            {[
              'Pemrograman',
              'Database',
              'Web Development',
              'Mobile Development',
              'UI/UX',
              'Jaringan',
              'Sistem Operasi',
              'IoT',
              'Hardware',
            ].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            aria-label="Versi Software"
            placeholder="Versi"
            value={form.version}
            onChange={(e) => setForm({ ...form, version: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <label className="flex items-center gap-2 text-slate-300">
            <input type="checkbox" checked={form.available_sw1} onChange={(e) => setForm({ ...form, available_sw1: e.target.checked })} />
            Tersedia di Software 1
          </label>
          <label className="flex items-center gap-2 text-slate-300">
            <input type="checkbox" checked={form.available_sw2} onChange={(e) => setForm({ ...form, available_sw2: e.target.checked })} />
            Tersedia di Software 2
          </label>
          <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
            Simpan Software
          </button>
        </form>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title="Belum Ada Software Terkonfirmasi" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((sw) => (
            <div key={sw.id} className="surface-admin flex items-start justify-between rounded-2xl p-4 text-xs">
              <div>
                <span className="font-mono text-[10px] text-teal-300">{sw.category}</span>
                <p className="font-display text-sm font-bold text-white">
                  {sw.name} {sw.version ? `v${sw.version}` : ''}
                </p>
                <p className="mt-1 text-slate-400">
                  SW1: {sw.available_sw1 ? 'Ya' : 'Tidak'} · SW2: {sw.available_sw2 ? 'Ya' : 'Tidak'}
                </p>
              </div>
              {canWrite ? (
                <button
                  type="button"
                  aria-label={`Hapus ${sw.name}`}
                  onClick={async () => {
                    if (!supabase) return;
                    const { error: delErr } = await supabase.from('software_catalog').delete().eq('id', sw.id);
                    if (delErr) setError(delErr.message);
                    else await load();
                  }}
                  className="text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MaintenancePage() {
  const { profile } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const [records, setRecords] = useState<MaintenanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    laboratory_id: '',
    maintenance_date: new Date().toISOString().slice(0, 10),
    maintenance_type: 'Pembersihan CPU',
    issue_description: '',
    action_taken: '',
    cost: 0,
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
    let q = supabase
      .from('maintenance_records')
      .select('*, laboratory:laboratories(id, code, name)')
      .order('maintenance_date', { ascending: false });
    if (targetLabId) q = q.eq('laboratory_id', targetLabId);
    const { data, error: err } = await q;
    if (err) setError(err.message);
    else setRecords((data ?? []) as MaintenanceRecord[]);
    setLoading(false);
  };

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      laboratory_id: (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '',
    }));
    void load();
  }, [selectedLab, laboratories.length]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    setError(null);
    const { error: err } = await supabase.from('maintenance_records').insert({
      ...form,
      technician_id: profile.id,
      status: 'selesai',
    });
    if (err) {
      setError(err.message);
      return;
    }
    await recordAuditLog({
      actorId: profile.id,
      action: 'CREATE_MAINTENANCE',
      entityTable: 'maintenance_records',
      summary: `Mencatat maintenance: ${form.maintenance_type}`,
    });
    setForm({ ...form, issue_description: '', action_taken: '', cost: 0 });
    await load();
  };

  if (loading) return <LoadingState />;
  if (error && records.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Maintenance &amp; Perawatan</h1>
        <p className="text-xs text-slate-400">Catatan pemeliharaan perangkat untuk Software 1 dan Software 2.</p>
      </div>

      {error ? <ErrorState message={error} onRetry={load} /> : null}

      <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
        <select
          required
          aria-label="Laboratorium maintenance"
          value={form.laboratory_id}
          onChange={(e) => setForm({ ...form, laboratory_id: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        >
          {laboratories.map((lab) => (
            <option key={lab.id} value={lab.id}>{lab.name} ({lab.code})</option>
          ))}
        </select>
        <input
          type="date"
          required
          aria-label="Tanggal maintenance"
          value={form.maintenance_date}
          onChange={(e) => setForm({ ...form, maintenance_date: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          required
          aria-label="Jenis pemeliharaan"
          placeholder="Jenis Pemeliharaan *"
          value={form.maintenance_type}
          onChange={(e) => setForm({ ...form, maintenance_type: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          required
          aria-label="Deskripsi masalah"
          placeholder="Masalah *"
          value={form.issue_description}
          onChange={(e) => setForm({ ...form, issue_description: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          aria-label="Tindakan perbaikan"
          placeholder="Tindakan Perbaikan"
          value={form.action_taken}
          onChange={(e) => setForm({ ...form, action_taken: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
          Catat Maintenance
        </button>
      </form>

      {records.length === 0 ? (
        <EmptyState title="Belum Ada Catatan Maintenance" />
      ) : (
        <div className="space-y-2.5">
          {records.map((r) => (
            <div key={r.id} className="surface-admin flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
              <div>
                <span className="font-mono text-cyan-300">{r.laboratory?.code} · {formatDateId(r.maintenance_date)}</span>
                <p className="font-display text-sm font-bold text-white">{r.maintenance_type}</p>
                <p className="text-slate-400">{r.issue_description} → {r.action_taken || '—'}</p>
              </div>
              <span className={`rounded-full border px-2.5 py-0.5 ${getStatusBadgeClass(r.status)}`}>{r.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function HelpdeskPage() {
  const { profile, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const canHandle = can('helpdesk.handle');

  const [tickets, setTickets] = useState<HelpdeskTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    laboratory_id: '',
    category: 'Komputer tidak menyala',
    description: '',
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
    let q = supabase
      .from('helpdesk_tickets')
      .select('*, laboratory:laboratories(id, code, name)')
      .order('reported_at', { ascending: false });
    if (targetLabId) q = q.eq('laboratory_id', targetLabId);
    const { data, error: err } = await q;
    if (err) setError(err.message);
    else setTickets((data ?? []) as HelpdeskTicket[]);
    setLoading(false);
  };

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      laboratory_id: (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '',
    }));
    void load();
  }, [selectedLab, laboratories.length]);

  const submitTicket = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    setError(null);
    const { error: err } = await supabase.from('helpdesk_tickets').insert({
      ticket_number: `TKT-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      reporter_id: profile.id,
      laboratory_id: form.laboratory_id,
      category: form.category,
      description: form.description.trim(),
      status: 'menunggu',
    });
    if (err) setError(err.message);
    else {
      setForm({ ...form, description: '' });
      await load();
    }
  };

  const resolveTicket = async (ticket: HelpdeskTicket, nextStatus: 'diproses' | 'selesai') => {
    if (!supabase || !profile) return;
    const { error: err } = await supabase
      .from('helpdesk_tickets')
      .update({
        status: nextStatus,
        assigned_to: profile.id,
        resolved_at: nextStatus === 'selesai' ? new Date().toISOString() : null,
      })
      .eq('id', ticket.id);
    if (err) setError(err.message);
    else await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Laporan Kerusakan &amp; Helpdesk</h1>
        <p className="text-xs text-slate-400">Pelaporan kendala perangkat ke teknisi laboratorium.</p>
      </div>

      <form onSubmit={submitTicket} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-4">
        <select
          required
          aria-label="Laboratorium tiket"
          value={form.laboratory_id}
          onChange={(e) => setForm({ ...form, laboratory_id: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        >
          {laboratories.map((lab) => (
            <option key={lab.id} value={lab.id}>{lab.name}</option>
          ))}
        </select>
        <select
          aria-label="Kategori kerusakan"
          value={form.category}
          onChange={(e) => setForm({ ...form, category: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        >
          {[
            'Komputer tidak menyala',
            'Keyboard rusak',
            'Mouse rusak',
            'Monitor bermasalah',
            'Internet tidak stabil',
            'Aplikasi error',
            'Perangkat hardware rusak',
            'Masalah lainnya',
          ].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <input
          required
          aria-label="Deskripsi kendala"
          placeholder="Deskripsi kendala (sebutkan kode PC/meja) *"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
          Kirim Laporan
        </button>
      </form>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : tickets.length === 0 ? (
        <EmptyState title="Belum Ada Tiket Kerusakan" />
      ) : (
        <div className="space-y-2.5">
          {tickets.map((t) => (
            <div key={t.id} className="surface-admin flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-cyan-300">{t.ticket_number}</span>
                  <span className="text-slate-400">{t.laboratory?.code}</span>
                  <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(t.status)}`}>
                    {HELPDESK_STATUS_LABELS[t.status]}
                  </span>
                </div>
                <p className="mt-1 font-semibold text-white">{t.category}</p>
                <p className="text-slate-300">{t.description}</p>
              </div>
              {canHandle && t.status !== 'selesai' ? (
                <div className="flex gap-2">
                  {t.status === 'menunggu' ? (
                    <button
                      type="button"
                      onClick={() => resolveTicket(t, 'diproses')}
                      className="rounded-lg bg-cyan-500/20 px-3 py-1.5 text-cyan-200"
                    >
                      Proses
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => resolveTicket(t, 'selesai')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-emerald-300"
                  >
                    <Check className="h-3.5 w-3.5" /> Selesai
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
