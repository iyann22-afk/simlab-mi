import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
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
import type { LecturerDirectory, LecturerStatus, Profile } from '../../types/database';
import {
  exportDirectoryRows,
  isValidInstitutionalEmail,
  LECTURER_STATUS_LABELS,
  type ExistingLecturerIdentities,
} from '../../utils/academicDirectory';
import {
  formatDateTimeId,
  formatSupabaseError,
  getStatusBadgeClass,
  SUPABASE_SCHEMA_DIAGNOSTIC_HINT,
} from '../../utils/format';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { DirectoryImportModal } from '../../components/directory/DirectoryImportModal';

const PAGE_SIZE = 15;

interface LecturerFormState {
  lecturer_code: string;
  nidn: string;
  nip: string;
  full_name: string;
  academic_title: string;
  education: string;
  position_title: string;
  scientific_field: string;
  institutional_email: string;
  lecturer_category: 'tetap_prodi' | 'pengampu_jadwal';
  status: LecturerStatus;
  user_id: string;
  needs_verification: boolean;
  verification_note: string;
}

const EMPTY_FORM: LecturerFormState = {
  lecturer_code: '',
  nidn: '',
  nip: '',
  full_name: '',
  academic_title: '',
  education: '',
  position_title: '',
  scientific_field: '',
  institutional_email: '',
  lecturer_category: 'tetap_prodi',
  status: 'aktif',
  user_id: '',
  needs_verification: false,
  verification_note: '',
};

