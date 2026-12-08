import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, MessageSquareWarning, Plus, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { BookingStatus, RoomBooking } from '../../types/database';
import { BOOKING_STATUS_LABELS, formatDateId, formatSupabaseError, formatTimeRange, getStatusBadgeClass, isMissingSchemaObjectError } from '../../utils/format';
import { findScheduleConflicts, isValidTimeRange, type TimeSlotCandidate } from '../../utils/scheduleConflict';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';
import { ActionReasonDialog, ModalDialog } from '../../components/common/ModalDialog';

export function BookingsPage() {
  const { profile, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode, getSelectedLabId } = useLabFilter();
  const canRequest = can('bookings.request');
  const canReview = can('bookings.review');

  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [occupiedSlots, setOccupiedSlots] = useState<TimeSlotCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [reviewAction, setReviewAction] = useState<{
    booking: RoomBooking;
    nextStatus: BookingStatus;
  } | null>(null);

  const [form, setForm] = useState({
    laboratory_id: '',
    purpose: '',
    booking_date: new Date().toISOString().slice(0, 10),
    start_time: '13:00',
    end_time: '15:00',
    participant_count: 10,
    group_leader: '',
    group_members: '',
    supervisor_name: '',
    examiner_names: '',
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
      const targetLabId = getSelectedLabId();
      let bookQuery = supabase
        .from('room_bookings')
        .select('*, laboratory:laboratories(id, code, name), requester:profiles!room_bookings_requester_id_fkey(id, full_name, email, role)')
        .order('booking_date', { ascending: true });
      if (targetLabId) bookQuery = bookQuery.eq('laboratory_id', targetLabId);

      const [bookRes, busyRes] = await Promise.all([
        bookQuery,
        supabase.rpc('get_room_busy_slots', {
          p_laboratory_id: targetLabId,
          p_date_from: null,
        }),
      ]);
      if (bookRes.error) throw bookRes.error;
      if (busyRes.error) throw busyRes.error;

      setBookings((bookRes.data ?? []) as RoomBooking[]);
      const slots: TimeSlotCandidate[] = (busyRes.data ?? []).map(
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
      );
      setOccupiedSlots(slots);
    } catch (err) {
      setError(formatSupabaseError(err, 'Gagal memuat booking ruangan'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [selectedLab, laboratories.length]);

  const openModal = () => {
    setForm({
      laboratory_id: (selectedLab !== 'ALL' ? getLabIdByCode(selectedLab) : laboratories[0]?.id) ?? '',
      purpose: '',
      booking_date: new Date().toISOString().slice(0, 10),
      start_time: '13:00',
      end_time: '15:00',
      participant_count: 10,
      group_leader: '',
      group_members: '',
      supervisor_name: '',
      examiner_names: '',
      notes: '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !profile) return;
    setFormError(null);

    if (!isValidTimeRange(form.start_time, form.end_time)) {
      setFormError('Jam selesai harus lebih besar dari jam mulai.');
      return;
    }

    const conflicts = findScheduleConflicts(
      {
        laboratory_id: form.laboratory_id,
        date: form.booking_date,
        start_time: form.start_time,
        end_time: form.end_time,
      },
      occupiedSlots
    );

    if (conflicts.length > 0) {
      setFormError(`Waktu bentrok dengan ${conflicts[0].title} pada ruangan dan jam tersebut.`);
      return;
    }

    setSaving(true);
    try {
      const code = `BKG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const basePayload = {
        booking_code: code,
        requester_id: profile.id,
        laboratory_id: form.laboratory_id,
        purpose: form.purpose.trim(),
        booking_date: form.booking_date,
        start_time: form.start_time,
        end_time: form.end_time,
        participant_count: Number(form.participant_count),
        notes: form.notes.trim() || null,
        status: 'menunggu' as const,
      };
      const extendedPayload = {
        ...basePayload,
        group_leader: form.group_leader.trim() || null,
        group_members: form.group_members.trim() || null,
        supervisor_name: form.supervisor_name.trim() || null,
        examiner_names: form.examiner_names.trim() || null,
      };
      const { error: err } = await supabase.from('room_bookings').insert(extendedPayload);
      if (err) {
        if (isMissingSchemaObjectError(err)) {
          const extraNotes = [
            form.notes.trim(),
            form.group_leader.trim() ? `Ketua: ${form.group_leader.trim()}` : '',
            form.group_members.trim() ? `Anggota: ${form.group_members.trim()}` : '',
            form.supervisor_name.trim() ? `Pembimbing: ${form.supervisor_name.trim()}` : '',
            form.examiner_names.trim() ? `Penguji: ${form.examiner_names.trim()}` : '',
          ]
            .filter(Boolean)
            .join(' | ');
          const { error: fallbackErr } = await supabase
            .from('room_bookings')
            .insert({ ...basePayload, notes: extraNotes || null });
          if (fallbackErr) throw fallbackErr;
        } else {
          throw err;
        }
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(formatSupabaseError(err, 'Gagal mengajukan booking'));
    } finally {
      setSaving(false);
    }
  };

  const confirmReview = async (note: string) => {
    if (!supabase || !profile || !reviewAction) return;
    const { booking, nextStatus } = reviewAction;
    const { error: err } = await supabase
      .from('room_bookings')
      .update({
        status: nextStatus,
        reviewed_by: profile.id,
        reviewed_at: new Date().toISOString(),
        review_note: note || null,
      })
      .eq('id', booking.id);
    if (err) throw new Error(err.message);

    await recordAuditLog({
      actorId: profile.id,
      action: `BOOKING_${nextStatus.toUpperCase()}`,
      entityTable: 'room_bookings',
      entityId: booking.id,
      summary: `Booking ${booking.booking_code} diubah menjadi ${nextStatus}`,
    });
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-white">Booking Ruangan Laboratorium</h1>
          <p className="text-xs text-slate-400">
            Ketersediaan ruangan divalidasi terhadap seluruh jadwal dan booking disetujui di server.
          </p>
        </div>
        {canRequest ? (
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-300"
          >
            <Plus className="h-3.5 w-3.5" />
            Ajukan Booking
          </button>
        ) : null}
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="surface-admin rounded-2xl p-4 text-xs">
            <p className="font-display text-xs font-bold uppercase tracking-wider text-cyan-300">
              Tata Cara Peminjaman Laboratorium Software (SW1 &amp; SW2)
            </p>
            <ol className="mt-2 grid gap-1.5 text-slate-300 sm:grid-cols-2 lg:grid-cols-5">
              <li>1. Periksa slot ruang SW1 / SW2 yang masih kosong.</li>
              <li>2. Buat pengajuan reservasi slot dengan data kegiatan lengkap.</li>
              <li>3. Pastikan Kepala Lab dan dosen terkait menyetujui jadwalnya.</li>
              <li>4. Lengkapi data kelompok, pembimbing, atau penguji bila seminar/TA.</li>
              <li>5. Gunakan laboratorium secara tertib dan tepat waktu sesuai SOP.</li>
            </ol>
          </div>

          {bookings.length === 0 ? (
            <EmptyState
              title="Belum Ada Pengajuan Booking"
              description="Dosen dapat mengajukan penggunaan ruang di luar jadwal praktikum reguler."
            />
          ) : (
            <div className="space-y-3">
              {bookings.map((b) => (
                <div key={b.id} className="surface-admin flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-cyan-300">{b.booking_code}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-slate-200">
                        {b.laboratory?.code}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 ${getStatusBadgeClass(b.status)}`}>
                        {BOOKING_STATUS_LABELS[b.status]}
                      </span>
                    </div>
                    <p className="font-display text-sm font-bold text-white">{b.purpose}</p>
                    <p className="text-slate-400">
                      Pemohon: {b.requester?.full_name ?? '—'} · {formatDateId(b.booking_date)} ·{' '}
                      {formatTimeRange(b.start_time, b.end_time)} · {b.participant_count} peserta
                    </p>
                    {b.group_leader || b.supervisor_name || b.examiner_names ? (
                      <p className="text-[11px] text-slate-300">
                        {[
                          b.group_leader ? `Ketua: ${b.group_leader}` : '',
                          b.supervisor_name ? `Pembimbing: ${b.supervisor_name}` : '',
                          b.examiner_names ? `Penguji: ${b.examiner_names}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    ) : null}
                    {b.review_note ? <p className="text-amber-300">Catatan: {b.review_note}</p> : null}
                  </div>

                  {canReview && b.status === 'menunggu' ? (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setReviewAction({ booking: b, nextStatus: 'disetujui' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-300"
                      >
                        <Check className="h-3.5 w-3.5" /> Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewAction({ booking: b, nextStatus: 'revisi' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-300"
                      >
                        <MessageSquareWarning className="h-3.5 w-3.5" /> Minta Revisi
                      </button>
                      <button
                        type="button"
                        onClick={() => setReviewAction({ booking: b, nextStatus: 'ditolak' })}
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-3 py-1.5 font-semibold text-rose-300"
                      >
                        <X className="h-3.5 w-3.5" /> Tolak
                      </button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <ModalDialog open={modalOpen} title="Ajukan Booking Ruangan" onClose={() => setModalOpen(false)}>
        {formError ? (
          <div className="mb-3 flex items-start gap-2 rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <span>{formError}</span>
          </div>
        ) : null}
        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block space-y-1">
            <span>Pilih Ruangan *</span>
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

          <label className="block space-y-1">
            <span>Keperluan *</span>
            <input
              required
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
              placeholder="Contoh: Kuliah Pengganti / Workshop"
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="col-span-2 space-y-1">
              <span>Tanggal *</span>
              <input
                type="date"
                required
                value={form.booking_date}
                onChange={(e) => setForm({ ...form, booking_date: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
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

          <label className="block space-y-1">
            <span>Jumlah Peserta *</span>
            <input
              type="number"
              min={1}
              required
              value={form.participant_count}
              onChange={(e) => setForm({ ...form, participant_count: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span>Ketua Kelompok (Opsional)</span>
              <input
                value={form.group_leader}
                onChange={(e) => setForm({ ...form, group_leader: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
            <label className="space-y-1">
              <span>Dosen Pembimbing (Opsional)</span>
              <input
                value={form.supervisor_name}
                onChange={(e) => setForm({ ...form, supervisor_name: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span>Anggota Kelompok (Opsional)</span>
            <textarea
              rows={2}
              value={form.group_members}
              onChange={(e) => setForm({ ...form, group_members: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <label className="block space-y-1">
            <span>Dosen Penguji (Opsional)</span>
            <input
              value={form.examiner_names}
              onChange={(e) => setForm({ ...form, examiner_names: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-white"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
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
              {saving ? 'Mengajukan...' : 'Kirim Booking'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ActionReasonDialog
        open={Boolean(reviewAction)}
        title={
          reviewAction
            ? `${BOOKING_STATUS_LABELS[reviewAction.nextStatus]} — ${reviewAction.booking.booking_code}`
            : 'Review Booking'
        }
        label="Catatan Review"
        required={reviewAction?.nextStatus === 'ditolak' || reviewAction?.nextStatus === 'revisi'}
        defaultValue={
          reviewAction?.nextStatus === 'disetujui' ? 'Disetujui sesuai ketersediaan ruang' : ''
        }
        danger={reviewAction?.nextStatus === 'ditolak'}
        confirmLabel="Simpan Keputusan"
        onClose={() => setReviewAction(null)}
        onConfirm={confirmReview}
      />
    </div>
  );
}
