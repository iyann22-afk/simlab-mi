import { supabase } from '../lib/supabase';
import { isMissingSchemaObjectError } from '../utils/format';
import type {
  Announcement,
  GalleryItem,
  Laboratory,
  LaboratoryRule,
  ScheduleItem,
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

export async function fetchPublicSchedules(limit = 30, upcomingOnly = false): Promise<ScheduleItem[]> {
  const client = requirePublicSupabase();
  const today = new Date().toISOString().slice(0, 10);

  let query = client
    .from('schedules')
    .select('*, laboratory:laboratories(id, code, name)')
    .neq('status', 'dibatalkan')
    .eq('workflow_status', 'diterbitkan');
  if (upcomingOnly) {
    query = query.gte('schedule_date', today);
  }
  const { data, error } = await query
    .order('schedule_date', { ascending: true, nullsFirst: false })
    .order('day_of_week', { ascending: true, nullsFirst: false })
    .order('start_time', { ascending: true })
    .limit(limit);

  if (!error) {
    return (data ?? []) as ScheduleItem[];
  }

  // Use a narrower published-schedule query when optional schema objects are unavailable.
  if (isMissingSchemaObjectError(error)) {
    let workflowQuery = client
      .from('schedules')
      .select('*, laboratory:laboratories(id, code, name)')
      .neq('status', 'dibatalkan')
      .eq('workflow_status', 'diterbitkan');
    if (upcomingOnly) {
      workflowQuery = workflowQuery.gte('schedule_date', today);
    }
    const workflowRes = await workflowQuery
      .order('schedule_date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(limit);
    if (!workflowRes.error) {
      return (workflowRes.data ?? []) as ScheduleItem[];
    }
    if (
      !isMissingSchemaObjectError(workflowRes.error) ||
      !workflowRes.error.message.toLowerCase().includes('workflow_status')
    ) {
      throw workflowRes.error;
    }

    let legacyQuery = client
      .from('schedules')
      .select('*, laboratory:laboratories(id, code, name)')
      .neq('status', 'dibatalkan');
    if (upcomingOnly) {
      legacyQuery = legacyQuery.gte('schedule_date', today);
    }
    const legacyRes = await legacyQuery
      .order('schedule_date', { ascending: true })
      .order('start_time', { ascending: true })
      .limit(limit);
    if (legacyRes.error) throw legacyRes.error;
    return (legacyRes.data ?? []) as ScheduleItem[];
  }

  throw error;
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
