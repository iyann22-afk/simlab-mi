import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { Eye, FileCheck2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import type { SopApproval, SopCategory, SopDocument, SopRevision, SopStatus } from '../../types/database';
import { formatDateId, formatDateTimeId, getStatusBadgeClass, SOP_STATUS_LABELS } from '../../utils/format';
import {
  canPerformSopAction,
  canPermanentlyDeleteSop,
  SOP_TRANSITIONS,
  type SopAction,
} from '../../utils/sopWorkflow';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

type TabKey = 'ALL' | 'menunggu_pemeriksaan' | 'diterbitkan' | 'perlu_revisi' | 'diarsipkan';

export function SopManagementPage() {
  const { profile, role, can } = useAuth();
  const { laboratories } = useLabFilter();
  const canAuthor = can('sop.author');

  const [tab, setTab] = useState<TabKey>('ALL');
  const [categories, setCategories] = useState<SopCategory[]>([]);
  const [documents, setDocuments] = useState<SopDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<SopDocument | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [detailDoc, setDetailDoc] = useState<SopDocument | null>(null);
  const [revisions, setRevisions] = useState<SopRevision[]>([]);
  const [approvals, setApprovals] = useState<SopApproval[]>([]);

  const [form, setForm] = useState({
    doc_code: '',
    title: '',
    category_id: '',
    laboratory_id: '',
    purpose: '',
    scope: '',
    policy_reference: '',
    person_in_charge: '',
    related_equipment: '',
    related_documents: '',
    stepsText: '',
    pdf_path: '',
    version_number: 1,
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [catRes, docRes] = await Promise.all([
        supabase.from('sop_categories').select('*').order('sort_order', { ascending: true }),
        supabase
          .from('sop_documents')
          .select('*, category:sop_categories(id, code, name), laboratory:laboratories(id, code, name)')
          .order('doc_code', { ascending: true }),
      ]);
      if (catRes.error) throw catRes.error;
      if (docRes.error) throw docRes.error;
      setCategories((catRes.data ?? []) as SopCategory[]);
      setDocuments((docRes.data ?? []) as SopDocument[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat dokumen SOP');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return documents;
    return documents.filter((d) => d.status === tab);
  }, [documents, tab]);

  const openCreate = () => {
    setEditingDoc(null);
    setForm({
      doc_code: '',
      title: '',
      category_id: categories[0]?.id ?? '',
      laboratory_id: '',
      purpose: '',
      scope: 'Laboratorium Software 1 dan Software 2 (Gedung Seroja Lantai 2)',
      policy_reference: '',
      person_in_charge: '',
      related_equipment: '',
      related_documents: '',
      stepsText: '',
      pdf_path: '',
      version_number: 1,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (doc: SopDocument) => {
    setEditingDoc(doc);
    setForm({
      doc_code: doc.doc_code,
      title: doc.title,
      category_id: doc.category_id,
      laboratory_id: doc.laboratory_id ?? '',
      purpose: doc.purpose ?? '',
      scope: doc.scope ?? '',
      policy_reference: doc.policy_reference ?? '',
      person_in_charge: doc.person_in_charge ?? '',
      related_equipment: doc.related_equipment ?? '',
      related_documents: doc.related_documents ?? '',
      stepsText: Array.isArray(doc.procedure_steps) ? doc.procedure_steps.join('\n') : '',
      pdf_path: doc.pdf_path ?? '',
      version_number: doc.version_number,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openDetail = async (doc: SopDocument) => {
    setDetailDoc(doc);
    if (!supabase) return;
    const [revRes, appRes] = await Promise.all([
      supabase
        .from('sop_revisions')
        .select('*')
        .eq('sop_document_id', doc.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('sop_approvals')
        .select('*, actor:profiles(id, full_name, role)')
        .eq('sop_document_id', doc.id)
        .order('created_at', { ascending: false }),
    ]);
    setRevisions((revRes.data ?? []) as SopRevision[]);
    setApprovals((appRes.data ?? []) as SopApproval[]);
  };

  const handleUploadPdf = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !supabase) return;
    if (file.type !== 'application/pdf') {
      setFormError('File SOP harus berformat PDF.');
      return;
    }
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { data, error: upErr } = await supabase.storage.from('sop-pdfs').upload(safeName, file);
    if (upErr) {
      setFormError(upErr.message);
      return;
    }
    setForm((prev) => ({ ...prev, pdf_path: data.path }));
  };

  const handleSaveDraft = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setSaving(true);
    setFormError(null);
    try {
      const steps = form.stepsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        doc_code: form.doc_code.trim(),
        title: form.title.trim(),
        category_id: form.category_id,
        laboratory_id: form.laboratory_id || null,
        purpose: form.purpose.trim() || null,
        scope: form.scope.trim() || null,
        policy_reference: form.policy_reference.trim() || null,
        person_in_charge: form.person_in_charge.trim() || null,
        related_equipment: form.related_equipment.trim() || null,
        related_documents: form.related_documents.trim() || null,
        procedure_steps: steps,
        pdf_path: form.pdf_path || null,
        version_number: Number(form.version_number),
        author_id: editingDoc?.author_id ?? profile?.id ?? null,
      };

      const { error: err } = editingDoc
        ? await supabase.from('sop_documents').update(payload).eq('id', editingDoc.id)
        : await supabase.from('sop_documents').insert({ ...payload, status: 'draft' as SopStatus });
      if (err) throw err;

      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan draft SOP');
    } finally {
      setSaving(false);
    }
  };

  const handleTransition = async (doc: SopDocument, action: SopAction) => {
    if (!supabase) return;
    const note = window.prompt(`Catatan untuk aksi "${SOP_TRANSITIONS[action].label}":`, '');
    if (note === null) return;
    const { error: rpcErr } = await supabase.rpc('transition_sop_status', {
      p_sop_id: doc.id,
      p_action: action,
      p_note: note || null,
    });
    if (rpcErr) {
      setError(rpcErr.message);
      return;
    }
    await load();
    if (detailDoc?.id === doc.id) {
      setDetailDoc(null);
    }
  };

  const handleDeleteDraft = async (doc: SopDocument) => {
    if (!supabase || !canPermanentlyDeleteSop(doc.status)) return;
    if (!window.confirm(`Hapus draft SOP "${doc.title}"?`)) return;
    const { error: delErr } = await supabase.from('sop_documents').delete().eq('id', doc.id);
    if (delErr) setError(delErr.message);
    else await load();
  };

  const actionsOrder: SopAction[] = ['ajukan', 'periksa', 'revisi', 'setujui', 'terbitkan', 'arsipkan'];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Manajemen SOP Laboratorium</h1>
          <p className="text-xs text-slate-400">
            Alur resmi: Admin Lab menyusun draft → Kepala Lab memeriksa, menyetujui, dan menerbitkan.
            SOP yang belum terbit tidak ditampilkan ke publik.
          </p>
        </div>
        {canAuthor ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Draft SOP
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {([
          { key: 'ALL', label: 'Semua SOP' },
          { key: 'menunggu_pemeriksaan', label: 'Pemeriksaan SOP' },
          { key: 'diterbitkan', label: 'SOP Diterbitkan' },
          { key: 'perlu_revisi', label: 'Perlu Revisi' },
          { key: 'diarsipkan', label: 'Arsip' },
        ] as const).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-xl border px-3 py-1.5 font-medium ${
              tab === t.key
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
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak Ada Dokumen SOP pada Tab Ini"
          description="Tambahkan draft SOP baru atau jalankan seed template kategori SOP."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((doc) => (
            <div key={doc.id} className="surface-admin flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-semibold text-cyan-300">{doc.doc_code}</span>
                  <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-300">v{doc.version_number}</span>
                  <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(doc.status)}`}>
                    {SOP_STATUS_LABELS[doc.status]}
                  </span>
                </div>
                <p className="font-display text-sm font-bold text-white">{doc.title}</p>
                <p className="text-slate-400">
                  {doc.category?.name} · {doc.laboratory?.name ?? 'Software 1 & Software 2'}
                  {doc.effective_date ? ` · Berlaku ${formatDateId(doc.effective_date)}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => openDetail(doc)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1.5 text-slate-200 hover:bg-slate-800"
                >
                  <Eye className="h-3.5 w-3.5" /> Detail &amp; Riwayat
                </button>

                {canAuthor && (doc.status === 'draft' || doc.status === 'perlu_revisi') ? (
                  <button
                    type="button"
                    onClick={() => openEdit(doc)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 px-2.5 py-1.5 text-cyan-300 hover:bg-cyan-500/10"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                ) : null}

                {actionsOrder
                  .filter((action) => canPerformSopAction(doc.status, action, role))
                  .map((action) => (
                    <button
                      key={action}
                      type="button"
                      onClick={() => handleTransition(doc, action)}
                      className="rounded-lg bg-cyan-400/15 px-2.5 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-400/25"
                    >
                      {SOP_TRANSITIONS[action].label}
                    </button>
                  ))}

                {canAuthor && canPermanentlyDeleteSop(doc.status) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteDraft(doc)}
                    className="rounded-lg p-1.5 text-rose-300 hover:bg-slate-800"
                    title="Hapus draft"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal Form Draft SOP */}
      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="surface-admin max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl p-6 text-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-lg font-bold text-white">
                {editingDoc ? 'Edit Draft SOP' : 'Buat Draft SOP Baru'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError ? (
              <div className="mb-3 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
                {formError}
              </div>
            ) : null}

            <form onSubmit={handleSaveDraft} className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span>Kode Dokumen *</span>
                <input
                  required
                  value={form.doc_code}
                  onChange={(e) => setForm({ ...form, doc_code: e.target.value })}
                  placeholder="DRAFT-SOP-01"
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1">
                <span>Versi *</span>
                <input
                  type="number"
                  min={1}
                  required
                  value={form.version_number}
                  onChange={(e) => setForm({ ...form, version_number: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span>Judul SOP *</span>
                <input
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1">
                <span>Kategori SOP *</span>
                <select
                  required
                  value={form.category_id}
                  onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span>Berlaku untuk Ruang</span>
                <select
                  value={form.laboratory_id}
                  onChange={(e) => setForm({ ...form, laboratory_id: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  <option value="">Kedua Ruang (Software 1 &amp; Software 2)</option>
                  {laboratories.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.name} ({lab.code})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span>Tujuan</span>
                <textarea
                  rows={2}
                  value={form.purpose}
                  onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span>Ruang Lingkup</span>
                <input
                  value={form.scope}
                  onChange={(e) => setForm({ ...form, scope: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1">
                <span>Dasar Kebijakan / Referensi</span>
                <input
                  value={form.policy_reference}
                  onChange={(e) => setForm({ ...form, policy_reference: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1">
                <span>Penanggung Jawab</span>
                <input
                  value={form.person_in_charge}
                  onChange={(e) => setForm({ ...form, person_in_charge: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <label className="space-y-1 sm:col-span-2">
                <span>Langkah Pelaksanaan (satu langkah per baris)</span>
                <textarea
                  rows={5}
                  value={form.stepsText}
                  onChange={(e) => setForm({ ...form, stepsText: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>

              <div className="space-y-1 sm:col-span-2">
                <span>File PDF SOP (Storage Bucket: sop-pdfs)</span>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-200 hover:border-cyan-400/50">
                    <Upload className="h-3.5 w-3.5 text-cyan-400" />
                    Unggah PDF
                    <input type="file" accept="application/pdf" onChange={handleUploadPdf} className="hidden" />
                  </label>
                  <span className="text-slate-400">{form.pdf_path || 'Belum ada PDF diunggah'}</span>
                </div>
              </div>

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
                  {saving ? 'Menyimpan...' : 'Simpan Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Modal Detail & Riwayat */}
      {detailDoc ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="surface-admin max-h-[88vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-2xl p-6 text-xs">
            <div className="flex items-start justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="font-mono text-cyan-300">{detailDoc.doc_code} · v{detailDoc.version_number}</span>
                <h2 className="font-display text-lg font-bold text-white">{detailDoc.title}</h2>
              </div>
              <button type="button" onClick={() => setDetailDoc(null)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2">
              <h3 className="inline-flex items-center gap-1.5 font-semibold text-white">
                <FileCheck2 className="h-4 w-4 text-cyan-400" /> Langkah Pelaksanaan
              </h3>
              <ol className="list-inside list-decimal space-y-1 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-slate-300">
                {(Array.isArray(detailDoc.procedure_steps) ? detailDoc.procedure_steps : []).map((s, idx) => (
                  <li key={idx}>{s}</li>
                ))}
              </ol>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <h3 className="font-semibold text-white">Riwayat Persetujuan</h3>
                {approvals.length === 0 ? (
                  <p className="text-slate-400">Belum ada riwayat aksi.</p>
                ) : (
                  approvals.map((a) => (
                    <div key={a.id} className="rounded-lg border border-slate-800 bg-slate-900/50 p-2.5">
                      <span className="font-mono text-cyan-300 uppercase">{a.action}</span>
                      <span className="ml-2 text-slate-400">{formatDateTimeId(a.created_at)}</span>
                      {a.note ? <p className="mt-1 text-slate-300">{a.note}</p> : null}
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-semibold text-white">Riwayat Revisi</h3>
                {revisions.length === 0 ? (
                  <p className="text-slate-400">Belum ada snapshot revisi.</p>
                ) : (
                  revisions.map((r) => (
                    <div key={r.id} className="rounded-lg border border-slate-800 bg-slate-900/50 p-2.5">
                      <span className="font-mono text-teal-300">v{r.version_number}</span>
                      <span className="ml-2 text-slate-400">{formatDateTimeId(r.created_at)}</span>
                      <p className="mt-1 text-slate-300">{r.summary_of_changes}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
