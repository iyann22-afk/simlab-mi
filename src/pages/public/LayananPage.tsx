import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarPlus, FileCheck2, PackageCheck, Wrench } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

export function LayananPage() {
  const { user } = useAuth();

  const services = [
    {
      icon: PackageCheck,
      title: 'Peminjaman & Pengembalian Alat',
      roleNote: 'Mahasiswa, Dosen, & Staf',
      desc: 'Pengajuan peminjaman laptop, router, switch, Arduino, ESP32, Raspberry Pi, sensor, multimeter, dan toolkit dengan cek stok otomatis.',
      target: user ? '/dashboard/peminjaman' : '/login',
    },
    {
      icon: CalendarPlus,
      title: 'Booking Ruang Laboratorium',
      roleNote: 'Khusus Dosen & Pengelola',
      desc: 'Pengajuan penggunaan ruang Software 1 atau Software 2 di luar jadwal reguler dengan validasi bentrok jadwal dan persetujuan Kepala Lab.',
      target: user ? '/dashboard/booking' : '/login',
    },
    {
      icon: Wrench,
      title: 'Helpdesk & Laporan Kerusakan',
      roleNote: 'Seluruh Pengguna Lab',
      desc: 'Laporkan komputer tidak menyala, monitor bermasalah, kendala jaringan, atau aplikasi error langsung ke tiket teknisi.',
      target: user ? '/dashboard/helpdesk' : '/login',
    },
    {
      icon: BookOpen,
      title: 'Pusat Materi Praktikum',
      roleNote: 'Mahasiswa & Dosen',
      desc: 'Akses modul PDF, jobsheet, video, panduan instalasi, dan source code praktikum per bidang keahlian.',
      target: user ? '/dashboard/materi' : '/login',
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
            Pusat Layanan Pengguna SIMLAB MI
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Layanan operasional terautentikasi untuk menjaga akuntabilitas stok aset, jadwal ruangan,
            dan penanganan teknisi.
          </p>
        </div>
        <Link
          to="/sop"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-cyan-200 hover:border-cyan-400/50"
        >
          <FileCheck2 className="h-4 w-4 text-teal-400" />
          Baca SOP Sebelum Mengajukan
        </Link>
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
              <Link
                to={svc.target}
                className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
              >
                {user ? 'Buka Modul Layanan' : 'Masuk untuk Mengajukan'}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
