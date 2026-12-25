import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { Public, Roles } from '../auth/roles.decorator';
import {
  EvcWebhookDto,
  InitiateEvcPaymentDto,
  UpdateEvcMerchantSettingsDto,
} from './payments.dto';
import { PaymentsService } from './payments.service';

@Controller()
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Public()
  @Get('payments/evc/checkout-config')
  getCheckoutConfig() {
    return this.payments.getCheckoutConfig();
  }

  @Post('payments/evc/initiate')
  initiate(
    @Body() dto: InitiateEvcPaymentDto,
    @Req() req: RequestWithUser
  ) {
    return this.payments.initiateEvcPayment(req.user!, dto, req.ip);
  }

  @Get('payments/evc/status/:referenceId')
  getStatus(
    @Param('referenceId') referenceId: string,
    @Req() req: RequestWithUser
  ) {
    return this.payments.getPaymentStatusForUser(req.user!, referenceId);
  }

  @Get('users/me/payments')
  getMyPayments(@Req() req: RequestWithUser) {
    return this.payments.listUserPayments(req.user!);
  }

  @Public()
  @Post('payments/evc/webhook')
  handleWebhook(
    @Body() dto: EvcWebhookDto,
    @Headers('x-evc-signature') signature: string | undefined,
    @Req() req: RequestWithUser
  ) {
    const rawBody = req.rawBody ?? JSON.stringify(dto);
    return this.payments.handleEvcWebhook(dto, rawBody, signature, req.ip);
  }

  @Roles('super_admin', 'admin', 'support_agent')
  @Get('admin/payments')
  listAllPayments() {
    return this.payments.listAllPaymentsAdmin();
  }

  @Roles('super_admin', 'admin')
  @Post('admin/payments/:id/reconcile')
  reconcile(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.payments.reconcilePayment(req.user!, id, req.ip);
  }

  @Roles('super_admin', 'admin')
  @Get('admin/payment-settings')
  getSettings() {
    return this.payments.getMerchantSettings();
  }

  @Roles('super_admin')
  @Patch('admin/payment-settings')
  updateSettings(
    @Body() dto: UpdateEvcMerchantSettingsDto,
    @Req() req: RequestWithUser
  ) {
    return this.payments.updateMerchantSettings(req.user!, dto, req.ip);
  }
}
