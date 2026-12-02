import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, MessageSquareWarning, Plus, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { recordAuditLog } from '../../services/audit';
import type { BookingStatus, RoomBooking } from '../../types/database';
import { BOOKING_STATUS_LABELS, formatDateId, formatTimeRange, getStatusBadgeClass } from '../../utils/format';
import { findScheduleConflicts, isValidTimeRange, type TimeSlotCandidate } from '../../utils/scheduleConflict';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateViews';

export function BookingsPage() {
  const { profile, role, can } = useAuth();
  const { selectedLab, laboratories, getLabIdByCode } = useLabFilter();
  const canRequest = can('bookings.request');
  const canReview = can('bookings.review');

  const [bookings, setBookings] = useState<RoomBooking[]>([]);
  const [occupiedSlots, setOccupiedSlots] = useState<TimeSlotCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    laboratory_id: '',
    purpose: '',
    booking_date: new Date().toISOString().slice(0, 10),
    start_time: '13:00',
    end_time: '15:00',
    participant_count: 10,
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
      let bookQuery = supabase
        .from('room_bookings')
        .select('*, laboratory:laboratories(id, code, name), requester:profiles!room_bookings_requester_id_fkey(id, full_name, email, role)')
        .order('booking_date', { ascending: true });
      if (targetLabId) bookQuery = bookQuery.eq('laboratory_id', targetLabId);

      const [bookRes, schedRes] = await Promise.all([
        bookQuery,
        supabase
          .from('schedules')
          .select('id, laboratory_id, schedule_date, start_time, end_time, status, title')
          .neq('status', 'dibatalkan'),
      ]);
      if (bookRes.error) throw bookRes.error;

      const bookRows = (bookRes.data ?? []) as RoomBooking[];
      setBookings(bookRows);
      const slots: TimeSlotCandidate[] = [
        ...(schedRes.data ?? []).map((s) => ({
          id: s.id,
          laboratory_id: s.laboratory_id,
          date: s.schedule_date,
          start_time: s.start_time,
          end_time: s.end_time,
          status: s.status,
          title: s.title,
        })),
        ...bookRows
          .filter((b) => b.status === 'disetujui')
          .map((b) => ({
            id: b.id,
            laboratory_id: b.laboratory_id,
            date: b.booking_date,
            start_time: b.start_time,
            end_time: b.end_time,
            status: b.status,
            title: b.purpose,
          })),
      ];
      setOccupiedSlots(slots);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat booking ruangan');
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
      setFormError(`Waktu bentrok dengan "${conflicts[0].title}" pada ruangan yang dipilih.`);
      return;
    }

    setSaving(true);
    try {
      const code = `BKG-${Date.now().toString().slice(-6)}`;
      const { error: err } = await supabase.from('room_bookings').insert({
        booking_code: code,
        requester_id: profile.id,
        laboratory_id: form.laboratory_id,
        purpose: form.purpose.trim(),
        booking_date: form.booking_date,
        start_time: form.start_time,
        end_time: form.end_time,
        participant_count: Number(form.participant_count),
        notes: form.notes.trim() || null,
        status: 'menunggu',
      });
      if (err) throw err;
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal mengajukan booking');
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (booking: RoomBooking, nextStatus: BookingStatus) => {
    if (!supabase || !profile) return;
    const note = window.prompt(
      `Catatan review (${BOOKING_STATUS_LABELS[nextStatus]}):`,
      nextStatus === 'disetujui' ? 'Disetujui sesuai ketersediaan ruang' : ''
    );
    if (note === null) return;

    const { error: err } = await supabase
      .from('room_bookings')
      .update({
        status: nextStatus,
        reviewed_by: profile.id,
        reviewed_at: new Date().toISOString(),
        review_note: note || null,
      })
      .eq('id', booking.id);

    if (err) {
      setError(err.message);
      return;
    }

    await recordAuditLog({
      actorId: profile.id,
      actorRole: role,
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
            Pengajuan penggunaan Software 1 atau Software 2 di luar jadwal reguler dengan deteksi bentrok.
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
      ) : bookings.length === 0 ? (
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
                {b.review_note ? <p className="text-amber-300">Catatan: {b.review_note}</p> : null}
              </div>

              {canReview && b.status === 'menunggu' ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleReview(b, 'disetujui')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-300"
                  >
                    <Check className="h-3.5 w-3.5" /> Setujui
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(b, 'revisi')}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-3 py-1.5 font-semibold text-amber-300"
                  >
                    <MessageSquareWarning className="h-3.5 w-3.5" /> Minta Revisi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReview(b, 'ditolak')}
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

      {modalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="surface-admin w-full max-w-lg rounded-2xl p-6 text-xs">
            <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="font-display text-lg font-bold text-white">Ajukan Booking Ruangan</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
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
          </div>
        </div>
      ) : null}
    </div>
  );
}
