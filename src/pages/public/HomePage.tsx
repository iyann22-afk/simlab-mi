import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  Calendar,
  FileCheck2,
  Layers,
  MapPin,
  Megaphone,
  Monitor,
  Network,
  PackageCheck,
  Shield,
  Tv,
  Wifi,
  Wrench,
} from 'lucide-react';
import gedungSakuraImg from '../../assets/gedung-sakura.jpg';
import labSoftware1Img from '../../assets/lab-software-1.jpg';
import labSoftware2Img from '../../assets/lab-software-2.jpg';
import { GEDUNG_SAKURA_MAPS_URL, normalizeBuildingName } from '../../data/officialContacts';
import {
  summarizeVerifiedFacilities,
  VERIFIED_LAB_FACILITIES,
  VERIFIED_SHARED_NETWORK,
} from '../../data/verifiedFacilities';
import {
  fetchPublicAnnouncements,
  fetchPublicGalleries,
  fetchPublicLaboratories,
  fetchPublicSchedules,
} from '../../services/publicData';
import type {
  Announcement,
  GalleryItem,
  Laboratory,
  PublicScheduleItem,
} from '../../types/database';
import { ACTIVITY_TYPE_LABELS, formatDateId, formatSupabaseError, formatTimeRange } from '../../utils/format';
import { EmptyState, ErrorState } from '../../components/common/StateViews';

