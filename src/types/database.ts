export type AppRole =
  | 'super_admin'
  | 'admin_lab'
  | 'kepala_lab'
  | 'teknisi'
  | 'kaprodi'
  | 'kajur'
  | 'dosen'
  | 'mahasiswa';

export type LabCode = 'ALL' | 'SW1' | 'SW2';

export type InventoryCondition =
  | 'baik'
  | 'rusak_ringan'
  | 'rusak_berat'
  | 'dalam_perbaikan'
  | 'tidak_tersedia';

export type ComputerStatus = 'baik' | 'bermasalah' | 'rusak' | 'maintenance';

export type LoanStatus =
  | 'menunggu'
  | 'disetujui'
  | 'ditolak'
  | 'dipinjam'
  | 'terlambat'
  | 'dikembalikan';

export type BookingStatus = 'menunggu' | 'disetujui' | 'ditolak' | 'revisi' | 'dibatalkan';

export type ScheduleActivityType =
  | 'praktikum'
  | 'penggunaan_lab'
  | 'sempro_ta'
  | 'semhas_ta'
  | 'sidang_ta'
  | 'booking_lainnya';

export type ScheduleWorkflowStatus =
  | 'draft'
  | 'menunggu_verifikasi'
  | 'disetujui'
  | 'diterbitkan'
  | 'diarsipkan';

export type ScheduleStatus = 'terjadwal' | 'berlangsung' | 'selesai' | 'dibatalkan';

export type SopStatus =
  | 'draft'
  | 'menunggu_pemeriksaan'
  | 'perlu_revisi'
  | 'disetujui'
  | 'diterbitkan'
  | 'diarsipkan';

export type HelpdeskStatus = 'menunggu' | 'diproses' | 'selesai';
export type MaintenanceStatus = 'terjadwal' | 'proses' | 'selesai' | 'ditunda';
export type StudentCohortYear = 2024 | 2025 | 2026;
export type StudentStatus = 'aktif' | 'nonaktif' | 'lulus';
export type LecturerStatus = 'aktif' | 'nonaktif';

export interface Laboratory {
  id: string;
  code: 'SW1' | 'SW2';
  name: string;
  building: string;
  floor: string;
  capacity: number | null;
  computer_count: number | null;
  description: string | null;
  vision: string | null;
  mission: string | null;
  objectives: string | null;
  functions: string | null;
  operating_hours: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  nip_nim: string | null;
  role: AppRole;
  phone: string | null;
  avatar_url: string | null;
  department: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  parent_id: string | null;
  position_title: string;
  academic_title: string | null;
  full_name: string;
  role_type: 'kajur' | 'kaprodi' | 'kepala_lab' | 'teknisi';
  laboratory_id: string | null;
  duties: string | null;
  official_contact: string | null;
  photo_url: string | null;
  sort_order: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface InventoryCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_borrowable: boolean;
  sort_order: number;
  created_at: string;
}

export interface InventoryItem {
  id: string;
  kode_inventaris: string;
  nama_barang: string;
  category_id: string;
  laboratory_id: string;
  merek: string | null;
  model: string | null;
  nomor_seri: string | null;
  spesifikasi: string | null;
  jumlah: number;
  jumlah_tersedia: number;
  satuan: string;
  kondisi: InventoryCondition;
  tanggal_pengadaan: string | null;
  sumber_pengadaan: string | null;
  lokasi_detail: string | null;
  foto_url: string | null;
  keterangan: string | null;
  is_individual_unit: boolean;
  is_borrowable: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
  category?: Pick<InventoryCategory, 'id' | 'code' | 'name'>;
}

export interface ComputerSpec {
  id: string;
  inventory_item_id: string | null;
  laboratory_id: string;
  kode_komputer: string;
  nomor_meja: string;
  processor: string | null;
  ram: string | null;
  storage: string | null;
  gpu: string | null;
  os: string | null;
  ip_address: string | null;
  installed_software: string[];
  status: ComputerStatus;
  keterangan: string | null;
  last_checked_by: string | null;
  last_checked_at: string | null;
  created_at: string;
  updated_at: string;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
}

