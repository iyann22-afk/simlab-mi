import { useEffect, useState } from 'react';
import { Mail, Users } from 'lucide-react';
import { fetchPublicOrganization } from '../../services/publicData';
import type { OrganizationMember } from '../../types/database';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

const LEVELS: Array<{ key: OrganizationMember['role_type']; label: string }> = [
  { key: 'kajur', label: 'Ketua Jurusan' },
  { key: 'kaprodi', label: 'Ketua Program Studi' },
  { key: 'kepala_lab', label: 'Kepala Laboratorium' },
  { key: 'teknisi', label: 'Teknisi / Laboran (Melayani Software 1 & Software 2)' },
];

export function OrganisasiPage() {
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setMembers(await fetchPublicOrganization());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat struktur organisasi');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      <div>
        <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          Struktur Organisasi
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Struktur Pengelola Laboratorium Software
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Susunan resmi diisi dan diperbarui oleh Admin Laboratorium sesuai ketetapan institusi.
          Satu teknisi melayani Laboratorium Software 1 dan Laboratorium Software 2 secara terpadu.
        </p>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : members.length === 0 ? (
        <EmptyState
          title="Data Pengurus Belum Diterbitkan"
          description="Admin Laboratorium dapat mengisi daftar resmi Ketua Jurusan, Kaprodi, Kepala Lab, dan Teknisi pada menu Struktur Organisasi."
        />
      ) : (
        <div className="space-y-8">
          {LEVELS.map((level, idx) => {
            const list = members.filter((m) => m.role_type === level.key);
            if (list.length === 0) return null;
            return (
              <div key={level.key} className="relative space-y-4">
                {idx > 0 ? (
                  <div className="mx-auto h-6 w-px bg-gradient-to-b from-cyan-400/50 to-transparent" />
                ) : null}
                <div className="text-center">
                  <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-cyan-300">
                    {level.label}
                  </span>
                </div>
                <div className="mx-auto flex max-w-5xl flex-wrap justify-center gap-5">
                  {list.map((person) => (
                    <div
                      key={person.id}
                      className="surface-panel w-full max-w-sm rounded-2xl p-6"
                    >
                      <div className="flex items-center gap-4">
                        {person.photo_url ? (
                          <img
                            src={person.photo_url}
                            alt={person.full_name}
                            className="h-14 w-14 rounded-2xl object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700 bg-slate-800 text-cyan-300">
                            <Users className="h-6 w-6" />
                          </div>
                        )}
                        <div>
                          <p className="font-mono text-[11px] uppercase text-teal-300">
                            {person.position_title}
                          </p>
                          <h2 className="font-display text-base font-bold text-white">
                            {person.full_name}
                            {person.academic_title ? `, ${person.academic_title}` : ''}
                          </h2>
                        </div>
                      </div>
                      {person.duties ? (
                        <p className="mt-4 text-xs leading-relaxed text-slate-300">{person.duties}</p>
                      ) : null}
                      {person.official_contact ? (
                        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-cyan-300">
                          <Mail className="h-3.5 w-3.5" />
                          {person.official_contact}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
