import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { ScheduleActivityType, ScheduleItem } from '../../types/database';
import { ACTIVITY_TYPE_LABELS, formatDateId, formatTimeRange, getStatusBadgeClass } from '../../utils/format';
import { findScheduleConflicts, isValidTimeRange, type TimeSlotCandidate } from '../../utils/scheduleConflict';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';

export function SchedulesPage({ mode = 'praktikum' }: { mode?: 'praktikum' | 'ta' }) {
  const { profile, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const canWrite = can('schedules.write');

  const allowedTypes: ScheduleActivityType[] =
    mode === 'ta'
      ? ['sempro_ta', 'semhas_ta', 'sidang_ta']
      : ['praktikum', 'penggunaan_lab', 'booking_lainnya'];

  const [items, setItems] = useState<ScheduleItem[]>([]);
  const [busySlots, setBusySlots] = useState<TimeSlotCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<ScheduleItem | null>(null);

  const [form, setForm] = useState({
    laboratory_id: '',
    activity_type: allowedTypes[0],
    title: '',
    course_name: '',
    class_name: '',
    lecturer_name: '',
    student_name: '',
    examiners: '',
    schedule_date: new Date().toISOString().slice(0, 10),
    start_time: '08:00',
    end_time: '10:00',
    notes: '',
  });

  const load = async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const targetLabId = selectedLab === 'ALL' ? null : getLabIdByCode(selectedLab);
      const [schedRes, busyRes] = await Promise.all([
        supabase
          .from('schedules')
          .select('*, laboratory:laboratories(id, code, name)')
          .order('schedule_date', { ascending: true })
          .order('start_time', { ascending: true }),
        supabase.rpc('get_room_busy_slots', {
          p_laboratory_id: null,
          p_date_from: null,
        }),
      ]);
      if (schedRes.error) throw schedRes.error;
      if (busyRes.error) throw busyRes.error;

      const allRows = (schedRes.data ?? []) as ScheduleItem[];
      setBusySlots(
        (busyRes.data ?? []).map(
          (s: {
            slot_id: string;
            laboratory_id: string;
            slot_date: string;
            start_time: string;
            end_time: string;
            status: string;
            source_type: string;
          }) => ({
            id: s.slot_id,
            laboratory_id: s.laboratory_id,
            date: s.slot_date,
            start_time: s.start_time,
            end_time: s.end_time,
            status: s.status,
            title: s.source_type === 'schedule' ? 'Jadwal Terdaftar' : 'Booking Disetujui',
          })
        )
      );
      setItems(
        allRows.filter((r) => {
          if (!allowedTypes.includes(r.activity_type)) return false;
          if (targetLabId && r.laboratory_id !== targetLabId) return false;
          return true;
        })
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat jadwal');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedLab, mode, laboratories.length]);

  const openCreate = () => {
    setEditingId(null);
    setForm({
      laboratory_id: (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '',
      activity_type: allowedTypes[0],
      title: '',
      course_name: '',
      class_name: '',
      lecturer_name: '',
      student_name: '',
      examiners: '',
      schedule_date: new Date().toISOString().slice(0, 10),
      start_time: '08:00',
      end_time: '10:00',
      notes: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (item: ScheduleItem) => {
    setEditingId(item.id);
    setForm({
      laboratory_id: item.laboratory_id,
      activity_type: item.activity_type,
      title: item.title,
      course_name: item.course_name ?? '',
      class_name: item.class_name ?? '',
      lecturer_name: item.lecturer_name ?? '',
      student_name: item.student_name ?? '',
      examiners: item.examiners ?? '',
      schedule_date: item.schedule_date ?? new Date().toISOString().slice(0, 10),
      start_time: item.start_time.slice(0, 5),
      end_time: item.end_time.slice(0, 5),
      notes: item.notes ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setFormError(null);

    if (!form.title.trim()) {
      setFormError('Judul kegiatan wajib diisi.');
      return;
    }
    if (mode === 'ta' && !form.student_name.trim()) {
      setFormError('Nama mahasiswa Tugas Akhir wajib diisi.');
      return;
    }
    if (!isValidTimeRange(form.start_time, form.end_time)) {
      setFormError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }

    const conflicts = findScheduleConflicts(
      {
        id: editingId ?? undefined,
        laboratory_id: form.laboratory_id,
        date: form.schedule_date,
        start_time: form.start_time,
        end_time: form.end_time,
      },
      busySlots
    );

    if (conflicts.length > 0) {
      setFormError(`Jadwal bentrok dengan ${conflicts[0].title} pada ruangan dan waktu yang sama.`);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        laboratory_id: form.laboratory_id,
        activity_type: form.activity_type,
        title: form.title.trim(),
        course_name: form.course_name.trim() || null,
        class_name: form.class_name.trim() || null,
        lecturer_name: form.lecturer_name.trim() || null,
        student_name: form.student_name.trim() || null,
        examiners: form.examiners.trim() || null,
        schedule_date: form.schedule_date,
        start_time: form.start_time,
        end_time: form.end_time,
        notes: form.notes.trim() || null,
        created_by: profile?.id ?? null,
      };

      const { error: err } = editingId
        ? await supabase.from('schedules').update(payload).eq('id', editingId)
        : await supabase.from('schedules').insert(payload);
      if (err) throw err;

      await recordAuditLog({
        actorId: profile?.id,
        action: editingId ? 'UPDATE_SCHEDULE' : 'CREATE_SCHEDULE',
        entityTable: 'schedules',
        entityId: editingId,
        summary: `${editingId ? 'Mengubah' : 'Menambah'} jadwal ${payload.title} (${payload.schedule_date})`,
      });
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan jadwal');
    } finally {
      setSaving(false);
    }
  };

  const confirmCancel = async () => {
    if (!supabase || !cancelTarget) return;
    const { error: err } = await supabase
      .from('schedules')
      .update({ status: 'dibatalkan' })
      .eq('id', cancelTarget.id);
    if (err) throw new Error(err.message);
    await recordAuditLog({
      actorId: profile?.id,
      action: 'CANCEL_SCHEDULE',
      entityTable: 'schedules',
      entityId: cancelTarget.id,
      summary: `Membatalkan jadwal ${cancelTarget.title}`,
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">
            {mode === 'ta' ? 'Jadwal Seminar & Sidang Tugas Akhir' : 'Jadwal Praktikum & Penggunaan Lab'}
          </h1>
          <p className="text-xs text-slate-400">
            Deteksi bentrok mencakup jadwal aktif dan booking ruangan yang sudah disetujui di PostgreSQL.
          </p>
        </div>
        {canWrite ? (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Tambah Jadwal
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum Ada Jadwal"
          description="Tambahkan jadwal baru atau ubah filter ruangan."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="surface-admin flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 text-xs">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-cyan-300">
                    {item.laboratory?.code}
                  </span>
                  <span className="text-teal-300">{ACTIVITY_TYPE_LABELS[item.activity_type]}</span>
                  <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(item.status)}`}>
                    {item.status}
                  </span>
                </div>
                <p className="font-display text-sm font-bold text-white">{item.title}</p>
                <p className="text-slate-400">
                  {[item.course_name, item.class_name, item.lecturer_name, item.student_name, item.examiners]
                    .filter(Boolean)
                    .join(' · ') || '—'}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="font-mono font-semibold text-white">
                    {item.schedule_date ? formatDateId(item.schedule_date) : item.day_name || '—'}
                  </p>
                  <p className="text-cyan-300">{formatTimeRange(item.start_time, item.end_time)}</p>
                </div>
                {canWrite && item.status !== 'dibatalkan' ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="rounded-lg p-1.5 text-cyan-300 hover:bg-slate-800"
                      aria-label={`Edit jadwal ${item.title}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(item)}
                      className="rounded-lg p-1.5 text-rose-300 hover:bg-slate-800"
                      aria-label={`Batalkan jadwal ${item.title}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        title={editingId ? 'Edit Jadwal' : 'Tambah Jadwal'}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-xl"
      >
        {formError ? (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{formError}</span>
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span>Laboratorium *</span>
            <select
              required
              value={form.laboratory_id}
              onChange={(e) => setForm({ ...form, laboratory_id: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              {laboratories.map((lab) => (
                <option key={lab.id} value={lab.id}>
                  {lab.name} ({lab.code})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span>Jenis Kegiatan *</span>
            <select
              value={form.activity_type}
              onChange={(e) => setForm({ ...form, activity_type: e.target.value as ScheduleActivityType })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            >
              {allowedTypes.map((t) => (
                <option key={t} value={t}>
                  {ACTIVITY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 sm:col-span-2">
            <span>Nama Kegiatan / Judul *</span>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          {mode === 'praktikum' ? (
            <>
              <label className="space-y-1">
                <span>Mata Kuliah</span>
                <input
                  value={form.course_name}
                  onChange={(e) => setForm({ ...form, course_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Kelas</span>
                <input
                  value={form.class_name}
                  onChange={(e) => setForm({ ...form, class_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span>Dosen Pengampu</span>
                <input
                  value={form.lecturer_name}
                  onChange={(e) => setForm({ ...form, lecturer_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
            </>
          ) : (
            <>
              <label className="space-y-1">
                <span>Nama Mahasiswa TA *</span>
                <input
                  required
                  value={form.student_name}
                  onChange={(e) => setForm({ ...form, student_name: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span>Pembimbing / Penguji</span>
                <input
                  value={form.examiners}
                  onChange={(e) => setForm({ ...form, examiners: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </label>
            </>
          )}

          <label className="space-y-1">
            <span>Tanggal *</span>
            <input
              type="date"
              required
              value={form.schedule_date}
              onChange={(e) => setForm({ ...form, schedule_date: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span>Mulai *</span>
              <input
                type="time"
                required
                value={form.start_time}
                onChange={(e) => setForm({ ...form, start_time: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span>Selesai *</span>
              <input
                type="time"
                required
                value={form.end_time}
                onChange={(e) => setForm({ ...form, end_time: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-700 px-4 py-2 text-slate-300"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-cyan-400 px-4 py-2 font-semibold text-slate-950"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Perbarui Jadwal' : 'Simpan Jadwal'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(cancelTarget)}
        title="Batalkan Jadwal?"
        description={
          cancelTarget
            ? `Jadwal "${cancelTarget.title}" pada ${formatDateId(cancelTarget.schedule_date)} akan dibatalkan.`
            : undefined
        }
        danger
        confirmLabel="Ya, Batalkan Jadwal"
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
      />
    </div>
  );
}
