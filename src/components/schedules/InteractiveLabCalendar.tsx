import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, DoorOpen } from 'lucide-react';
import type { PublicScheduleItem, ScheduleActivityType } from '../../types/database';
import { ACTIVITY_TYPE_LABELS, formatTimeRange } from '../../utils/format';

type BreakdownTab = 'ALL' | 'PRAKTIKUM' | 'TA' | 'BOOKING' | 'MATA_KULIAH';

const STANDARD_SLOTS = [
  { label: '07:30 – 09:30', start: '07:30', end: '09:30' },
  { label: '09:30 – 11:30', start: '09:30', end: '11:30' },
  { label: '13:00 – 15:00', start: '13:00', end: '15:00' },
  { label: '15:00 – 17:00', start: '15:00', end: '17:00' },
  { label: '17:00 – 19:00', start: '17:00', end: '19:00' },
] as const;

const DAY_HEADERS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function toMinutes(t: string): number {
  const [h, m] = t.slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function overlaps(aStart: string, aEnd: string, bStart: string, bEnd: string): boolean {
  return toMinutes(aStart) < toMinutes(bEnd) && toMinutes(bStart) < toMinutes(aEnd);
}

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getIsoDow(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const jsDay = new Date(y, m - 1, d).getDay();
  return jsDay === 0 ? 7 : jsDay; // 1 = Senin .. 7 = Minggu
}

function matchesBreakdown(type: ScheduleActivityType, tab: BreakdownTab): boolean {
  if (tab === 'ALL' || tab === 'MATA_KULIAH') return true;
  if (tab === 'PRAKTIKUM') return type === 'praktikum';
  if (tab === 'TA') return type === 'sempro_ta' || type === 'semhas_ta' || type === 'sidang_ta';
  if (tab === 'BOOKING') return type === 'penggunaan_lab' || type === 'booking_lainnya';
  return true;
}

function getSessionsForDate(
  schedules: PublicScheduleItem[],
  dateStr: string,
  labFilter: 'ALL' | 'SW1' | 'SW2',
  tab: BreakdownTab
): PublicScheduleItem[] {
  const dow = getIsoDow(dateStr);
  return schedules
    .filter((s) => {
      if (labFilter !== 'ALL' && s.laboratory?.code !== labFilter) return false;
      if (!matchesBreakdown(s.activity_type, tab)) return false;
      if (s.schedule_date) {
        return s.schedule_date === dateStr;
      }
      if (s.day_of_week && s.day_of_week === dow) {
        if (s.effective_start_date && dateStr < s.effective_start_date) return false;
        if (s.effective_end_date && dateStr > s.effective_end_date) return false;
        return true;
      }
      return false;
    })
    .sort((a, b) => a.start_time.localeCompare(b.start_time));
}

export function InteractiveLabCalendar({
  schedules,
  defaultLab = 'ALL',
  compact = false,
}: {
  schedules: PublicScheduleItem[];
  defaultLab?: 'ALL' | 'SW1' | 'SW2';
  compact?: boolean;
}) {
  const today = new Date();
  const todayIso = isoDate(today.getFullYear(), today.getMonth(), today.getDate());

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [labFilter, setLabFilter] = useState<'ALL' | 'SW1' | 'SW2'>(defaultLab);
  const [tab, setTab] = useState<BreakdownTab>('ALL');

  const monthLabel = new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(viewYear, viewMonth, 1));

  const selectedDateLabel = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    }).format(new Date(y, m - 1, d));
  }, [selectedDate]);

  const calendarCells = useMemo(() => {
    const firstDayJs = new Date(viewYear, viewMonth, 1).getDay();
    const leadingBlanks = firstDayJs === 0 ? 6 : firstDayJs - 1;
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ dateStr: string | null; day: number | null; count: number; freeSlots: number }> = [];

    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ dateStr: null, day: null, count: 0, freeSlots: 0 });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ds = isoDate(viewYear, viewMonth, d);
      const daySessions = getSessionsForDate(schedules, ds, labFilter, tab);
      const allDaySessions = getSessionsForDate(schedules, ds, labFilter, 'ALL');
      const rooms: Array<'SW1' | 'SW2'> = labFilter === 'ALL' ? ['SW1', 'SW2'] : [labFilter];
      let freeCount = 0;
      for (const room of rooms) {
        const roomSessions = allDaySessions.filter((s) => s.laboratory?.code === room);
        for (const slot of STANDARD_SLOTS) {
          if (!roomSessions.some((s) => overlaps(slot.start, slot.end, s.start_time, s.end_time))) {
            freeCount += 1;
          }
        }
      }
      cells.push({ dateStr: ds, day: d, count: daySessions.length, freeSlots: freeCount });
    }
    return cells;
  }, [viewYear, viewMonth, schedules, labFilter, tab]);

  const selectedDaySessions = useMemo(
    () => getSessionsForDate(schedules, selectedDate, labFilter, tab),
    [schedules, selectedDate, labFilter, tab]
  );

  const freeSlotsByRoom = useMemo(() => {
    const allForDate = getSessionsForDate(schedules, selectedDate, 'ALL', 'ALL');
    const rooms: Array<'SW1' | 'SW2'> = labFilter === 'ALL' ? ['SW1', 'SW2'] : [labFilter];
    return rooms.map((code) => {
      const roomSessions = allForDate.filter((s) => s.laboratory?.code === code);
      const free = STANDARD_SLOTS.filter(
        (slot) => !roomSessions.some((s) => overlaps(slot.start, slot.end, s.start_time, s.end_time))
      );
      return { code, free, busyCount: roomSessions.length };
    });
  }, [schedules, selectedDate, labFilter]);

  const courseCatalog = useMemo(() => {
    const map = new Map<
      string,
      {
        course: string;
        labs: Set<string>;
        classes: Set<string>;
        lecturers: Set<string>;
        slots: string[];
      }
    >();
    for (const s of schedules) {
      if (labFilter !== 'ALL' && s.laboratory?.code !== labFilter) continue;
      const name = (s.course_name || s.title || '').trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const entry = map.get(key) ?? {
        course: name,
        labs: new Set<string>(),
        classes: new Set<string>(),
        lecturers: new Set<string>(),
        slots: [],
      };
      if (s.laboratory?.code) entry.labs.add(s.laboratory.code);
      if (s.class_name) entry.classes.add(s.class_name);
      if (s.lecturer_name) entry.lecturers.add(s.lecturer_name);
      const dayLbl = s.day_name || s.schedule_date || '';
      entry.slots.push(`${dayLbl} ${formatTimeRange(s.start_time, s.end_time)} (${s.laboratory?.code ?? 'LAB'})`);
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => a.course.localeCompare(b.course));
  }, [schedules, labFilter]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="space-y-5">
      {/* Breakdown Category Tabs + Lab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 text-xs">
          {(
            [
              { key: 'ALL', label: 'Semua Jadwal' },
              { key: 'PRAKTIKUM', label: 'Praktikum' },
              { key: 'TA', label: 'Seminar & Sidang TA' },
              { key: 'BOOKING', label: 'Booking / Lainnya' },
              { key: 'MATA_KULIAH', label: `Mata Kuliah (${courseCatalog.length})` },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                tab === item.key
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="inline-flex rounded-xl border border-white/[0.08] bg-white/[0.03] p-1 text-xs">
          {(['ALL', 'SW1', 'SW2'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLabFilter(code)}
              className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                labFilter === code
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {code === 'ALL' ? 'SW1 & SW2' : code}
            </button>
          ))}
        </div>
      </div>

      {tab === 'MATA_KULIAH' ? (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {courseCatalog.length === 0 ? (
            <div className="surface-admin col-span-full rounded-2xl p-8 text-center text-xs text-slate-400">
              Belum ada mata kuliah terjadwal di SW1/SW2.
            </div>
          ) : (
            courseCatalog.map((item) => (
              <div key={item.course} className="surface-admin interactive-card rounded-2xl p-4 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 shrink-0 text-blue-400" />
                    <h3 className="font-display text-sm font-semibold text-white">{item.course}</h3>
                  </div>
                  <span className="rounded bg-white/[0.08] px-2 py-0.5 font-mono text-[10px] text-blue-300">
                    {Array.from(item.labs).join(' & ')}
                  </span>
                </div>
                {item.classes.size > 0 ? (
                  <p className="mt-2 text-slate-300">
                    Kelas: <span className="font-mono text-white">{Array.from(item.classes).join(', ')}</span>
                  </p>
                ) : null}
                {item.lecturers.size > 0 ? (
                  <p className="mt-1 text-slate-400">
                    Pengampu: {Array.from(item.lecturers).join(' · ')}
                  </p>
                ) : null}
                <div className="mt-3 space-y-1 border-t border-white/[0.07] pt-2 text-[11px] text-slate-400">
                  {item.slots.slice(0, 4).map((slot, idx) => (
                    <p key={idx} className="font-mono">{slot}</p>
                  ))}
                  {item.slots.length > 4 ? (
                    <p className="text-blue-300">+{item.slots.length - 4} sesi lainnya</p>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Monthly Interactive Calendar Grid */}
          <div className="surface-admin rounded-2xl p-5 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarIcon className="h-4 w-4 text-blue-400" />
                <h3 className="font-display text-sm font-bold capitalize text-white">{monthLabel}</h3>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                    setSelectedDate(todayIso);
                  }}
                  className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/[0.08]"
                >
                  Hari Ini
                </button>
                <button
                  type="button"
                  onClick={prevMonth}
                  aria-label="Bulan sebelumnya"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/[0.08]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={nextMonth}
                  aria-label="Bulan berikutnya"
                  className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-300 hover:bg-white/[0.08]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-medium text-slate-500">
              {DAY_HEADERS.map((h) => (
                <div key={h} className="py-1">{h}</div>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1.5">
              {calendarCells.map((cell, idx) => {
                if (!cell.dateStr || cell.day === null) {
                  return <div key={`empty-${idx}`} className="h-14 rounded-xl bg-transparent" />;
                }
                const isSelected = cell.dateStr === selectedDate;
                const isToday = cell.dateStr === todayIso;
                return (
                  <button
                    key={cell.dateStr}
                    type="button"
                    onClick={() => setSelectedDate(cell.dateStr!)}
                    className={`flex flex-col items-center justify-between rounded-xl border p-1.5 text-left transition-colors ${
                      compact ? 'h-13' : 'h-16'
                    } ${
                      isSelected
                        ? 'border-blue-500 bg-blue-600/25 text-white'
                        : isToday
                        ? 'border-blue-400/40 bg-white/[0.06] text-white'
                        : 'border-white/[0.06] bg-white/[0.025] text-slate-200 hover:border-white/20 hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold">{cell.day}</span>
                    <div className="flex items-center gap-1">
                      {cell.count > 0 ? (
                        <span className="rounded bg-blue-500/25 px-1.5 py-0.5 font-mono text-[9px] text-blue-200">
                          {cell.count} sesi
                        </span>
                      ) : (
                        <span className="text-[9px] text-emerald-400/80">Kosong</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-[11px] text-slate-400">
              Klik angka tanggal pada kalender untuk melihat slot kosong SW1/SW2 serta rincian praktikum, TA, dan booking.
            </p>
          </div>

          {/* Selected Date Breakdown Panel */}
          <div className="surface-admin flex flex-col justify-between space-y-4 rounded-2xl p-5 lg:col-span-5">
            <div className="space-y-4">
              <div className="border-b border-white/[0.07] pb-3">
                <p className="text-[11px] font-medium text-blue-400">Keterangan Tanggal Dipilih</p>
                <h3 className="mt-0.5 font-display text-base font-bold text-white">{selectedDateLabel}</h3>
              </div>

              {/* Slot Kosong per Ruangan */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <DoorOpen className="h-4 w-4 text-emerald-400" />
                  <span>Ketersediaan Slot Kosong</span>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
                  {freeSlotsByRoom.map((room) => (
                    <div
                      key={room.code}
                      className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-white">
                          {room.code === 'SW1' ? 'Lab Software 1 (SW1)' : 'Lab Software 2 (SW2)'}
                        </span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          {room.free.length} slot kosong · {room.busyCount} terisi
                        </span>
                      </div>
                      {room.free.length === 0 ? (
                        <p className="mt-1.5 text-[11px] text-amber-300">Penuh sepanjang jam reguler.</p>
                      ) : (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {room.free.map((slot) => (
                            <span
                              key={slot.label}
                              className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200"
                            >
                              {slot.label}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Kegiatan pada Tanggal Tersebut */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-4 w-4 text-blue-400" />
                    Jadwal pada Tanggal Ini ({selectedDaySessions.length})
                  </span>
                </div>
                {selectedDaySessions.length === 0 ? (
                  <p className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs text-slate-400">
                    Tidak ada jadwal pada kategori ini. Seluruh slot reguler tersedia untuk peminjaman ruangan.
                  </p>
                ) : (
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                    {selectedDaySessions.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-blue-500/20 px-1.5 py-0.5 font-mono text-[10px] text-blue-200">
                            {s.laboratory?.code ?? 'LAB'} · {ACTIVITY_TYPE_LABELS[s.activity_type]}
                          </span>
                          <span className="font-mono text-[11px] text-slate-300">
                            {formatTimeRange(s.start_time, s.end_time)}
                          </span>
                        </div>
                        <p className="mt-1 font-semibold text-white">{s.course_name || s.title}</p>
                        <p className="text-[11px] text-slate-400">
                          {s.class_name ? `Kelas ${s.class_name} · ` : ''}
                          {s.lecturer_name || 'Laboratorium Software'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
              <Link
                to={`/layanan?tab=ruangan&date=${selectedDate}`}
                className="interactive-press inline-flex flex-1 items-center justify-center rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
              >
                Pinjam Ruangan Tanggal Ini
              </Link>
              <Link
                to="/layanan?tab=alat"
                className="interactive-press inline-flex items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.09]"
              >
                Pinjam Alat
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
