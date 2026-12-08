import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  ExternalLink,
  FileText,
  LogIn,
  Package,
  Printer,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useLabFilter } from '../../contexts/LabFilterContext';
import { supabase } from '../../lib/supabase';
import { formatSupabaseError } from '../../utils/format';
import { LoanFormTemplateModal } from '../../components/loans/LoanFormTemplateModal';
import { RoomBookingFormModal } from '../../components/loans/RoomBookingFormModal';

type ServiceTab = 'ruangan' | 'alat' | 'sop';

export function LayananPage() {
  const { user, profile } = useAuth();
  const { laboratories } = useLabFilter();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as ServiceTab) || 'ruangan';
  const [activeTab, setActiveTab] = useState<ServiceTab>(
    initialTab === 'alat' || initialTab === 'sop' ? initialTab : 'ruangan'
  );

  const [roomTemplateOpen, setRoomTemplateOpen] = useState(false);
  const [toolTemplateOpen, setToolTemplateOpen] = useState(false);

  const [requesterType, setRequesterType] = useState<'internal_mi' | 'umum'>(user ? 'internal_mi' : 'umum');
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [identityNumber, setIdentityNumber] = useState(profile?.nip_nim ?? '');
  const [institution, setInstitution] = useState(user ? 'Prodi D3 Manajemen Informatika Polinela' : '');
  const [email, setEmail] = useState(profile?.email ?? user?.email ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [laboratoryId, setLaboratoryId] = useState('');
  const [activityDate, setActivityDate] = useState(
    searchParams.get('date') || new Date().toISOString().slice(0, 10)
  );
  const [endDate, setEndDate] = useState(
    searchParams.get('date') || new Date().toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState('08:00');
  const [endTime, setEndTime] = useState('10:00');
  const [participantCount, setParticipantCount] = useState(20);
  const [purpose, setPurpose] = useState('');
  const [equipmentList, setEquipmentList] = useState('');
  const [groupLeader, setGroupLeader] = useState('');
  const [groupMembers, setGroupMembers] = useState('');
  const [supervisorName, setSupervisorName] = useState('');
  const [examinerNames, setExaminerNames] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!laboratoryId && laboratories.length > 0) {
      setLaboratoryId(laboratories[0].id);
    }
  }, [laboratories, laboratoryId]);

  useEffect(() => {
    if (profile) {
      setRequesterType('internal_mi');
      setFullName((prev) => prev || profile.full_name || '');
      setIdentityNumber((prev) => prev || profile.nip_nim || '');
      setEmail((prev) => prev || profile.email || '');
      setPhone((prev) => prev || profile.phone || '');
      setInstitution((prev) => prev || 'Prodi D3 Manajemen Informatika Polinela');
    }
  }, [profile]);

  const switchTab = (next: ServiceTab) => {
    setActiveTab(next);
    setSubmitError(null);
    setSubmittedCode(null);
    setSearchParams({ tab: next });
  };

  const selectedLabName =
    laboratories.find((l) => l.id === laboratoryId)?.name ??
    'Laboratorium Software 1 / Software 2 (Gedung Sakura)';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setSubmitError('Layanan database belum tersambung.');
      return;
    }
    setSubmitting(true);
    setSubmitError(null);
    setSubmittedCode(null);

    try {
      const { data, error } = await supabase.rpc('submit_public_service_request', {
        p_request_type: activeTab === 'alat' ? 'alat' : 'ruangan',
        p_requester_type: requesterType,
        p_full_name: fullName,
        p_identity_number: identityNumber,
        p_institution: institution,
        p_email: email,
        p_phone: phone,
        p_laboratory_id: laboratoryId,
        p_activity_date: activityDate,
        p_purpose: purpose,
        p_end_date: activeTab === 'alat' ? endDate : activityDate,
        p_start_time: activeTab === 'ruangan' ? startTime : null,
        p_end_time: activeTab === 'ruangan' ? endTime : null,
        p_participant_count: activeTab === 'ruangan' ? Number(participantCount) : null,
        p_equipment_list: activeTab === 'alat' ? equipmentList : null,
        p_group_leader: activeTab === 'ruangan' ? groupLeader || null : null,
        p_group_members: activeTab === 'ruangan' ? groupMembers || null : null,
        p_supervisor_name: activeTab === 'ruangan' ? supervisorName || null : null,
        p_examiner_names: activeTab === 'ruangan' ? examinerNames || null : null,
        p_notes: notes || null,
      });
      if (error) throw error;
      const code = (data as { request_code?: string } | null)?.request_code ?? 'TERKIRIM';
      setSubmittedCode(code);
      setPurpose('');
      setEquipmentList('');
      setNotes('');
    } catch (err) {
      setSubmitError(formatSupabaseError(err, 'Gagal mengirim permohonan peminjaman.'));
    } finally {
      setSubmitting(false);
    }
  };

  const sopPosters = [
    {
      icon: BookOpen,
      title: 'Pemakaian & Pengakhiran Penggunaan Komputer',
      desc: 'Prosedur penggunaan workstation saat praktikum, pelaporan kendala ke teknisi, dan perapihan ruang.',
      poster: '/SOP%20Poster%20Laboratorium.png',
    },
    {
      icon: Building2,
      title: 'SOP Peminjaman Laboratorium Software',
      desc: 'Alur pengecekan slot kosong, pengisian formulir, persetujuan Kepala Lab, dan tindak lanjut Teknisi.',
      poster: '/Poster%20SOP%20Peminjaman%20Laboratorium%20Software.png',
    },
    {
      icon: Wrench,
      title: 'SOP Pemeriksaan Perangkat oleh Teknisi',
      desc: 'Prosedur pengecekan histori perangkat, pemeliharaan rutin, dan pengajuan penggantian perangkat.',
      poster: '/Poster%20SOP%20Pemeriksaan%20perangkat%20oleh%20teknisi.png',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-14 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-400">Layanan &amp; Peminjaman Terbuka</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white sm:text-4xl">
            Peminjaman Ruangan, Alat &amp; SOP Laboratorium
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Peminjaman Gedung/Ruangan (SW1 &amp; SW2) dan Peminjaman Alat dipisahkan dengan format surat masing-masing. Pemohon umum dapat mengajukan langsung tanpa login dengan mengisi data identitas lengkap.
          </p>
        </div>

        {!user ? (
          <Link
            to="/login"
            className="interactive-press inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]"
          >
            <LogIn className="h-3.5 w-3.5 text-blue-400" />
            Login Internal Prodi MI
          </Link>
        ) : (
          <Link
            to="/dashboard/booking"
            className="interactive-press inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[0.1]"
          >
            Kelola di Dashboard
          </Link>
        )}
      </div>

      {/* 3 Breakdown Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-1.5 text-xs">
        <button
          type="button"
          onClick={() => switchTab('ruangan')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition-colors ${
            activeTab === 'ruangan' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
          }`}
        >
          <Building2 className="h-4 w-4" />
          Peminjaman Ruangan / Gedung
        </button>
        <button
          type="button"
          onClick={() => switchTab('alat')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition-colors ${
            activeTab === 'alat' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
          }`}
        >
          <Package className="h-4 w-4" />
          Peminjaman Alat Laboratorium
        </button>
        <button
          type="button"
          onClick={() => switchTab('sop')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition-colors ${
            activeTab === 'sop' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:bg-white/[0.06]'
          }`}
        >
          <FileText className="h-4 w-4" />
          Poster SOP &amp; Tata Tertib
        </button>
      </div>

      {activeTab === 'sop' ? (
        <div className="grid gap-6 md:grid-cols-3">
          {sopPosters.map((svc) => (
            <div key={svc.title} className="surface-panel interactive-card flex flex-col justify-between rounded-2xl p-6">
              <div>
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-blue-400">
                  <svc.icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-display text-lg font-bold text-white">{svc.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">{svc.desc}</p>
              </div>
              <a
                href={svc.poster}
                target="_blank"
                rel="noopener noreferrer"
                className="interactive-press mt-6 inline-flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/[0.1]"
              >
                Lihat Poster SOP
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Form Pengajuan Publik / Internal */}
          <form onSubmit={handleSubmit} className="surface-panel space-y-4 rounded-3xl p-6 text-xs lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {activeTab === 'ruangan'
                    ? 'Formulir Peminjaman Ruangan / Gedung (SW1 & SW2)'
                    : 'Formulir Peminjaman Alat Laboratorium'}
                </h2>
                <p className="text-slate-400">
                  {user
                    ? `Masuk sebagai ${profile?.full_name || user.email} (Internal Prodi MI).`
                    : 'Pemohon umum dapat langsung mengisi formulir tanpa login.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  activeTab === 'ruangan' ? setRoomTemplateOpen(true) : setToolTemplateOpen(true)
                }
                className="interactive-press inline-flex items-center gap-1.5 rounded-xl border border-blue-400/40 bg-blue-500/15 px-3.5 py-2 font-semibold text-blue-200 hover:bg-blue-500/25"
              >
                <Printer className="h-3.5 w-3.5" />
                {activeTab === 'ruangan' ? 'Template Surat Ruangan' : 'Template Surat Alat'}
              </button>
            </div>

            {submittedCode ? (
              <div className="flex items-start gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-950/35 p-4 text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                <div className="space-y-1">
                  <p className="font-semibold text-white">
                    Permohonan Berhasil Dikirim — Kode: <span className="font-mono text-emerald-300">{submittedCode}</span>
                  </p>
                  <p className="text-[11px] text-emerald-200/90">
                    Simpan kode tersebut dan cetak template surat resmi untuk diserahkan/dikoordinasikan dengan Kepala Laboratorium dan Teknisi di Gedung Sakura.
                  </p>
                </div>
              </div>
            ) : null}

            {submitError ? (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-3 text-rose-200">
                {submitError}
              </div>
            ) : null}

            {/* Kategori Pemohon */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-slate-300">Kategori Pemohon *</span>
                <select
                  value={requesterType}
                  onChange={(e) => setRequesterType(e.target.value as 'internal_mi' | 'umum')}
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                >
                  <option value="internal_mi">Internal Prodi MI (Mahasiswa / Dosen / Staf)</option>
                  <option value="umum">Umum / Prodi Lain / Instansi Luar (Tanpa Login)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-300">Ruangan Laboratorium *</span>
                <select
                  required
                  value={laboratoryId}
                  onChange={(e) => setLaboratoryId(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                >
                  {laboratories.map((lab) => (
                    <option key={lab.id} value={lab.id}>
                      {lab.code} — {lab.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Data Identitas Lengkap */}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-slate-300">Nama Lengkap Pemohon *</span>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama lengkap sesuai KTM/KTP/NIP"
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">NIM / NIP / NIK *</span>
                <input
                  required
                  value={identityNumber}
                  onChange={(e) => setIdentityNumber(e.target.value)}
                  placeholder="Contoh: 24753001 atau NIP/NIK"
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Prodi / Instansi / Organisasi *</span>
                <input
                  required
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="Contoh: D3 Manajemen Informatika / Instansi luar"
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">Nomor HP / WhatsApp Aktif *</span>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Contoh: 0812xxxxxxxx"
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-300">Email Aktif (untuk balasan persetujuan) *</span>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@domain.ac.id"
                  className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                />
              </label>
            </div>

            {activeTab === 'ruangan' ? (
              <>
                <div className="grid gap-3 sm:grid-cols-4">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-slate-300">Tanggal Penggunaan *</span>
                    <input
                      required
                      type="date"
                      value={activityDate}
                      onChange={(e) => setActivityDate(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Jam Mulai *</span>
                    <input
                      required
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Jam Selesai *</span>
                    <input
                      required
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-slate-300">Perkiraan Jumlah Peserta *</span>
                    <input
                      required
                      type="number"
                      min={1}
                      max={50}
                      value={participantCount}
                      onChange={(e) => setParticipantCount(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Ketua Kelompok / Penanggung Jawab</span>
                    <input
                      value={groupLeader}
                      onChange={(e) => setGroupLeader(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Dosen Pembimbing (bila TA/Praktikum)</span>
                    <input
                      value={supervisorName}
                      onChange={(e) => setSupervisorName(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Dosen Penguji (bila Seminar/Sidang TA)</span>
                    <input
                      value={examinerNames}
                      onChange={(e) => setExaminerNames(e.target.value)}
                      placeholder="Opsional"
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-slate-300">Anggota Kelompok (opsional)</span>
                  <input
                    value={groupMembers}
                    onChange={(e) => setGroupMembers(e.target.value)}
                    placeholder="Pisahkan dengan koma bila kegiatan berkelompok"
                    className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                  />
                </label>
              </>
            ) : (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-slate-300">Tanggal Pinjam *</span>
                    <input
                      required
                      type="date"
                      value={activityDate}
                      onChange={(e) => setActivityDate(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-300">Tanggal Rencana Kembali *</span>
                    <input
                      required
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-slate-300">Daftar Alat &amp; Jumlah yang Dipinjam *</span>
                  <textarea
                    required
                    rows={3}
                    value={equipmentList}
                    onChange={(e) => setEquipmentList(e.target.value)}
                    placeholder="Contoh: 1. Switch Gigabit (1 unit), 2. Kabel LAN 5m (3 pcs), 3. Proyektor/TV..."
                    className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
                  />
                </label>
              </>
            )}

            <label className="block space-y-1">
              <span className="text-slate-300">Keperluan Kegiatan *</span>
              <input
                required
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder={
                  activeTab === 'ruangan'
                    ? 'Contoh: Seminar Proposal TA / Pelatihan / Perkuliahan Pengganti'
                    : 'Contoh: Praktikum Jaringan / Pengujian Proyek Tugas Akhir'
                }
                className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-slate-300">Catatan Tambahan</span>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Software khusus atau kebutuhan teknis lainnya (opsional)"
                className="w-full rounded-xl border border-white/10 bg-[#0d131d] px-3 py-2.5 text-white"
              />
            </label>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="interactive-press rounded-xl bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {submitting
                  ? 'Mengirim Permohonan...'
                  : activeTab === 'ruangan'
                  ? 'Kirim Permohonan Ruangan'
                  : 'Kirim Permohonan Alat'}
              </button>
            </div>
          </form>

          {/* Info & Template Comparison Sidebar */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="surface-panel space-y-3 rounded-2xl p-5 text-xs">
              <h3 className="font-display text-sm font-bold text-white">Perbedaan Format Surat</h3>
              <p className="leading-relaxed text-slate-300">
                Kop resmi Polinela sama, namun isi surat dipisahkan sesuai peruntukan:
              </p>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setRoomTemplateOpen(true)}
                  className="interactive-press flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left hover:bg-white/[0.08]"
                >
                  <div>
                    <p className="font-semibold text-white">Surat Peminjaman Ruangan</p>
                    <p className="text-[11px] text-slate-400">Untuk SW1 / SW2 Gedung Sakura</p>
                  </div>
                  <Printer className="h-4 w-4 text-blue-400" />
                </button>
                <button
                  type="button"
                  onClick={() => setToolTemplateOpen(true)}
                  className="interactive-press flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left hover:bg-white/[0.08]"
                >
                  <div>
                    <p className="font-semibold text-white">Formulir Peminjaman Alat</p>
                    <p className="text-[11px] text-slate-400">Tabel alat, qty &amp; kondisi serah terima</p>
                  </div>
                  <Printer className="h-4 w-4 text-blue-400" />
                </button>
              </div>
            </div>

            <div className="surface-panel space-y-2 rounded-2xl p-5 text-xs">
              <h3 className="font-display text-sm font-bold text-white">Alur Layanan</h3>
              <ol className="list-inside list-decimal space-y-1.5 text-slate-300">
                <li>Cek slot kosong pada halaman <Link to="/jadwal" className="text-blue-300 underline">Jadwal &amp; Kalender</Link>.</li>
                <li>Isi formulir lengkap di samping (umum tidak wajib login; internal Prodi MI boleh login).</li>
                <li>Cetak template surat resmi yang sesuai (Ruangan atau Alat).</li>
                <li>Kepala Laboratorium meninjau permohonan dan Teknisi menindaklanjuti konfirmasi.</li>
              </ol>
            </div>
          </aside>
        </div>
      )}

      <RoomBookingFormModal
        open={roomTemplateOpen}
        onClose={() => setRoomTemplateOpen(false)}
        defaultLabName={selectedLabName}
        defaultApplicantName={fullName}
        defaultIdentityNumber={identityNumber}
        defaultInstitution={institution}
        defaultPhone={phone}
        defaultEmail={email}
        defaultDate={activityDate}
        defaultTimeRange={`${startTime} – ${endTime} WIB`}
        defaultPurpose={purpose}
      />

      <LoanFormTemplateModal
        open={toolTemplateOpen}
        onClose={() => setToolTemplateOpen(false)}
        defaultLabName={selectedLabName}
        defaultBorrowerName={fullName}
        defaultBorrowerIdNumber={identityNumber}
      />
    </div>
  );
}
