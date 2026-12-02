import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import {
  ArrowRight,
  Calendar,
  Cpu,
  FileCheck2,
  HardDrive,
  Layers,
  MapPin,
  Megaphone,
  Monitor,
  Network,
  PackageCheck,
  Shield,
  Users,
  Wrench,
} from 'lucide-react';
import gedungSakuraImg from '../../assets/gedung-sakura.jpg';
import labSoftware1Img from '../../assets/lab-software-1.jpg';
import labSoftware2Img from '../../assets/lab-software-2.jpg';
import labHardwareImg from '../../assets/lab-hardware-iot.jpg';
import labNetworkImg from '../../assets/lab-network-rack.jpg';
import { GEDUNG_SAKURA_MAPS_URL, normalizeBuildingName } from '../../data/officialContacts';
import {
  fetchPublicAnnouncements,
  fetchPublicGalleries,
  fetchPublicLaboratories,
  fetchPublicLabSummary,
  fetchPublicOrganization,
  fetchPublicSchedules,
  type PublicLabSummary,
} from '../../services/publicData';
import type {
  Announcement,
  GalleryItem,
  Laboratory,
  OrganizationMember,
  ScheduleItem,
} from '../../types/database';
import { ACTIVITY_TYPE_LABELS, formatDateId, formatSupabaseError, formatTimeRange } from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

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

