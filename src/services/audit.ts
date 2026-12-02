import { supabase } from '../lib/supabase';

export async function recordAuditLog(params: {
  actorId: string | null | undefined;
  actorRole?: string | null | undefined;
  action: string;
  entityTable:
    | 'inventory_items'
    | 'computer_specs'
    | 'schedules'
    | 'room_bookings'
    | 'organization_members'
    | 'maintenance_records'
    | 'profiles'
    | 'laboratories'
    | 'students'
    | 'lecturers'
    | 'technicians';
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!supabase || !params.actorId) return;
  await supabase.rpc('log_client_audit', {
    p_action: params.action,
    p_entity_table: params.entityTable,
    p_entity_id: params.entityId ?? null,
    p_summary: params.summary,
    p_metadata: params.metadata ?? null,
  });
}
