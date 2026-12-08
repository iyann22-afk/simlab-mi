import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogIn, Menu, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getDefaultRouteForRole } from '../../utils/rbac';
import { AppLogo } from '../common/AppLogo';

const NAV_LINKS = [
  { to: '/', label: 'Beranda' },
  { to: '/profil', label: 'Profil' },
  { to: '/fasilitas', label: 'Fasilitas' },
  { to: '/organisasi', label: 'Organisasi' },
  { to: '/dosen', label: 'Dosen' },
  { to: '/jadwal', label: 'Jadwal' },
  { to: '/pengumuman', label: 'Pengumuman' },
  { to: '/layanan', label: 'Layanan' },
];

export function PublicNavbar() {
  const { user, role } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const dashboardTarget = role ? getDefaultRouteForRole(role) : '/dashboard';

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'glass-topbar shadow-lg shadow-black/30'
          : 'border-b border-white/[0.05] bg-[#080c12]/60 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-3">
          <AppLogo size="md" className="transition-colors group-hover:border-white/25" />
          <div>
            <span className="font-display text-base font-bold tracking-tight text-white">SILABSMI</span>
            <p className="text-[11px] text-slate-400">Sistem Informasi Laboratorium Software Prodi MI</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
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
        <div className="glass-topbar border-t border-white/[0.06] px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/[0.05]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        </div>
      ) : null}
    </header>
  );
}
