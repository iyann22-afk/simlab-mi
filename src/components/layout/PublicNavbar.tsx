import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronDown, LogIn, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getDefaultRouteForRole } from '../../utils/rbac';
import { AppLogo } from '../common/AppLogo';

const ABOUT_SUBLINKS = [
  { to: '/profil', label: 'Profil & Visi Misi', desc: 'Identitas & fungsi Lab SW1 & SW2' },
  { to: '/fasilitas', label: 'Fasilitas & Perangkat', desc: 'Workstation PC, jaringan & TV' },
  { to: '/organisasi', label: 'Struktur Organisasi', desc: 'Pengelola & teknisi laboratorium' },
  { to: '/dosen', label: 'Direktori Dosen', desc: 'Dosen Prodi D3 Manajemen Informatika' },
];

const BORROW_SUBLINKS = [
  { to: '/layanan?tab=ruangan', label: 'Peminjaman Ruangan / Gedung', desc: 'Booking SW1/SW2 + surat ruangan' },
  { to: '/layanan?tab=alat', label: 'Peminjaman Alat Lab', desc: 'Pinjam perangkat + formulir alat' },
  { to: '/layanan?tab=sop', label: 'Poster SOP & Tata Tertib', desc: 'Panduan resmi operasional lab' },
];

export function PublicNavbar() {
  const { user, role } = useAuth();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'about' | 'borrow' | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', onClickOutside);
    return () => window.removeEventListener('mousedown', onClickOutside);
  }, []);

  const dashboardTarget = role ? getDefaultRouteForRole(role) : '/dashboard';
  const isAboutActive = ['/profil', '/fasilitas', '/organisasi', '/dosen'].includes(location.pathname);
  const isBorrowActive = location.pathname === '/layanan';

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'glass-topbar shadow-lg shadow-black/30'
          : 'border-b border-white/[0.05] bg-[#080c12]/60 backdrop-blur-md'
      }`}
    >
      <div
        ref={navRef}
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8"
      >
        <Link to="/" className="group flex items-center gap-3">
          <AppLogo size="md" className="transition-colors group-hover:border-white/25" />
          <div>
            <span className="font-display text-base font-bold tracking-tight text-white">SILABSMI</span>
            <p className="text-[11px] text-slate-400">Sistem Informasi Laboratorium Software Prodi MI</p>
          </div>
        </Link>

        {/* Simplified 5-item Desktop Navigation */}
        <nav className="hidden items-center gap-1 lg:flex">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`
            }
          >
            Beranda
          </NavLink>

          {/* Dropdown: Tentang Lab */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'about' ? null : 'about'))}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isAboutActive || openMenu === 'about'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              Tentang Lab
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openMenu === 'about' ? 'rotate-180' : ''}`} />
            </button>
            {openMenu === 'about' ? (
              <div className="surface-panel absolute left-0 mt-2 w-68 rounded-2xl p-2 shadow-2xl">
                {ABOUT_SUBLINKS.map((sub) => (
                  <Link
                    key={sub.to}
                    to={sub.to}
                    className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.07]"
                  >
                    <p className="text-xs font-semibold text-white">{sub.label}</p>
                    <p className="text-[11px] text-slate-400">{sub.desc}</p>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <NavLink
            to="/jadwal"
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`
            }
          >
            Jadwal &amp; Kalender
          </NavLink>

          {/* Dropdown: Peminjaman & SOP */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu((m) => (m === 'borrow' ? null : 'borrow'))}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isBorrowActive || openMenu === 'borrow'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              Peminjaman
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${openMenu === 'borrow' ? 'rotate-180' : ''}`} />
            </button>
            {openMenu === 'borrow' ? (
              <div className="surface-panel absolute left-0 mt-2 w-72 rounded-2xl p-2 shadow-2xl">
                {BORROW_SUBLINKS.map((sub) => (
                  <Link
                    key={sub.to}
                    to={sub.to}
                    className="block rounded-xl px-3 py-2.5 transition-colors hover:bg-white/[0.07]"
                  >
                    <p className="text-xs font-semibold text-white">{sub.label}</p>
                    <p className="text-[11px] text-slate-400">{sub.desc}</p>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <NavLink
            to="/pengumuman"
            className={({ isActive }) =>
              `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`
            }
          >
            Pengumuman
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          {user && role ? (
            <Link
              to={dashboardTarget}
              className="interactive-press inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/[0.12]"
            >
              <ShieldCheck className="h-4 w-4 text-blue-400" />
              Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="interactive-press inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
            >
              <LogIn className="h-4 w-4" />
              Masuk Sistem
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="interactive-press inline-flex items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 lg:hidden"
            aria-label="Toggle navigasi"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="glass-topbar space-y-3 border-t border-white/[0.06] px-4 py-4 text-sm lg:hidden">
          <div className="grid grid-cols-2 gap-1.5">
            <Link to="/" className="rounded-lg px-3 py-2 font-medium text-slate-200 hover:bg-white/[0.06]">Beranda</Link>
            <Link to="/jadwal" className="rounded-lg px-3 py-2 font-medium text-slate-200 hover:bg-white/[0.06]">Jadwal &amp; Kalender</Link>
            <Link to="/pengumuman" className="rounded-lg px-3 py-2 font-medium text-slate-200 hover:bg-white/[0.06]">Pengumuman</Link>
          </div>
          <div>
            <p className="px-3 text-[11px] font-semibold text-slate-500">Tentang Lab</p>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {ABOUT_SUBLINKS.map((s) => (
                <Link key={s.to} to={s.to} className="rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.06]">
                  {s.label}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <p className="px-3 text-[11px] font-semibold text-slate-500">Peminjaman &amp; SOP</p>
            <div className="mt-1 grid gap-1">
              {BORROW_SUBLINKS.map((s) => (
                <Link key={s.to} to={s.to} className="rounded-lg px-3 py-1.5 text-xs text-slate-300 hover:bg-white/[0.06]">
                  {s.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
