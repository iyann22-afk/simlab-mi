import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarPlus, ExternalLink, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function LayananPage() {
  const { user, can } = useAuth();

  const services = [
    {
      icon: BookOpen,
      title: 'Pemakaian dan Pengakhiran Penggunaan Komputer',
      roleNote: 'Seluruh Pengguna Laboratorium',
      desc: 'Gunakan komputer sesuai jadwal dan tempat yang disediakan, periksa kelengkapan perangkat, laporkan kendala kepada teknisi, lalu matikan dan rapikan workstation setelah digunakan.',
      poster: '/SOP%20Poster%20Laboratorium.png',
    },
    {
      icon: CalendarPlus,
      title: 'Peminjaman Laboratorium Software',
      roleNote: 'Dosen & Pengelola Laboratorium',
      desc: 'Periksa jadwal laboratorium, ajukan form di SILABSMI, lalu pantau persetujuan Kepala Laboratorium. Jika disetujui, koordinasikan persiapan dengan teknisi.',
      poster: '/Poster%20SOP%20Peminjaman%20Laboratorium%20Software.png',
      permission: 'bookings.request' as const,
      target: '/dashboard/booking',
      action: 'Ajukan Peminjaman Lab',
    },
    {
      icon: Wrench,
      title: 'Pemeriksaan dan Pemeliharaan Perangkat',
      roleNote: 'Teknisi & Pengguna Laboratorium',
      desc: 'Teknisi memeriksa perangkat sebelum dan sesudah perkuliahan, menangani kerusakan, serta mengajukan penggantian atau penambahan perangkat melalui Kepala Laboratorium.',
      poster: '/Poster%20SOP%20Pemeriksaan%20perangkat%20oleh%20teknisi.png',
      permission: 'helpdesk.report' as const,
      target: '/dashboard/helpdesk',
      action: 'Laporkan Kendala',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            Layanan Laboratorium
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Layanan Laboratorium Sesuai SOP
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Panduan penggunaan komputer, peminjaman laboratorium, dan pemeriksaan perangkat mengikuti poster SOP laboratorium.
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {services.map((svc) => (
          <div key={svc.title} className="surface-panel flex flex-col justify-between rounded-3xl p-7">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/10 text-cyan-300">
                  <svc.icon className="h-5 w-5" />
                </div>
                <span className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 font-mono text-[11px] text-slate-300">
                  {svc.roleNote}
                </span>
              </div>
              <h2 className="mt-4 font-display text-xl font-bold text-white">{svc.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">{svc.desc}</p>
            </div>
            <div className="mt-6">
              <div className="flex flex-wrap gap-3">
                <a
                  href={svc.poster}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-cyan-200 hover:border-cyan-400/50"
                >
                  Lihat Poster SOP
                  <ExternalLink className="h-4 w-4" />
                </a>
                {svc.permission && svc.target && svc.action && can(svc.permission) ? (
                  <Link
                    to={svc.target}
                    className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
                  >
                    {svc.action}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : null}
                {svc.permission && !user ? (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
                  >
                    Masuk untuk Mengajukan
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
