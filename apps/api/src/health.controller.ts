import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/roles.decorator';
import { SupabaseService } from './database/supabase.service';

@Controller('health')
export class HealthController {
  constructor(private readonly supabase: SupabaseService) {}

  @Public()
  @Get()
  check() {
    return {
      service: 'somstream-api',
      status: 'ok',
      databaseMode: this.supabase.isConfigured()
        ? 'supabase-postgresql'
        : 'local-seeded-store',
      timestamp: new Date().toISOString(),
    };
  }
}
