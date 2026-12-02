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
  { to: '/jadwal', label: 'Jadwal' },
  { to: '/pengumuman', label: 'Pengumuman' },
  { to: '/sop', label: 'SOP' },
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
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'border-b border-slate-800/80 bg-[#050a14]/90 backdrop-blur-xl shadow-lg shadow-black/25'
          : 'border-b border-transparent bg-[#050a14]/45 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Link to="/" className="group flex items-center gap-3">
          <AppLogo size="md" className="transition group-hover:border-cyan-400/50" />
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
                `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-cyan-400/15 text-cyan-300'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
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
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <ShieldCheck className="h-4 w-4" />
              Dashboard
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-300"
            >
              <LogIn className="h-4 w-4" />
              Masuk Sistem
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg border border-slate-700/80 p-2 text-slate-300 lg:hidden"
            aria-label="Toggle navigasi"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen ? (
        <div className="border-t border-slate-800/80 bg-[#050a14]/95 px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-cyan-400/15 text-cyan-300' : 'text-slate-300 hover:bg-slate-800/60'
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
