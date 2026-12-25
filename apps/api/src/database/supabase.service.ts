import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase PostgreSQL client using the privileged service_role key.
 * NEVER import or replicate this service in apps/mobile.
 */
@Injectable()
export class SupabaseService implements OnModuleInit {
  private readonly logger = new Logger(SupabaseService.name);
  private client: SupabaseClient | null = null;

  onModuleInit() {
    const url = process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (url && serviceRoleKey) {
      this.client = createClient(url, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      this.logger.log('Supabase PostgreSQL service-role client initialized.');
    } else {
      this.logger.log(
        'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not configured — running with local seeded PostgreSQL-compatible store.'
      );
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  getClient(): SupabaseClient | null {
    return this.client;
  }
}
