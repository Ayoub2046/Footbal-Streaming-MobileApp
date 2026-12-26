import { Body, Controller, Post, Req } from '@nestjs/common';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  ResendPhoneOtpDto,
  ResetPasswordDto,
  VerifyPhoneOtpDto,
} from './auth.dto';
import { AuthService } from './auth.service';
import { RequestWithUser } from './jwt-auth.guard';
import { Public } from './roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto, @Req() req: RequestWithUser) {
    return this.authService.register(dto, req.ip);
  }

  @Public()
  @Post('verify-phone-otp')
  verifyPhoneOtp(@Body() dto: VerifyPhoneOtpDto, @Req() req: RequestWithUser) {
    return this.authService.verifyPhoneOtp(dto, req.ip);
  }

  @Public()
  @Post('resend-phone-otp')
  resendPhoneOtp(@Body() dto: ResendPhoneOtpDto, @Req() req: RequestWithUser) {
    return this.authService.resendPhoneOtp(dto, req.ip);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto, @Req() req: RequestWithUser) {
    return this.authService.login(dto, req.ip);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto, @Req() req: RequestWithUser) {
    return this.authService.refresh(dto, req.ip);
  }

  @Post('logout')
  logout(@Req() req: RequestWithUser) {
    return this.authService.logout(req.user!, req.ip);
  }

  @Public()
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: RequestWithUser) {
    return this.authService.forgotPassword(dto, req.ip);
  }

  @Public()
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: RequestWithUser) {
    return this.authService.resetPassword(dto, req.ip);
  }

  @Post('change-password')
  changePassword(@Body() dto: ChangePasswordDto, @Req() req: RequestWithUser) {
    return this.authService.changePassword(req.user!, dto, req.ip);
  }
}
