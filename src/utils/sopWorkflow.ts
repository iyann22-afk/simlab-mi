import type { AppRole, SopStatus } from '../types/database';

export type SopAction = 'ajukan' | 'periksa' | 'revisi' | 'setujui' | 'terbitkan' | 'arsipkan';

interface TransitionRule {
  from: SopStatus[];
  to: SopStatus;
  roles: AppRole[];
  label: string;
}

export const SOP_TRANSITIONS: Record<SopAction, TransitionRule> = {
  ajukan: {
    from: ['draft', 'perlu_revisi'],
    to: 'menunggu_pemeriksaan',
    roles: ['super_admin', 'admin_lab'],
    label: 'Ajukan Pemeriksaan',
  },
  periksa: {
    from: ['menunggu_pemeriksaan'],
    to: 'menunggu_pemeriksaan',
    roles: ['super_admin', 'kepala_lab'],
    label: 'Catat Pemeriksaan',
  },
  revisi: {
    from: ['menunggu_pemeriksaan', 'disetujui'],
    to: 'perlu_revisi',
    roles: ['super_admin', 'kepala_lab'],
    label: 'Kembalikan untuk Revisi',
  },
  setujui: {
    from: ['menunggu_pemeriksaan'],
    to: 'disetujui',
    roles: ['super_admin', 'kepala_lab'],
    label: 'Setujui SOP',
  },
  terbitkan: {
    from: ['disetujui'],
    to: 'diterbitkan',
    roles: ['super_admin', 'kepala_lab'],
    label: 'Terbitkan SOP',
  },
  arsipkan: {
    from: ['diterbitkan', 'disetujui', 'draft', 'perlu_revisi'],
    to: 'diarsipkan',
    roles: ['super_admin', 'kepala_lab'],
    label: 'Arsipkan SOP',
  },
};

export function canPerformSopAction(
  currentStatus: SopStatus,
  action: SopAction,
  role: AppRole | null | undefined
): boolean {
  if (!role) return false;
  const rule = SOP_TRANSITIONS[action];
  return rule.from.includes(currentStatus) && rule.roles.includes(role);
}

export function isSopPubliclyVisible(status: SopStatus): boolean {
  return status === 'diterbitkan';
}

export function canPermanentlyDeleteSop(status: SopStatus): boolean {
  return status !== 'diterbitkan' && status !== 'diarsipkan';
}
