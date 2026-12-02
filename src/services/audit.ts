import { supabase } from '../lib/supabase';

export async function recordAuditLog(params: {
  actorId: string | null | undefined;
  actorRole: string | null | undefined;
  action: string;
  entityTable: string;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!supabase || !params.actorId) return;
  await supabase.from('audit_logs').insert({
    actor_id: params.actorId,
    actor_role: params.actorRole ?? null,
    action: params.action,
    entity_table: params.entityTable,
    entity_id: params.entityId ?? null,
    summary: params.summary,
    metadata: params.metadata ?? null,
  });
}