export interface SoftwareCatalogItem {
  id: string;
  name: string;
  logo_url: string | null;
  category: string;
  version: string | null;
  description: string | null;
  license_type: string | null;
  os_support: string | null;
  available_sw1: boolean;
  available_sw2: boolean;
  docs_url: string | null;
  confirmed_by: string | null;
  confirmed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoanItem {
  id: string;
  loan_id: string;
  inventory_item_id: string;
  quantity: number;
  condition_before: string | null;
  condition_after: string | null;
  notes: string | null;
  inventory_item?: Pick<InventoryItem, 'id' | 'kode_inventaris' | 'nama_barang' | 'satuan' | 'jumlah_tersedia'>;
}

export interface Loan {
  id: string;
  loan_code: string;
  borrower_id: string;
  laboratory_id: string;
  purpose: string;
  loan_date: string;
  planned_return_date: string;
  actual_return_date: string | null;
  status: LoanStatus;
  approved_by: string | null;
  approved_at: string | null;
  handed_over_by: string | null;
  handed_over_at: string | null;
  returned_to: string | null;
  rejection_reason: string | null;
  notes: string | null;
  form_document_path?: string | null;
  borrower_phone?: string | null;
  course_name?: string | null;
  use_lab_room?: boolean;
  stock_reserved?: boolean;
  created_at: string;
  updated_at: string;
  borrower?: Pick<Profile, 'id' | 'full_name' | 'email' | 'nip_nim' | 'role'>;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
  items?: LoanItem[];
}

export interface RoomBooking {
  id: string;
  booking_code: string;
  requester_id: string;
  laboratory_id: string;
  purpose: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  participant_count: number;
  status: BookingStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  notes: string | null;
  group_leader?: string | null;
  group_members?: string | null;
  supervisor_name?: string | null;
  examiner_names?: string | null;
  created_at: string;
  updated_at: string;
  requester?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role'>;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
}

export interface ScheduleItem {
  id: string;
  laboratory_id: string;
  activity_type: ScheduleActivityType;
  title: string;
  course_name: string | null;
  class_name: string | null;
  lecturer_name: string | null;
  student_name: string | null;
  examiners: string | null;
  schedule_date: string | null;
  start_time: string;
  end_time: string;
  location_detail: string | null;
  status: ScheduleStatus;
  notes: string | null;
  academic_year?: string | null;
  academic_semester?: string | null;
  semester_number?: number | null;
  cohort_year?: number | null;
  participant_classes?: string[];
  day_of_week?: number | null;
  day_name?: string | null;
  session_format?: 'T' | 'P' | 'T+P' | null;
  team_lecturer_codes?: string[];
  assigned_lecturer_codes?: string[];
  team_lecturer_names?: string | null;
  assigned_lecturer_names?: string | null;
  is_combined?: boolean;
  is_fixed?: boolean;
  workflow_status?: ScheduleWorkflowStatus;
  effective_start_date?: string | null;
  effective_end_date?: string | null;
  needs_verification?: boolean;
  verification_note?: string | null;
  source_reference?: string | null;
  source_slot_key?: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
}

export interface MaintenanceRecord {
  id: string;
  laboratory_id: string;
  inventory_item_id: string | null;
  computer_spec_id: string | null;
  maintenance_date: string;
  maintenance_type: string;
  issue_description: string;
  action_taken: string | null;
  technician_id: string | null;
  cost: number;
  status: MaintenanceStatus;
  notes: string | null;
  created_at: string;
  updated_at: string;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
  inventory_item?: Pick<InventoryItem, 'id' | 'kode_inventaris' | 'nama_barang'>;
  computer_spec?: Pick<ComputerSpec, 'id' | 'kode_komputer'>;
  technician?: Pick<Profile, 'id' | 'full_name'>;
}

export interface HelpdeskTicket {
  id: string;
  ticket_number: string;
  reporter_id: string;
  laboratory_id: string;
  inventory_item_id: string | null;
  computer_spec_id: string | null;
  category: string;
  description: string;
  photo_url: string | null;
  status: HelpdeskStatus;
  assigned_to: string | null;
  resolution_note: string | null;
  reported_at: string;
  resolved_at: string | null;
  updated_at: string;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'>;
  reporter?: Pick<Profile, 'id' | 'full_name' | 'role'>;
}

export interface SopCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sort_order: number;
  created_at: string;
}

