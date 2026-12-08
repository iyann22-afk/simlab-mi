import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  List,
  Printer,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { ScheduleItem, ScheduleWorkflowStatus } from '../../types/database';
import { exportDirectoryRows } from '../../utils/academicDirectory';
import {
  formatDateId,
  formatSupabaseError,
  formatTimeRange,
  getStatusBadgeClass,
  isMissingSchemaObjectError,
  SUPABASE_SCHEMA_DIAGNOSTIC_HINT,
} from '../../utils/format';
import {
  downloadScheduleTemplate,
  parseJadwalHtml,
  parseScheduleSpreadsheet,
  type ScheduleImportSummary,
} from '../../utils/scheduleImport';
import { ModalDialog } from '../../components/common/ModalDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

const DAYS_ORDER = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'] as const;

const WORKFLOW_LABELS: Record<ScheduleWorkflowStatus, string> = {
  draft: 'Draft',
  menunggu_verifikasi: 'Menunggu Verifikasi',
  disetujui: 'Disetujui',
  diterbitkan: 'Diterbitkan',
  diarsipkan: 'Diarsipkan',
};

interface BackendConflict {
  conflict_type: string;
  severity: string;
  schedule_id_a: string | null;
  schedule_id_b: string | null;
  booking_id: string | null;
  detail: string;
}

