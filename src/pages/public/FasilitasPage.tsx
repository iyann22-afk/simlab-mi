import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, ExternalLink, MapPin, Monitor, XCircle } from 'lucide-react';
import { GEDUNG_SAKURA_MAPS_URL, normalizeBuildingName } from '../../data/officialContacts';
import {
  fetchPublicLabSummary,
  fetchPublicSoftware,
  type PublicLabSummary,
} from '../../services/publicData';
import type { SoftwareCatalogItem } from '../../types/database';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

export function FasilitasPage() {
  const [summary, setSummary] = useState<PublicLabSummary[]>([]);
  const [software, setSoftware] = useState<SoftwareCatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [labFilter, setLabFilter] = useState<'ALL' | 'SW1' | 'SW2'>('ALL');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumList, swList] = await Promise.all([
        fetchPublicLabSummary(),
        fetchPublicSoftware(),
      ]);
      setSummary(sumList);
      setSoftware(swList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data fasilitas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredSummary = summary.filter((s) => labFilter === 'ALL' || s.code === labFilter);
  const filteredSoftware = software.filter((item) => {
    if (labFilter === 'SW1') return item.available_sw1;
    if (labFilter === 'SW2') return item.available_sw2;
    return true;
  });

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            Fasilitas &amp; Software
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Ringkasan Perangkat &amp; Katalog Software
          </h1>
        </div>
        <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
          {(['ALL', 'SW1', 'SW2'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLabFilter(code)}
              className={`rounded-lg px-3 py-1.5 font-medium transition ${
                labFilter === code
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {code === 'ALL' ? 'Semua Lab' : code === 'SW1' ? 'Software 1' : 'Software 2'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <section className="grid gap-6 md:grid-cols-2">
            {filteredSummary.length === 0 ? (
              <div className="md:col-span-2">
                <EmptyState
                  title="Data Fasilitas Belum Tersedia"
                  description="Data fasilitas akan muncul setelah database terhubung dan diisi oleh pengelola."
                />
              </div>
            ) : (
              filteredSummary.map((item) => (
                <div key={item.laboratory_id} className="surface-panel rounded-3xl p-6">
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs text-cyan-300">
                      {item.code}
                    </span>
                    <a
                      href={GEDUNG_SAKURA_MAPS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Buka lokasi Gedung Sakura di Google Maps"
                      className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-cyan-300 hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                      {normalizeBuildingName(item.building)} · {item.floor}
                    </a>
                  </div>
                  <h2 className="mt-3 font-display text-xl font-bold text-white">{item.name}</h2>

                  <div className="mt-5 grid grid-cols-2 gap-4 text-xs sm:grid-cols-3">
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                      <span className="text-slate-400">Total Aset</span>
                      <p className="mt-1 font-mono text-lg font-bold text-white">
                        {item.total_inventory_units}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                      <span className="text-slate-400">Aset Kondisi Baik</span>
                      <p className="mt-1 font-mono text-lg font-bold text-emerald-300">
                        {item.good_condition_units}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                      <span className="text-slate-400">PC Terdata / Baik</span>
                      <p className="mt-1 font-mono text-lg font-bold text-cyan-300">
                        {item.good_computers} / {item.recorded_computers}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-teal-400" />
              <h2 className="font-display text-2xl font-bold text-white">
                Katalog Software Praktikum
              </h2>
            </div>

            {filteredSoftware.length === 0 ? (
              <EmptyState
                title="Katalog Software Masih Kosong"
                description="Admin Laboratorium atau Teknisi belum mengonfirmasi daftar aplikasi terpasang."
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredSoftware.map((sw) => (
                  <div key={sw.id} className="surface-panel flex flex-col justify-between rounded-2xl p-5">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                            {sw.category}
                          </span>
                          <h3 className="mt-0.5 font-display text-base font-bold text-white">
                            {sw.name} {sw.version ? <span className="text-xs font-normal text-slate-400">v{sw.version}</span> : null}
                          </h3>
                        </div>
                        <Monitor className="h-5 w-5 shrink-0 text-cyan-400" />
                      </div>
                      {sw.description ? (
                        <p className="mt-2 text-xs leading-relaxed text-slate-400">{sw.description}</p>
                      ) : null}
                    </div>

                    <div className="mt-4 space-y-2 border-t border-slate-800 pt-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Software 1</span>
                        {sw.available_sw1 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Tersedia
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <XCircle className="h-3.5 w-3.5" /> Belum dikonfirmasi
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">Software 2</span>
                        {sw.available_sw2 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Tersedia
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <XCircle className="h-3.5 w-3.5" /> Belum dikonfirmasi
                          </span>
                        )}
                      </div>
                      {sw.docs_url ? (
                        <a
                          href={sw.docs_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 pt-1 text-cyan-300 hover:underline"
                        >
                          Dokumentasi <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