export function HomePage() {
  const heroRef = useRef<HTMLDivElement | null>(null);
  const facilityRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const { scrollYProgress: facilityProgress } = useScroll({
    target: facilityRef,
    offset: ['start end', 'end start'],
  });

  // Multi-layer parallax transforms (disabled automatically if prefers-reduced-motion)
  const bgSlowY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, 95]);
  const gridMidY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, 55]);
  const heroCardY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, -48]);
  const heroTextY = useTransform(heroProgress, [0, 1], prefersReduced ? [0, 0] : [0, -24]);
  const facilityImgY = useTransform(facilityProgress, [0, 1], prefersReduced ? [0, 0] : [-28, 28]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [labs, setLabs] = useState<Laboratory[]>([]);
  const [summary, setSummary] = useState<PublicLabSummary[]>([]);
  const [orgMembers, setOrgMembers] = useState<OrganizationMember[]>([]);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [galleries, setGalleries] = useState<GalleryItem[]>([]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await Promise.allSettled([
        fetchPublicLaboratories(),
        fetchPublicLabSummary(),
        fetchPublicOrganization(),
        fetchPublicSchedules(6, true),
        fetchPublicAnnouncements(4),
        fetchPublicGalleries(6),
      ]);
      const [labRes, summaryRes, orgRes, schedRes, annRes, galRes] = results;
      const errors: string[] = [];

      if (labRes.status === 'fulfilled') setLabs(labRes.value);
      else errors.push(formatSupabaseError(labRes.reason, 'Gagal memuat laboratorium'));

      if (summaryRes.status === 'fulfilled') setSummary(summaryRes.value);
      else errors.push(formatSupabaseError(summaryRes.reason, 'Gagal memuat ringkasan laboratorium'));

      if (orgRes.status === 'fulfilled') setOrgMembers(orgRes.value);
      else errors.push(formatSupabaseError(orgRes.reason, 'Gagal memuat struktur organisasi'));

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

  const totalUnits = summary.reduce((acc, s) => acc + Number(s.total_inventory_units || 0), 0);
  const totalGoodUnits = summary.reduce((acc, s) => acc + Number(s.good_condition_units || 0), 0);
  const totalComputers = summary.reduce((acc, s) => acc + Number(s.recorded_computers || 0), 0);
  const totalSoftware = Number(summary[0]?.total_confirmed_software ?? 0);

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
                Ajukan Peminjaman / Booking
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/sop"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-5 py-3 text-sm font-semibold text-slate-100 transition hover:border-cyan-400/50 hover:text-cyan-200"
              >
                <FileCheck2 className="h-4 w-4 text-teal-400" />
                Baca SOP Resmi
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
                title: 'Dokumen SOP Terstandar',
                desc: 'Setiap SOP melewati alur draft, pemeriksaan, revisi, persetujuan, dan publikasi resmi sebelum dapat diunduh publik.',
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

      {/* 4. STATISTIK FASILITAS (DARI DATABASE) */}
      <RevealSection className="border-y border-slate-800/80 bg-[#080f1e] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-teal-400">
                02 / Statistik Fasilitas Aktual
              </span>
              <h2 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
                Ringkasan Aset &amp; Kesiapan Ruang
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              Seluruh angka dihitung langsung dari database Supabase (bukan data dummy).
            </p>
          </div>

          {loading ? (
            <LoadingState message="Mengambil statistik aktual dari database..." />
          ) : error ? (
            <ErrorState message={error} onRetry={loadData} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  label: 'Total Unit Inventaris',
                  value: summary.length ? String(totalUnits) : '—',
                  note: summary.length ? 'Gabungan Software 1 & 2' : 'Menunggu koneksi database',
                  icon: PackageCheck,
                },
                {
                  label: 'Unit Kondisi Baik',
                  value: summary.length ? String(totalGoodUnits) : '—',
                  note: summary.length ? 'Siap digunakan praktikum' : 'Belum ada data tercatat',
                  icon: Shield,
                },
                {
                  label: 'Workstation Terdata',
                  value: summary.length ? String(totalComputers) : '—',
                  note: summary.length ? 'Data individual komputer' : 'Diisi melalui dashboard',
                  icon: Monitor,
                },
                {
                  label: 'Katalog Software',
                  value: summary.length ? String(totalSoftware) : '—',
                  note: summary.length ? 'Terkonfirmasi tersedia' : 'Menunggu input admin',
                  icon: Cpu,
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
          )}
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
            const sum = summary.find((item) => item.code === code);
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
                    <span className="block text-slate-400">PC Terdata</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-white">
                      {sum ? `${sum.recorded_computers} unit` : '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-400">Total Aset</span>
                    <span className="mt-0.5 block font-mono text-sm font-semibold text-white">
                      {sum ? `${sum.total_inventory_units} unit` : '—'}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </RevealSection>

      {/* 6. FASILITAS LABORATORIUM DENGAN PARALLAX DEPTH */}
      <section ref={facilityRef} className="relative overflow-hidden border-y border-slate-800/80 bg-[#080f1e] py-20">
        <div className="tech-grid-fine pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-teal-400">
                04 / Infrastruktur Teknis
              </span>
              <h2 className="mt-1 font-display text-3xl font-bold text-white">
                Fasilitas Komputasi, Jaringan, Elektronika &amp; IoT
              </h2>
            </div>
            <Link
              to="/fasilitas"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
            >
              Jelajahi Fasilitas &amp; Software
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <motion.div style={{ y: facilityImgY }} className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900">
                <img
                  src={labHardwareImg}
                  alt="Meja praktik hardware, elektronika, dan IoT"
                  className="h-60 w-full object-cover transition duration-500 hover:scale-105"
                />
                <div className="p-4">
                  <p className="font-display text-sm font-semibold text-white">Hardware, Elektronika &amp; IoT</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Mendukung praktik mikrokontroler, sensor, dan perakitan perangkat keras.
                  </p>
                </div>
              </div>
              <div className="overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 sm:mt-8">
                <img
                  src={labNetworkImg}
                  alt="Rak jaringan dan infrastruktur konektivitas laboratorium"
                  className="h-60 w-full object-cover transition duration-500 hover:scale-105"
                />
                <div className="p-4">
                  <p className="font-display text-sm font-semibold text-white">Infrastruktur Jaringan</p>
                  <p className="mt-1 text-xs text-slate-400">
                    Switching, routing, dan konektivitas lokal untuk praktikum jaringan komputer.
                  </p>
                </div>
              </div>
            </motion.div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              {[
                { icon: Monitor, title: 'Workstation Praktikum', desc: 'Setiap unit komputer dicatat individual dengan spesifikasi CPU, RAM, Storage, OS, dan nomor meja.' },
                { icon: Network, title: 'Perangkat Jaringan', desc: 'Router, switch, dan kabel LAN terkelola dalam inventaris peminjaman dengan pengecekan stok real-time.' },
                { icon: HardDrive, title: 'Katalog Software Praktikum', desc: 'Daftar software pemrograman, basis data, mobile, UI/UX, dan jaringan terkonfirmasi per ruangan.' },
                { icon: Cpu, title: 'Modul IoT & Elektronika', desc: 'Arduino, ESP32, Raspberry Pi, sensor, dan multimeter tersedia untuk peminjaman praktikum & TA.' },
              ].map((fac) => (
                <div key={fac.title} className="surface-panel rounded-2xl p-5">
                  <fac.icon className="h-5 w-5 text-teal-400" />
                  <h3 className="mt-3 font-display text-base font-semibold text-white">{fac.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{fac.desc}</p>
                </div>
              ))}
            </div>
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

        {orgMembers.length === 0 ? (
          <EmptyState
            title="Struktur Organisasi Belum Diisi"
            description="Admin Laboratorium dapat mengisi data resmi Ketua Jurusan, Ketua Prodi, Kepala Lab, dan Teknisi melalui dashboard."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {orgMembers.map((member) => (
              <div key={member.id} className="surface-panel rounded-2xl p-5">
                <div className="flex items-center gap-3">
                  {member.photo_url ? (
                    <img
                      src={member.photo_url}
                      alt={member.full_name}
                      className="h-12 w-12 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 text-cyan-300">
                      <Users className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-teal-300">
                      {member.position_title}
                    </span>
                    <h3 className="font-display text-sm font-semibold text-white">
                      {member.full_name}
                      {member.academic_title ? `, ${member.academic_title}` : ''}
                    </h3>
                  </div>
                </div>
                {member.duties ? (
                  <p className="mt-3 text-xs leading-relaxed text-slate-400">{member.duties}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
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
                        {item.lecturer_name || item.student_name || 'Laboratorium Software'}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-mono text-slate-200">{formatDateId(item.schedule_date)}</p>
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

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: 'Peminjaman Alat & IoT',
              desc: 'Ajukan peminjaman laptop, router, Arduino, ESP32, sensor, hingga toolkit secara terpantau.',
              to: '/layanan',
            },
            {
              title: 'Booking Ruang Dosen',
              desc: 'Pengajuan penggunaan Software 1 atau Software 2 di luar jadwal reguler dengan deteksi bentrok.',
              to: '/layanan',
            },
            {
              title: 'Helpdesk & Kerusakan',
              desc: 'Laporkan kendala workstation, jaringan, atau aplikasi langsung ke teknisi laboratorium.',
              to: '/layanan',
            },
            {
              title: 'SOP Resmi Laboratorium',
              desc: 'Akses prosedur operasional standar yang telah diperiksa dan disahkan Kepala Laboratorium.',
              to: '/sop',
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
