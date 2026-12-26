import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { AccessTier } from '../common/types';

export class CreateChannelDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  shortCode?: string;

  @IsIn(['Sports', 'News', 'Entertainment', 'Kids', 'Documentary'])
  category: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';

  @IsString()
  country: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsString()
  streamUrl?: string;

  @IsIn(['FREE', 'PREMIUM'])
  accessTier: AccessTier;

  @IsOptional()
  @IsIn(['TEST_CHANNEL', 'LICENSED_CHANNEL'])
  licenseType?: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';

  @IsOptional()
  @IsString()
  playlistId?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsString()
  brandColor?: string;
}

export class ImportChannelItemDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  shortCode?: string;

  @IsIn(['Sports', 'News', 'Entertainment', 'Kids', 'Documentary'])
  category: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';

  @IsString()
  country: string;

  @IsIn(['FREE', 'PREMIUM'])
  accessTier: AccessTier;

  @IsOptional()
  @IsString()
  upstreamChannelKey?: string;

  @IsOptional()
  @IsString()
  streamUrl?: string;
}

export class ImportChannelsDto {
  @IsString()
  providerId: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ImportChannelItemDto)
  channels: ImportChannelItemDto[];
}

export class UpdateChannelDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsIn(['Sports', 'News', 'Entertainment', 'Kids', 'Documentary'])
  category?: 'Sports' | 'News' | 'Entertainment' | 'Kids' | 'Documentary';

  @IsOptional()
  @IsString()
  country?: string;

  @IsOptional()
  @IsString()
  language?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;

  @IsOptional()
  @IsString()
  streamUrl?: string;

  @IsOptional()
  @IsIn(['FREE', 'PREMIUM'])
  accessTier?: AccessTier;

  @IsOptional()
  @IsIn(['TEST_CHANNEL', 'LICENSED_CHANNEL'])
  licenseType?: 'TEST_CHANNEL' | 'LICENSED_CHANNEL';

  @IsOptional()
  @IsString()
  playlistId?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableTerritories?: string[];

  @IsOptional()
  @IsString()
  brandColor?: string;
}

export class CreateProviderDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsString()
  vendorType: string;

  @IsString()
  endpointHost: string;

  @IsString()
  @MinLength(6)
  apiSecret: string;

  @IsOptional()
  @IsBoolean()
  supportsEpg?: boolean;

  @IsOptional()
  @IsBoolean()
  supportsAbr?: boolean;
}
