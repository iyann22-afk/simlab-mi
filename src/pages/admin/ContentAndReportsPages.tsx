import { useEffect, useState, type FormEvent } from 'react';
import { Download, ExternalLink, Printer, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import type { Announcement, AuditLog, GalleryItem, PracticumMaterial } from '../../types/database';
import { formatDateId, formatDateTimeId, getStatusBadgeClass } from '../../utils/format';
import { exportRowsToExcel } from '../../utils/importParser';
import { EmptyState, LoadingState } from '../../components/common/StateViews';

export function AnnouncementsAdminPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ title: '', category: 'Praktikum', content: '' });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data } = await supabase.from('announcements').select('*').order('created_at', { ascending: false });
    setItems((data ?? []) as Announcement[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handlePublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    const slug = `${form.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString().slice(-4)}`;
    await supabase.from('announcements').insert({
      title: form.title.trim(),
      slug,
      category: form.category,
      summary: form.content.trim().slice(0, 140),
      content: form.content.trim(),
      status: 'diterbitkan',
      publish_at: new Date().toISOString(),
      published_by: profile?.id ?? null,
    });
    setForm({ title: '', category: 'Praktikum', content: '' });
    await load();
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-white">Manajemen Pengumuman</h1>
      <form onSubmit={handlePublish} className="surface-admin space-y-3 rounded-2xl p-5 text-xs">
        <div className="grid gap-3 sm:grid-cols-3">
          <input
            required
            placeholder="Judul Pengumuman *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white sm:col-span-2"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            {['Praktikum', 'Perubahan Jadwal', 'Maintenance', 'Penutupan Ruangan', 'Jadwal TA', 'Workshop'].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <textarea
          required
          rows={3}
          placeholder="Isi pengumuman *"
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <button type="submit" className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950">
          Terbitkan Pengumuman
        </button>
      </form>

      {items.length === 0 ? (
        <EmptyState title="Belum Ada Pengumuman" />
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="surface-admin flex items-start justify-between gap-4 rounded-2xl p-4 text-xs">
              <div>
                <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(a.status)}`}>{a.status}</span>
                <p className="mt-1 font-display text-sm font-bold text-white">{a.title}</p>
                <p className="mt-1 text-slate-400">{a.content}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!supabase) return;
                  await supabase.from('announcements').delete().eq('id', a.id);
                  await load();
                }}
                className="text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MaterialsPage() {
  const { profile, can } = useAuth();
  const canWrite = can('materials.write');
  const [items, setItems] = useState<PracticumMaterial[]>([]);
  const [loading, setLoading] = useState(true);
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
    const { data } = await supabase.from('practicum_materials').select('*').order('created_at', { ascending: false });
    setItems((data ?? []) as PracticumMaterial[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    await supabase.from('practicum_materials').insert({
      ...form,
      title: form.title.trim(),
      external_url: form.external_url.trim() || null,
      description: form.description.trim() || null,
      author_id: profile?.id ?? null,
    });
    setForm({ ...form, title: '', external_url: '', description: '' });
    await load();
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-white">Pusat Materi Praktikum</h1>
      {canWrite ? (
        <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
          <input
            required
            placeholder="Judul Materi / Jobsheet *"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          />
          <select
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
            value={form.material_type}
            onChange={(e) => setForm({ ...form, material_type: e.target.value as PracticumMaterial['material_type'] })}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
          >
            {['pdf', 'jobsheet', 'video', 'source_code', 'dokumentasi', 'instalasi'].map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <input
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
  const [form, setForm] = useState({ title: '', category: 'Praktikum', image_url: '' });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const { data } = await supabase.from('galleries').select('*').order('created_at', { ascending: false });
    setItems((data ?? []) as GalleryItem[]);
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    await supabase.from('galleries').insert({
      title: form.title.trim(),
      category: form.category,
      image_url: form.image_url.trim(),
      uploaded_by: profile?.id ?? null,
    });
    setForm({ title: '', category: 'Praktikum', image_url: '' });
    await load();
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold text-white">Galeri Dokumentasi</h1>
      <form onSubmit={handleAdd} className="surface-admin grid gap-3 rounded-2xl p-5 text-xs sm:grid-cols-3">
        <input
          required
          placeholder="Judul Foto *"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
        />
        <input
          required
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
                  onClick={async () => {
                    if (!supabase) return;
                    await supabase.from('galleries').delete().eq('id', g.id);
                    await load();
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

export function ReportsPage() {
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const [summaryRows, setSummaryRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
    let q = supabase
      .from('inventory_items')
      .select('kode_inventaris, nama_barang, jumlah, jumlah_tersedia, kondisi, laboratory:laboratories(code, name), category:inventory_categories(name)');
    if (targetLabId) q = q.eq('laboratory_id', targetLabId);
    q.then(({ data }) => {
      const rows = (data ?? []).map((r: Record<string, unknown>) => ({
        kode_inventaris: r.kode_inventaris,
        nama_barang: r.nama_barang,
        kategori: (r.category as { name?: string } | null)?.name ?? '',
        laboratorium: (r.laboratory as { code?: string } | null)?.code ?? '',
        jumlah: r.jumlah,
        tersedia: r.jumlah_tersedia,
        kondisi: r.kondisi,
      }));
      setSummaryRows(rows);
      setLoading(false);
    });
  }, [selectedLab, laboratories.length]);

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Laporan &amp; Ekspor</h1>
          <p className="text-xs text-slate-400">Laporan aktual Software 1 &amp; Software 2 siap ekspor ke Excel dan PDF.</p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={summaryRows.length === 0}
            onClick={() => exportRowsToExcel(summaryRows, `laporan-simlab-${selectedLab}.xlsx`, 'Laporan')}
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

      {summaryRows.length === 0 ? (
        <EmptyState title="Belum Ada Data Laporan" description="Data laporan akan terisi otomatis seiring pengisian aset dan transaksi." />
      ) : (
        <div className="surface-admin overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Nama Barang</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Lab</th>
                <th className="px-4 py-3">Jumlah</th>
                <th className="px-4 py-3">Kondisi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {summaryRows.map((r, i) => (
                <tr key={i}>
                  <td className="px-4 py-2.5 font-mono text-cyan-300">{String(r.kode_inventaris)}</td>
                  <td className="px-4 py-2.5 text-white">{String(r.nama_barang)}</td>
                  <td className="px-4 py-2.5 text-slate-300">{String(r.kategori)}</td>
                  <td className="px-4 py-2.5 font-mono">{String(r.laboratorium)}</td>
                  <td className="px-4 py-2.5 font-mono">{String(r.jumlah)}</td>
                  <td className="px-4 py-2.5">{String(r.kondisi)}</td>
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

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    supabase
      .from('audit_logs')
      .select('*, actor:profiles(id, full_name, email, role)')
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setLogs((data ?? []) as AuditLog[]);
        setLoading(false);
      });
  }, []);

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-white">Audit Log Sistem</h1>
        <p className="text-xs text-slate-400">Rekam jejak aktivitas penting yang hanya dapat dilihat oleh Super Admin dan Kepala Lab.</p>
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

// Keep unused import guard clean
void formatDateId;
