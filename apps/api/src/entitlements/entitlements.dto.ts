import { IsIn, IsOptional, IsString } from 'class-validator';

export class AuthorizePlaybackDto {
  @IsIn(['movie', 'episode', 'channel'])
  contentType: 'movie' | 'episode' | 'channel';

  @IsString()
  contentId: string;

  @IsOptional()
  @IsString()
  preferredQuality?: string;

  @IsOptional()
  @IsString()
  territoryCode?: string;

  @IsOptional()
  @IsString()
  deviceFingerprint?: string;

  @IsOptional()
  @IsIn(['android', 'ios', 'web'])
  platform?: 'android' | 'ios' | 'web';
}

export class AuthorizeDownloadDto {
  @IsString()
  contentType: string;

  @IsString()
  contentId: string;

  @IsOptional()
  @IsString()
  territoryCode?: string;

  @IsOptional()
  @IsString()
  deviceFingerprint?: string;

  @IsOptional()
  @IsIn(['android', 'ios', 'web'])
  platform?: 'android' | 'ios' | 'web';
}