export function LabSchedulePage({ labCode }: { labCode: 'SW1' | 'SW2' }) {
  const { profile, can } = useAuth();
  const { laboratories, getLabIdByCode, loading: labsLoading } = useLabFilter();
  const canAuthor = can('schedules.write');
  const canApprove = can('bookings.review'); // Kepala Lab & Super Admin

  const labId = getLabIdByCode(labCode);
  const labInfo = laboratories.find((l) => l.code === labCode);

  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [conflicts, setConflicts] = useState<BackendConflict[]>([]);
  const [conflictCheckUnavailable, setConflictCheckUnavailable] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'weekly' | 'list'>('weekly');

  // 7 Filters (Tahun akademik, Semester, Kelas, Hari, Mata kuliah, Dosen, Status jadwal)
  const [yearFilter, setYearFilter] = useState('ALL');
  const [semesterFilter, setSemesterFilter] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [dayFilter, setDayFilter] = useState('ALL');
  const [courseFilter, setCourseFilter] = useState('');
  const [lecturerFilter, setLecturerFilter] = useState('ALL');
  const [workflowFilter, setWorkflowFilter] = useState<ScheduleWorkflowStatus | 'ALL'>('ALL');

  // Workflow modal
  const [workflowTarget, setWorkflowTarget] = useState<{
    item: ScheduleItem;
    nextStatus: ScheduleWorkflowStatus;
  } | null>(null);
  const [effectiveStart, setEffectiveStart] = useState('');
  const [effectiveEnd, setEffectiveEnd] = useState('');
  const [workflowNote, setWorkflowNote] = useState('');
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [workflowSaving, setWorkflowSaving] = useState(false);

  // Import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [importSummary, setImportSummary] = useState<ScheduleImportSummary | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    inserted: number;
    skipped: number;
    failed: number;
  } | null>(null);
  const scheduleWritesBlocked = loading || Boolean(error) || Boolean(conflictCheckUnavailable);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      setError('Supabase belum dikonfigurasi; jadwal laboratorium tidak dapat dimuat.');
      return;
    }
    if (labsLoading && !labId) {
      return;
    }
    if (!labId) {
      setError(`Laboratorium ${labCode} tidak ditemukan pada master data.`);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    setConflictCheckUnavailable(null);
    try {
      const scheduleQuery = supabase
          .from('schedules')
          .select('*, laboratory:laboratories(id, code, name)')
          .eq('laboratory_id', labId)
          .neq('status', 'dibatalkan')
          .order('day_of_week', { ascending: true, nullsFirst: false })
          .order('schedule_date', { ascending: true, nullsFirst: false })
          .order('start_time', { ascending: true });
      const [schedRes, confRes] = await Promise.all([
        scheduleQuery,
        canAuthor
          ? supabase.rpc('check_lab_schedule_conflicts', { p_laboratory_id: labId })
          : Promise.resolve({ data: [], error: null }),
      ]);
      if (confRes.error) {
        if (isMissingSchemaObjectError(confRes.error)) {
          setConflictCheckUnavailable(
            formatSupabaseError(
              confRes.error,
              'RPC pemeriksaan bentrok (check_lab_schedule_conflicts) tidak dapat diakses.',
              SUPABASE_SCHEMA_DIAGNOSTIC_HINT
            )
          );
          setConflicts([]);
        } else {
          throw confRes.error;
        }
      } else {
        setConflicts((confRes.data ?? []) as BackendConflict[]);
      }

      if (schedRes.error) {
        if (isMissingSchemaObjectError(schedRes.error)) {
          const legacyRes = await supabase
            .from('schedules')
            .select('*, laboratory:laboratories(id, code, name)')
            .eq('laboratory_id', labId)
            .neq('status', 'dibatalkan')
            .order('schedule_date', { ascending: true })
            .order('start_time', { ascending: true });
          if (legacyRes.error) throw legacyRes.error;
          setItems((legacyRes.data ?? []) as ScheduleItem[]);
          if (!conflictCheckUnavailable) {
            setConflictCheckUnavailable(
              formatSupabaseError(
                schedRes.error,
                'Skema jadwal mingguan SW1/SW2 belum terpasang di remote.',
                SUPABASE_SCHEMA_DIAGNOSTIC_HINT
              )
            );
          }
          return;
        }
        throw schedRes.error;
      }
      setItems((schedRes.data ?? []) as ScheduleItem[]);
    } catch (err) {
      setError(
        formatSupabaseError(
          err,
          `Gagal memuat jadwal ${labCode}`,
          SUPABASE_SCHEMA_DIAGNOSTIC_HINT
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [labId, labCode, labsLoading, canAuthor]);

  const filterOptions = useMemo(() => {
    const years = new Set<string>();
    const semesters = new Set<string>();
    const classes = new Set<string>();
    const lecturers = new Set<string>();

    for (const s of items) {
      if (s.academic_year) years.add(s.academic_year);
      if (s.semester_number) semesters.add(String(s.semester_number));
      const clsList = s.participant_classes?.length
        ? s.participant_classes
        : s.class_name
        ? s.class_name.split('/').map((c) => c.trim())
        : [];
      for (const c of clsList) if (c) classes.add(c);
      for (const code of s.team_lecturer_codes ?? []) if (code) lecturers.add(code);
      for (const code of s.assigned_lecturer_codes ?? []) if (code) lecturers.add(code);
    }
    return {
      years: Array.from(years).sort(),
      semesters: Array.from(semesters).sort((a, b) => Number(a) - Number(b)),
      classes: Array.from(classes).sort(),
      lecturers: Array.from(lecturers).sort(),
    };
  }, [items]);

  const filtered = useMemo(() => {
    const qCourse = courseFilter.trim().toLowerCase();
    return items.filter((s) => {
      if (yearFilter !== 'ALL' && (s.academic_year ?? '') !== yearFilter) return false;
      if (semesterFilter !== 'ALL' && String(s.semester_number ?? '') !== semesterFilter) return false;
      if (dayFilter !== 'ALL' && (s.day_name ?? '') !== dayFilter) return false;
      if (workflowFilter !== 'ALL' && (s.workflow_status ?? 'diterbitkan') !== workflowFilter) {
        return false;
      }
      if (classFilter !== 'ALL') {
        const clsList = s.participant_classes?.length
          ? s.participant_classes
          : s.class_name
          ? s.class_name.split('/').map((c) => c.trim())
          : [];
        if (!clsList.includes(classFilter)) return false;
      }
      if (lecturerFilter !== 'ALL') {
        const allLect = new Set([
          ...(s.team_lecturer_codes ?? []),
          ...(s.assigned_lecturer_codes ?? []),
        ]);
        if (!allLect.has(lecturerFilter)) return false;
      }
      if (qCourse) {
        const hay = `${s.course_name ?? ''} ${s.title}`.toLowerCase();
        if (!hay.includes(qCourse)) return false;
      }
      return true;
    });
  }, [items, yearFilter, semesterFilter, classFilter, dayFilter, courseFilter, lecturerFilter, workflowFilter]);

  const weeklyByDay = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    for (const day of DAYS_ORDER) map.set(day, []);
    for (const item of filtered) {
      const key = item.day_name || 'Lainnya';
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries()).filter(([, list]) => list.length > 0);
  }, [filtered]);

  const openWorkflowModal = (item: ScheduleItem, nextStatus: ScheduleWorkflowStatus) => {
    setWorkflowTarget({ item, nextStatus });
    setEffectiveStart(item.effective_start_date ?? '');
    setEffectiveEnd(item.effective_end_date ?? '');
    setWorkflowNote('');
    setWorkflowError(null);
  };

  const handleTransitionWorkflow = async (e: FormEvent) => {
    e.preventDefault();
    if (scheduleWritesBlocked) {
      setWorkflowError('Perubahan status diblokir sampai pemeriksaan bentrok jadwal tersedia.');
      return;
    }
    if (!supabase || !workflowTarget) return;
    setWorkflowError(null);
    setWorkflowSaving(true);
    try {
      const { error: rpcErr } = await supabase.rpc('transition_lab_schedule_workflow', {
        p_schedule_id: workflowTarget.item.id,
        p_next_workflow: workflowTarget.nextStatus,
        p_effective_start_date: effectiveStart || null,
        p_effective_end_date: effectiveEnd || null,
        p_note: workflowNote.trim() || null,
      });
      if (rpcErr) throw rpcErr;

      setFeedback(
        `Status jadwal "${workflowTarget.item.title}" diubah menjadi ${WORKFLOW_LABELS[workflowTarget.nextStatus]}.`
      );
      setWorkflowTarget(null);
      await load();
    } catch (err) {
      setWorkflowError(err instanceof Error ? err.message : 'Gagal mengubah workflow jadwal');
    } finally {
      setWorkflowSaving(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportResult(null);
    setImportFileName(file.name);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      let summary: ScheduleImportSummary;
      if (ext === 'html' || ext === 'htm') {
        const text = await file.text();
        summary = parseJadwalHtml(text, file.name);
      } else if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
        const buf = await file.arrayBuffer();
        summary = parseScheduleSpreadsheet(buf, file.name);
      } else {
        setImportError('Format file harus .html, .xlsx, .xls, atau .csv.');
        return;
      }
      setImportSummary(summary);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal membaca file jadwal.');
    }
  };

  const handleConfirmImport = async () => {
    if (scheduleWritesBlocked) {
      setImportError('Impor diblokir sampai pemeriksaan bentrok jadwal tersedia.');
      return;
    }
    if (!supabase || !importSummary) return;
    const roomRows = importSummary.accepted.filter((r) => r.lab_code === labCode);
    if (roomRows.length === 0) {
      setImportError(`Tidak ada baris jadwal untuk ruangan ${labCode} di dalam file.`);
      return;
    }
    setImporting(true);
    setImportError(null);
    try {
      const { data, error: rpcErr } = await supabase.rpc('import_lab_schedules_batch', {
        p_file_name: importFileName || 'import-jadwal',
        p_rows: roomRows,
      });
      if (rpcErr) throw rpcErr;
      setImportResult(data as { inserted: number; skipped: number; failed: number });
      await load();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Gagal menyimpan draf jadwal.');
    } finally {
      setImporting(false);
    }
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    exportDirectoryRows(
      filtered.map((s) => ({
        ruangan: labCode,
        hari: s.day_name ?? formatDateId(s.schedule_date),
        jam_mulai: s.start_time.slice(0, 5),
        jam_selesai: s.end_time.slice(0, 5),
        mata_kuliah: s.course_name ?? s.title,
        jenis: s.session_format ?? s.activity_type,
        kelas: (s.participant_classes?.length ? s.participant_classes.join('/') : s.class_name) ?? '',
        semester: s.semester_number ?? '',
        angkatan: s.cohort_year ?? '',
        tahun_akademik: s.academic_year ?? '',
        tim_dosen: s.team_lecturer_codes?.join('/') ?? '',
        dosen_hadir: s.assigned_lecturer_codes?.join('/') ?? s.lecturer_name ?? '',
        status_workflow: WORKFLOW_LABELS[s.workflow_status ?? 'diterbitkan'],
        berlaku_mulai: s.effective_start_date ?? '',
        berlaku_sampai: s.effective_end_date ?? '',
      })),
      `jadwal-${labCode.toLowerCase()}-silabsmi`,
      `Jadwal_${labCode}`,
      format
    );
    await recordAuditLog({
      actorId: profile?.id,
      action: `EXPORT_SCHEDULE_${labCode}`,
      entityTable: 'schedules',
      summary: `Mengekspor ${filtered.length} jadwal ${labCode} (${format.toUpperCase()})`,
    });
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-[11px] text-slate-400">
        <span>Dashboard</span>
        <span className="mx-1.5 text-slate-600">/</span>
        <span>Jadwal Laboratorium</span>
        <span className="mx-1.5 text-slate-600">/</span>
        <span className="font-medium text-cyan-300">
          {labCode === 'SW1' ? 'Jadwal Software 1' : 'Jadwal Software 2'}
        </span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-lg border px-2.5 py-0.5 font-mono text-xs font-bold ${
                labCode === 'SW1'
                  ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300'
                  : 'border-teal-400/40 bg-teal-500/15 text-teal-300'
              }`}
            >
              {labCode}
            </span>
            <h1 className="font-display text-2xl font-bold text-white">
              {labInfo?.name ?? `Laboratorium Software ${labCode === 'SW1' ? '1' : '2'}`}
            </h1>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Jadwal operasional khusus {labCode} di Gedung Sakura. Jadwal ruangan lain dan lokasi eksternal tidak memengaruhi ruangan ini.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-900 p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode('weekly')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                viewMode === 'weekly' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" /> Mingguan
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-medium ${
                viewMode === 'list' ? 'bg-cyan-400 text-slate-950' : 'text-slate-300'
              }`}
            >
              <List className="h-3.5 w-3.5" /> Daftar
            </button>
          </div>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> XLSX
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50"
          >
            <Printer className="h-3.5 w-3.5" /> Cetak
          </button>
          {canAuthor ? (
            <button
              type="button"
              disabled={scheduleWritesBlocked}
              onClick={() => {
                setImportOpen(true);
                setImportSummary(null);
                setImportResult(null);
                setImportError(null);
                setImportFileName('');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Import HTML / XLSX
            </button>
          ) : null}
        </div>
      </div>

      {/* Status Konflik Backend */}
      {conflictCheckUnavailable ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{conflictCheckUnavailable}</span>
          <button type="button" onClick={() => void load()} className="shrink-0 font-semibold underline">
            Coba lagi
          </button>
        </div>
      ) : conflicts.length > 0 ? (
        <div className="space-y-1.5 rounded-2xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-200">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            <span>Terdeteksi {conflicts.length} Potensi Konflik Jadwal / Booking ({labCode}):</span>
          </div>
          <ul className="list-inside list-disc space-y-0.5 text-[11px]">
            {conflicts.map((c, idx) => (
              <li key={idx}>{c.detail}</li>
            ))}
          </ul>
        </div>
      ) : !error ? (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>
            Pemeriksaan backend PostgreSQL: tidak ada bentrok ruang, kelas, booking disetujui, maupun dosen hadir pada {labCode}.
          </span>
        </div>
      ) : null}

      {feedback ? (
        <div className="flex items-center justify-between rounded-xl border border-cyan-500/40 bg-cyan-950/30 px-4 py-2.5 text-xs text-cyan-200">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="hover:underline">
            Tutup
          </button>
        </div>
      ) : null}

      {/* 7 Filter Jadwal */}
      <div className="surface-admin grid gap-2.5 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
        <input
          type="text"
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          placeholder="Filter mata kuliah..."
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500"
        />
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Tahun Akademik</option>
          {filterOptions.years.map((y) => (
            <option key={y} value={y}>
              TA {y}
            </option>
          ))}
        </select>
        <select
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Semester</option>
          {filterOptions.semesters.map((s) => (
            <option key={s} value={s}>
              Semester {s}
            </option>
          ))}
        </select>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Kelas</option>
          {filterOptions.classes.map((c) => (
            <option key={c} value={c}>
              Kelas {c}
            </option>
          ))}
        </select>
        <select
          value={dayFilter}
          onChange={(e) => setDayFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Hari</option>
          {DAYS_ORDER.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          value={lecturerFilter}
          onChange={(e) => setLecturerFilter(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Dosen (Kode)</option>
          {filterOptions.lecturers.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select
          value={workflowFilter}
          onChange={(e) => setWorkflowFilter(e.target.value as ScheduleWorkflowStatus | 'ALL')}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Status Jadwal</option>
          {Object.entries(WORKFLOW_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => {
            setYearFilter('ALL');
            setSemesterFilter('ALL');
            setClassFilter('ALL');
            setDayFilter('ALL');
            setCourseFilter('');
            setLecturerFilter('ALL');
            setWorkflowFilter('ALL');
          }}
          className="rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800"
        >
          Reset Filter ({filtered.length} sesi)
        </button>
      </div>

      {loading ? (
        <LoadingState message={`Memuat jadwal ${labCode}...`} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={`Belum Ada Jadwal ${labCode}`}
          description="Impor jadwal dari file HTML/XLSX atau ubah filter pencarian."
        />
      ) : viewMode === 'weekly' ? (
        <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {weeklyByDay.map(([day, dayItems]) => (
            <div key={day} className="surface-admin space-y-3 rounded-2xl p-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="font-display text-sm font-bold text-white">{day}</span>
                <span className="font-mono text-[11px] text-cyan-300">{dayItems.length} sesi</span>
              </div>
              <div className="space-y-2.5">
                {dayItems.map((item) => {
                  const wf = item.workflow_status ?? 'diterbitkan';
                  return (
                    <div
                      key={item.id}
                      className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="font-mono font-semibold text-cyan-300">
                          {formatTimeRange(item.start_time, item.end_time)}
                        </span>
                        <div className="flex flex-wrap gap-1">
                          <span className="rounded border border-sky-500/30 bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                            {item.session_format ?? 'P'}
                          </span>
                          {item.is_combined ? (
                            <span className="rounded border border-emerald-500/30 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                              GABUNGAN
                            </span>
                          ) : null}
                          {item.is_fixed ? (
                            <span className="rounded border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                              TETAP
                            </span>
                          ) : null}
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] ${getStatusBadgeClass(
                              wf
                            )}`}
                          >
                            {WORKFLOW_LABELS[wf]}
                          </span>
                        </div>
                      </div>

                      <p className="font-display text-sm font-bold text-white">
                        {item.course_name || item.title}
                      </p>

                      <div className="space-y-0.5 text-[11px] text-slate-300">
                        <p>
                          Kelas:{' '}
                          <strong className="text-white">
                            {item.participant_classes?.length
                              ? item.participant_classes.join(', ')
                              : item.class_name || '—'}
                          </strong>
                          {item.semester_number ? ` · Sem ${item.semester_number}` : ''}
                          {item.cohort_year ? ` (Angk. ${item.cohort_year})` : ''}
                        </p>
                        <p>
                          Tim: <span className="font-mono">{item.team_lecturer_codes?.join('/') || '—'}</span>
                          {' · '}Hadir:{' '}
                          <strong className="font-mono text-teal-300">
                            {item.assigned_lecturer_codes?.join('/') || item.lecturer_name || '—'}
                          </strong>
                        </p>
                        {item.effective_start_date && item.effective_end_date ? (
                          <p className="text-slate-400">
                            Berlaku: {formatDateId(item.effective_start_date)} –{' '}
                            {formatDateId(item.effective_end_date)}
                          </p>
                        ) : null}
                        {item.needs_verification ? (
                          <p className="flex items-start gap-1 text-amber-300">
                            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                            <span>{item.verification_note || 'Perlu verifikasi'}</span>
                          </p>
                        ) : null}
                      </div>

                      {canAuthor || canApprove ? (
                        <div className="flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-2">
                          {canAuthor && !scheduleWritesBlocked && wf === 'draft' ? (
                            <button
                              type="button"
                              onClick={() => openWorkflowModal(item, 'menunggu_verifikasi')}
                              className="rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-200"
                            >
                              Ajukan Verifikasi
                            </button>
                          ) : null}
                          {canApprove && !scheduleWritesBlocked && (wf === 'draft' || wf === 'menunggu_verifikasi') ? (
                            <button
                              type="button"
                              onClick={() => openWorkflowModal(item, 'disetujui')}
                              className="rounded-lg bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold text-emerald-300"
                            >
                              Setujui
                            </button>
                          ) : null}
                          {canApprove && !scheduleWritesBlocked && wf !== 'diterbitkan' && wf !== 'diarsipkan' ? (
                            <button
                              type="button"
                              onClick={() => openWorkflowModal(item, 'diterbitkan')}
                              className="rounded-lg bg-cyan-400 px-2 py-1 text-[10px] font-semibold text-slate-950"
                            >
                              Terbitkan
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="surface-admin overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
              <tr>
                <th className="px-4 py-3">Hari &amp; Jam</th>
                <th className="px-4 py-3">Mata Kuliah</th>
                <th className="px-4 py-3">Kelas / Sem</th>
                <th className="px-4 py-3">Tim &amp; Dosen Hadir</th>
                <th className="px-4 py-3">Periode Berlaku</th>
                <th className="px-4 py-3">Status</th>
                {(canAuthor || canApprove) ? <th className="px-4 py-3 text-right">Workflow</th> : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((item) => {
                const wf = item.workflow_status ?? 'diterbitkan';
                return (
                  <tr key={item.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">
                        {item.day_name || formatDateId(item.schedule_date)}
                      </p>
                      <p className="font-mono text-cyan-300">
                        {formatTimeRange(item.start_time, item.end_time)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">{item.course_name || item.title}</p>
                      <p className="text-[11px] text-slate-400">
                        Jenis: {item.session_format ?? 'P'}
                        {item.is_combined ? ' · GABUNGAN' : ''}
                        {item.is_fixed ? ' · TETAP' : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-white">
                        {item.participant_classes?.length
                          ? item.participant_classes.join(', ')
                          : item.class_name || '—'}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {item.semester_number ? `Sem ${item.semester_number}` : ''}
                        {item.cohort_year ? ` · Angk. ${item.cohort_year}` : ''}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[11px]">
                      <p className="text-slate-400">
                        Tim: {item.team_lecturer_names || item.team_lecturer_codes?.join('/') || '—'}
                      </p>
                      <p className="text-teal-300">
                        Hadir:{' '}
                        {item.assigned_lecturer_names ||
                          item.assigned_lecturer_codes?.join('/') ||
                          item.lecturer_name ||
                          '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-slate-300">
                      {item.effective_start_date && item.effective_end_date
                        ? `${formatDateId(item.effective_start_date)} – ${formatDateId(
                            item.effective_end_date
                          )}`
                        : 'Belum dikonfirmasi'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[10px] ${getStatusBadgeClass(
                          wf
                        )}`}
                      >
                        {WORKFLOW_LABELS[wf]}
                      </span>
                    </td>
                    {(canAuthor || canApprove) ? (
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1">
                          {canAuthor && !scheduleWritesBlocked && wf === 'draft' ? (
                            <button
                              type="button"
                              onClick={() => openWorkflowModal(item, 'menunggu_verifikasi')}
                              className="rounded border border-cyan-400/40 px-2 py-1 text-[10px] text-cyan-200"
                            >
                              Verifikasi
                            </button>
                          ) : null}
                          {canApprove && !scheduleWritesBlocked && wf !== 'diterbitkan' && wf !== 'diarsipkan' ? (
                            <button
                              type="button"
                              onClick={() => openWorkflowModal(item, 'diterbitkan')}
                              className="rounded bg-cyan-400 px-2 py-1 text-[10px] font-semibold text-slate-950"
                            >
                              Terbitkan
                            </button>
                          ) : null}
                        </div>
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Transisi Workflow & Periode Keberlakuan */}
      <ModalDialog
        open={Boolean(workflowTarget)}
        title={
          workflowTarget
            ? `Ubah Status ke ${WORKFLOW_LABELS[workflowTarget.nextStatus]}`
            : 'Workflow Jadwal'
        }
        onClose={() => setWorkflowTarget(null)}
      >
        <form onSubmit={handleTransitionWorkflow} className="space-y-3">
          {workflowError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
              {workflowError}
            </div>
          ) : null}

          <p className="text-slate-300">
            Jadwal: <strong className="text-white">{workflowTarget?.item.title}</strong> ({labCode})
          </p>

          {(workflowTarget?.nextStatus === 'disetujui' ||
            workflowTarget?.nextStatus === 'diterbitkan') &&
          !workflowTarget.item.schedule_date ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-slate-300">Tanggal Mulai Berlaku *</span>
                <input
                  type="date"
                  required
                  value={effectiveStart}
                  onChange={(e) => setEffectiveStart(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Tanggal Selesai Berlaku *</span>
                <input
                  type="date"
                  required
                  value={effectiveEnd}
                  onChange={(e) => setEffectiveEnd(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
            </div>
          ) : null}

          <label className="block space-y-1">
            <span className="text-slate-300">Catatan Verifikasi (Opsional)</span>
            <textarea
              rows={2}
              value={workflowNote}
              onChange={(e) => setWorkflowNote(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWorkflowTarget(null)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={workflowSaving || scheduleWritesBlocked}
              className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950"
            >
              {workflowSaving ? 'Menyimpan...' : 'Simpan Status'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Import Jadwal HTML/XLSX/CSV */}
      <ModalDialog
        open={importOpen}
        title={`Import Draf Jadwal ${labCode} (HTML / XLSX / CSV)`}
        onClose={() => setImportOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/50 p-3">
            <span className="text-slate-300">
              Hanya jadwal eksplisit <strong>Lab SW 1</strong> / <strong>Lab SW 2</strong> yang diimpor. Lokasi eksternal otomatis dikecualikan.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => downloadScheduleTemplate('xlsx')}
                className="rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-1 text-cyan-200"
              >
                Template .XLSX
              </button>
              <button
                type="button"
                onClick={() => downloadScheduleTemplate('csv')}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-slate-200"
              >
                Template .CSV
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-700 bg-slate-900/40 p-5 text-center hover:border-cyan-400/60">
            <Upload className="h-6 w-6 text-cyan-400" />
            <p className="font-display text-sm font-semibold text-white">
              {importFileName ? `File: ${importFileName}` : 'Pilih file jadwal.html, .xlsx, .xls, atau .csv'}
            </p>
            <input type="file" accept=".html,.htm,.xlsx,.xls,.csv" onChange={handleImportFile} className="hidden" />
          </label>

          {importError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
              {importError}
            </div>
          ) : null}

          {importResult ? (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-emerald-200">
              Import selesai: <strong>{importResult.inserted}</strong> ditambahkan sebagai draft,{' '}
              <strong>{importResult.skipped}</strong> sudah ada/dilewati,{' '}
              <strong>{importResult.failed}</strong> gagal.
            </div>
          ) : null}

          {importSummary ? (
            <div className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
                  <span className="text-[11px] text-emerald-300">Sesi {labCode} Diterima</span>
                  <p className="font-display text-xl font-bold text-white">
                    {importSummary.accepted.filter((r) => r.lab_code === labCode).length}
                  </p>
                </div>
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3">
                  <span className="text-[11px] text-amber-300">Lokasi Eksternal Dikecualikan</span>
                  <p className="font-display text-xl font-bold text-white">
                    {importSummary.excluded.length}
                  </p>
                </div>
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3">
                  <span className="text-[11px] text-cyan-300">Sesi Gabungan Dideduplikasi</span>
                  <p className="font-display text-xl font-bold text-white">
                    {importSummary.deduplicatedCount}
                  </p>
                </div>
              </div>

              {Object.keys(importSummary.excludedByLocation).length > 0 ? (
                <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3 text-[11px] text-slate-300">
                  <p className="font-semibold text-amber-300">Rincian Baris Eksternal yang Dikecualikan:</p>
                  <p className="mt-1">
                    {Object.entries(importSummary.excludedByLocation)
                      .map(([loc, count]) => `${loc}: ${count}`)
                      .join(' · ')}
                  </p>
                </div>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={
                    importing ||
                    scheduleWritesBlocked ||
                    importSummary.accepted.filter((r) => r.lab_code === labCode).length === 0
                  }
                  onClick={handleConfirmImport}
                  className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950 disabled:opacity-40"
                >
                  {importing
                    ? 'Menyimpan...'
                    : `Simpan Draf ${labCode} (${
                        importSummary.accepted.filter((r) => r.lab_code === labCode).length
                      } sesi)`}
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </ModalDialog>
    </div>
  );
}
