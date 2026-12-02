import { useEffect, useMemo, useState } from 'react';
import { Download, FileCheck2, Search } from 'lucide-react';
import { fetchPublicSops, requestPublishedSopDownload } from '../../services/publicData';
import type { SopCategory, SopDocument } from '../../types/database';
import { formatDateId } from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

export function SopPublicPage() {
  const [categories, setCategories] = useState<SopCategory[]>([]);
  const [documents, setDocuments] = useState<SopDocument[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<SopDocument | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadMsg, setDownloadMsg] = useState<string | null>(null);
  const [source, setSource] = useState<'database' | 'offline'>('database');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchPublicSops();
      setCategories(res.categories);
      setDocuments(res.documents);
      setSource(res.source);
      if (res.documents.length > 0 && !selectedDoc) {
        setSelectedDoc(res.documents[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar SOP resmi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (categoryId !== 'ALL' && doc.category_id !== categoryId) return false;
      if (!q) return true;
      return (
        doc.title.toLowerCase().includes(q) ||
        doc.doc_code.toLowerCase().includes(q) ||
        (doc.purpose ?? '').toLowerCase().includes(q)
      );
    });
  }, [documents, categoryId, search]);

  const handleDownloadPdf = async (doc: SopDocument) => {
    if (!doc.pdf_path) return;
    setDownloadMsg(null);
    try {
      const signedUrl = await requestPublishedSopDownload(doc.id);
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setDownloadMsg(
        err instanceof Error
          ? err.message
          : 'File PDF SOP belum tersedia untuk diunduh.'
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
      <div>
        <span className={`font-mono text-xs uppercase tracking-widest ${source === 'offline' ? 'text-amber-300' : 'text-teal-400'}`}>
          {source === 'offline' ? 'Data SOP lokal / offline · belum diverifikasi remote' : 'Dokumen Resmi Laboratorium'}
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Standard Operating Procedure (SOP)
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-400">
          {source === 'offline'
            ? 'Supabase belum dikonfigurasi. Konten di bawah berasal dari data lokal dan status penerbitannya belum diverifikasi.'
            : 'Halaman ini hanya menampilkan SOP dari database yang berstatus diterbitkan. Dokumen draft atau revisi tidak ditampilkan.'}
        </p>
      </div>

      <div className="surface-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari kode dokumen atau judul SOP..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500"
          />
        </div>
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Kategori SOP</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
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
          title="Belum Ada SOP Resmi Diterbitkan"
          description="Saat ini SOP masih dalam tahap penyusunan draft atau menunggu pengesahan Kepala Laboratorium."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            {filtered.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => setSelectedDoc(doc)}
                className={`w-full rounded-2xl border p-4 text-left transition ${
                  selectedDoc?.id === doc.id
                    ? 'border-cyan-400/60 bg-cyan-500/10'
                    : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-mono text-cyan-300">{doc.doc_code}</span>
                  <span className="text-slate-400">v{doc.version_number}</span>
                </div>
                <h2 className="mt-1 font-display text-sm font-bold text-white">{doc.title}</h2>
                <p className="mt-1 text-xs text-slate-400">{doc.category?.name}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selectedDoc ? (
              <div className="surface-panel space-y-5 rounded-3xl p-7">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-300">
                        {selectedDoc.doc_code}
                      </span>
                      <span className={`rounded px-2 py-0.5 ${source === 'offline' ? 'bg-amber-500/15 text-amber-200' : 'bg-emerald-500/15 text-emerald-300'}`}>
                        {source === 'offline' ? 'Data lokal · belum diverifikasi' : 'Resmi'} · Versi {selectedDoc.version_number}
                      </span>
                      {selectedDoc.effective_date ? (
                        <span className="text-slate-400">
                          Berlaku: {formatDateId(selectedDoc.effective_date)}
                        </span>
                      ) : null}
                    </div>
                    <h2 className="mt-2 font-display text-2xl font-bold text-white">
                      {selectedDoc.title}
                    </h2>
                  </div>

                  {selectedDoc.pdf_path ? (
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(selectedDoc)}
                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
                    >
                      <Download className="h-4 w-4" />
                      Unduh PDF
                    </button>
                  ) : null}
                </div>

                {downloadMsg ? (
                  <p className="text-xs text-rose-300">{downloadMsg}</p>
                ) : null}

                <div className="grid gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-slate-400">Cakupan Ruangan</span>
                    <p className="mt-0.5 font-medium text-white">
                      {selectedDoc.laboratory?.name ?? 'Software 1 & Software 2'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400">Penanggung Jawab</span>
                    <p className="mt-0.5 font-medium text-white">
                      {selectedDoc.person_in_charge || '—'}
                    </p>
                  </div>
                </div>

                {selectedDoc.purpose ? (
                  <div className="space-y-1">
                    <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-cyan-300">
                      Tujuan
                    </h3>
                    <p className="text-sm text-slate-300">{selectedDoc.purpose}</p>
                  </div>
                ) : null}

                {selectedDoc.scope ? (
                  <div className="space-y-1">
                    <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-teal-300">
                      Ruang Lingkup
                    </h3>
                    <p className="text-sm text-slate-300">{selectedDoc.scope}</p>
                  </div>
                ) : null}

                <div className="space-y-2">
                  <h3 className="inline-flex items-center gap-1.5 font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
                    <FileCheck2 className="h-4 w-4 text-cyan-400" />
                    Langkah Pelaksanaan
                  </h3>
                  <ol className="list-inside list-decimal space-y-2 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-sm text-slate-200">
                    {(Array.isArray(selectedDoc.procedure_steps) ? selectedDoc.procedure_steps : []).map(
                      (step, i) => (
                        <li key={i}>{step}</li>
                      )
                    )}
                  </ol>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
