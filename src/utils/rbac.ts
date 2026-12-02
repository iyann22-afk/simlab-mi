import type { AppRole } from '../types/database';

export const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  admin_lab: 'Admin Laboratorium',
  kepala_lab: 'Kepala Laboratorium',
  teknisi: 'Teknisi / Laboran',
  kaprodi: 'Ketua Program Studi',
  kajur: 'Ketua Jurusan',
  dosen: 'Dosen',
  mahasiswa: 'Mahasiswa',
};

export type Permission =
  | 'dashboard.view'
  | 'users.manage'
  | 'settings.manage'
  | 'audit.view'
  | 'inventory.view'
  | 'inventory.write'
  | 'inventory.import'
  | 'computers.view'
  | 'computers.write'
  | 'software.write'
  | 'loans.request'
  | 'loans.process'
  | 'bookings.request'
  | 'bookings.review'
  | 'schedules.view'
  | 'schedules.write'
  | 'maintenance.write'
  | 'helpdesk.report'
  | 'helpdesk.handle'
  | 'sop.view_drafts'
  | 'sop.author'
  | 'sop.approve'
  | 'materials.write'
  | 'announcements.write'
  | 'organization.write'
  | 'reports.view'
  | 'directory.view'
  | 'directory.write'
  | 'directory.import';

const ALL_STAFF_ROLES: AppRole[] = [
  'super_admin',
  'admin_lab',
  'kepala_lab',
  'teknisi',
  'kaprodi',
  'kajur',
];

const PERMISSION_MAP: Record<Permission, AppRole[]> = {
  'dashboard.view': [
    'super_admin',
    'admin_lab',
    'kepala_lab',
    'teknisi',
    'kaprodi',
    'kajur',
    'dosen',
    'mahasiswa',
  ],
  'users.manage': ['super_admin'],
  'settings.manage': ['super_admin'],
  'audit.view': ['super_admin', 'kepala_lab'],
  'inventory.view': ALL_STAFF_ROLES,
  'inventory.write': ['super_admin', 'admin_lab'],
  'inventory.import': ['super_admin', 'admin_lab'],
  'computers.view': [...ALL_STAFF_ROLES, 'dosen'],
  'computers.write': ['super_admin', 'admin_lab', 'teknisi'],
  'software.write': ['super_admin', 'admin_lab', 'teknisi'],
  'loans.request': ['super_admin', 'admin_lab', 'kepala_lab', 'teknisi', 'dosen', 'mahasiswa'],
  'loans.process': ['super_admin', 'admin_lab', 'kepala_lab', 'teknisi'],
  'bookings.request': ['super_admin', 'admin_lab', 'kepala_lab', 'dosen'],
  'bookings.review': ['super_admin', 'kepala_lab'],
  'schedules.view': [
    'super_admin',
    'admin_lab',
    'kepala_lab',
    'teknisi',
    'kaprodi',
    'kajur',
    'dosen',
    'mahasiswa',
  ],
  'schedules.write': ['super_admin', 'admin_lab'],
  'maintenance.write': ['super_admin', 'teknisi'],
  'helpdesk.report': [
    'super_admin',
    'admin_lab',
    'kepala_lab',
    'teknisi',
    'dosen',
    'mahasiswa',
  ],
  'helpdesk.handle': ['super_admin', 'teknisi'],
  'sop.view_drafts': ['super_admin', 'admin_lab', 'kepala_lab', 'teknisi'],
  'sop.author': ['super_admin', 'admin_lab'],
  'sop.approve': ['super_admin', 'kepala_lab'],
  'materials.write': ['super_admin', 'admin_lab', 'dosen'],
  'announcements.write': ['super_admin', 'admin_lab'],
  'organization.write': ['super_admin', 'admin_lab'],
  'reports.view': ALL_STAFF_ROLES,
  'directory.view': ['super_admin', 'admin_lab'],
  'directory.write': ['super_admin', 'admin_lab'],
  'directory.import': ['super_admin', 'admin_lab'],
};

export function hasPermission(role: AppRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return PERMISSION_MAP[permission].includes(role);
}

export function getDefaultRouteForRole(role: AppRole): string {
  switch (role) {
    case 'super_admin':
    case 'admin_lab':
    case 'kepala_lab':
    case 'teknisi':
    case 'kaprodi':
    case 'kajur':
      return '/dashboard';
    case 'dosen':
      return '/dashboard/booking';
    case 'mahasiswa':
      return '/dashboard/peminjaman';
  }
}