export interface SopDocument {
  id: string;
  doc_code: string;
  title: string;
  category_id: string;
  laboratory_id: string | null;
  purpose: string | null;
  scope: string | null;
  policy_reference: string | null;
  person_in_charge: string | null;
  related_equipment: string | null;
  related_documents: string | null;
  procedure_steps: string[];
  pdf_path: string | null;
  version_number: number;
  effective_date: string | null;
  published_at: string | null;
  status: SopStatus;
  author_id: string | null;
  reviewer_id: string | null;
  approver_id: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<SopCategory, 'id' | 'code' | 'name'>;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'> | null;
}

export interface SopRevision {
  id: string;
  sop_document_id: string;
  version_number: number;
  summary_of_changes: string;
  procedure_steps: string[];
  pdf_path: string | null;
  revised_by: string | null;
  created_at: string;
}

export interface SopApproval {
  id: string;
  sop_document_id: string;
  action: 'ajukan' | 'periksa' | 'revisi' | 'setujui' | 'terbitkan' | 'arsipkan';
  note: string | null;
  actor_id: string | null;
  created_at: string;
  actor?: Pick<Profile, 'id' | 'full_name' | 'role'>;
}

export interface Announcement {
  id: string;
  title: string;
  slug: string;
  category: string;
  summary: string | null;
  content: string;
  laboratory_id: string | null;
  status: 'draft' | 'terjadwal' | 'diterbitkan' | 'diarsipkan';
  publish_at: string | null;
  published_by: string | null;
  created_at: string;
  updated_at: string;
  laboratory?: Pick<Laboratory, 'id' | 'code' | 'name'> | null;
}

export interface PracticumMaterial {
  id: string;
  title: string;
  category: string;
  description: string | null;
  laboratory_id: string | null;
  material_type: 'pdf' | 'jobsheet' | 'video' | 'source_code' | 'dokumentasi' | 'instalasi';
  file_url: string | null;
  external_url: string | null;
  is_published: boolean;
  author_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  description: string | null;
  image_url: string;
  laboratory_id: string | null;
  event_date: string | null;
  is_published: boolean;
  uploaded_by: string | null;
  created_at: string;
}

export interface LaboratoryRule {
  id: string;
  title: string;
  content: string;
  laboratory_id: string | null;
  sort_order: number;
  is_published: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  entity_table: string;
  entity_id: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
  actor?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role'>;
}

export interface StudentDirectory {
  id: string;
  nim: string;
  full_name: string;
  cohort_year: number;
  class_name: string | null;
  study_program: string;
  status: StudentStatus;
  user_id: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'is_active'> | null;
}

export interface LecturerDirectory {
  id: string;
  nidn: string | null;
  nip: string | null;
  lecturer_code?: string | null;
  full_name: string;
  academic_title?: string | null;
  education?: string | null;
  position_title: string | null;
  scientific_field?: string | null;
  institutional_email: string | null;
  lecturer_category?: 'tetap_prodi' | 'pengampu_jadwal';
  status: LecturerStatus;
  needs_verification?: boolean;
  verification_note?: string | null;
  user_id: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'is_active'> | null;
}

export interface TechnicianDirectory {
  id: string;
  full_name: string;
  academic_title: string | null;
  nip: string | null;
  personnel_type: string;
  position_title: string;
  building: string;
  room_scopes: string[];
  user_id: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  user?: Pick<Profile, 'id' | 'full_name' | 'email' | 'role' | 'is_active'> | null;
}
