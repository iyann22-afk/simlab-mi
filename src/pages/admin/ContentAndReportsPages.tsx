import { useEffect, useState, type FormEvent } from 'react';
import { Download, ExternalLink, Pencil, Printer, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import type { Announcement, AuditLog, GalleryItem, PracticumMaterial } from '../../types/database';
import { formatDateId, formatDateTimeId, getStatusBadgeClass } from '../../utils/format';
import { exportRowsToExcel } from '../../utils/importParser';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog } from '../../components/common/ModalDialog';

export function AnnouncementsAdminPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Announcement | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Praktikum',
    content: '',
    status: 'draft' as Announcement['status'],
    publish_at: '',
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('announcements')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setItems((data ?? []) as Announcement[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setForm({ title: '', category: 'Praktikum', content: '', status: 'draft', publish_at: '' });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);

    const payload = {
      title: form.title.trim(),
      category: form.category,
      summary: form.content.trim().slice(0, 140),
      content: form.content.trim(),
      status: form.status,
      publish_at:
        form.status === 'terjadwal' && form.publish_at
          ? new Date(form.publish_at).toISOString()
          : form.status === 'diterbitkan'
            ? new Date().toISOString()
            : null,
      published_by: form.status === 'diterbitkan' ? profile?.id ?? null : null,
    };

    if (editingId) {
      const { error: err } = await supabase.from('announcements').update(payload).eq('id', editingId);
      if (err) {
        setError(err.message);
        return;
      }
    } else {
      const slug = `${form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${crypto.randomUUID().slice(0, 4)}`;
      const { error: err } = await supabase.from('announcements').insert({ ...payload, slug });
      if (err) {
        setError(err.message);
        return;
      }
    }
    resetForm();
    await load();
  };

  const changeStatus = async (ann: Announcement, status: Announcement['status']) => {
    if (!supabase) return;
    const { error: err } = await supabase
      .from('announcements')
      .update({
        status,
        publish_at: status === 'diterbitkan' ? new Date().toISOString() : ann.publish_at,
      })
      .eq('id', ann.id);
    if (err) setError(err.message);
    else await load();
  };

  if (loading) return <LoadingState />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-white">Manajemen Pengumuman</h1>
      {error ? <ErrorState message={error} onRetry={load} /> : null}

      <form onSubmit={handleSave} className="surface-admin space-y-3 rounded-2xl p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            required
            aria-label="Judul pengumuman"
            placeholder="Judul Pengumuman *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white sm:col-span-2"
          />
          <select
            aria-label="Kategori pengumuman"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            {['Praktikum', 'Perubahan Jadwal', 'Maintenance', 'Penutupan Ruangan', 'Jadwal TA', 'Workshop'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Status pengumuman"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value as Announcement['status'] })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            <option value="draft">Draft</option>
            <option value="terjadwal">Terjadwal</option>
            <option value="diterbitkan">Diterbitkan</option>
            <option value="diarsipkan">Diarsipkan</option>
          </select>
        </div>

        {form.status === 'terjadwal' ? (
          <label className="block space-y-1">
            <span>Jadwal Publikasi</span>
            <input
              type="datetime-local"
              value={form.publish_at}
              onChange={(e) => setForm({ ...form, publish_at: e.target.value })}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>
        ) : null}

        <textarea
          required
          rows={3}
          aria-label="Isi pengumuman"
          placeholder="Isi pengumuman *"
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <div className="flex gap-2">
          <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
            {editingId ? 'Simpan Perubahan' : 'Simpan Pengumuman'}
          </button>
          {editingId ? (
            <button type="button" onClick={resetForm} className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300">
              Batal Edit
            </button>
          ) : null}
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState title="Belum Ada Pengumuman" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="surface-admin flex flex-wrap items-start justify-between gap-4 rounded-2xl p-4 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(a.status)}`}>{a.status}</span>
                  <span className="text-slate-400">{a.category}</span>
                  {a.publish_at ? <span className="text-slate-500">{formatDateId(a.publish_at)}</span> : null}
                </div>
                <p className="mt-1 font-display text-sm font-bold text-white">{a.title}</p>
                <p className="mt-1 text-slate-400">{a.content}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {a.status !== 'diterbitkan' ? (
                  <button
                    type="button"
                    onClick={() => changeStatus(a, 'diterbitkan')}
                    className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-emerald-300"
                  >
                    Terbitkan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => changeStatus(a, 'diarsipkan')}
                    className="rounded-lg bg-slate-700 px-2.5 py-1 text-slate-200"
                  >
                    Arsipkan
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`Edit ${a.title}`}
                  onClick={() => {
                    setEditingId(a.id);
                    setForm({
                      title: a.title,
                      category: a.category,
                      content: a.content,
                      status: a.status,
                      publish_at: a.publish_at ? a.publish_at.slice(0, 16) : '',
                    });
                  }}
                  className="rounded-lg p-1.5 text-cyan-300 hover:bg-slate-800"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label={`Hapus ${a.title}`}
                  onClick={() => setDeleteTarget(a)}
                  className="rounded-lg p-1.5 text-rose-300 hover:bg-slate-800"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ActionReasonDialog
        open={Boolean(deleteTarget)}
        title="Hapus Pengumuman?"
        description={deleteTarget ? `Pengumuman "${deleteTarget.title}" akan dihapus permanen.` : undefined}
        danger
        confirmLabel="Hapus"
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!supabase || !deleteTarget) return;
          const { error: err } = await supabase.from('announcements').delete().eq('id', deleteTarget.id);
          if (err) throw new Error(err.message);
          await load();
        }}
      />
    </div>
  );
}

