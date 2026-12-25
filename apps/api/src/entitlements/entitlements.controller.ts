import { Body, Controller, Post, Req } from '@nestjs/common';
import { RequestWithUser } from '../auth/jwt-auth.guard';
import { AuthorizeDownloadDto, AuthorizePlaybackDto } from './entitlements.dto';
import { EntitlementsService } from './entitlements.service';

@Controller()
export class EntitlementsController {
  constructor(private readonly entitlements: EntitlementsService) {}

  @Post('playback/authorize')
  authorizePlayback(
    @Body() dto: AuthorizePlaybackDto,
    @Req() req: RequestWithUser
  ) {
    return this.entitlements.authorizePlayback(req.user!, dto, req.ip);
  }

  @Post('downloads/authorize')
  authorizeDownload(
    @Body() dto: AuthorizeDownloadDto,
    @Req() req: RequestWithUser
  ) {
    return this.entitlements.authorizeDownload(req.user!, dto, req.ip);
  }
}
