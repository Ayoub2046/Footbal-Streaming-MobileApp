import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/roles.decorator';
import { SupabaseService } from './database/supabase.service';
import { SmsService } from './modules/sms/sms.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly smsService: SmsService
  ) {}

  @Public()
  @Get()
  check() {
    return {
      service: 'somstream-api',
      status: 'ok',
      databaseMode: this.supabase.isConfigured()
        ? 'supabase-postgresql-live'
        : 'unconfigured',
      jwksConfigured: Boolean(this.supabase.getJwksUrl()),
      smsGateway: this.smsService.getStatus(),
      schemaCapabilities: this.supabase.capabilities,
      timestamp: new Date().toISOString(),
    };
  }
}
