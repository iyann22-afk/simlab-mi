import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { Building2, FileCheck2, MapPin } from 'lucide-react';
import { AppLogo } from '../common/AppLogo';
import {
  GEDUNG_SAKURA_MAPS_URL,
  HIMA_MI_CONTACTS,
  PRODI_MI_CONTACTS,
  type ContactEntry,
} from '../../data/officialContacts';

function ContactGroup({ title, items }: { title: string; items: ContactEntry[] }) {
  return (
    <div className="space-y-3">
      <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
        {title}
      </h3>
      <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-2 text-[13px]">
        {items.map((item) => (
          <Fragment key={item.label}>
            <dt className="text-xs text-slate-500">{item.label}</dt>
            <dd className="min-w-0">
              {item.href ? (
                <a
                  href={item.href}
                  target={item.href.startsWith('http') ? '_blank' : undefined}
                  rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="whitespace-nowrap text-slate-400 transition hover:text-cyan-300"
                >
                  {item.value}
                </a>
              ) : (
                <span className="whitespace-nowrap text-slate-400">{item.value}</span>
              )}
            </dd>
          </Fragment>
        ))}
      </dl>
    </div>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-800/80 bg-[#040811] text-slate-400">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.25fr_1.12fr_1.08fr_0.77fr_0.78fr] lg:gap-6 lg:px-8 xl:gap-8">
        <div className="space-y-3 md:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-3 text-white">
            <AppLogo size="md" />
            <div>
              <span className="font-display text-lg font-bold">SILABSMI</span>
              <p className="text-[11px] text-slate-400">Manajemen Informatika · Polinela</p>
            </div>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-slate-400">
            Sistem Informasi Laboratorium Software Prodi MI untuk pengelolaan terpadu
            Laboratorium Software 1 dan Software 2.
          </p>
          <a
            href={GEDUNG_SAKURA_MAPS_URL}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka lokasi Gedung Sakura di Google Maps"
            className="inline-flex items-start gap-2 text-xs leading-relaxed text-cyan-300/90 transition hover:text-cyan-200 hover:underline"
          >
            <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Gedung Sakura, Lantai 2 — Politeknik Negeri Lampung</span>
          </a>
        </div>

        <ContactGroup title="Prodi Manajemen Informatika" items={PRODI_MI_CONTACTS} />

        <ContactGroup title="HIMA Manajemen Informatika" items={HIMA_MI_CONTACTS} />

        <div className="space-y-3">
          <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
            Navigasi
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
          <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
            Layanan Lab
          </h3>
          <ul className="space-y-2 text-sm">
            <li>
              <Link to="/sop" className="inline-flex items-center gap-1.5 hover:text-cyan-300">
                <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-teal-400" />
                <span>SOP &amp; Tata Tertib</span>
              </Link>
            </li>
            <li>
              <Link to="/layanan" className="inline-flex items-center gap-1.5 hover:text-cyan-300">
                <Building2 className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span>Peminjaman Ruang</span>
              </Link>
            </li>
            <li><Link to="/login" className="hover:text-cyan-300">Portal Pengguna</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-900 px-4 py-5 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} SILABSMI — Sistem Informasi Laboratorium Software Prodi MI, Politeknik Negeri Lampung.
      </div>
    </footer>
  );
}
