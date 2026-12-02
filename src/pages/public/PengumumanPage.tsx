import { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { fetchPublicAnnouncements } from '../../services/publicData';
import type { Announcement } from '../../types/database';
import { formatDateId } from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

export function PengumumanPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchPublicAnnouncements(50));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengumuman');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
      <div>
        <span className="font-mono text-xs uppercase tracking-widest text-teal-400">
          Informasi Resmi
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Pengumuman Laboratorium
        </h1>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum Ada Pengumuman Diterbitkan"
          description="Pengumuman perubahan jadwal, maintenance, atau kegiatan workshop akan ditampilkan di sini."
        />
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <article key={item.id} className="surface-panel space-y-3 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded bg-teal-500/15 px-2 py-0.5 font-medium text-teal-300">
                    <Megaphone className="h-3.5 w-3.5" />
                    {item.category}
                  </span>
                  {item.laboratory ? (
                    <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-300">
                      {item.laboratory.name}
                    </span>
                  ) : null}
                </div>
                <span className="text-slate-400">
                  {formatDateId(item.publish_at ?? item.created_at)}
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-white">{item.title}</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-300">
                {item.content}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
