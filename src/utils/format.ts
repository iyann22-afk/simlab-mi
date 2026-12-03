import type {
  BookingStatus,
  ComputerStatus,
  HelpdeskStatus,
  InventoryCondition,
  LoanStatus,
  ScheduleActivityType,
  SopStatus,
} from '../types/database';

export const CONDITION_LABELS: Record<InventoryCondition, string> = {
  baik: 'Baik',
  rusak_ringan: 'Rusak Ringan',
  rusak_berat: 'Rusak Berat',
  dalam_perbaikan: 'Dalam Perbaikan',
  tidak_tersedia: 'Tidak Tersedia',
};

export const COMPUTER_STATUS_LABELS: Record<ComputerStatus, string> = {
  baik: 'Baik',
  bermasalah: 'Bermasalah',
  rusak: 'Rusak',
  maintenance: 'Maintenance',
};

export const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  menunggu: 'Menunggu',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
  dipinjam: 'Dipinjam',
  terlambat: 'Terlambat',
  dikembalikan: 'Dikembalikan',
};

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  menunggu: 'Menunggu',
  disetujui: 'Disetujui',
  ditolak: 'Ditolak',
  revisi: 'Perlu Revisi',
  dibatalkan: 'Dibatalkan',
};

export const SOP_STATUS_LABELS: Record<SopStatus, string> = {
  draft: 'Draft',
  menunggu_pemeriksaan: 'Menunggu Pemeriksaan',
  perlu_revisi: 'Perlu Revisi',
  disetujui: 'Disetujui',
  diterbitkan: 'Diterbitkan',
  diarsipkan: 'Diarsipkan',
};

export const ACTIVITY_TYPE_LABELS: Record<ScheduleActivityType, string> = {
  praktikum: 'Praktikum',
  penggunaan_lab: 'Penggunaan Lab',
  sempro_ta: 'Seminar Proposal TA',
  semhas_ta: 'Seminar Hasil TA',
  sidang_ta: 'Sidang TA',
  booking_lainnya: 'Booking Ruangan',
};

export const HELPDESK_STATUS_LABELS: Record<HelpdeskStatus, string> = {
  menunggu: 'Menunggu',
  diproses: 'Diproses',
  selesai: 'Selesai',
};

export function formatDateId(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
}

export function formatDateTimeId(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function formatTimeRange(start: string, end: string): string {
  return `${start.slice(0, 5)} – ${end.slice(0, 5)} WIB`;
}

export function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'baik':
    case 'aktif':
    case 'disetujui':
    case 'diterbitkan':
    case 'dikembalikan':
    case 'selesai':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    case 'menunggu':
    case 'menunggu_pemeriksaan':
    case 'terjadwal':
    case 'draft':
      return 'bg-slate-500/20 text-slate-300 border-slate-500/30';
    case 'diproses':
    case 'dipinjam':
    case 'berlangsung':
    case 'dalam_perbaikan':
    case 'maintenance':
    case 'lulus':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30';
    case 'rusak_ringan':
    case 'bermasalah':
    case 'perlu_revisi':
    case 'revisi':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    case 'rusak':
    case 'rusak_berat':
    case 'ditolak':
    case 'terlambat':
    case 'dibatalkan':
    case 'tidak_tersedia':
    case 'nonaktif':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/30';
    default:
      return 'bg-slate-700/40 text-slate-300 border-slate-600/40';
  }
}

interface SupabaseLikeError {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
}

export const SUPABASE_SCHEMA_DIAGNOSTIC_HINT =
  'Verifikasi riwayat migration, keberadaan objek dan hak aksesnya, serta schema cache PostgREST; untuk RPC, periksa signature dan EXECUTE grant. Error ini tidak membuktikan migration belum diterapkan.';

export function isMissingSchemaObjectError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as SupabaseLikeError;
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  return (
    code === 'PGRST205' ||
    code === 'PGRST202' ||
    code === '42703' ||
    code === '42P01' ||
    code === '42883' ||
    msg.includes('schema cache') ||
    msg.includes('does not exist')
  );
}

export function formatSupabaseError(
  err: unknown,
  fallback: string,
  missingSchemaHint?: string
): string {
  if (err instanceof Error) {
    return isMissingSchemaObjectError(err) && missingSchemaHint
      ? `${err.message} (${missingSchemaHint})`
      : err.message;
  }
  if (err && typeof err === 'object' && 'message' in err) {
    const e = err as SupabaseLikeError;
    const raw = typeof e.message === 'string' && e.message.trim() ? e.message.trim() : fallback;
    const prefix = e.code ? `[${e.code}] ` : '';
    if (isMissingSchemaObjectError(e) && missingSchemaHint) {
      return `${prefix}${raw} — ${missingSchemaHint}`;
    }
    return `${prefix}${raw}`;
  }
  return fallback;
}
