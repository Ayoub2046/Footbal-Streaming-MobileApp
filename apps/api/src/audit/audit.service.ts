import { Injectable } from '@nestjs/common';
import { AuditLogRecord, AuthenticatedUser } from '../common/types';
import { SupabaseService } from '../database/supabase.service';

@Injectable()
export class AuditService {
  private readonly logs: AuditLogRecord[] = [];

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

    this.logs.unshift(entry);
    if (this.logs.length > 500) {
      this.logs.pop();
    }

    const sb = this.supabase.getClient();
    if (sb) {
      await sb.from('audit_logs').insert({
        actor_profile_id: entry.actorProfileId,
        actor_email: entry.actorEmail,
        actor_role: entry.actorRole,
        action: entry.action,
        resource_type: entry.resourceType,
        resource_id: entry.resourceId,
        metadata: entry.metadata,
        ip_address: entry.ipAddress,
      });
    }

    return entry;
  }

  list(limit = 50): AuditLogRecord[] {
    return this.logs.slice(0, Math.max(1, Math.min(200, limit)));
  }
}
