import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  Calendar,
  CalendarCheck2,
  ClipboardCheck,
  FileCheck2,
  FileSpreadsheet,
  FolderTree,
  GraduationCap,
  HardDrive,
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
  { to: '/dashboard/software', label: 'Katalog Software', icon: HardDrive, permission: 'computers.view' },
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
  { to: '/dashboard/materi', label: 'Materi Praktikum', icon: BookOpen, permission: 'schedules.view' },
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
    <div className="flex min-h-screen bg-[#060c18] text-slate-100">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-68 flex-col border-r border-slate-800/90 bg-[#080f1e] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <AppLogo size="sm" />
            <div>
              <p className="font-display text-sm font-bold text-white">SILABSMI</p>
              <p className="font-mono text-[10px] text-slate-400">SW1 &amp; SW2 · Sakura</p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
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
                  <p className="px-3 pt-4 pb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {item.group}
                  </p>
                ) : null}
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition ${
                      isActive
                        ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/25'
                        : 'text-slate-300 hover:bg-slate-800/60 hover:text-white border border-transparent'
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

        <div className="border-t border-slate-800/80 p-4 text-xs">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
            <p className="truncate font-semibold text-white">{profile?.full_name}</p>
            <p className="truncate text-[11px] text-cyan-300">{role ? ROLE_LABELS[role] : '—'}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <SupabaseConnectionBanner />
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#060c18]/90 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-700 p-2 text-slate-300 lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs text-slate-400">
              Filter Ruangan Aktif:
            </span>
            <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
              {([
                { code: 'ALL', label: 'Semua' },
                { code: 'SW1', label: 'Software 1' },
                { code: 'SW2', label: 'Software 2' },
              ] as const).map((tab) => (
                <button
                  key={tab.code}
                  type="button"
                  onClick={() => setSelectedLab(tab.code)}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    selectedLab === tab.code
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <Link
            to="/"
            className="text-xs font-medium text-cyan-300 hover:text-cyan-200"
          >
            Lihat Portal Publik →
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
