import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  Activity,
  AlertTriangle,
  Calendar,
  ClipboardList,
  Monitor,
  Package,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import gedungSakuraImg from '../../assets/gedung-sakura.jpg';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import {
  summarizeVerifiedFacilities,
  VERIFIED_LAB_FACILITIES,
  VERIFIED_SHARED_NETWORK,
  type FacilityLabCode,
} from '../../data/verifiedFacilities';
import { supabase } from '../../lib/supabase';
import { fetchPublicSchedules } from '../../services/publicData';
import type { AuditLog, PublicScheduleItem } from '../../types/database';
import { ACTIVITY_TYPE_LABELS, formatDateId, formatDateTimeId, formatSupabaseError, formatTimeRange } from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { InteractiveLabCalendar } from '../../components/schedules/InteractiveLabCalendar';

interface DashboardMetrics {
  totalInventoryUnits: number;
  totalComputers: number;
  goodDevices: number;
  damagedDevices: number;
  activeLoans: number;
  pendingRequests: number;
  activeMaintenance: number;
  openHelpdesk: number;
  roomComparison: Array<{ name: string; aset: number; komputer: number; rusak: number }>;
  upcomingSchedules: PublicScheduleItem[];
  recentActivities: AuditLog[];
}

function VerifiedFacilitiesPanel({ labCode }: { labCode?: FacilityLabCode }) {
  const totals = summarizeVerifiedFacilities(labCode);
  const labs = VERIFIED_LAB_FACILITIES.filter((lab) => !labCode || lab.code === labCode);

  return (
    <section className="surface-admin space-y-4 rounded-2xl p-5">
      <div>
        <span className="font-mono text-[10px] uppercase tracking-widest text-teal-300">
          Dokumen fasilitas + konfirmasi pengelola
        </span>
        <h2 className="mt-1 font-display text-lg font-bold text-white">
          Ringkasan Fasilitas Terkonfirmasi
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Angka ini sama dengan ringkasan publik dan belum dihitung sebagai baris inventaris Supabase.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            label: 'Unit dengan jumlah tercantum',
            value: totals.countedUnitCount,
            note: 'PC + switch + TV',
          },
          {
            label: 'PC kondisi baik',
            value: `${totals.goodComputerCount} / ${totals.computerCount}`,
            note: 'Konfirmasi pengelola',
          },
          { label: 'Workstation PC', value: totals.computerCount, note: 'Jumlah dari dokumen' },
        ].map((item) => (
          <div key={item.label} className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <p className="text-xs text-slate-400">{item.label}</p>
            <p className="mt-2 font-display text-2xl font-bold text-white">{item.value}</p>
            <p className="mt-1 text-[11px] text-slate-500">{item.note}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {labs.map((lab) => (
          <div key={lab.code} className="rounded-xl border border-slate-800 bg-slate-900/40 p-4">
            <h3 className="font-semibold text-white">{lab.code} · {lab.name}</h3>
            <p className="mt-2 text-xs text-slate-300">
              PC {lab.computerCount}/{lab.computerCount} baik · Switch {lab.switch.quantity} ×{' '}
              {lab.switch.model} ({lab.switch.ports} port)
            </p>
            <p className="mt-1 text-xs text-slate-400">
              TV {lab.television.quantity === null ? 'jumlah tidak dicantumkan' : `${lab.television.quantity} unit`} ·{' '}
              {lab.television.brand} {lab.television.model}
            </p>
          </div>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        Router {VERIFIED_SHARED_NETWORK.router.brand} {VERIFIED_SHARED_NETWORK.router.model} tercantum tanpa
        jumlah/lokasi. Unit terhitung mencakup PC, switch, dan TV; router tidak dihitung.
      </p>
    </section>
  );
}

export function DashboardOverviewPage() {
  const { profile, can } = useAuth();
  const { selectedLab, laboratories, getSelectedLabId } = useLabFilter();
  const verifiedLabCode: FacilityLabCode | undefined =
    selectedLab === 'SW1' || selectedLab === 'SW2' ? selectedLab : undefined;
  const isStaff = can('inventory.view');
  const canAudit = can('audit.view');

  const heroRef = useRef<HTMLDivElement | null>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const bannerParallaxY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [0, 36]);

  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetLabId = getSelectedLabId();

      const loanQuery = supabase.from('loans').select('id, laboratory_id, status');
      const bookingQuery = supabase.from('room_bookings').select('id, laboratory_id, status');
      const helpQuery = supabase.from('helpdesk_tickets').select('id, laboratory_id, status');
      const staffScheduleQuery = supabase
        .from('schedules')
        .select('*, laboratory:laboratories(id, code, name)')
        .neq('status', 'dibatalkan')
        .order('day_of_week', { ascending: true, nullsFirst: false })
        .order('schedule_date', { ascending: true, nullsFirst: false })
        .order('start_time', { ascending: true })
        .limit(150);
      const schedulePromise =
        profile?.role === 'mahasiswa'
          ? fetchPublicSchedules(150, false, targetLabId)
          : (targetLabId
              ? staffScheduleQuery.eq('laboratory_id', targetLabId)
              : staffScheduleQuery
            ).then(({ data, error }) => {
              if (error) throw error;
              return (data ?? []) as PublicScheduleItem[];
            });

      const invQuery = isStaff
        ? supabase.from('inventory_items').select('id, laboratory_id, jumlah, kondisi')
        : null;
      const compQuery = isStaff
        ? supabase.from('computer_specs').select('id, laboratory_id, status')
        : null;
      const maintQuery = isStaff
        ? supabase.from('maintenance_records').select('id, laboratory_id, status')
        : null;
      const auditQuery = canAudit
        ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(8)
        : null;

      const [loanRes, bookRes, helpRes, scheduleRows, invRes, compRes, maintRes, auditRes] =
        await Promise.all([
          targetLabId ? loanQuery.eq('laboratory_id', targetLabId) : loanQuery,
          targetLabId ? bookingQuery.eq('laboratory_id', targetLabId) : bookingQuery,
          targetLabId ? helpQuery.eq('laboratory_id', targetLabId) : helpQuery,
          schedulePromise,
          invQuery ? (targetLabId ? invQuery.eq('laboratory_id', targetLabId) : invQuery) : Promise.resolve(null),
          compQuery ? (targetLabId ? compQuery.eq('laboratory_id', targetLabId) : compQuery) : Promise.resolve(null),
          maintQuery ? (targetLabId ? maintQuery.eq('laboratory_id', targetLabId) : maintQuery) : Promise.resolve(null),
          auditQuery ?? Promise.resolve(null),
        ]);

      for (const res of [loanRes, bookRes, helpRes, invRes, compRes, maintRes, auditRes]) {
        if (res && res.error) throw res.error;
      }

      const invRows = invRes?.data ?? [];
      const compRows = compRes?.data ?? [];
      const loanRows = loanRes.data ?? [];
      const bookRows = bookRes.data ?? [];
      const maintRows = maintRes?.data ?? [];
      const helpRows = helpRes.data ?? [];

      const totalInventoryUnits = invRows.reduce((sum, r) => sum + Number(r.jumlah || 0), 0);
      const totalComputers = compRows.length;
      const goodDevices = invRows
        .filter((r) => r.kondisi === 'baik')
        .reduce((s, r) => s + Number(r.jumlah || 0), 0);
      const damagedDevices = invRows
        .filter((r) => r.kondisi === 'rusak_ringan' || r.kondisi === 'rusak_berat')
        .reduce((s, r) => s + Number(r.jumlah || 0), 0);

      const activeLoans = loanRows.filter((l) => l.status === 'dipinjam' || l.status === 'terlambat').length;
      const pendingRequests =
        loanRows.filter((l) => l.status === 'menunggu').length +
        bookRows.filter((b) => b.status === 'menunggu').length;
      const activeMaintenance = maintRows.filter(
        (m) => m.status === 'terjadwal' || m.status === 'proses'
      ).length;
      const openHelpdesk = helpRows.filter((h) => h.status !== 'selesai').length;

      const roomComparison = laboratories.map((lab) => {
        const labInv = invRows.filter((i) => i.laboratory_id === lab.id);
        const labComp = compRows.filter((c) => c.laboratory_id === lab.id);
        return {
          name: lab.code,
          aset: labInv.reduce((s, r) => s + Number(r.jumlah || 0), 0),
          komputer: labComp.length,
          rusak: labInv
            .filter((r) => r.kondisi === 'rusak_ringan' || r.kondisi === 'rusak_berat')
            .reduce((s, r) => s + Number(r.jumlah || 0), 0),
        };
      });

      setMetrics({
        totalInventoryUnits,
        totalComputers,
        goodDevices,
        damagedDevices,
        activeLoans,
        pendingRequests,
        activeMaintenance,
        openHelpdesk,
        roomComparison,
        upcomingSchedules: scheduleRows,
        recentActivities: (auditRes?.data ?? []) as AuditLog[],
      });
    } catch (err) {
      setError(formatSupabaseError(err, 'Gagal memuat ringkasan dashboard'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedLab, laboratories.length, isStaff, canAudit, profile?.role]);

  if (!supabase) {
    return (
      <div className="space-y-6">
        <VerifiedFacilitiesPanel labCode={verifiedLabCode} />
        <EmptyState
          title="Database Belum Tersambung"
          description="Statistik transaksi dan inventaris tersimpan belum dapat dimuat."
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <VerifiedFacilitiesPanel labCode={verifiedLabCode} />
        <LoadingState message="Memuat statistik operasional..." />
      </div>
    );
  }
  if (error) {
    return (
      <div className="space-y-6">
        <VerifiedFacilitiesPanel labCode={verifiedLabCode} />
        <ErrorState message={error} onRetry={load} />
      </div>
    );
  }
  if (!metrics) return <VerifiedFacilitiesPanel labCode={verifiedLabCode} />;

  const cards = isStaff
    ? [
        { label: 'Inventaris tercatat di DB', value: metrics.totalInventoryUnits, icon: Package, accent: 'text-blue-400' },
        { label: 'PC tercatat di DB', value: metrics.totalComputers, icon: Monitor, accent: 'text-slate-300' },
        { label: 'Aset baik tercatat di DB', value: metrics.goodDevices, icon: Activity, accent: 'text-emerald-400' },
        { label: 'Aset rusak tercatat di DB', value: metrics.damagedDevices, icon: AlertTriangle, accent: 'text-rose-400' },
        { label: 'Peminjaman Aktif', value: metrics.activeLoans, icon: ClipboardList, accent: 'text-blue-400' },
        { label: 'Pengajuan Menunggu', value: metrics.pendingRequests, icon: ShieldAlert, accent: 'text-amber-400' },
        { label: 'Maintenance Aktif', value: metrics.activeMaintenance, icon: Wrench, accent: 'text-slate-300' },
        { label: 'Laporan Kerusakan', value: metrics.openHelpdesk, icon: AlertTriangle, accent: 'text-rose-400' },
      ]
    : [
        { label: 'Peminjaman Aktif Anda', value: metrics.activeLoans, icon: ClipboardList, accent: 'text-blue-400' },
        { label: 'Pengajuan Menunggu', value: metrics.pendingRequests, icon: ShieldAlert, accent: 'text-amber-400' },
        { label: 'Tiket Kerusakan Aktif', value: metrics.openHelpdesk, icon: AlertTriangle, accent: 'text-rose-400' },
        { label: 'Jadwal Lab Terdekat', value: metrics.upcomingSchedules.length, icon: Calendar, accent: 'text-slate-300' },
      ];

  return (
    <div className="space-y-6">
      {/* Living Glass Parallax Header */}
      <div
        ref={heroRef}
        className="surface-admin relative overflow-hidden rounded-3xl p-6 sm:p-7"
      >
        <motion.img
          style={{ y: bannerParallaxY }}
          src={gedungSakuraImg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover object-center opacity-15"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#080c12]/95 via-[#080c12]/80 to-[#080c12]/55" />
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-blue-300">
              Gedung Sakura · {selectedLab === 'ALL' ? 'Laboratorium Software 1 & 2' : selectedLab}
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold text-white sm:text-3xl">
              Dashboard Operasional SILABSMI
            </h1>
            <p className="mt-1 text-xs text-slate-300">
              Ringkasan transaksi, kesiapan perangkat, dan jejak audit secara langsung dari database.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs text-slate-200 backdrop-blur-md">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Sistem Terhubung
          </div>
        </div>
      </div>

      <VerifiedFacilitiesPanel labCode={verifiedLabCode} />

      {/* Kalender Interaktif & Ketersediaan Slot SW1/SW2 */}
      <section className="space-y-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Kalender Jadwal &amp; Ketersediaan Slot Ruangan
          </h2>
          <p className="text-xs text-slate-400">
            Klik angka tanggal untuk melihat berapa slot kosong SW1/SW2, jadwal praktikum, seminar/sidang TA, dan daftar mata kuliah.
          </p>
        </div>
        <InteractiveLabCalendar
          schedules={metrics.upcomingSchedules}
          defaultLab={selectedLab}
          compact
        />
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <div key={card.label} className="surface-admin interactive-card rounded-2xl p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{card.label}</span>
              <card.icon className={`h-4 w-4 ${card.accent}`} />
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums text-white">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {isStaff ? (
          <div className="surface-admin rounded-2xl p-5 lg:col-span-6">
            <h2 className="font-display text-sm font-bold text-white">
              Perbandingan inventaris yang tercatat di database
            </h2>
            <p className="mb-4 text-xs text-slate-400">Tidak termasuk perangkat yang baru terdata pada dokumen sumber.</p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.roomComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'rgba(13, 19, 29, 0.92)',
                      borderColor: 'rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="aset" name="Total Aset" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="komputer" name="Komputer" fill="#64748b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="rusak" name="Rusak" fill="#f43f5e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : null}

        <div className={`surface-admin rounded-2xl p-5 ${isStaff ? 'lg:col-span-6' : 'lg:col-span-12'}`}>
          <div className="mb-3 flex items-center gap-2">
            <Calendar className="h-4 w-4 text-blue-400" />
            <h2 className="font-display text-sm font-bold text-white">Jadwal Terdekat</h2>
          </div>
          {metrics.upcomingSchedules.length === 0 ? (
            <EmptyState title="Belum Ada Jadwal Terdekat" description="Tambahkan jadwal pada modul Jadwal Praktikum atau TA." />
          ) : (
            <div className="space-y-2.5">
              {metrics.upcomingSchedules.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-xs"
                >
                  <div>
                    <span className="font-mono text-[10px] text-blue-300">
                      {s.laboratory?.code} · {ACTIVITY_TYPE_LABELS[s.activity_type]}
                    </span>
                    <p className="font-semibold text-white">{s.title}</p>
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    <p className="text-slate-200">{formatDateId(s.schedule_date)}</p>
                    <p>{formatTimeRange(s.start_time, s.end_time)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {canAudit ? (
        <div className="surface-admin rounded-2xl p-5">
          <h2 className="mb-3 font-display text-sm font-bold text-white">Aktivitas Terbaru (Audit Log)</h2>
          {metrics.recentActivities.length === 0 ? (
            <p className="text-xs text-slate-400">Belum ada aktivitas tercatat.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {metrics.recentActivities.map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2"
                >
                  <div>
                    <span className="mr-2 rounded border border-white/10 bg-white/[0.05] px-1.5 py-0.5 font-mono text-[10px] text-blue-300">
                      {act.action}
                    </span>
                    <span className="text-slate-200">{act.summary}</span>
                  </div>
                  <span className="text-[11px] text-slate-400">{formatDateTimeId(act.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
