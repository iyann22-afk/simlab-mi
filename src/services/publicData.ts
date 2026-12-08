import { supabase } from '../lib/supabase';
import type {
  Announcement,
  GalleryItem,
  Laboratory,
  LaboratoryRule,
  PublicLecturer,
  PublicScheduleItem,
} from '../types/database';

export interface PublicLabSummary {
  laboratory_id: string;
  code: 'SW1' | 'SW2';
  name: string;
  building: string;
  floor: string;
  capacity: number | null;
  computer_count: number | null;
  total_inventory_items: number;
  total_inventory_units: number;
  good_condition_units: number;
  recorded_computers: number;
  good_computers: number;
}

function requirePublicSupabase() {
  if (!supabase) {
    throw new Error('Supabase belum terhubung; data aktual tidak dapat dimuat.');
  }
  return supabase;
}

export async function fetchPublicLaboratories(): Promise<Laboratory[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client
    .from('laboratories')
    .select('*')
    .eq('is_active', true)
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Laboratory[];
}

export async function fetchPublicLabSummary(): Promise<PublicLabSummary[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client.rpc('get_public_lab_summary');
  if (error) throw error;
  return (data ?? []) as PublicLabSummary[];
}

export async function fetchPublicLecturers(): Promise<PublicLecturer[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client.rpc('get_public_lecturers');
  if (error) throw error;
  return (data ?? []) as PublicLecturer[];
}

export async function fetchPublicSchedules(
  limit = 30,
  upcomingOnly = false,
  laboratoryId: string | null = null
): Promise<PublicScheduleItem[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client.rpc('get_public_schedules', {
    p_limit: limit,
    p_upcoming_only: upcomingOnly,
    p_laboratory_id: laboratoryId,
  });
  if (!error) return (data ?? []) as PublicScheduleItem[];
  if (error.code !== 'PGRST202') throw error;

  let legacyQuery = client
    .from('schedules')
    .select(
      'id, laboratory_id, activity_type, title, course_name, class_name, lecturer_name, schedule_date, start_time, end_time, location_detail, status'
    )
    .neq('status', 'dibatalkan');

  if (laboratoryId) legacyQuery = legacyQuery.eq('laboratory_id', laboratoryId);
  if (upcomingOnly) {
    legacyQuery = legacyQuery.gte('schedule_date', new Date().toISOString().slice(0, 10));
  }

  const legacyResult = await legacyQuery
    .order('schedule_date', { ascending: true })
    .order('start_time', { ascending: true })
    .limit(limit);
  if (legacyResult.error) throw legacyResult.error;

  const rows = legacyResult.data ?? [];
  if (rows.length === 0) return [];

  const laboratories = await fetchPublicLaboratories();
  const laboratoriesById = new Map(laboratories.map((lab) => [lab.id, lab]));
  return rows
    .filter((row) => laboratoriesById.has(row.laboratory_id))
    .map((row) => ({
      ...row,
      laboratory: laboratoriesById.get(row.laboratory_id),
    })) as PublicScheduleItem[];
}

export async function fetchPublicAnnouncements(limit = 20): Promise<Announcement[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client
    .from('announcements')
    .select('*, laboratory:laboratories(id, code, name)')
    .eq('status', 'diterbitkan')
    .order('publish_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Announcement[];
}

export async function fetchPublicGalleries(limit = 12): Promise<GalleryItem[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client
    .from('galleries')
    .select('*')
    .eq('is_published', true)
    .order('event_date', { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as GalleryItem[];
}

export async function fetchPublicRules(): Promise<LaboratoryRule[]> {
  const client = requirePublicSupabase();
  const { data, error } = await client
    .from('laboratory_rules')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LaboratoryRule[];
}
