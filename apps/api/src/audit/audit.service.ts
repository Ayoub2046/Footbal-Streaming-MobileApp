import { Injectable } from '@nestjs/common';
import { AuditLogRecord, AuthenticatedUser } from '../common/types';
import { SupabaseService } from '../database/supabase.service';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AuditService {
  private readonly memoryLogs: AuditLogRecord[] = [];

  constructor(private readonly supabase: SupabaseService) {}

  async log(params: {
    actor?: AuthenticatedUser | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
  }): Promise<AuditLogRecord> {
    const entry: AuditLogRecord = {
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      actorProfileId: params.actor?.id ?? null,
      actorEmail: params.actor?.email ?? null,
      actorRole: params.actor?.role ?? null,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      metadata: params.metadata ?? {},
      ipAddress: params.ipAddress ?? null,
      createdAt: new Date().toISOString(),
    };

    this.memoryLogs.unshift(entry);
    if (this.memoryLogs.length > 300) {
      this.memoryLogs.pop();
    }

    const sb = this.supabase.getClient();
    if (sb) {
      const actorUuid =
        entry.actorProfileId && UUID_REGEX.test(entry.actorProfileId)
          ? entry.actorProfileId
          : null;
      const { data } = await sb
        .from('audit_logs')
        .insert({
          actor_profile_id: actorUuid,
          actor_email: entry.actorEmail,
          actor_role: entry.actorRole,
          action: entry.action,
          resource_type: entry.resourceType,
          resource_id: entry.resourceId,
          metadata: entry.metadata,
          ip_address: entry.ipAddress,
        })
        .select('id, created_at')
        .maybeSingle();

      if (data) {
        entry.id = data.id;
        entry.createdAt = data.created_at;
      }
    }

    return entry;
  }

  async list(limit = 50): Promise<AuditLogRecord[]> {
    const safeLimit = Math.max(1, Math.min(200, limit));
    const sb = this.supabase.getClient();
    if (sb) {
      const { data, error } = await sb
        .from('audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(safeLimit);
      if (!error && data) {
        return data.map((r: any) => ({
          id: r.id,
          actorProfileId: r.actor_profile_id,
          actorEmail: r.actor_email,
          actorRole: r.actor_role,
          action: r.action,
          resourceType: r.resource_type,
          resourceId: r.resource_id,
          metadata: r.metadata ?? {},
          ipAddress: r.ip_address,
          createdAt: r.created_at,
        }));
      }
    }
    return this.memoryLogs.slice(0, safeLimit);
  }
}
