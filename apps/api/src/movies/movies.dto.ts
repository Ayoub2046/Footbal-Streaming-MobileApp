import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { AccessTier } from '../common/types';

export class RequestMovieUploadDto {
  @IsString()
  @MinLength(3)
  fileName: string;

  @IsInt()
  @Min(1)
  @Max(10240)
  fileSizeMb: number;

  @IsString()
  contentType: string;

  @IsOptional()
  @IsString()
  fileHeaderHex?: string;

  @IsOptional()
  @IsString()
  movieId?: string;
}

export class CreateMovieDto {
  @IsString()
  @MinLength(2)
  title: string;

  @IsString()
  @MinLength(5)
  description: string;

  @IsString()
  genre: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  genres?: string[];

  @IsInt()
  @Min(1950)
  @Max(2035)
  releaseYear: number;

  @IsInt()
  @Min(1)
  @Max(600)
  durationMinutes: number;

  @IsString()
  language: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  subtitles?: string[];

  @IsOptional()
  @IsString()
  posterUrl?: string;

  @IsOptional()
  @IsString()
  backdropUrl?: string;

  @IsOptional()
  @IsString()
  trailerUrl?: string;

  @IsOptional()
  @IsString()
  streamUrl?: string;

  @IsOptional()
  @IsString()
  mediaAssetId?: string;

  @IsIn(['FREE', 'PREMIUM'])
  accessTier: AccessTier;

  @IsOptional()
  @IsBoolean()
  freeOnlineAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  freeOfflineDownloadAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  premiumOnlineAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  premiumOfflineDownloadAllowed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  downloadExpirationDays?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableTerritories?: string[];

  @IsOptional()
  @IsString()
  availableFrom?: string;

  @IsOptional()
  @IsString()
  availableUntil?: string;

  @IsOptional()
  @IsBoolean()
  drmProtected?: boolean;

  @IsOptional()
  @IsBoolean()
  published?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  fileSizeMb?: number;
}

export class UpdateMovieDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  posterUrl?: string;

  @IsOptional()
  @IsString()
  backdropUrl?: string;

  @IsOptional()
  @IsString()
  trailerUrl?: string;

  @IsOptional()
  @IsString()
  streamUrl?: string;

  @IsOptional()
  @IsIn(['FREE', 'PREMIUM'])
  accessTier?: AccessTier;

  @IsOptional()
  @IsBoolean()
  freeOnlineAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  freeOfflineDownloadAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  premiumOnlineAllowed?: boolean;

  @IsOptional()
  @IsBoolean()
  premiumOfflineDownloadAllowed?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  downloadExpirationDays?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  availableTerritories?: string[];

  @IsOptional()
  @IsString()
  availableFrom?: string;

  @IsOptional()
  @IsString()
  availableUntil?: string;

  @IsOptional()
  @IsBoolean()
  drmProtected?: boolean;

  @IsOptional()
  @IsBoolean()
  published?: boolean;
}

export class UpdateMediaAssetStatusDto {
  @IsOptional()
  @IsIn(['queued', 'uploading', 'uploaded', 'failed'])
  uploadStatus?: 'queued' | 'uploading' | 'uploaded' | 'failed';

  @IsOptional()
  @IsIn(['pending', 'encoding', 'completed', 'failed'])
  encodingStatus?: 'pending' | 'encoding' | 'completed' | 'failed';

  @IsOptional()
  @IsIn(['pending', 'processing', 'generated', 'failed'])
  thumbnailStatus?: 'pending' | 'processing' | 'generated' | 'failed';

  @IsOptional()
  @IsBoolean()
  playbackReady?: boolean;

  @IsOptional()
  @IsString()
  errorMessage?: string;
}
