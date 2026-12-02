import { supabase } from '../lib/supabase';
import { OFFICIAL_SOP_CATEGORIES, OFFICIAL_SOP_DOCUMENTS } from '../data/officialSops';
import { isMissingSchemaObjectError } from '../utils/format';
import type {
  Announcement,
  GalleryItem,
  Laboratory,
  LaboratoryRule,
  OrganizationMember,
  ScheduleItem,
  SoftwareCatalogItem,
  SopCategory,
  SopDocument,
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
  software_count: number;
  total_confirmed_software: number;
}

export async function fetchPublicLaboratories(): Promise<Laboratory[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('laboratories')
    .select('*')
    .eq('is_active', true)
    .order('code', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Laboratory[];
}

export async function fetchPublicLabSummary(): Promise<PublicLabSummary[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('get_public_lab_summary');
  if (error) throw error;
  return (data ?? []) as PublicLabSummary[];
}

export async function fetchPublicOrganization(): Promise<OrganizationMember[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('organization_members')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as OrganizationMember[];
}

export async function fetchPublicSchedules(limit = 30, upcomingOnly = false): Promise<ScheduleItem[]> {
  if (!supabase) return [];
  const today = new Date().toISOString().slice(0, 10);

  let query = supabase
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

  // Kompatibilitas skema fondasi sebelum migration 202612020006 diterapkan ke remote
  if (isMissingSchemaObjectError(error)) {
    let legacyQuery = supabase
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

export async function requestPublishedSopDownload(sopId: string): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase belum terhubung.');
  }
  const { data, error } = await supabase.functions.invoke('download-published-sop', {
    body: { sopId },
  });
  if (error) throw error;
  const signedUrl = (data as { signedUrl?: string } | null)?.signedUrl;
  if (!signedUrl) {
    throw new Error('Tautan unduhan PDF SOP tidak tersedia.');
  }
  return signedUrl;
}

export async function fetchPublicAnnouncements(limit = 20): Promise<Announcement[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('announcements')
    .select('*, laboratory:laboratories(id, code, name)')
    .eq('status', 'diterbitkan')
    .order('publish_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as Announcement[];
}

export async function fetchPublicSoftware(): Promise<SoftwareCatalogItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('software_catalog')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as SoftwareCatalogItem[];
}

export async function fetchPublicSops(): Promise<{
  categories: SopCategory[];
  documents: SopDocument[];
  source: 'database' | 'offline';
}> {
  if (!supabase) {
    return {
      categories: OFFICIAL_SOP_CATEGORIES,
      documents: OFFICIAL_SOP_DOCUMENTS,
      source: 'offline',
    };
  }
  const [catRes, docRes] = await Promise.all([
    supabase.from('sop_categories').select('*').order('sort_order', { ascending: true }),
    supabase
      .from('sop_documents')
      .select('*, category:sop_categories(id, code, name), laboratory:laboratories(id, code, name)')
      .eq('status', 'diterbitkan')
      .order('doc_code', { ascending: true }),
  ]);
  if (catRes.error) throw catRes.error;
  if (docRes.error) throw docRes.error;
  return {
    categories: (catRes.data ?? []) as SopCategory[],
    documents: (docRes.data ?? []) as SopDocument[],
    source: 'database',
  };
}

export async function fetchPublicGalleries(limit = 12): Promise<GalleryItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('galleries')
    .select('*')
    .eq('is_published', true)
    .order('event_date', { ascending: false, nullsFirst: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as GalleryItem[];
}

export async function fetchPublicRules(): Promise<LaboratoryRule[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('laboratory_rules')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []) as LaboratoryRule[];
}
