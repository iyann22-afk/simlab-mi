import { useEffect, useState } from 'react';
import { Building2, Clock, Compass, MapPin, Target } from 'lucide-react';
import labSoftware1Img from '../../assets/lab-software-1.jpg';
import labSoftware2Img from '../../assets/lab-software-2.jpg';
import { GEDUNG_SAKURA_MAPS_URL, normalizeBuildingName } from '../../data/officialContacts';
import { fetchPublicLaboratories, fetchPublicRules } from '../../services/publicData';
import type { Laboratory, LaboratoryRule } from '../../types/database';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

const PROGRAM_VISION =
  'Tahun 2025 menjadi program studi yang menghasilkan sumber daya manusia bermutu, inovatif dan berdaya saing dalam ilmu pengetahuan dan teknologi terapan bidang sistem informasi.';

const PROGRAM_MISSIONS = [
  'Menyelenggarakan pendidikan vokasi di bidang informatika yang berorientasi pada akhlak mulia, terampil, inovatif, disiplin, mandiri dan berdaya saing.',
  'Melaksanakan penelitian terapan di bidang informatika untuk meningkatkan kualitas kehidupan masyarakat.',
  'Melaksanakan pengabdian kepada masyarakat atas dasar tanggung jawab sosial demi kepentingan masyarakat.',
  'Menjalin kerja sama berkelanjutan dengan pemangku kepentingan dalam rangka peningkatan kualitas tridharma perguruan tinggi.',
  'Mengembangkan tata kelola organisasi yang sehat dengan manajemen transparan.',
];

export function ProfilPage() {
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [rules, setRules] = useState<LaboratoryRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [labList, ruleList] = await Promise.all([
        fetchPublicLaboratories(),
        fetchPublicRules(),
      ]);
      setLabs(labList);
      setRules(ruleList);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat profil laboratorium');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-14 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          Profil Institusi
        </span>
        <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">
          Laboratorium Software — Manajemen Informatika Polinela
        </h1>
        <p className="inline-flex flex-wrap items-center gap-2 text-sm text-slate-300">
          <a
            href={GEDUNG_SAKURA_MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka lokasi Gedung Sakura di Google Maps"
            className="inline-flex items-center gap-2 text-cyan-300 transition hover:text-cyan-200 hover:underline"
          >
            <MapPin className="h-4 w-4 text-cyan-400" />
            Gedung Sakura, Lantai 2
          </a>
          <span>· Laboratorium Software 1 &amp; Laboratorium Software 2</span>
        </p>
      </div>

      <section
        aria-label="Visi dan Misi Program Studi Manajemen Informatika"
        className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]"
      >
        <div className="surface-panel rounded-3xl p-6 sm:p-8">
          <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold text-white">
            <Compass className="h-5 w-5 text-cyan-300" /> Visi
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">{PROGRAM_VISION}</p>
        </div>
        <div className="surface-panel rounded-3xl p-6 sm:p-8">
          <h2 className="inline-flex items-center gap-2 font-display text-xl font-bold text-white">
            <Target className="h-5 w-5 text-teal-300" /> Misi
          </h2>
          <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-relaxed text-slate-300">
            {PROGRAM_MISSIONS.map((mission) => (
              <li key={mission}>{mission}</li>
            ))}
          </ol>
        </div>
      </section>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : labs.length === 0 ? (
        <EmptyState
          title="Profil Laboratorium Belum Terisi"
          description="Pastikan koneksi Supabase aktif dan data Software 1 / Software 2 sudah diisi melalui dashboard."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {labs.map((lab) => (
            <div key={lab.id} className="surface-panel overflow-hidden rounded-3xl">
              <img
                src={lab.code === 'SW1' ? labSoftware1Img : labSoftware2Img}
                alt={`Ruang ${lab.name}`}
                className="h-52 w-full object-cover"
              />
              <div className="space-y-5 p-7">
                <div className="flex items-center justify-between">
                  <span className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-300">
                    {lab.code}
                  </span>
                  <a
                    href={GEDUNG_SAKURA_MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Buka lokasi Gedung Sakura di Google Maps"
                    className="inline-flex items-center gap-1.5 text-xs text-slate-400 transition hover:text-cyan-300 hover:underline"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    {normalizeBuildingName(lab.building)}, {lab.floor}
                  </a>
                </div>

              <div>
                <h2 className="font-display text-2xl font-bold text-white">{lab.name}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  {lab.description || 'Deskripsi laboratorium belum diisi.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
                <div>
                  <span className="text-slate-400">Kapasitas Ruangan</span>
                  <p className="mt-1 font-mono text-sm font-semibold text-white">
                    {lab.capacity != null ? `${lab.capacity} peserta` : 'Belum diisi'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400">Jumlah Komputer</span>
                  <p className="mt-1 font-mono text-sm font-semibold text-white">
                    {lab.computer_count != null ? `${lab.computer_count} unit` : 'Belum diisi'}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm">
                {lab.objectives ? (
                  <div>
                    <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Tujuan
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-slate-400">{lab.objectives}</p>
                  </div>
                ) : null}
                {lab.functions ? (
                  <div>
                    <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Fungsi Laboratorium
                    </h3>
                    <p className="mt-1 whitespace-pre-line text-slate-400">{lab.functions}</p>
                  </div>
                ) : null}
                <div className="border-t border-slate-800 pt-3 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-cyan-400" />
                    Jam Operasional: {lab.operating_hours || 'Belum ditentukan'}
                  </span>
                </div>
              </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold text-white">Tata Tertib Laboratorium</h2>
        {rules.length === 0 ? (
          <EmptyState
            title="Tata Tertib Belum Dipublikasikan"
            description="Admin Laboratorium dapat menambahkan peraturan ruang melalui dashboard."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {rules.map((rule) => (
              <div key={rule.id} className="surface-panel rounded-2xl p-5">
                <h3 className="font-display text-base font-semibold text-white">{rule.title}</h3>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-300">{rule.content}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
