import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  Activity,
  BarChart3,
  Calendar,
  CalendarCheck2,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FolderTree,
  GraduationCap,
  Image,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Monitor,
  Package,
  RotateCcw,
  Settings,
  Shield,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { ROLE_LABELS, type Permission } from '../../utils/rbac';
import { SupabaseConnectionBanner } from '../common/StateViews';
import { AppLogo } from '../common/AppLogo';

interface SidebarItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  permission?: Permission;
  end?: boolean;
  group?: string;
}

const SIDEBAR_ITEMS: SidebarItem[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/dashboard/inventaris', label: 'Inventaris', icon: Package, permission: 'inventory.view' },
  { to: '/dashboard/kategori', label: 'Kategori Barang', icon: FolderTree, permission: 'inventory.view' },
  { to: '/dashboard/import', label: 'Import Excel/CSV', icon: FileSpreadsheet, permission: 'inventory.import' },
  { to: '/dashboard/komputer', label: 'Data Komputer', icon: Monitor, permission: 'computers.view' },
  { to: '/dashboard/peminjaman', label: 'Peminjaman', icon: ClipboardCheck, permission: 'loans.request' },
  { to: '/dashboard/pengembalian', label: 'Pengembalian', icon: RotateCcw, permission: 'loans.process' },
  {
    to: '/dashboard/jadwal-sw1',
    label: 'Jadwal Software 1',
    icon: Calendar,
    permission: 'schedules.view',
    group: 'JADWAL LABORATORIUM',
  },
  {
    to: '/dashboard/jadwal-sw2',
    label: 'Jadwal Software 2',
    icon: Calendar,
    permission: 'schedules.view',
    group: 'JADWAL LABORATORIUM',
  },
  { to: '/dashboard/jadwal-praktikum', label: 'Jadwal Kegiatan Harian', icon: Calendar, permission: 'schedules.view' },
  { to: '/dashboard/jadwal-ta', label: 'Jadwal TA', icon: GraduationCap, permission: 'schedules.view' },
  { to: '/dashboard/booking', label: 'Booking Ruangan', icon: CalendarCheck2, permission: 'bookings.request' },
  { to: '/dashboard/organisasi', label: 'Struktur Organisasi', icon: Users, permission: 'organization.write' },
  { to: '/dashboard/teknisi', label: 'Data Teknisi', icon: Wrench, permission: 'inventory.view' },
  { to: '/dashboard/maintenance', label: 'Maintenance', icon: Activity, permission: 'maintenance.write' },
  { to: '/dashboard/helpdesk', label: 'Laporan Kerusakan', icon: Shield, permission: 'helpdesk.report' },
  { to: '/dashboard/sop', label: 'Manajemen SOP', icon: FileCheck2, permission: 'sop.view_drafts' },
  { to: '/dashboard/pengumuman', label: 'Pengumuman', icon: Megaphone, permission: 'announcements.write' },
  { to: '/dashboard/galeri', label: 'Galeri', icon: Image, permission: 'announcements.write' },
  { to: '/dashboard/laporan', label: 'Laporan', icon: BarChart3, permission: 'reports.view' },
  {
    to: '/dashboard/mahasiswa',
    label: 'Data Mahasiswa',
    icon: GraduationCap,
    permission: 'directory.view',
    group: 'DIREKTORI AKADEMIK',
  },
  {
    to: '/dashboard/dosen',
    label: 'Data Dosen',
    icon: UserCheck,
    permission: 'directory.view',
    group: 'DIREKTORI AKADEMIK',
  },
  { to: '/dashboard/pengguna', label: 'Pengguna', icon: Users, permission: 'users.manage' },
  { to: '/dashboard/audit-log', label: 'Audit Log', icon: Activity, permission: 'audit.view' },
  { to: '/dashboard/pengaturan', label: 'Pengaturan', icon: Settings, permission: 'settings.manage' },
];

export function DashboardLayout() {
  const { profile, role, logout, can } = useAuth();
  const { selectedLab, setSelectedLab } = useLabFilter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const visibleItems = SIDEBAR_ITEMS.filter((item) => !item.permission || can(item.permission));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="dashboard-canvas flex min-h-screen text-slate-100">
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      {/* Frosted Glass Sidebar */}
      <aside
        className={`glass-sidebar fixed inset-y-0 left-0 z-50 flex w-68 flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <AppLogo size="sm" />
            <div>
              <p className="font-display text-sm font-bold text-white">SILABSMI</p>
              <p className="text-[11px] text-slate-400">SW1 &amp; SW2 · Gedung Sakura</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] lg:hidden"
            aria-label="Tutup menu"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {visibleItems.map((item, idx) => {
            const showGroupHeader =
              Boolean(item.group) && (idx === 0 || visibleItems[idx - 1].group !== item.group);
            return (
              <div key={item.to}>
                {showGroupHeader ? (
                  <p className="px-3 pt-4 pb-1.5 text-[11px] font-semibold text-slate-500">
                    {item.group}
                  </p>
                ) : null}
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? 'border-white/12 bg-white/[0.09] text-white shadow-sm'
                        : 'border-transparent text-slate-400 hover:bg-white/[0.045] hover:text-slate-100'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.07] p-4 text-xs">
          <div className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-3">
            <p className="truncate font-semibold text-white">{profile?.full_name}</p>
            <p className="truncate text-[11px] text-blue-300">{role ? ROLE_LABELS[role] : '—'}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="interactive-press mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <SupabaseConnectionBanner />
        <header className="glass-topbar sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="interactive-press rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs text-slate-400">
              Ruangan aktif:
            </span>
            <div className="relative inline-flex rounded-xl border border-white/[0.09] bg-white/[0.04] p-1 text-xs">
              {([
                { code: 'ALL', label: 'Semua' },
                { code: 'SW1', label: 'Software 1' },
                { code: 'SW2', label: 'Software 2' },
              ] as const).map((tab) => {
                const active = selectedLab === tab.code;
                return (
                  <button
                    key={tab.code}
                    type="button"
                    onClick={() => setSelectedLab(tab.code)}
                    className={`relative rounded-lg px-3 py-1 font-medium transition-colors ${
                      active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="lab-filter-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-blue-600 shadow-sm"
                      />
                    ) : null}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Link
            to="/"
            className="text-xs font-medium text-slate-300 transition-colors hover:text-white"
          >
            Portal Publik
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
