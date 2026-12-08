import { useEffect, useState } from 'react';
import { BookOpen, GraduationCap, UserRound } from 'lucide-react';
import { ErrorState, EmptyState, LoadingState } from '../../components/common/StateViews';
import { fetchPublicLecturers } from '../../services/publicData';
import type { PublicLecturer } from '../../types/database';
import { formatSupabaseError, SUPABASE_SCHEMA_DIAGNOSTIC_HINT } from '../../utils/format';

export function DosenPage() {
  const [lecturers, setLecturers] = useState<PublicLecturer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setLecturers(await fetchPublicLecturers());
    } catch (err) {
      setError(
        formatSupabaseError(
          err,
          'Gagal memuat direktori dosen',
          SUPABASE_SCHEMA_DIAGNOSTIC_HINT
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          Program Studi Manajemen Informatika
        </span>
        <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
          Direktori Dosen
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Informasi akademik dosen tetap program studi. Data identitas pribadi tidak ditampilkan.
        </p>
      </header>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : lecturers.length === 0 ? (
        <EmptyState
          title="Data Dosen Belum Tersedia"
          description="Direktori akan ditampilkan setelah data dosen terverifikasi dan tersedia."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lecturers.map((lecturer) => (
            <article key={lecturer.id} className="surface-panel space-y-4 rounded-2xl p-5">
              <div className="flex items-start gap-3">
                <div className="rounded-xl border border-cyan-400/20 bg-cyan-400/10 p-2.5 text-cyan-300">
                  <UserRound className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-semibold text-white">{lecturer.full_name}</h2>
                  <p className="text-sm text-cyan-300">
                    {[lecturer.academic_title, lecturer.position_title].filter(Boolean).join(' · ') || 'Dosen'}
                  </p>
                </div>
              </div>
              <div className="space-y-2 border-t border-slate-800 pt-3 text-sm text-slate-300">
                {lecturer.education ? (
                  <p className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                    Pendidikan {lecturer.education}
                  </p>
                ) : null}
                {lecturer.scientific_field ? (
                  <p className="flex items-start gap-2">
                    <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-teal-300" aria-hidden="true" />
                    <span>{lecturer.scientific_field}</span>
                  </p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