export function LecturersPage() {
  const { profile, can } = useAuth();
  const canWrite = can('directory.write');
  const canImport = can('directory.import');

  const [lecturers, setLecturers] = useState<LecturerDirectory[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profileWarning, setProfileWarning] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState('ALL');
  const [educationFilter, setEducationFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<LecturerStatus | 'ALL'>('ALL');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LecturerDirectory | null>(null);
  const [form, setForm] = useState<LecturerFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [detailLecturer, setDetailLecturer] = useState<LecturerDirectory | null>(null);
  const [toggleTarget, setToggleTarget] = useState<LecturerDirectory | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LecturerDirectory | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      setError('Supabase belum dikonfigurasi; direktori dosen tidak dapat dimuat.');
      return;
    }
    setLoading(true);
    setError(null);
    setProfileWarning(null);
    try {
      const lecturerPromise = supabase
        .from('lecturers')
        .select('*, user:profiles!lecturers_user_id_fkey(id, full_name, email, role, is_active)')
        .order('lecturer_category', { ascending: true })
        .order('full_name', { ascending: true });

      const profilePromise = canWrite
        ? supabase
            .from('profiles')
            .select('id, full_name, email, nip_nim, role, is_active')
            .in('role', ['dosen', 'kaprodi', 'kajur', 'kepala_lab'])
            .order('full_name', { ascending: true })
        : Promise.resolve({ data: [], error: null });

      const [lecturerSettled, profileSettled] = await Promise.allSettled([lecturerPromise, profilePromise]);
      if (lecturerSettled.status === 'rejected') throw lecturerSettled.reason;
      if (profileSettled.status === 'rejected') {
        setProfileWarning(formatSupabaseError(profileSettled.reason, 'Daftar akun terkait tidak dapat dimuat.'));
        setProfiles([]);
      }
      const lecturerRes = lecturerSettled.value;
      if (lecturerRes.error) throw lecturerRes.error;

      setLecturers((lecturerRes.data ?? []) as LecturerDirectory[]);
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
          'Gagal memuat direktori dosen',
          SUPABASE_SCHEMA_DIAGNOSTIC_HINT
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [canWrite]);

  const positionOptions = useMemo(() => {
    const vals = new Set<string>();
    for (const l of lecturers) {
      if (l.position_title?.trim()) vals.add(l.position_title.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [lecturers]);

  const educationOptions = useMemo(() => {
    const vals = new Set<string>();
    for (const l of lecturers) {
      if (l.education?.trim()) vals.add(l.education.trim());
    }
    return Array.from(vals).sort((a, b) => a.localeCompare(b));
  }, [lecturers]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let inactiveCount = 0;
    let coreCount = 0;
    let refCount = 0;
    for (const l of lecturers) {
      if (l.status === 'aktif') activeCount += 1;
      else inactiveCount += 1;
      if (l.lecturer_category === 'pengampu_jadwal') refCount += 1;
      else coreCount += 1;
    }
    return { total: lecturers.length, activeCount, inactiveCount, coreCount, refCount };
  }, [lecturers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lecturers.filter((l) => {
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (positionFilter !== 'ALL' && (l.position_title ?? '').trim() !== positionFilter) return false;
      if (educationFilter !== 'ALL' && (l.education ?? '').trim() !== educationFilter) return false;
      if (!q) return true;
      return (
        l.full_name.toLowerCase().includes(q) ||
        (l.academic_title ?? '').toLowerCase().includes(q) ||
        (l.lecturer_code ?? '').toLowerCase().includes(q) ||
        (l.nidn ?? '').toLowerCase().includes(q) ||
        (l.nip ?? '').toLowerCase().includes(q) ||
        (l.scientific_field ?? '').toLowerCase().includes(q)
      );
    });
  }, [lecturers, search, statusFilter, positionFilter, educationFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const existingIdentities = useMemo<ExistingLecturerIdentities>(() => {
    const nidns = new Set<string>();
    const nips = new Set<string>();
    const emails = new Set<string>();
    const codes = new Set<string>();
    for (const l of lecturers) {
      if (l.nidn) nidns.add(l.nidn.trim().toLowerCase());
      if (l.nip) nips.add(l.nip.trim().toLowerCase());
      if (l.institutional_email) emails.add(l.institutional_email.trim().toLowerCase());
      if (l.lecturer_code) codes.add(l.lecturer_code.trim().toUpperCase());
    }
    return { nidns, nips, emails, codes };
  }, [lecturers]);

  const availableProfiles = useMemo(() => {
    const usedIds = new Set(
      lecturers
        .filter((l) => l.user_id && l.id !== editing?.id)
        .map((l) => l.user_id as string)
    );
    return profiles.filter((p) => !usedIds.has(p.id));
  }, [profiles, lecturers, editing]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (lecturer: LecturerDirectory) => {
    setEditing(lecturer);
    setForm({
      lecturer_code: lecturer.lecturer_code ?? '',
      nidn: lecturer.nidn ?? '',
      nip: lecturer.nip ?? '',
      full_name: lecturer.full_name,
      academic_title: lecturer.academic_title ?? '',
      education: lecturer.education ?? '',
      position_title: lecturer.position_title ?? '',
      scientific_field: lecturer.scientific_field ?? '',
      institutional_email: lecturer.institutional_email ?? '',
      lecturer_category: lecturer.lecturer_category ?? 'tetap_prodi',
      status: lecturer.status,
      user_id: lecturer.user_id ?? '',
      needs_verification: Boolean(lecturer.needs_verification),
      verification_note: lecturer.verification_note ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setFormError(null);

    const code = form.lecturer_code.trim().toUpperCase();
    const nidn = form.nidn.trim();
    const nip = form.nip.trim().replace(/\s+/g, '');
    const fullName = form.full_name.trim();
    const email = form.institutional_email.trim().toLowerCase();

    if (!fullName) {
      setFormError('Nama lengkap dosen wajib diisi.');
      return;
    }
    if (email && !isValidInstitutionalEmail(email)) {
      setFormError('Format email institusi tidak valid.');
      return;
    }
    if (code) {
      const dupCode = lecturers.find(
        (l) => l.lecturer_code && l.lecturer_code.trim().toUpperCase() === code && l.id !== editing?.id
      );
      if (dupCode) {
        setFormError(`Kode dosen "${code}" sudah digunakan oleh ${dupCode.full_name}.`);
        return;
      }
    }
    if (nidn) {
      const dupNidn = lecturers.find(
        (l) => l.nidn && l.nidn.trim().toLowerCase() === nidn.toLowerCase() && l.id !== editing?.id
      );
      if (dupNidn) {
        setFormError(`NIDN "${nidn}" sudah digunakan oleh ${dupNidn.full_name}.`);
        return;
      }
    }
    if (nip) {
      const dupNip = lecturers.find(
        (l) => l.nip && l.nip.trim().toLowerCase() === nip.toLowerCase() && l.id !== editing?.id
      );
      if (dupNip) {
        setFormError(`NIP "${nip}" sudah digunakan oleh ${dupNip.full_name}.`);
        return;
      }
    }
    if (email) {
      const dupEmail = lecturers.find(
        (l) =>
          l.institutional_email &&
          l.institutional_email.trim().toLowerCase() === email &&
          l.id !== editing?.id
      );
      if (dupEmail) {
        setFormError(`Email "${email}" sudah digunakan oleh ${dupEmail.full_name}.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        lecturer_code: code || null,
        nidn: nidn || null,
        nip: nip || null,
        full_name: fullName,
        academic_title: form.academic_title.trim() || null,
        education: form.education.trim() || null,
        position_title: form.position_title.trim() || null,
        scientific_field: form.scientific_field.trim() || null,
        institutional_email: email || null,
        lecturer_category: form.lecturer_category,
        status: form.status,
        user_id: form.user_id || null,
        needs_verification: form.needs_verification,
        verification_note: form.verification_note.trim() || null,
        updated_by: profile?.id ?? null,
      };

      if (editing) {
        const { error: upErr } = await supabase
          .from('lecturers')
          .update(payload)
          .eq('id', editing.id);
        if (upErr) throw upErr;

        await recordAuditLog({
          actorId: profile?.id,
          action: 'UPDATE_LECTURER',
          entityTable: 'lecturers',
          entityId: editing.id,
          summary: `Memperbarui data dosen ${fullName}`,
        });
        setFeedback(`Data dosen ${fullName} berhasil diperbarui.`);
      } else {
        const { data: inserted, error: inErr } = await supabase
          .from('lecturers')
          .insert({
            ...payload,
            created_by: profile?.id ?? null,
          })
          .select('id')
          .single();
        if (inErr) throw inErr;

        await recordAuditLog({
          actorId: profile?.id,
          action: 'CREATE_LECTURER',
          entityTable: 'lecturers',
          entityId: inserted?.id ?? null,
          summary: `Menambahkan dosen ${fullName}`,
        });
        setFeedback(`Data dosen ${fullName} berhasil ditambahkan.`);
      }

      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan data dosen.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (note: string) => {
    if (!supabase || !toggleTarget) return;
    const nextStatus: LecturerStatus = toggleTarget.status === 'aktif' ? 'nonaktif' : 'aktif';
    const { error: upErr } = await supabase
      .from('lecturers')
      .update({ status: nextStatus, updated_by: profile?.id ?? null })
      .eq('id', toggleTarget.id);
    if (upErr) throw new Error(upErr.message);

    await recordAuditLog({
      actorId: profile?.id,
      action: nextStatus === 'nonaktif' ? 'DEACTIVATE_LECTURER' : 'ACTIVATE_LECTURER',
      entityTable: 'lecturers',
      entityId: toggleTarget.id,
      summary: `${nextStatus === 'nonaktif' ? 'Menonaktifkan' : 'Mengaktifkan'} dosen ${toggleTarget.full_name}${note ? `: ${note}` : ''}`,
    });
    setFeedback(
      `Status dosen ${toggleTarget.full_name} diubah menjadi ${LECTURER_STATUS_LABELS[nextStatus]}.`
    );
    await load();
  };

  const handleDelete = async (note: string) => {
    if (!supabase || !deleteTarget) return;
    const { error: delErr } = await supabase.from('lecturers').delete().eq('id', deleteTarget.id);
    if (delErr) throw new Error(delErr.message);

    await recordAuditLog({
      actorId: profile?.id,
      action: 'DELETE_LECTURER',
      entityTable: 'lecturers',
      entityId: deleteTarget.id,
      summary: `Menghapus data dosen ${deleteTarget.full_name}${note ? `: ${note}` : ''}`,
    });
    setFeedback(`Data dosen ${deleteTarget.full_name} berhasil dihapus.`);
    await load();
  };

  const handleExport = async (format: 'xlsx' | 'csv') => {
    exportDirectoryRows(
      filtered.map((l) => ({
        kode_dosen: l.lecturer_code ?? '',
        nip: l.nip ?? '',
        nidn: l.nidn ?? '',
        nama_lengkap: l.full_name,
        gelar_akademik: l.academic_title ?? '',
        pendidikan: l.education ?? '',
        jabatan_akademik: l.position_title ?? '',
        bidang_ilmu: l.scientific_field ?? '',
        email_institusi: l.institutional_email ?? '',
        kategori: l.lecturer_category === 'pengampu_jadwal' ? 'Pengampu Jadwal' : 'Dosen Prodi',
        status: LECTURER_STATUS_LABELS[l.status],
        akun_silabsmi: l.user?.email ?? '',
      })),
      'direktori-dosen-silabsmi',
      'Data_Dosen',
      format
    );
    await recordAuditLog({
      actorId: profile?.id,
      action: 'EXPORT_LECTURERS',
      entityTable: 'lecturers',
      summary: `Mengekspor ${filtered.length} data dosen (${format.toUpperCase()})`,
    });
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-[11px] text-slate-400">
        <span>Dashboard</span>
        <span className="mx-1.5 text-slate-600">/</span>
        <span>Direktori Akademik</span>
        <span className="mx-1.5 text-slate-600">/</span>
        <span className="font-medium text-cyan-300">Data Dosen</span>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Direktori Data Dosen</h1>
          <p className="text-xs text-slate-400">
            Master data dosen Program Studi D3 Manajemen Informatika dan referensi pengampu jadwal.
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
              disabled={loading || Boolean(error)}
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Import XLSX/CSV
            </button>
          ) : null}
          {canWrite ? (
            <button
              type="button"
              disabled={loading || Boolean(error)}
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" /> Tambah Dosen
            </button>
          ) : null}
        </div>
      </div>

      {/* Ringkasan Dosen */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-admin rounded-2xl p-4">
          <span className="font-mono text-[11px] text-cyan-300">DOSEN PRODI</span>
          <p className="mt-1 font-display text-2xl font-bold text-white">{summary.coreCount}</p>
          <span className="text-[11px] text-slate-400">Dosen tetap D3 MI</span>
        </div>
        <div className="surface-admin rounded-2xl p-4">
          <span className="font-mono text-[11px] text-teal-300">PENGAMPU JADWAL</span>
          <p className="mt-1 font-display text-2xl font-bold text-white">{summary.refCount}</p>
          <span className="text-[11px] text-slate-400">Referensi jadwal tambahan</span>
        </div>
        <div className="surface-admin rounded-2xl p-4">
          <span className="font-mono text-[11px] text-emerald-300">DOSEN AKTIF</span>
          <p className="mt-1 font-display text-2xl font-bold text-white">{summary.activeCount}</p>
          <span className="text-[11px] text-slate-400">Status aktif</span>
        </div>
        <div className="surface-admin rounded-2xl p-4">
          <span className="font-mono text-[11px] text-rose-300">DOSEN NONAKTIF</span>
          <p className="mt-1 font-display text-2xl font-bold text-white">{summary.inactiveCount}</p>
          <span className="text-[11px] text-slate-400">Tidak aktif</span>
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

      {/* Search & Filter */}
      <div className="surface-admin grid gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama, NIP, NIDN, kode, atau bidang ilmu..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-xs text-white placeholder:text-slate-500"
          />
        </div>
        <select
          value={positionFilter}
          onChange={(e) => {
            setPositionFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Jabatan Akademik</option>
          {positionOptions.map((pos) => (
            <option key={pos} value={pos}>
              {pos}
            </option>
          ))}
        </select>
        <select
          value={educationFilter}
          onChange={(e) => {
            setEducationFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Pendidikan</option>
          {educationOptions.map((edu) => (
            <option key={edu} value={edu}>
              {edu}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as LecturerStatus | 'ALL');
            setPage(1);
          }}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
        >
          <option value="ALL">Semua Status</option>
          {Object.entries(LECTURER_STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {profileWarning && !loading && !error ? (
        <p role="status" className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
          {profileWarning} Data dosen tetap ditampilkan.
        </p>
      ) : null}

      {loading ? (
        <LoadingState message="Memuat data dosen..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Belum Ada Data Dosen"
          description="Tambah dosen secara manual atau impor file XLSX/CSV sesuai template resmi."
        />
      ) : (
        <div className="surface-admin overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/80 text-slate-400">
                <tr>
                  <th className="px-4 py-3">Kode / NIP</th>
                  <th className="px-4 py-3">Nama &amp; Gelar</th>
                  <th className="px-4 py-3">Pendidikan / Jabatan</th>
                  <th className="px-4 py-3">Bidang Ilmu</th>
                  <th className="px-4 py-3">Akun SILABSMI</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {paginated.map((lecturer) => (
                  <tr key={lecturer.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3 font-mono text-[11px] text-cyan-300">
                      <div className="flex items-center gap-1.5">
                        {lecturer.lecturer_code ? (
                          <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-semibold text-cyan-300">
                            {lecturer.lecturer_code}
                          </span>
                        ) : null}
                        {lecturer.needs_verification ? (
                          <span
                            title={lecturer.verification_note ?? 'Perlu verifikasi'}
                            className="inline-flex items-center text-amber-300"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 text-slate-300">NIP: {lecturer.nip || '—'}</div>
                      {lecturer.nidn ? <div className="text-slate-500">NIDN: {lecturer.nidn}</div> : null}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-white">
                        {lecturer.full_name}
                        {lecturer.academic_title ? `, ${lecturer.academic_title}` : ''}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {lecturer.lecturer_category === 'pengampu_jadwal'
                          ? 'Referensi Pengampu Jadwal'
                          : 'Dosen Prodi D3 MI'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      <p>{lecturer.position_title || '—'}</p>
                      <p className="text-[11px] text-slate-400">{lecturer.education || '—'}</p>
                    </td>
                    <td className="max-w-xs px-4 py-3 text-slate-300">
                      <p className="line-clamp-2">{lecturer.scientific_field || '—'}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      {lecturer.user?.email || (lecturer.user_id ? 'Terhubung' : 'Belum terhubung')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full border px-2 py-0.5 text-[11px] ${getStatusBadgeClass(
                          lecturer.status
                        )}`}
                      >
                        {LECTURER_STATUS_LABELS[lecturer.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailLecturer(lecturer)}
                          className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800"
                          aria-label={`Detail ${lecturer.full_name}`}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        {canWrite ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(lecturer)}
                              className="rounded-lg p-1.5 text-cyan-300 hover:bg-slate-800"
                              aria-label={`Edit ${lecturer.full_name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setToggleTarget(lecturer)}
                              className="rounded-lg p-1.5 text-amber-300 hover:bg-slate-800"
                              aria-label={
                                lecturer.status === 'aktif'
                                  ? `Nonaktifkan ${lecturer.full_name}`
                                  : `Aktifkan ${lecturer.full_name}`
                              }
                            >
                              {lecturer.status === 'aktif' ? (
                                <UserX className="h-3.5 w-3.5" />
                              ) : (
                                <UserCheck className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(lecturer)}
                              className="rounded-lg p-1.5 text-rose-300 hover:bg-slate-800"
                              aria-label={`Hapus ${lecturer.full_name}`}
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
              Menampilkan {paginated.length} dari {filtered.length} dosen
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

      {/* Modal Tambah / Edit Dosen */}
      <ModalDialog
        open={modalOpen}
        title={editing ? 'Edit Data Dosen' : 'Tambah Data Dosen'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-3">
          {formError ? (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
              {formError}
            </div>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-slate-300">Kode Jadwal (Opsional)</span>
              <input
                value={form.lecturer_code}
                onChange={(e) => setForm({ ...form, lecturer_code: e.target.value })}
                placeholder="Contoh: DKW"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono uppercase text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">NIP (TEXT, Opsional)</span>
              <input
                value={form.nip}
                onChange={(e) => setForm({ ...form, nip: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">NIDN (Opsional)</span>
              <input
                value={form.nidn}
                onChange={(e) => setForm({ ...form, nidn: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-white"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-slate-300">Nama Lengkap *</span>
              <input
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Gelar Akademik (Opsional)</span>
              <input
                value={form.academic_title}
                onChange={(e) => setForm({ ...form, academic_title: e.target.value })}
                placeholder="Contoh: S.Kom., M.Kom."
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-slate-300">Pendidikan Terakhir</span>
              <input
                value={form.education}
                onChange={(e) => setForm({ ...form, education: e.target.value })}
                placeholder="Contoh: S2 / S3"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Jabatan Akademik</span>
              <input
                value={form.position_title}
                onChange={(e) => setForm({ ...form, position_title: e.target.value })}
                placeholder="Contoh: Lektor / Asisten Ahli"
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Status *</span>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as LecturerStatus })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                {Object.entries(LECTURER_STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-300">Bidang Ilmu (Opsional)</span>
            <input
              value={form.scientific_field}
              onChange={(e) => setForm({ ...form, scientific_field: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-slate-300">Email Institusi (Opsional)</span>
              <input
                type="email"
                value={form.institutional_email}
                onChange={(e) => setForm({ ...form, institutional_email: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-slate-300">Kategori</span>
              <select
                value={form.lecturer_category}
                onChange={(e) =>
                  setForm({
                    ...form,
                    lecturer_category: e.target.value as 'tetap_prodi' | 'pengampu_jadwal',
                  })
                }
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              >
                <option value="tetap_prodi">Dosen Prodi D3 MI</option>
                <option value="pengampu_jadwal">Referensi Pengampu Jadwal</option>
              </select>
            </label>
          </div>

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

          <label className="flex items-center gap-2 text-slate-300">
            <input
              type="checkbox"
              checked={form.needs_verification}
              onChange={(e) => setForm({ ...form, needs_verification: e.target.checked })}
            />
            Tandai perlu verifikasi sumber data
          </label>

          {form.needs_verification ? (
            <label className="block space-y-1">
              <span className="text-slate-300">Catatan Verifikasi</span>
              <input
                value={form.verification_note}
                onChange={(e) => setForm({ ...form, verification_note: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
          ) : null}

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

      {/* Modal Detail Dosen */}
      <ModalDialog
        open={Boolean(detailLecturer)}
        title="Detail Data Dosen"
        onClose={() => setDetailLecturer(null)}
        maxWidthClass="max-w-lg"
      >
        {detailLecturer ? (
          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="text-slate-400">Kode Jadwal</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">
                {detailLecturer.lecturer_code || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Status</dt>
              <dd className="mt-0.5">
                <span
                  className={`inline-block rounded-full border px-2 py-0.5 text-[11px] ${getStatusBadgeClass(
                    detailLecturer.status
                  )}`}
                >
                  {LECTURER_STATUS_LABELS[detailLecturer.status]}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">NIP</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">{detailLecturer.nip || '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-400">NIDN</dt>
              <dd className="mt-0.5 font-mono text-cyan-300">{detailLecturer.nidn || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Nama Lengkap &amp; Gelar</dt>
              <dd className="mt-0.5 font-semibold text-white">
                {detailLecturer.full_name}
                {detailLecturer.academic_title ? `, ${detailLecturer.academic_title}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Pendidikan Terakhir</dt>
              <dd className="mt-0.5 text-white">{detailLecturer.education || '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Jabatan Akademik</dt>
              <dd className="mt-0.5 text-white">{detailLecturer.position_title || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Bidang Ilmu</dt>
              <dd className="mt-0.5 text-white">{detailLecturer.scientific_field || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Email Institusi</dt>
              <dd className="mt-0.5 text-white">{detailLecturer.institutional_email || '—'}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-slate-400">Akun SILABSMI Terhubung</dt>
              <dd className="mt-0.5 text-slate-200">
                {detailLecturer.user
                  ? `${detailLecturer.user.full_name} (${detailLecturer.user.email})`
                  : detailLecturer.user_id || 'Belum terhubung'}
              </dd>
            </div>
            {detailLecturer.needs_verification || detailLecturer.verification_note ? (
              <div className="col-span-2 rounded-xl border border-amber-500/35 bg-amber-950/25 p-3 text-amber-200">
                <span className="font-semibold">Catatan Verifikasi: </span>
                {detailLecturer.verification_note || 'Perlu verifikasi admin.'}
              </div>
            ) : null}
            <div>
              <dt className="text-slate-400">Dibuat</dt>
              <dd className="mt-0.5 text-slate-300">
                {formatDateTimeId(detailLecturer.created_at)}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Diperbarui</dt>
              <dd className="mt-0.5 text-slate-300">
                {formatDateTimeId(detailLecturer.updated_at)}
              </dd>
            </div>
          </dl>
        ) : null}
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(toggleTarget)}
        title={
          toggleTarget?.status === 'aktif' ? 'Nonaktifkan Dosen?' : 'Aktifkan Kembali Dosen?'
        }
        description={
          toggleTarget
            ? `Ubah status ${toggleTarget.full_name} menjadi ${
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
        title="Hapus Data Dosen?"
        description={
          deleteTarget
            ? `Data dosen ${deleteTarget.full_name} akan dihapus permanen dari direktori.`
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
        kind="lecturers"
        existingLecturerIdentities={existingIdentities}
        onClose={() => setImportOpen(false)}
        onImported={load}
      />
    </div>
  );
}
