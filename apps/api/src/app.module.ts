import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuditService } from './audit/audit.service';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { JwtAuthGuard } from './auth/jwt-auth.guard';
import { RolesGuard } from './auth/roles.guard';
import { ChannelsController } from './channels/channels.controller';
import { SupabaseRepositoryService } from './database/supabase-repository.service';
import { SupabaseService } from './database/supabase.service';
import { EntitlementsController } from './entitlements/entitlements.controller';
import { EntitlementsService } from './entitlements/entitlements.service';
import { HealthController } from './health.controller';
import { IptvController } from './iptv/iptv.controller';
import { IptvParserService } from './iptv/iptv-parser.service';
import { MediaController } from './media/media.controller';
import { DevMockSmsProvider } from './modules/sms/dev-mock-sms.provider';
import { HormuudSmsProvider } from './modules/sms/hormuud-sms.provider';
import { SmsController } from './modules/sms/sms.controller';
import { SmsService } from './modules/sms/sms.service';
import { MoviesController } from './movies/movies.controller';
import { EvcProviderAdapter } from './payments/evc-provider.adapter';
import { PaymentsController } from './payments/payments.controller';
import { PaymentsService } from './payments/payments.service';
import { SeriesController } from './series/series.controller';
import { SportsController } from './sports/sports.controller';
import { UsersController } from './users/users.controller';

@Module({
  controllers: [
    HealthController,
    AuthController,
    MediaController,
    ChannelsController,
    IptvController,
    MoviesController,
    SeriesController,
    SportsController,
    UsersController,
    EntitlementsController,
    PaymentsController,
    SmsController,
  ],
  providers: [
    SupabaseService,
    SupabaseRepositoryService,
    AuditService,
    HormuudSmsProvider,
    DevMockSmsProvider,
    SmsService,
    AuthService,
    EntitlementsService,
    EvcProviderAdapter,
    PaymentsService,
    IptvParserService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
  ],
})
export class AppModule {}
