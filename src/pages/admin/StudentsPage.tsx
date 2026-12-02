import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { Profile, StudentDirectory, StudentStatus } from '../../types/database';
import {
  DEFAULT_STUDY_PROGRAM,
  exportDirectoryRows,
  isValidStudentCohort,
  MIN_STUDENT_COHORT_YEAR,
  MAX_STUDENT_COHORT_YEAR,
  STUDENT_STATUS_LABELS,
} from '../../utils/academicDirectory';
import { formatDateTimeId, formatSupabaseError, getStatusBadgeClass } from '../../utils/format';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { DirectoryImportModal } from '../../components/directory/DirectoryImportModal';

const PAGE_SIZE = 15;

interface StudentFormState {
  nim: string;
  full_name: string;
  cohort_year: number;
  class_name: string;
  study_program: string;
  status: StudentStatus;
  user_id: string;
}

const EMPTY_FORM: StudentFormState = {
  nim: '',
  full_name: '',
  cohort_year: new Date().getFullYear(),
  class_name: '',
  study_program: DEFAULT_STUDY_PROGRAM,
  status: 'aktif',
  user_id: '',
};

export function StudentsPage() {
  const { profile, can } = useAuth();
  const canWrite = can('directory.write');
  const canImport = can('directory.import');

  const [students, setStudents] = useState<StudentDirectory[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileWarning, setProfileWarning] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [cohortFilter, setCohortFilter] = useState<number | 'ALL'>('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<StudentStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StudentDirectory | null>(null);
  const [form, setForm] = useState<StudentFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailStudent, setDetailStudent] = useState<StudentDirectory | null>(null);
  const [toggleTarget, setToggleTarget] = useState<StudentDirectory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StudentDirectory | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      setError('Supabase belum dikonfigurasi; direktori mahasiswa tidak dapat dimuat.');
      return;
    }
    setLoading(true);
    setError(null);
    setProfileWarning(null);
    try {
      const studentPromise = supabase
        .from('students')
        .select('*, user:profiles!students_user_id_fkey(id, full_name, email, role, is_active)')
        .order('cohort_year', { ascending: false })
        .order('nim', { ascending: true });

      const profilePromise = canWrite
        ? supabase
            .from('profiles')
            .select('id, full_name, email, nip_nim, role, is_active')
            .eq('role', 'mahasiswa')
            .order('full_name', { ascending: true })
        : Promise.resolve({ data: [], error: null });

      const [studentSettled, profileSettled] = await Promise.allSettled([studentPromise, profilePromise]);
      if (studentSettled.status === 'rejected') throw studentSettled.reason;
      if (profileSettled.status === 'rejected') {
        setProfileWarning(formatSupabaseError(profileSettled.reason, 'Daftar akun terkait tidak dapat dimuat.'));
        setProfiles([]);
      }
      const studentRes = studentSettled.value;
      if (studentRes.error) throw studentRes.error;

      setStudents((studentRes.data ?? []) as StudentDirectory[]);
      if (profileSettled.status === 'fulfilled') {
        if (profileSettled.value.error) {
          setProfileWarning(formatSupabaseError(profileSettled.value.error, 'Daftar akun terkait tidak dapat dimuat.'));
          setProfiles([]);
        } else {
          setProfiles((profileSettled.value.data ?? []) as Profile[]);
        }
      }
    } catch (err) {
      setError(
        formatSupabaseError(
          err,
          'Gagal memuat direktori mahasiswa',
          'Tabel public.students belum tersedia (migration 202612020005 belum diterapkan ke database).'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [canWrite]);

  const classOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const s of students) {
      if (s.class_name && s.class_name.trim()) unique.add(s.class_name.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [students]);

  const cohortYears = useMemo(() => {
    const years = new Set(students.map((student) => student.cohort_year));
    const currentYear = new Date().getFullYear();
    if (currentYear >= MIN_STUDENT_COHORT_YEAR && currentYear <= MAX_STUDENT_COHORT_YEAR) {
      years.add(currentYear);
    }
    if (currentYear + 1 >= MIN_STUDENT_COHORT_YEAR && currentYear + 1 <= MAX_STUDENT_COHORT_YEAR) {
      years.add(currentYear + 1);
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [students]);

  const summary = useMemo(() => {
    const byCohort: Record<number, number> = {};
    let activeCount = 0;
    let inactiveOrGradCount = 0;
    for (const s of students) {
      byCohort[s.cohort_year] = (byCohort[s.cohort_year] ?? 0) + 1;
      if (s.status === 'aktif') activeCount += 1;
      else inactiveOrGradCount += 1;
    }
    return { byCohort, activeCount, inactiveOrGradCount };
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (cohortFilter !== 'ALL' && s.cohort_year !== cohortFilter) return false;
      if (classFilter !== 'ALL' && (s.class_name ?? '').trim() !== classFilter) return false;
      if (statusFilter !== 'ALL' && s.status !== statusFilter) return false;
      if (!q) return true;
      return s.nim.toLowerCase().includes(q) || s.full_name.toLowerCase().includes(q);
    });
  }, [students, search, cohortFilter, classFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const existingNimSet = useMemo(
    () => new Set(students.map((s) => s.nim.trim().toLowerCase())),
    [students]
  );

  const availableProfiles = useMemo(() => {
    const usedIds = new Set(
      students
        .filter((s) => s.user_id && s.id !== editing?.id)
        .map((s) => s.user_id as string)
    );
    return profiles.filter((p) => !usedIds.has(p.id));
  }, [profiles, students, editing]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      cohort_year:
        cohortFilter !== 'ALL' && isValidStudentCohort(cohortFilter)
          ? cohortFilter
          : new Date().getFullYear(),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (student: StudentDirectory) => {
    setEditing(student);
    setForm({
      nim: student.nim,
      full_name: student.full_name,
      cohort_year: student.cohort_year,
      class_name: student.class_name ?? '',
      study_program: student.study_program || DEFAULT_STUDY_PROGRAM,
      status: student.status,
      user_id: student.user_id ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setFormError(null);

    const nim = form.nim.trim();
    const fullName = form.full_name.trim();
    const cohortYear = Number(form.cohort_year);
    const studyProgram = form.study_program.trim() || DEFAULT_STUDY_PROGRAM;

    if (!nim) {
      setFormError('NIM wajib diisi.');
      return;
    }
    if (!fullName) {
      setFormError('Nama lengkap wajib diisi.');
      return;
    }
    if (!isValidStudentCohort(cohortYear)) {
      setFormError(
        `Angkatan harus berupa bilangan bulat ${MIN_STUDENT_COHORT_YEAR}–${MAX_STUDENT_COHORT_YEAR}.`
      );
      return;
    }

    const duplicate = students.find(
      (s) => s.nim.trim().toLowerCase() === nim.toLowerCase() && s.id !== editing?.id
    );
    if (duplicate) {
      setFormError(`NIM "${nim}" sudah terdaftar atas nama ${duplicate.full_name}.`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nim,
        full_name: fullName,
        cohort_year: cohortYear,
        class_name: form.class_name.trim() || null,
        study_program: studyProgram,
        status: form.status,
        user_id: form.user_id || null,
        updated_by: profile?.id ?? null,
      };

      if (editing) {
        const { error: upErr } = await supabase
          .from('students')
          .update(payload)
          .eq('id', editing.id);
        if (upErr) throw upErr;

        await recordAuditLog({
          actorId: profile?.id,
          action: 'UPDATE_STUDENT',
          entityTable: 'students',
          entityId: editing.id,
          summary: `Memperbarui data mahasiswa ${nim} (${fullName})`,
        });
        setFeedback(`Data mahasiswa ${nim} berhasil diperbarui.`);
      } else {
        const { data: inserted, error: inErr } = await supabase
          .from('students')
          .insert({
            ...payload,
            created_by: profile?.id ?? null,
          })
          .select('id')
          .single();
        if (inErr) throw inErr;

        await recordAuditLog({
          actorId: profile?.id,
          action: 'CREATE_STUDENT',
          entityTable: 'students',
          entityId: inserted?.id ?? null,
          summary: `Menambahkan mahasiswa ${nim} (${fullName}) angkatan ${cohortYear}`,
        });
        setFeedback(`Mahasiswa ${nim} berhasil ditambahkan.`);
      }

      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data mahasiswa.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (note: string) => {
    if (!supabase || !toggleTarget) return;
    const nextStatus: StudentStatus = toggleTarget.status === 'aktif' ? 'nonaktif' : 'aktif';
    const { error: upErr } = await supabase
      .from('students')
      .update({ status: nextStatus, updated_by: profile?.id ?? null })
      .eq('id', toggleTarget.id);
    if (upErr) throw new Error(upErr.message);

    await recordAuditLog({
      actorId: profile?.id,
      action: nextStatus === 'nonaktif' ? 'DEACTIVATE_STUDENT' : 'ACTIVATE_STUDENT',
      entityTable: 'students',
      entityId: toggleTarget.id,
      summary: `${nextStatus === 'nonaktif' ? 'Menonaktifkan' : 'Mengaktifkan'} mahasiswa ${toggleTarget.nim} (${toggleTarget.full_name})${note ? `: ${note}` : ''}`,
    });
    setFeedback(
      `Status mahasiswa ${toggleTarget.nim} diubah menjadi ${STUDENT_STATUS_LABELS[nextStatus]}.`
    );
    await load();
  };

  const handleDelete = async (note: string) => {
    if (!supabase || !deleteTarget) return;
    const { error: delErr } = await supabase.from('students').delete().eq('id', deleteTarget.id);
    if (delErr) throw new Error(delErr.message);

    await recordAuditLog({
      actorId: profile?.id,
      action: 'DELETE_STUDENT',
      entityTable: 'students',
      entityId: deleteTarget.id,
      summary: `Menghapus mahasiswa ${deleteTarget.nim} (${deleteTarget.full_name})${note ? `: ${note}` : ''}`,
    });
    setFeedback(`Data mahasiswa ${deleteTarget.nim} berhasil dihapus.`);
    await load();
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    exportDirectoryRows(
      filtered.map((s) => ({
        nim: s.nim,
        nama_lengkap: s.full_name,
        angkatan: s.cohort_year,
        kelas: s.class_name ?? '',
        program_studi: s.study_program,
        status: STUDENT_STATUS_LABELS[s.status],
        akun_silabsmi: s.user?.email ?? '',
      })),
      `direktori-mahasiswa-mi-${cohortFilter === 'ALL' ? 'semua' : cohortFilter}`,
      'Data_Mahasiswa',
      format
    );
    await recordAuditLog({
      actorId: profile?.id,
      action: 'EXPORT_STUDENTS',
      entityTable: 'students',
      summary: `Mengekspor ${filtered.length} data mahasiswa (${format.toUpperCase()})`,
    });
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-[11px] text-slate-400">
        <span>Dashboard</span>
        <span className="mx-1.5 text-slate-600">/</span>
        <span>Direktori Akademik</span>
        <span className="mx-1.5 text-slate-600">/</span>
        <span className="font-medium text-cyan-300">Data Mahasiswa</span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Direktori Data Mahasiswa</h1>
          <p className="text-xs text-slate-400">
            Master data mahasiswa Program Studi {DEFAULT_STUDY_PROGRAM} per angkatan resmi.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => void handleExport('xlsx')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Ekspor XLSX
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => void handleExport('csv')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Ekspor CSV
          </button>
          {canImport ? (
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Import XLSX/CSV
            </button>
          ) : null}
          {canWrite ? (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Mahasiswa
            </button>
          ) : null}
        </div>
      </div>

      {/* Ringkasan per angkatan & status */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cohortYears.map((year) => (
          <button
            key={year}
            type="button"
            onClick={() => {
              setCohortFilter(cohortFilter === year ? 'ALL' : year);
              setPage(1);
            }}
            className={`surface-admin rounded-2xl p-4 text-left transition ${
              cohortFilter === year ? 'border-cyan-400/60 bg-cyan-500/10' : 'hover:border-slate-700'
            }`}
          >
            <span className="font-mono text-[11px] text-cyan-300">ANGKATAN {year}</span>
            <p className="mt-1 font-display text-2xl font-bold text-white">
              {summary.byCohort[year] ?? 0}
            </p>
            <span className="text-[11px] text-slate-400">
              {cohortFilter === year ? 'Filter aktif (klik reset)' : 'Klik untuk filter'}
            </span>
          </button>
        ))}
        <div className="surface-admin rounded-2xl p-4">
          <span className="font-mono text-[11px] text-emerald-300">MAHASISWA AKTIF</span>
          <p className="mt-1 font-display text-2xl font-bold text-white">{summary.activeCount}</p>
          <span className="text-[11px] text-slate-400">Status aktif</span>
        </div>
        <div className="surface-admin rounded-2xl p-4">
          <span className="font-mono text-[11px] text-amber-300">NONAKTIF / LULUS</span>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {summary.inactiveOrGradCount}
          </p>
          <span className="text-[11px] text-slate-400">Arsip akademik</span>
        </div>
      </div>

      {feedback ? (
        <div className="flex items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-300 hover:underline"
          >
            Tutup
          </button>
        </div>
      ) : null}

      {/* Tab Angkatan */}
      <div className="flex flex-wrap items-center gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => {
            setCohortFilter('ALL');
            setPage(1);
          }}
          className={`rounded-xl border px-3 py-1.5 font-medium transition ${
            cohortFilter === 'ALL'
              ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300'
              : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
          }`}
        >
          Semua Angkatan ({students.length})
        </button>
        {cohortYears.map((year) => (
          <button
            key={year}
            type="button"
            onClick={() => {
              setCohortFilter(year);
              setPage(1);
            }}
            className={`rounded-xl border px-3 py-1.5 font-medium transition ${
              cohortFilter === year
                ? 'border-cyan-400/50 bg-cyan-400/15 text-cyan-300'
                : 'border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            Angkatan {year} ({summary.byCohort[year] ?? 0})
          </button>
        ))}
      </div>

      {/* Filter & Search */}
      <div className="surface-admin grid gap-3 rounded-2xl p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari berdasarkan NIM atau nama lengkap..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => {
            setClassFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Kelas</option>
          {classOptions.map((cls) => (
            <option key={cls} value={cls}>
              {cls}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as StudentStatus | 'ALL');
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Status</option>
          {Object.entries(STUDENT_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {profileWarning && !loading && !error ? (
        <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          {profileWarning} Data mahasiswa tetap ditampilkan.
        </p>
      ) : null}

      {loading ? (
        <LoadingState message="Memuat data mahasiswa..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Mahasiswa"
          description="Tambah mahasiswa secara manual atau impor file XLSX/CSV sesuai template resmi."
        />
      ) : (
        <div className="surface-admin overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-4 py-3">NIM</th>
                  <th className="px-4 py-3">Nama Lengkap</th>
                  <th className="px-4 py-3">Angkatan</th>
                  <th className="px-4 py-3">Kelas</th>
                  <th className="px-4 py-3">Program Studi</th>
                  <th className="px-4 py-3">Akun SILABSMI</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {paginated.map((student) => (
                  <tr key={student.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-mono text-cyan-300">{student.nim}</td>
                    <td className="px-4 py-3 font-semibold text-white">{student.full_name}</td>
                    <td className="px-4 py-3 font-mono text-slate-200">{student.cohort_year}</td>
                    <td className="px-4 py-3 text-slate-300">{student.class_name || '—'}</td>
                    <td className="px-4 py-3 text-slate-300">{student.study_program}</td>
                    <td className="px-4 py-3 text-slate-400">
                      {student.user?.email || (student.user_id ? 'Terhubung' : 'Belum terhubung')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] ${getStatusBadgeClass(
                          student.status
                        )}`}
                      >
                        {STUDENT_STATUS_LABELS[student.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailStudent(student)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
                          aria-label={`Detail ${student.full_name}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(student)}
                              className="rounded-lg p-1.5 text-cyan-300 hover:bg-slate-800"
                              aria-label={`Edit ${student.full_name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {student.status !== 'lulus' ? (
                              <button
                                type="button"
                                onClick={() => setToggleTarget(student)}
                                className="rounded-lg p-1.5 text-amber-300 hover:bg-slate-800"
                                aria-label={
                                  student.status === 'aktif'
                                    ? `Nonaktifkan ${student.full_name}`
                                    : `Aktifkan ${student.full_name}`
                                }
                              >
                                {student.status === 'aktif' ? (
                                  <UserX className="h-3.5 w-3.5" />
                                ) : (
                                  <UserCheck className="h-3.5 w-3.5" />
                                )}
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(student)}
                              className="rounded-lg p-1.5 text-rose-300 hover:bg-slate-800"
                              aria-label={`Hapus ${student.full_name}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
            <span>
              Menampilkan {paginated.length} dari {filtered.length} mahasiswa
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded border border-slate-700 px-2.5 py-1 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <span>
                Hal {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded border border-slate-700 px-2.5 py-1 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tambah / Edit Mahasiswa */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'Edit Data Mahasiswa' : 'Tambah Mahasiswa'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-3">
          {formError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
              {formError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-slate-300">NIM *</span>
              <input
                required
                value={form.nim}
                onChange={(e) => setForm({ ...form, nim: e.target.value })}
                placeholder="Contoh: 24753001"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Angkatan *</span>
              <input
                type="number"
                min={MIN_STUDENT_COHORT_YEAR}
                max={MAX_STUDENT_COHORT_YEAR}
                step={1}
                required
                value={form.cohort_year}
                onChange={(e) => setForm({ ...form, cohort_year: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-300">Nama Lengkap *</span>
            <input
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-slate-300">Kelas</span>
              <input
                value={form.class_name}
                onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                placeholder="Contoh: MI 1A"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Status *</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as StudentStatus })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {Object.entries(STUDENT_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-300">Program Studi</span>
            <input
              value={form.study_program}
              onChange={(e) => setForm({ ...form, study_program: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-slate-300">Relasi Akun SILABSMI (Opsional)</span>
            <select
              value={form.user_id}
              onChange={(e) => setForm({ ...form, user_id: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              <option value="">Tidak terhubung ke akun login</option>
              {availableProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.email})
                </option>
              ))}
            </select>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300 hover:bg-slate-800"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
            >
              {saving ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Modal Detail Mahasiswa */}
      <ModalDialog
        open={Boolean(detailStudent)}
        title="Detail Data Mahasiswa"
        onClose={() => setDetailStudent(null)}
        maxWidthClass="max-w-lg"
      >
        {detailStudent ? (
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-400">NIM</dt>
              <dd className="mt-0.5 font-mono font-semibold text-cyan-300">{detailStudent.nim}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Status</dt>
              <dd className="mt-0.5">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-[11px] ${getStatusBadgeClass(
                    detailStudent.status
                  )}`}
                >
                  {STUDENT_STATUS_LABELS[detailStudent.status]}
                </span>
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Nama Lengkap</dt>
              <dd className="mt-0.5 font-semibold text-white">{detailStudent.full_name}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Angkatan</dt>
              <dd className="mt-0.5 font-mono text-white">{detailStudent.cohort_year}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Kelas</dt>
              <dd className="mt-0.5 text-white">{detailStudent.class_name || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Program Studi</dt>
              <dd className="mt-0.5 text-white">{detailStudent.study_program}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Akun SILABSMI Terhubung</dt>
              <dd className="mt-0.5 text-slate-200">
                {detailStudent.user
                  ? `${detailStudent.user.full_name} (${detailStudent.user.email})`
                  : detailStudent.user_id || 'Belum terhubung'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Dibuat</dt>
              <dd className="mt-0.5 text-slate-300">{formatDateTimeId(detailStudent.created_at)}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Diperbarui</dt>
              <dd className="mt-0.5 text-slate-300">{formatDateTimeId(detailStudent.updated_at)}</dd>
            </div>
          </dl>
        ) : null}
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.status === 'aktif'
            ? 'Nonaktifkan Mahasiswa?'
            : 'Aktifkan Kembali Mahasiswa?'
        }
        description={
          toggleTarget
            ? `Ubah status ${toggleTarget.nim} (${toggleTarget.full_name}) menjadi ${
                toggleTarget.status === 'aktif' ? 'Nonaktif' : 'Aktif'
              }.`
            : undefined
        }
        label="Catatan perubahan status (opsional)"
        confirmLabel={toggleTarget?.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
        danger={toggleTarget?.status === 'aktif'}
        onClose={() => setToggleTarget(null)}
        onConfirm={handleToggleStatus}
      />

      <ActionReasonDialog
        open={Boolean(deleteTarget)}
        title="Hapus Data Mahasiswa?"
        description={
          deleteTarget
            ? `Data mahasiswa ${deleteTarget.nim} (${deleteTarget.full_name}) akan dihapus permanen dari direktori.`
            : undefined
        }
        label="Alasan penghapusan (opsional)"
        confirmLabel="Hapus Permanen"
        danger
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />

      <DirectoryImportModal
        open={importOpen}
        kind="students"
        existingStudentNims={existingNimSet}
        onClose={() => setImportOpen(false)}
        onImported={load}
      />
    </div>
  );
}
