import { Link } from 'react-router-dom';
import { Building2, Cpu, FileCheck2, MapPin } from 'lucide-react';

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#040811] text-slate-400">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-4 lg:px-8">
        <div className="space-y-3 md:col-span-2">
          <div className="flex items-center gap-2.5 text-white">
            <Cpu className="h-5 w-5 text-cyan-400" />
            <span className="font-display text-lg font-bold">SIMLAB MI</span>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-slate-400">
            Sistem Informasi Manajemen Laboratorium Software Program Studi Manajemen Informatika,
            Politeknik Negeri Lampung. Mengelola operasional terpadu Laboratorium Software 1 dan Software 2.
          </p>
          <p className="inline-flex items-center gap-2 text-xs text-cyan-300/90">
            <MapPin className="h-4 w-4" />
            Gedung Seroja, Lantai 2 — Politeknik Negeri Lampung
          </p>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
            Navigasi Publik
          </h3>
          <ul className="space-y-2 text-sm">
            <li><Link to="/profil" className="hover:text-cyan-300">Profil Laboratorium</Link></li>
            <li><Link to="/fasilitas" className="hover:text-cyan-300">Fasilitas &amp; Software</Link></li>
            <li><Link to="/organisasi" className="hover:text-cyan-300">Struktur Organisasi</Link></li>
            <li><Link to="/jadwal" className="hover:text-cyan-300">Jadwal &amp; Tugas Akhir</Link></li>
            <li><Link to="/pengumuman" className="hover:text-cyan-300">Pengumuman</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h3 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
            Tata Kelola &amp; Layanan
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/sop" className="inline-flex items-center gap-1.5 hover:text-cyan-300">
                <FileCheck2 className="h-3.5 w-3.5 text-teal-400" />
                SOP &amp; Tata Tertib Lab
              </Link>
            </li>
            <li>
              <Link to="/layanan" className="inline-flex items-center gap-1.5 hover:text-cyan-300">
                <Building2 className="h-3.5 w-3.5 text-cyan-400" />
                Peminjaman &amp; Booking
              </Link>
            </li>
            <li><Link to="/login" className="hover:text-cyan-300">Portal Pengelola &amp; Pengguna</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-900 px-4 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} SIMLAB MI — Program Studi Manajemen Informatika, Politeknik Negeri Lampung.
      </div>
    </footer>
  );
}