function RevealSection({
  children,
  className = '',
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <motion.section
      id={id}
      initial={prefersReduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className={className}
    >
      {children}
    </motion.section>
  );
}

const ORGANIZATION_HIERARCHY = [
  { title: 'Ketua Jurusan', name: 'Dr. Ir. Septafiansyah Dwi Putra, S.T., M.T., IPM., ASEAN Eng' },
  { title: 'Ketua Program Studi', name: 'Akhmad Jayadi, S.Kom., M.Cs' },
  { title: 'Kepala Laboratorium', name: 'Rima Maulini, S.Kom., M.Kom' },
  { title: 'Teknisi Lab Software', name: 'Muhammad Abyan Hamid Enanie, S.T.' },
];

export function HomePage() {
  const heroRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  // Multi-layer parallax transforms (disabled automatically if prefers-reduced-motion)
  const bgSlowY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, 95]);
  const gridMidY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, 55]);
  const heroCardY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, -48]);
  const heroTextY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, -24]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [schedules, setSchedules] = useState<PublicScheduleItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [galleries, setGalleries] = useState<GalleryItem[]>([]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        fetchPublicLaboratories(),
        fetchPublicSchedules(6, true),
        fetchPublicAnnouncements(4),
        fetchPublicGalleries(6),
      ]);
      const [labRes, schedRes, annRes, galRes] = results;
      const errors: string[] = [];

      if (labRes.status === 'fulfilled') setLabs(labRes.value);
      else errors.push(formatSupabaseError(labRes.reason, 'Gagal memuat laboratorium'));

      if (schedRes.status === 'fulfilled') setSchedules(schedRes.value);
      else errors.push(formatSupabaseError(schedRes.reason, 'Gagal memuat jadwal'));

      if (annRes.status === 'fulfilled') setAnnouncements(annRes.value);
      else errors.push(formatSupabaseError(annRes.reason, 'Gagal memuat pengumuman'));

      if (galRes.status === 'fulfilled') setGalleries(galRes.value);
      else errors.push(formatSupabaseError(galRes.reason, 'Gagal memuat galeri'));

      if (errors.length > 0) {
        setError(errors.join(' | '));
      }
    } catch (err) {
      setError(formatSupabaseError(err, 'Gagal memuat data landing page'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const verifiedFacilityTotals = summarizeVerifiedFacilities();

  return (
    <div className="relative">
      {/* 2. HERO SECTION WITH MULTI-LAYER PARALLAX */}
      <section
        ref={heroRef}
        className="relative overflow-hidden border-b border-slate-800/80 bg-[#050a14] pt-12 pb-20 lg:pt-20 lg:pb-28"
      >
        {/* Layer 1 (Slowest): Atmospheric radial glow */}
        <motion.div
          style={{ y: bgSlowY }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          <div className="absolute -top-36 left-1/4 h-[520px] w-[520px] rounded-full bg-cyan-500/12 blur-[120px]" />
          <div className="absolute right-0 bottom-0 h-[420px] w-[420px] rounded-full bg-teal-500/10 blur-[110px]" />
        </motion.div>

        {/* Layer 2 (Mid): Technical grid */}
        <motion.div
          style={{ y: gridMidY }}
          aria-hidden="true"
          className="tech-grid pointer-events-none absolute inset-0 opacity-65"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Layer 3 (Foreground text) */}
          <motion.div style={{ y: heroTextY }} className="space-y-6 lg:col-span-6">
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              Sistem Informasi Laboratorium Software{' '}
              <span className="bg-gradient-to-r from-cyan-300 via-teal-300 to-sky-400 bg-clip-text text-transparent">
                Prodi MI (SILABSMI)
              </span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              <strong>SILABSMI</strong> — Sistem Informasi Laboratorium Software Prodi MI adalah
              pusat kendali digital untuk operasional, inventaris aset, workstation, peminjaman
              perangkat, penjadwalan praktikum &amp; Tugas Akhir, serta tata kelola SOP pada{' '}
              <strong>Laboratorium Software 1</strong> dan <strong>Laboratorium Software 2</strong>.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/layanan"
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:-translate-y-0.5 hover:bg-cyan-300"
              >
                Layanan &amp; Poster SOP
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </motion.div>

          {/* Layer 4 (Fastest Foreground Visual Depth Card) */}
          <motion.div style={{ y: heroCardY }} className="relative lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#0a1222] shadow-2xl shadow-cyan-950/50">
              <img
                src={gedungSakuraImg}
                alt="Gedung Sakura Program Studi Manajemen Informatika Politeknik Negeri Lampung"
                className="h-[340px] w-full object-cover object-center sm:h-[420px]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#050a14] via-[#050a14]/25 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#050a14]/80 p-4 backdrop-blur-md">
                  <div>
                    <a
                      href={GEDUNG_SAKURA_MAPS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Buka lokasi Gedung Sakura di Google Maps"
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-cyan-300 transition hover:text-cyan-200 hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      Gedung Sakura · Lantai 2
                    </a>
                    <p className="font-display text-sm font-semibold text-white">
                      Laboratorium Software 1 &amp; Software 2
                    </p>
                  </div>
                  <Link
                    to="/jadwal"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-medium text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Cek Jadwal
                  </Link>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. PROFIL LABORATORIUM SOFTWARE */}
      <RevealSection id="profil" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        {!loading && error ? (
          <div className="mb-8">
            <ErrorState message={error} onRetry={loadData} />
          </div>
        ) : null}
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-5">
            <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
              01 / Profil Laboratorium
            </span>
            <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
              Pusat Praktikum Rekayasa Perangkat Lunak, Jaringan, dan IoT
            </h2>
            <p className="text-sm leading-relaxed text-slate-300 sm:text-base">
              Berlokasi di{' '}
              <a
                href={GEDUNG_SAKURA_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                title="Buka lokasi Gedung Sakura di Google Maps"
                className="font-semibold text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 transition hover:text-cyan-200"
              >
                Gedung Sakura Lantai 2
              </a>
              , Laboratorium Software Program Studi Manajemen Informatika Politeknik Negeri Lampung
              mendukung pembelajaran terapan, penelitian mahasiswa, seminar &amp; sidang Tugas Akhir,
              serta pengelolaan aset berbasis data aktual.
            </p>
            <Link
              to="/profil"
              className="inline-flex items-center gap-2 text-sm font-semibold text-cyan-300 hover:text-cyan-200"
            >
              Lihat Visi, Misi &amp; Fungsi Laboratorium
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {[
              {
                icon: Layers,
                title: 'Satu Sistem, Dua Laboratorium',
                desc: 'Inventaris, workstation, jadwal, peminjaman, dan maintenance dipisahkan jelas antara Software 1 dan Software 2.',
              },
              {
                icon: Wrench,
                title: 'Layanan Teknisi Terpusat',
                desc: 'Satu teknisi memiliki akses operasional ke kedua ruangan untuk penanganan helpdesk, pemeriksaan perangkat, dan maintenance.',
              },
              {
                icon: Shield,
                title: 'Tata Kelola & Approval Berlapis',
                desc: 'Persetujuan peminjaman, booking ruangan, dan penerbitan SOP resmi diawasi Kepala Laboratorium dengan jejak audit.',
              },
              {
                icon: FileCheck2,
                title: 'Tata Kelola Dokumen SOP',
                desc: 'Dokumen SOP dikelola melalui alur draft, pemeriksaan, revisi, dan persetujuan Kepala Laboratorium.',
              },
            ].map((item) => (
              <div key={item.title} className="surface-panel rounded-2xl p-5">
                <item.icon className="h-6 w-6 text-cyan-400" />
                <h3 className="mt-3 font-display text-base font-semibold text-white">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* 4. STATISTIK DOKUMEN FASILITAS */}
      <RevealSection className="border-y border-slate-800/80 bg-[#080f1e] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-teal-400">
                02 / Fasilitas Terkonfirmasi
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                Ringkasan Perangkat &amp; Kondisi PC
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Berdasarkan PDF fasilitas dan konfirmasi kondisi dari pengelola.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                label: 'Unit dengan jumlah tercantum',
                value: verifiedFacilityTotals.countedUnitCount,
                note: '40 PC + 4 switch + 2 TV',
                icon: PackageCheck,
              },
              {
                label: 'PC dalam kondisi baik',
                value: `${verifiedFacilityTotals.goodComputerCount} / ${verifiedFacilityTotals.computerCount}`,
                note: 'Konfirmasi pengelola setelah penggantian 2026',
                icon: Shield,
              },
              {
                label: 'Workstation PC',
                value: verifiedFacilityTotals.computerCount,
                note: 'SW1 10 unit · SW2 30 unit',
                icon: Monitor,
              },
            ].map((stat) => (
              <div key={stat.label} className="surface-panel rounded-2xl p-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-400">{stat.label}</span>
                  <stat.icon className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="mt-3 font-display text-3xl font-bold text-white">{stat.value}</p>
                <p className="mt-1 text-xs text-slate-400">{stat.note}</p>
              </div>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* 5. SOFTWARE 1 DAN SOFTWARE 2 */}
      <RevealSection className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-10">
          <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            03 / Dua Ruang Laboratorium
          </span>
          <h2 className="mt-1 font-display text-3xl font-bold text-white">
            Laboratorium Software 1 &amp; Laboratorium Software 2
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Keduanya berlokasi di{' '}
            <a
              href={GEDUNG_SAKURA_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Buka lokasi Gedung Sakura di Google Maps"
              className="font-medium text-cyan-300 underline decoration-cyan-400/40 underline-offset-4 transition hover:text-cyan-200"
            >
              Gedung Sakura Lantai 2
            </a>{' '}
            dengan pemisahan inventaris, workstation, jadwal, dan riwayat maintenance per ruangan.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          {(['SW1', 'SW2'] as const).map((code) => {
            const lab = labs.find((item) => item.code === code);
            const facilityTotals = summarizeVerifiedFacilities(code);
            const title = lab?.name ?? (code === 'SW1' ? 'Laboratorium Software 1' : 'Laboratorium Software 2');
            const roomImg = code === 'SW1' ? labSoftware1Img : labSoftware2Img;
            return (
              <div
                key={code}
                className="surface-panel flex flex-col justify-between overflow-hidden rounded-3xl transition hover:border-cyan-400/40"
              >
                <div>
                  <img
                    src={roomImg}
                    alt={`Ruang ${title}`}
                    className="h-52 w-full object-cover"
                  />
                  <div className="p-7 pb-0">
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-cyan-300">
                        {code}
                      </span>
                      <a
                        href={GEDUNG_SAKURA_MAPS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Buka lokasi Gedung Sakura di Google Maps"
                        className="inline-flex items-center gap-1 text-xs text-slate-400 transition hover:text-cyan-300 hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                        {normalizeBuildingName(lab?.building)} · {lab?.floor ?? 'Lantai 2'}
                      </a>
                    </div>
                    <h3 className="mt-4 font-display text-2xl font-bold text-white">{title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {lab?.description ??
                        'Deskripsi, kapasitas kursi, dan jumlah unit komputer aktual dikelola pengelola melalui dashboard SILABSMI.'}
                    </p>
                  </div>
                </div>

                <div className="mx-7 mt-6 mb-7 grid grid-cols-3 gap-3 border-t border-slate-800 pt-5 text-xs">
                  <div>
                    <span className="block text-slate-400">Kapasitas</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-white">
                      {lab?.capacity != null ? `${lab.capacity} org` : 'Belum diisi'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Jumlah Komputer</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-white">
                      {facilityTotals.computerCount} unit
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Unit terhitung*</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-white">
                      {facilityTotals.countedUnitCount} unit
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">
          * Termasuk PC, switch, dan TV terkonfirmasi; jumlah router tidak disebutkan.
        </p>
      </RevealSection>

      {/* 6. FASILITAS LABORATORIUM */}
      <section className="relative overflow-hidden border-y border-slate-800/80 bg-[#080f1e] py-20">
        <div className="tech-grid-fine pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-teal-400">
                04 / Infrastruktur Laboratorium
              </span>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">
                Kategori Fasilitas Terverifikasi
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-slate-400">
                Rincian mengikuti dokumen fasilitas SW1 dan SW2; kuantitas yang tidak tertulis tidak
                diperkirakan.
              </p>
            </div>
            <Link
              to="/fasilitas"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
            >
              Lihat Rincian Fasilitas
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                icon: Monitor,
                title: 'Workstation PC',
                quantity: `${verifiedFacilityTotals.computerCount} unit`,
                details: `SW1 ${summarizeVerifiedFacilities('SW1').computerCount} · SW2 ${summarizeVerifiedFacilities('SW2').computerCount}; seluruh PC dikonfirmasi baik.`,
              },
              {
                icon: Network,
                title: 'Switch Gigabit',
                quantity: `${verifiedFacilityTotals.switchCount} unit`,
                details: `SW1 2 × ${VERIFIED_LAB_FACILITIES[0].switch.model} (${VERIFIED_LAB_FACILITIES[0].switch.ports} port); SW2 2 × ${VERIFIED_LAB_FACILITIES[1].switch.model} (${VERIFIED_LAB_FACILITIES[1].switch.ports} port).`,
              },
              {
                icon: Tv,
                title: 'Televisi LED',
                quantity: `${verifiedFacilityTotals.televisionCount} unit`,
                details: `SW1 ${VERIFIED_LAB_FACILITIES[0].television.quantity} · SW2 ${VERIFIED_LAB_FACILITIES[1].television.quantity} · Polytron ${VERIFIED_LAB_FACILITIES[0].television.model}.`,
              },
              {
                icon: Wifi,
                title: 'Wi-Fi & Internet',
                quantity: 'Jumlah router tidak tercantum',
                details: `${VERIFIED_SHARED_NETWORK.router.brand} ${VERIFIED_SHARED_NETWORK.router.model} · ${VERIFIED_SHARED_NETWORK.router.ports} port. Provider: ${VERIFIED_SHARED_NETWORK.internetProvider}.`,
              },
            ].map((facility) => (
              <article key={facility.title} className="surface-panel min-h-48 rounded-2xl p-5">
                <facility.icon className="h-5 w-5 text-teal-400" />
                <h3 className="mt-3 font-display text-base font-semibold text-white">{facility.title}</h3>
                <p className="mt-2 font-mono text-sm font-semibold text-cyan-200">{facility.quantity}</p>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{facility.details}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. STRUKTUR ORGANISASI */}
      <RevealSection className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
              05 / Struktur Pengelola
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold text-white">Struktur Organisasi Laboratorium</h2>
          </div>
          <Link to="/organisasi" className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
            Lihat Diagram Lengkap →
          </Link>
        </div>

        <div className="relative mx-auto max-w-3xl">
          <div
            aria-hidden="true"
            className="absolute bottom-8 left-5 top-8 w-px bg-gradient-to-b from-cyan-400/70 via-teal-400/50 to-cyan-400/20 sm:left-6"
          />
          <ol className="space-y-4">
            {ORGANIZATION_HIERARCHY.map((member, index) => (
              <li key={member.title} className="relative flex gap-4 sm:gap-5">
                <span className="z-10 flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-full border border-cyan-300/50 bg-[#081321] font-mono text-xs font-bold text-cyan-200 shadow-lg shadow-cyan-950/50 sm:h-12 sm:w-12">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div className="surface-panel min-w-0 flex-1 rounded-2xl border border-slate-800 p-4 transition hover:border-cyan-400/40 sm:p-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-teal-300">
                    {member.title}
                  </p>
                  <h3 className="mt-1 break-words font-display text-base font-semibold leading-snug text-white sm:text-lg">
                    {member.name}
                  </h3>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </RevealSection>

      {/* 8. JADWAL KEGIATAN & 9. PENGUMUMAN */}
      <RevealSection className="border-y border-slate-800/80 bg-[#080f1e] py-20">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 lg:col-span-7">
            <div className="flex items-end justify-between">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
                  06 / Agenda &amp; Tugas Akhir
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">Jadwal Kegiatan Terdekat</h2>
              </div>
              <Link to="/jadwal" className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
                Semua Jadwal →
              </Link>
            </div>

            {schedules.length === 0 ? (
              <EmptyState
                title="Belum Ada Jadwal Terbit"
                description="Jadwal praktikum, seminar proposal/hasil, sidang TA, dan penggunaan lab akan tampil di sini."
              />
            ) : (
              <div className="space-y-3">
                {schedules.map((item) => (
                  <div key={item.id} className="surface-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-300">
                          {item.laboratory?.code ?? 'LAB'}
                        </span>
                        <span className="text-teal-300">
                          {ACTIVITY_TYPE_LABELS[item.activity_type]}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-sm font-semibold text-white">{item.title}</h3>
                      <p className="text-xs text-slate-400">
                        {item.lecturer_name || 'Laboratorium Software'}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-mono text-slate-200">
                        {item.schedule_date ? formatDateId(item.schedule_date) : item.day_name || '—'}
                      </p>
                      <p className="text-slate-400">{formatTimeRange(item.start_time, item.end_time)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-5 lg:col-span-5">
            <div className="flex items-end justify-between">
              <div>
                <span className="font-mono text-xs uppercase tracking-widest text-teal-400">
                  07 / Informasi Resmi
                </span>
                <h2 className="mt-1 font-display text-2xl font-bold text-white">Pengumuman</h2>
              </div>
              <Link to="/pengumuman" className="text-xs font-semibold text-cyan-300 hover:text-cyan-200">
                Arsip →
              </Link>
            </div>

            {announcements.length === 0 ? (
              <EmptyState
                title="Belum Ada Pengumuman"
                description="Pengumuman perubahan jadwal, maintenance, dan agenda laboratorium akan diterbitkan pengelola."
              />
            ) : (
              <div className="space-y-3">
                {announcements.map((ann) => (
                  <div key={ann.id} className="surface-panel rounded-2xl p-4">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1 text-teal-300">
                        <Megaphone className="h-3.5 w-3.5" />
                        {ann.category}
                      </span>
                      <span>{formatDateId(ann.publish_at ?? ann.created_at)}</span>
                    </div>
                    <h3 className="mt-1.5 font-display text-sm font-semibold text-white">{ann.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">{ann.summary || ann.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </RevealSection>

      {/* 10. LAYANAN LABORATORIUM & 11. DOKUMENTASI */}
      <RevealSection className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            08 / Layanan &amp; Dokumentasi
          </span>
          <h2 className="mt-1 font-display text-3xl font-bold text-white">Layanan Terpadu SILABSMI</h2>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              title: 'Pemakaian Komputer Laboratorium',
              desc: 'Gunakan perangkat sesuai jadwal, periksa kelengkapannya, dan rapikan workstation setelah praktikum.',
              to: '/layanan',
            },
            {
              title: 'Peminjaman Laboratorium Software',
              desc: 'Periksa jadwal, ajukan form peminjaman, dan pantau persetujuan Kepala Laboratorium.',
              to: '/layanan',
            },
            {
              title: 'Pemeriksaan Perangkat oleh Teknisi',
              desc: 'Teknisi memeriksa perangkat sebelum dan sesudah perkuliahan serta menindaklanjuti kendala.',
              to: '/layanan',
            },
          ].map((svc) => (
            <Link
              key={svc.title}
              to={svc.to}
              className="surface-panel group flex flex-col justify-between rounded-2xl p-5 transition hover:-translate-y-1 hover:border-cyan-400/50"
            >
              <div>
                <h3 className="font-display text-base font-semibold text-white group-hover:text-cyan-300">
                  {svc.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">{svc.desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300">
                Buka Layanan <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>

        {galleries.length > 0 ? (
          <div className="mt-16">
            <h3 className="mb-5 font-display text-xl font-bold text-white">Dokumentasi Kegiatan</h3>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {galleries.map((item) => (
                <div key={item.id} className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900">
                  <img src={item.image_url} alt={item.title} className="h-48 w-full object-cover" />
                  <div className="p-4">
                    <span className="font-mono text-[10px] uppercase text-teal-300">{item.category}</span>
                    <p className="mt-1 font-display text-sm font-semibold text-white">{item.title}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </RevealSection>
    </div>
  );
}
