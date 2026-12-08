import { useEffect, useMemo, useState } from 'react';
import { Calendar, Clock, Filter, List } from 'lucide-react';
import { fetchPublicSchedules } from '../../services/publicData';
import type { PublicScheduleItem, ScheduleActivityType } from '../../types/database';
import {
  ACTIVITY_TYPE_LABELS,
  formatDateId,
  formatSupabaseError,
  formatTimeRange,
  getStatusBadgeClass,
  SUPABASE_SCHEMA_DIAGNOSTIC_HINT,
} from '../../utils/format';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { InteractiveLabCalendar } from '../../components/schedules/InteractiveLabCalendar';

export function JadwalPage() {
  const [items, setItems] = useState<PublicScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roomFilter, setRoomFilter] = useState<'ALL' | 'SW1' | 'SW2'>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | ScheduleActivityType>('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [viewMode, setViewMode] = useState<'calendar' | 'list' | 'weekly' | 'monthly'>('calendar');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await fetchPublicSchedules(120));
    } catch (err) {
      setError(
        formatSupabaseError(
          err,
          'Gagal memuat jadwal kegiatan',
          SUPABASE_SCHEMA_DIAGNOSTIC_HINT
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (roomFilter !== 'ALL' && item.laboratory?.code !== roomFilter) return false;
      if (typeFilter !== 'ALL' && item.activity_type !== typeFilter) return false;
      if (dateFilter && item.schedule_date !== dateFilter) return false;
      return true;
    });
  }, [items, roomFilter, typeFilter, dateFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, PublicScheduleItem[]>();
    for (const item of filtered) {
      const key = item.schedule_date || item.day_name || 'Terjadwal';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-xs uppercase tracking-widest text-cyan-400">
            Jadwal &amp; Tugas Akhir
          </span>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Jadwal Kegiatan Laboratorium
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Jadwal praktikum, penggunaan ruang, seminar proposal, seminar hasil, dan sidang TA.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 text-xs">
          {[
            { id: 'calendar', label: 'Kalender & Slot', icon: Calendar },
            { id: 'list', label: 'Daftar', icon: List },
            { id: 'weekly', label: 'Mingguan', icon: Clock },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setViewMode(tab.id as typeof viewMode)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium transition-colors ${
                viewMode === tab.id ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {viewMode === 'calendar' ? (
        loading ? (
          <LoadingState message="Memuat kalender & jadwal laboratorium..." />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <InteractiveLabCalendar schedules={items} />
        )
      ) : null}

      <div className={`surface-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-4 ${viewMode === 'calendar' ? 'hidden' : ''}`}>
        <div className="flex items-center gap-2 text-xs text-slate-300 sm:col-span-1">
          <Filter className="h-4 w-4 text-cyan-400" />
          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value as typeof roomFilter)}
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
          >
            <option value="ALL">Semua Laboratorium</option>
            <option value="SW1">Software 1 (SW1)</option>
            <option value="SW2">Software 2 (SW2)</option>
          </select>
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Jenis Kegiatan</option>
          {Object.entries(ACTIVITY_TYPE_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        />

        <button
          type="button"
          onClick={() => {
            setRoomFilter('ALL');
            setTypeFilter('ALL');
            setDateFilter('');
          }}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
        >
          Reset Filter
        </button>
      </div>

      {viewMode === 'calendar' ? null : loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Jadwal Sesuai Filter"
          description="Jadwal kegiatan akan tampil setelah diinput oleh Admin Laboratorium."
        />
      ) : viewMode === 'list' ? (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="surface-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-300">
                    {item.laboratory?.name ?? 'Lab Software'}
                  </span>
                  <span className="rounded bg-teal-500/15 px-2 py-0.5 text-teal-300">
                    {ACTIVITY_TYPE_LABELS[item.activity_type]}
                  </span>
                  <span className={`rounded border px-2 py-0.5 ${getStatusBadgeClass(item.status)}`}>
                    {item.status}
                  </span>
                </div>
                <h2 className="font-display text-base font-bold text-white">{item.title}</h2>
                <p className="text-xs text-slate-400">
                  {[item.course_name, item.class_name, item.lecturer_name]
                    .filter(Boolean)
                    .join(' · ') || 'Kegiatan Terjadwal'}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-mono font-semibold text-white">
                  {item.schedule_date ? formatDateId(item.schedule_date) : item.day_name || '—'}
                </p>
                <p className="text-cyan-300">{formatTimeRange(item.start_time, item.end_time)}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`grid gap-4 ${viewMode === 'monthly' ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
          {groupedByDate.map(([dateKey, dayItems]) => (
            <div key={dateKey} className="surface-panel space-y-3 rounded-2xl p-5">
              <div className="border-b border-slate-800 pb-2 font-mono text-xs font-semibold text-cyan-300">
                {/^\d{4}-\d{2}-\d{2}/.test(dateKey) ? formatDateId(dateKey) : dateKey}
              </div>
              {dayItems.map((item) => (
                <div key={item.id} className="rounded-xl border border-slate-800/80 bg-slate-900/60 p-3 text-xs">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-mono text-teal-300">{item.laboratory?.code}</span>
                    <span>{formatTimeRange(item.start_time, item.end_time)}</span>
                  </div>
                  <p className="mt-1 font-display text-sm font-semibold text-white">{item.title}</p>
                  <p className="text-slate-400">{ACTIVITY_TYPE_LABELS[item.activity_type]}</p>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