export function MaterialsPage() {
  const { profile, can } = useAuth();
  const canWrite = can('materials.write');
  const [items, setItems] = useState<PracticumMaterial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'Pemrograman Web',
    material_type: 'pdf' as PracticumMaterial['material_type'],
    external_url: '',
    description: '',
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('practicum_materials')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setItems((data ?? []) as PracticumMaterial[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    const { error: err } = await supabase.from('practicum_materials').insert({
      ...form,
      title: form.title.trim(),
      external_url: form.external_url.trim() || null,
      description: form.description.trim() || null,
      author_id: profile?.id ?? null,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setForm({ ...form, title: '', external_url: '', description: '' });
    await load();
  };

  if (loading) return <LoadingState />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-white">Pusat Materi Praktikum</h1>
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      {canWrite ? (
        <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
          <input
            required
            aria-label="Judul materi"
            placeholder="Judul Materi / Jobsheet *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <select
            aria-label="Kategori materi"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            {[
              'Pemrograman Dasar',
              'Pemrograman Web',
              'Basis Data',
              'Jaringan Komputer',
              'Sistem Operasi',
              'UI/UX',
              'Mobile Development',
              'IoT',
              'Hardware dan Elektronika',
            ].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            aria-label="Tipe materi"
            value={form.material_type}
            onChange={(e) => setForm({ ...form, material_type: e.target.value as PracticumMaterial['material_type'] })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            {['pdf', 'jobsheet', 'video', 'source_code', 'dokumentasi', 'instalasi'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input
            aria-label="Tautan materi"
            placeholder="Tautan Materi / Repositori"
            value={form.external_url}
            onChange={(e) => setForm({ ...form, external_url: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white sm:col-span-2"
          />
          <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
            Tambah Materi
          </button>
        </form>
      ) : null}

      {items.length === 0 ? (
        <EmptyState title="Belum Ada Materi Praktikum" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((m) => (
            <div key={m.id} className="surface-admin space-y-2 rounded-2xl p-4 text-xs">
              <span className="font-mono text-[10px] uppercase text-teal-300">{m.category} · {m.material_type}</span>
              <p className="font-display text-sm font-bold text-white">{m.title}</p>
              {m.external_url ? (
                <a href={m.external_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-cyan-300 hover:underline">
                  Buka Tautan <ExternalLink className="h-3 w-3" />
                </a>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function GalleriesAdminPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', category: 'Praktikum', image_url: '' });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('galleries')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setItems((data ?? []) as GalleryItem[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setError(null);
    const { error: err } = await supabase.from('galleries').insert({
      title: form.title.trim(),
      category: form.category,
      image_url: form.image_url.trim(),
      uploaded_by: profile?.id ?? null,
    });
    if (err) {
      setError(err.message);
      return;
    }
    setForm({ title: '', category: 'Praktikum', image_url: '' });
    await load();
  };

  if (loading) return <LoadingState />;
  if (error && items.length === 0) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-white">Galeri Dokumentasi</h1>
      {error ? <ErrorState message={error} onRetry={load} /> : null}
      <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
        <input
          required
          aria-label="Judul foto"
          placeholder="Judul Foto *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          required
          aria-label="URL gambar"
          placeholder="URL Gambar *"
          value={form.image_url}
          onChange={(e) => setForm({ ...form, image_url: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
          Tambah Foto
        </button>
      </form>
      {items.length === 0 ? (
        <EmptyState title="Belum Ada Dokumentasi Galeri" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {items.map((g) => (
            <div key={g.id} className="surface-admin overflow-hidden rounded-2xl text-xs">
              <img src={g.image_url} alt={g.title} className="h-40 w-full object-cover" />
              <div className="flex items-center justify-between p-3">
                <span className="font-semibold text-white">{g.title}</span>
                <button
                  type="button"
                  aria-label={`Hapus foto ${g.title}`}
                  onClick={async () => {
                    if (!supabase) return;
                    const { error: delErr } = await supabase.from('galleries').delete().eq('id', g.id);
                    if (delErr) setError(delErr.message);
                    else await load();
                  }}
                  className="text-rose-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

type ReportCategory =
  | 'inventaris'
  | 'peminjaman'
  | 'keterlambatan'
  | 'maintenance'
  | 'helpdesk'
  | 'penggunaan_ruangan'
  | 'sop';

const REPORT_TABS: Array<{ key: ReportCategory; label: string }> = [
  { key: 'inventaris', label: 'Inventaris' },
  { key: 'peminjaman', label: 'Peminjaman' },
  { key: 'keterlambatan', label: 'Keterlambatan' },
  { key: 'maintenance', label: 'Maintenance' },
  { key: 'helpdesk', label: 'Helpdesk' },
  { key: 'penggunaan_ruangan', label: 'Penggunaan Ruangan' },
  { key: 'sop', label: 'SOP' },
];

export function ReportsPage() {
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const [reportTab, setReportTab] = useState<ReportCategory>('inventaris');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);

    try {
      let dataRows: Record<string, unknown>[] = [];
      if (reportTab === 'inventaris') {
        let q = supabase
          .from('inventory_items')
          .select('kode_inventaris, nama_barang, jumlah, jumlah_tersedia, kondisi, laboratory:laboratories(code), category:inventory_categories(name)');
        if (targetLabId) q = q.eq('laboratory_id', targetLabId);
        const { data, error: err } = await q;
        if (err) throw err;
        dataRows = (data ?? []).map((r: Record<string, unknown>) => ({
          kode: r.kode_inventaris,
          nama: r.nama_barang,
          kategori: (r.category as { name?: string } | null)?.name ?? '—',
          lab: (r.laboratory as { code?: string } | null)?.code ?? '—',
          jumlah: r.jumlah,
          tersedia: r.jumlah_tersedia,
          status: r.kondisi,
        }));
      } else if (reportTab === 'peminjaman' || reportTab === 'keterlambatan') {
        let q = supabase
          .from('loans')
          .select('loan_code, purpose, loan_date, planned_return_date, status, laboratory:laboratories(code), borrower:profiles!loans_borrower_id_fkey(full_name)');
        if (targetLabId) q = q.eq('laboratory_id', targetLabId);
        const { data, error: err } = await q;
        if (err) throw err;
        const today = new Date().toISOString().slice(0, 10);
        dataRows = (data ?? [])
          .filter((r: Record<string, unknown>) => {
            if (reportTab === 'keterlambatan') {
              return (
                (r.status === 'dipinjam' || r.status === 'terlambat') &&
                String(r.planned_return_date) < today
              );
            }
            return true;
          })
          .map((r: Record<string, unknown>) => ({
            kode: r.loan_code,
            peminjam: (r.borrower as { full_name?: string } | null)?.full_name ?? '—',
            keperluan: r.purpose,
            lab: (r.laboratory as { code?: string } | null)?.code ?? '—',
            tgl_pinjam: r.loan_date,
            jatuh_tempo: r.planned_return_date,
            status: r.status,
          }));
      } else if (reportTab === 'maintenance') {
        let q = supabase
          .from('maintenance_records')
          .select('maintenance_date, maintenance_type, issue_description, cost, status, laboratory:laboratories(code)');
        if (targetLabId) q = q.eq('laboratory_id', targetLabId);
        const { data, error: err } = await q;
        if (err) throw err;
        dataRows = (data ?? []).map((r: Record<string, unknown>) => ({
          tanggal: r.maintenance_date,
          jenis: r.maintenance_type,
          masalah: r.issue_description,
          lab: (r.laboratory as { code?: string } | null)?.code ?? '—',
          biaya: r.cost,
          status: r.status,
        }));
      } else if (reportTab === 'helpdesk') {
        let q = supabase
          .from('helpdesk_tickets')
          .select('ticket_number, category, description, reported_at, status, laboratory:laboratories(code)');
        if (targetLabId) q = q.eq('laboratory_id', targetLabId);
        const { data, error: err } = await q;
        if (err) throw err;
        dataRows = (data ?? []).map((r: Record<string, unknown>) => ({
          tiket: r.ticket_number,
          kategori: r.category,
          deskripsi: r.description,
          lab: (r.laboratory as { code?: string } | null)?.code ?? '—',
          dilaporkan: formatDateId(String(r.reported_at)),
          status: r.status,
        }));
      } else if (reportTab === 'penggunaan_ruangan') {
        let q = supabase
          .from('schedules')
          .select('title, activity_type, schedule_date, start_time, end_time, status, laboratory:laboratories(code)');
        if (targetLabId) q = q.eq('laboratory_id', targetLabId);
        const { data, error: err } = await q;
        if (err) throw err;
        dataRows = (data ?? []).map((r: Record<string, unknown>) => ({
          kegiatan: r.title,
          jenis: r.activity_type,
          lab: (r.laboratory as { code?: string } | null)?.code ?? '—',
          tanggal: r.schedule_date,
          waktu: `${String(r.start_time).slice(0, 5)}-${String(r.end_time).slice(0, 5)}`,
          status: r.status,
        }));
      } else if (reportTab === 'sop') {
        let q = supabase
          .from('sop_documents')
          .select('doc_code, title, version_number, effective_date, status, laboratory:laboratories(code)');
        if (targetLabId) q = q.eq('laboratory_id', targetLabId);
        const { data, error: err } = await q;
        if (err) throw err;
        dataRows = (data ?? []).map((r: Record<string, unknown>) => ({
          kode: r.doc_code,
          judul: r.title,
          versi: r.version_number,
          lab: (r.laboratory as { code?: string } | null)?.code ?? 'SW1 & SW2',
          berlaku: r.effective_date ?? '—',
          status: r.status,
        }));
      }
      setRows(dataRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat laporan');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadReport();
  }, [selectedLab, reportTab, laboratories.length]);

  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Laporan &amp; Ekspor</h1>
          <p className="text-xs text-slate-400">
            Laporan operasional terintegrasi Software 1 &amp; Software 2 siap ekspor ke Excel dan PDF.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={rows.length === 0}
            onClick={() => exportRowsToExcel(rows, `laporan-${reportTab}-${selectedLab}.xlsx`, reportTab)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Ekspor Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-200"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak / PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {REPORT_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setReportTab(t.key)}
            className={`rounded-xl border px-3 py-1.5 font-medium ${
              reportTab === t.key
                ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300'
                : 'border-slate-800 bg-slate-900 text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReport} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Laporan"
          description="Data laporan untuk kategori ini akan tampil setelah tersedia di database."
        />
      ) : (
        <div className="surface-admin overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
              <tr>
                {columns.map((col) => (
                  <th key={col} className="px-4 py-3 uppercase">
                    {col.replace(/_/g, ' ')}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((r, i) => (
                <tr key={i}>
                  {columns.map((col) => (
                    <td key={col} className="px-4 py-2.5 text-slate-200">
                      {String(r[col] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AuditLogPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('audit_logs')
      .select('*, actor:profiles(id, full_name, email, role)')
      .order('created_at', { ascending: false })
      .limit(100);
    if (err) setError(err.message);
    else setLogs((data ?? []) as AuditLog[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Audit Log Sistem</h1>
        <p className="text-xs text-slate-400">
          Rekam jejak aktivitas server-side yang hanya dapat dibaca oleh Super Admin dan Kepala Lab.
        </p>
      </div>
      {logs.length === 0 ? (
        <EmptyState title="Belum Ada Audit Log" />
      ) : (
        <div className="surface-admin overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
              <tr>
                <th className="px-4 py-3">Waktu</th>
                <th className="px-4 py-3">Aktor</th>
                <th className="px-4 py-3">Aksi</th>
                <th className="px-4 py-3">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-slate-400">{formatDateTimeId(l.created_at)}</td>
                  <td className="px-4 py-2.5 text-slate-200">{l.actor?.full_name ?? l.actor_role ?? 'Sistem'}</td>
                  <td className="px-4 py-2.5 font-mono text-cyan-300">{l.action}</td>
                  <td className="px-4 py-2.5 text-slate-300">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
