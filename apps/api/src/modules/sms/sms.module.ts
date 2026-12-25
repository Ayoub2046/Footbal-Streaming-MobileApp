import { Module } from '@nestjs/common';
import { DevMockSmsProvider } from './dev-mock-sms.provider';
import { HormuudSmsProvider } from './hormuud-sms.provider';
import { SmsController } from './sms.controller';
import { SmsService } from './sms.service';

@Module({
  controllers: [SmsController],
  providers: [HormuudSmsProvider, DevMockSmsProvider, SmsService],
  exports: [SmsService, HormuudSmsProvider],
})
export class SmsModule {}
