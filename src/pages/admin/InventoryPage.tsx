import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Download, Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { InventoryCategory, InventoryCondition, InventoryItem } from '../../types/database';
import { CONDITION_LABELS, formatDateId, formatDateTimeId, getStatusBadgeClass } from '../../utils/format';
import { exportRowsToExcel } from '../../utils/importParser';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';

const PAGE_SIZE = 15;

interface AssetHistoryRow {
  id: string;
  action_type: string;
  note: string | null;
  created_at: string;
}

const EMPTY_FORM = {
  kode_inventaris: '',
  nama_barang: '',
  category_id: '',
  laboratory_id: '',
  merek: '',
  model: '',
  nomor_seri: '',
  spesifikasi: '',
  jumlah: 1,
  satuan: 'unit',
  kondisi: 'baik' as InventoryCondition,
  tanggal_pengadaan: '',
  sumber_pengadaan: '',
  lokasi_detail: '',
  keterangan: '',
  is_individual_unit: true,
  is_borrowable: false,
};

export function InventoryPage() {
  const { profile, role, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const canWrite = can('inventory.write');
  const isTechOnly = !canWrite && role === 'teknisi';
  const canUpdateCondition = canWrite || isTechOnly;

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [categories, setCategories] = useState<InventoryCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [conditionFilter, setConditionFilter] = useState('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null);
  const [historyRows, setHistoryRows] = useState<AssetHistoryRow[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<InventoryItem | null>(null);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
      let invQuery = supabase
        .from('inventory_items')
        .select('*, laboratory:laboratories(id, code, name), category:inventory_categories(id, code, name)')
        .order('created_at', { ascending: false });
      if (targetLabId) invQuery = invQuery.eq('laboratory_id', targetLabId);

      const [invRes, catRes] = await Promise.all([
        invQuery,
        supabase.from('inventory_categories').select('*').order('sort_order', { ascending: true }),
      ]);
      if (invRes.error) throw invRes.error;
      if (catRes.error) throw catRes.error;
      setItems((invRes.data ?? []) as InventoryItem[]);
      setCategories((catRes.data ?? []) as InventoryCategory[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat inventaris');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedLab, laboratories.length]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category_id !== categoryFilter) return false;
      if (conditionFilter !== 'ALL' && item.kondisi !== conditionFilter) return false;
      if (!q) return true;
      return (
        item.kode_inventaris.toLowerCase().includes(q) ||
        item.nama_barang.toLowerCase().includes(q) ||
        (item.merek ?? '').toLowerCase().includes(q) ||
        (item.nomor_seri ?? '').toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, conditionFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const openCreate = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0]?.id ?? '',
      laboratory_id:
        (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: InventoryItem) => {
    setEditingItem(item);
    setForm({
      kode_inventaris: item.kode_inventaris,
      nama_barang: item.nama_barang,
      category_id: item.category_id,
      laboratory_id: item.laboratory_id,
      merek: item.merek ?? '',
      model: item.model ?? '',
      nomor_seri: item.nomor_seri ?? '',
      spesifikasi: item.spesifikasi ?? '',
      jumlah: item.jumlah,
      satuan: item.satuan,
      kondisi: item.kondisi,
      tanggal_pengadaan: item.tanggal_pengadaan ?? '',
      sumber_pengadaan: item.sumber_pengadaan ?? '',
      lokasi_detail: item.lokasi_detail ?? '',
      keterangan: item.keterangan ?? '',
      is_individual_unit: item.is_individual_unit,
      is_borrowable: item.is_borrowable,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openDetail = async (item: InventoryItem) => {
    setDetailItem(item);
    setHistoryRows([]);
    if (!supabase) return;
    const { data } = await supabase
      .from('asset_history')
      .select('id, action_type, note, created_at')
      .eq('inventory_item_id', item.id)
      .order('created_at', { ascending: false })
      .limit(20);
    setHistoryRows((data ?? []) as AssetHistoryRow[]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setFormError(null);

    if (!isTechOnly) {
      if (!form.kode_inventaris.trim() || !form.nama_barang.trim()) {
        setFormError('Kode inventaris dan nama barang wajib diisi.');
        return;
      }
      if (form.jumlah < 0) {
        setFormError('Jumlah tidak boleh negatif.');
        return;
      }
      if (editingItem) {
        const borrowedCount = editingItem.jumlah - editingItem.jumlah_tersedia;
        if (Number(form.jumlah) < borrowedCount) {
          setFormError(
            `Jumlah tidak dapat dikurangi di bawah unit yang sedang dipinjam (${borrowedCount} unit).`
          );
          return;
        }
      }
    }

    setSaving(true);
    try {
      if (editingItem && isTechOnly) {
        const techPayload = {
          kondisi: form.kondisi,
          lokasi_detail: form.lokasi_detail.trim() || null,
          keterangan: form.keterangan.trim() || null,
          updated_by: profile?.id ?? null,
        };
        const { error: upErr } = await supabase
          .from('inventory_items')
          .update(techPayload)
          .eq('id', editingItem.id);
        if (upErr) throw upErr;

        await supabase.from('asset_history').insert({
          inventory_item_id: editingItem.id,
          action_type: 'TECH_UPDATE',
          new_data: techPayload,
          note: `Kondisi/lokasi diperbarui teknisi ${profile?.full_name ?? ''}`,
          changed_by: profile?.id ?? null,
        });
        await recordAuditLog({
          actorId: profile?.id,
          action: 'TECH_UPDATE_INVENTORY',
          entityTable: 'inventory_items',
          entityId: editingItem.id,
          summary: `Teknisi memperbarui kondisi ${editingItem.kode_inventaris} -> ${form.kondisi}`,
        });
      } else {
        const payload = {
          kode_inventaris: form.kode_inventaris.trim().toUpperCase(),
          nama_barang: form.nama_barang.trim(),
          category_id: form.category_id,
          laboratory_id: form.laboratory_id,
          merek: form.merek.trim() || null,
          model: form.model.trim() || null,
          nomor_seri: form.nomor_seri.trim() || null,
          spesifikasi: form.spesifikasi.trim() || null,
          jumlah: Number(form.jumlah),
          satuan: form.satuan.trim() || 'unit',
          kondisi: form.kondisi,
          tanggal_pengadaan: form.tanggal_pengadaan || null,
          sumber_pengadaan: form.sumber_pengadaan.trim() || null,
          lokasi_detail: form.lokasi_detail.trim() || null,
          keterangan: form.keterangan.trim() || null,
          is_individual_unit: form.is_individual_unit,
          is_borrowable: form.is_borrowable,
          updated_by: profile?.id ?? null,
        };

        if (editingItem) {
          const { error: upErr } = await supabase
            .from('inventory_items')
            .update(payload)
            .eq('id', editingItem.id);
          if (upErr) throw upErr;

          await supabase.from('asset_history').insert({
            inventory_item_id: editingItem.id,
            action_type: 'UPDATE',
            new_data: payload,
            note: `Diperbarui oleh ${profile?.full_name ?? 'admin'}`,
            changed_by: profile?.id ?? null,
          });
          await recordAuditLog({
            actorId: profile?.id,
            action: 'UPDATE_INVENTORY',
            entityTable: 'inventory_items',
            entityId: editingItem.id,
            summary: `Memperbarui aset ${payload.kode_inventaris} (${payload.nama_barang})`,
          });
        } else {
          const { data: inserted, error: inErr } = await supabase
            .from('inventory_items')
            .insert({
              ...payload,
              jumlah_tersedia: Number(form.jumlah),
              created_by: profile?.id ?? null,
            })
            .select('id')
            .single();
          if (inErr) throw inErr;

          if (inserted?.id) {
            await supabase.from('asset_history').insert({
              inventory_item_id: inserted.id,
              action_type: 'CREATE',
              new_data: payload,
              note: 'Input inventaris baru',
              changed_by: profile?.id ?? null,
            });
            await recordAuditLog({
              actorId: profile?.id,
              action: 'CREATE_INVENTORY',
              entityTable: 'inventory_items',
              entityId: inserted.id,
              summary: `Menambah aset ${payload.kode_inventaris} (${payload.nama_barang})`,
            });
          }
        }
      }

      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data inventaris');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!supabase || !deleteTarget) return;
    const { error: delErr } = await supabase
      .from('inventory_items')
      .delete()
      .eq('id', deleteTarget.id);
    if (delErr) throw new Error(delErr.message);

    await recordAuditLog({
      actorId: profile?.id,
      action: 'DELETE_INVENTORY',
      entityTable: 'inventory_items',
      entityId: deleteTarget.id,
      summary: `Menghapus aset ${deleteTarget.kode_inventaris} (${deleteTarget.nama_barang})`,
    });
    await load();
  };

  const handleExport = () => {
    exportRowsToExcel(
      filtered.map((item) => ({
        kode_inventaris: item.kode_inventaris,
        nama_barang: item.nama_barang,
        kategori: item.category?.name ?? '',
        ruangan: item.laboratory?.code ?? '',
        merek: item.merek ?? '',
        model: item.model ?? '',
        nomor_seri: item.nomor_seri ?? '',
        spesifikasi: item.spesifikasi ?? '',
        jumlah: item.jumlah,
        tersedia: item.jumlah_tersedia,
        satuan: item.satuan,
        kondisi: CONDITION_LABELS[item.kondisi],
        tanggal_pengadaan: item.tanggal_pengadaan ?? '',
        sumber_pengadaan: item.sumber_pengadaan ?? '',
        lokasi_detail: item.lokasi_detail ?? '',
      })),
      `inventaris-silabsmi-${selectedLab.toLowerCase()}.xlsx`,
      'Inventaris'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Manajemen Inventaris</h1>
          <p className="text-xs text-slate-400">
            Data aset Laboratorium Software 1 dan Software 2 dengan perhitungan delta stok otomatis.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExport}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            Ekspor Excel
          </button>
          {canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
            >
              <Plus className="h-3.5 w-3.5" />
              Tambah Barang
            </button>
          ) : null}
        </div>
      </div>

      <div className="surface-admin grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            aria-label="Cari inventaris"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode, nama, merek, atau S/N..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-xs text-white"
          />
        </div>

        <select
          aria-label="Filter kategori inventaris"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Kategori</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter kondisi inventaris"
          value={conditionFilter}
          onChange={(e) => {
            setConditionFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Kondisi</option>
          {Object.entries(CONDITION_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Inventaris"
          description="Tambah barang satu per satu atau gunakan modul Import Excel/CSV untuk input massal."
        />
      ) : (
        <div className="surface-admin overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Lab</th>
                  <th className="px-4 py-3">Jumlah / Tersedia</th>
                  <th className="px-4 py-3">Kondisi</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {paginated.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-mono text-cyan-300">{item.kode_inventaris}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{item.nama_barang}</p>
                      <p className="text-[11px] text-slate-400">
                        {[item.merek, item.model].filter(Boolean).join(' ') || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">{item.category?.name}</td>
                    <td className="px-4 py-3 font-mono text-slate-200">{item.laboratory?.code}</td>
                    <td className="px-4 py-3 font-mono text-slate-200">
                      {item.jumlah} / {item.jumlah_tersedia} {item.satuan}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] ${getStatusBadgeClass(item.kondisi)}`}>
                        {CONDITION_LABELS[item.kondisi]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetail(item)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
                          aria-label={`Lihat detail ${item.nama_barang}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canUpdateCondition ? (
                          <button
                            type="button"
                            onClick={() => openEdit(item)}
                            className="rounded-lg p-1.5 text-cyan-300 hover:bg-slate-800"
                            aria-label={`Edit ${item.nama_barang}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                        {canWrite ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="rounded-lg p-1.5 text-rose-300 hover:bg-slate-800"
                            aria-label={`Hapus ${item.nama_barang}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
            <span>
              Menampilkan {paginated.length} dari {filtered.length} barang
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded border border-slate-700 px-2.5 py-1 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span>
                Hal {page} / {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded border border-slate-700 px-2.5 py-1 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        title={editingItem ? (isTechOnly ? 'Perbarui Kondisi Aset (Teknisi)' : 'Edit Data Inventaris') : 'Tambah Barang Inventaris'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        {formError ? (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200">
            {formError}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="grid gap-3 text-xs sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-slate-300">Kode Inventaris *</span>
            <input
              required
              disabled={isTechOnly}
              value={form.kode_inventaris}
              onChange={(e) => setForm({ ...form, kode_inventaris: e.target.value })}
              placeholder="SW1-PC-001"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Nama Barang *</span>
            <input
              required
              disabled={isTechOnly}
              value={form.nama_barang}
              onChange={(e) => setForm({ ...form, nama_barang: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Kategori *</span>
            <select
              required
              disabled={isTechOnly}
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            >
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Laboratorium *</span>
            <select
              required
              disabled={isTechOnly}
              value={form.laboratory_id}
              onChange={(e) => setForm({ ...form, laboratory_id: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            >
              {laboratories.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.name} ({lab.code})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Merek</span>
            <input
              disabled={isTechOnly}
              value={form.merek}
              onChange={(e) => setForm({ ...form, merek: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Model</span>
            <input
              disabled={isTechOnly}
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Nomor Seri</span>
            <input
              disabled={isTechOnly}
              value={form.nomor_seri}
              onChange={(e) => setForm({ ...form, nomor_seri: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Kondisi *</span>
            <select
              value={form.kondisi}
              onChange={(e) => setForm({ ...form, kondisi: e.target.value as InventoryCondition })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              {Object.entries(CONDITION_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Jumlah *</span>
            <input
              type="number"
              min={0}
              required
              disabled={isTechOnly}
              value={form.jumlah}
              onChange={(e) => setForm({ ...form, jumlah: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Satuan</span>
            <input
              disabled={isTechOnly}
              value={form.satuan}
              onChange={(e) => setForm({ ...form, satuan: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Tanggal Pengadaan</span>
            <input
              type="date"
              disabled={isTechOnly}
              value={form.tanggal_pengadaan}
              onChange={(e) => setForm({ ...form, tanggal_pengadaan: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-300">Sumber Pengadaan</span>
            <input
              disabled={isTechOnly}
              value={form.sumber_pengadaan}
              onChange={(e) => setForm({ ...form, sumber_pengadaan: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="text-slate-300">Lokasi Detail</span>
            <input
              value={form.lokasi_detail}
              onChange={(e) => setForm({ ...form, lokasi_detail: e.target.value })}
              placeholder="Contoh: Meja A1 / Lemari Alat 2"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="text-slate-300">Spesifikasi</span>
            <textarea
              rows={2}
              disabled={isTechOnly}
              value={form.spesifikasi}
              onChange={(e) => setForm({ ...form, spesifikasi: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white disabled:opacity-50"
            />
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span className="text-slate-300">Keterangan</span>
            <input
              value={form.keterangan}
              onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          {!isTechOnly ? (
            <>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={form.is_borrowable}
                  onChange={(e) => setForm({ ...form, is_borrowable: e.target.checked })}
                />
                Dapat dipinjam pengguna
              </label>

              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={form.is_individual_unit}
                  onChange={(e) => setForm({ ...form, is_individual_unit: e.target.checked })}
                />
                Dilacak per unit individu
              </label>
            </>
          ) : null}

          <div className="flex justify-end gap-2 pt-3 sm:col-span-2">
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
              className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(detailItem)}
        title={detailItem ? `${detailItem.kode_inventaris} — ${detailItem.nama_barang}` : 'Detail Aset'}
        onClose={() => setDetailItem(null)}
        maxWidthClass="max-w-xl"
      >
        {detailItem ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-slate-300">
              <div><span className="text-slate-500">Lab:</span> {detailItem.laboratory?.name}</div>
              <div><span className="text-slate-500">Kategori:</span> {detailItem.category?.name}</div>
              <div><span className="text-slate-500">Jumlah:</span> {detailItem.jumlah} {detailItem.satuan}</div>
              <div><span className="text-slate-500">Tersedia:</span> {detailItem.jumlah_tersedia}</div>
              <div><span className="text-slate-500">Pengadaan:</span> {formatDateId(detailItem.tanggal_pengadaan)}</div>
              <div><span className="text-slate-500">Lokasi:</span> {detailItem.lokasi_detail || '—'}</div>
            </div>
            <div className="border-t border-slate-800 pt-4">
              <h3 className="mb-2 font-display text-sm font-semibold text-white">Riwayat Perubahan</h3>
              {historyRows.length === 0 ? (
                <p className="text-slate-400">Belum ada riwayat perubahan tercatat.</p>
              ) : (
                <div className="space-y-2">
                  {historyRows.map((h) => (
                    <div key={h.id} className="rounded-lg border border-slate-800 bg-slate-900/60 p-2.5">
                      <div className="flex justify-between">
                        <span className="font-mono text-cyan-300">{h.action_type}</span>
                        <span className="text-slate-500">{formatDateTimeId(h.created_at)}</span>
                      </div>
                      {h.note ? <p className="mt-1 text-slate-300">{h.note}</p> : null}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(deleteTarget)}
        title="Konfirmasi Hapus Aset"
        description={
          deleteTarget
            ? `Apakah Anda yakin ingin menghapus ${deleteTarget.nama_barang} (${deleteTarget.kode_inventaris})?`
            : undefined
        }
        danger
        confirmLabel="Hapus Permanen"
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
