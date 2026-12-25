import { Controller, Get, Query } from '@nestjs/common';
import { Roles } from '../../auth/roles.decorator';
import { SmsService } from './sms.service';

@Controller('admin/sms')
export class SmsController {
  constructor(private readonly smsService: SmsService) {}

  @Roles('super_admin', 'admin', 'support_agent', 'support')
  @Get('status')
  getStatus() {
    return this.smsService.getStatus();
  }

  @Roles('super_admin', 'admin', 'support_agent', 'support')
  @Get('logs')
  async getLogs(@Query('limit') limit = '50') {
    const items = await this.smsService.listDeliveryLogs(Number(limit) || 50);
    return {
      total: items.length,
      gateway: this.smsService.getStatus(),
      items,
    };
  }
}
