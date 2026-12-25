/**
 * SomStream Background Video Upload & Processing Pipeline (Phase 2 -> Phase 3 Ready)
 *
 * Architecture rule:
 * Large movie files NEVER pass through standard NestJS JSON API request bodies.
 * 1. Client requests a pre-signed direct upload session from POST /api/admin/movies/upload
 * 2. Video binary uploads directly in chunks to authorized Object Storage / Cloudflare Stream / S3
 * 3. Storage webhook triggers background transcoding worker (1080p/720p/480p HLS ABR + DRM packaging)
 * 4. Worker generates poster/sprite thumbnails and marks playback_ready = true
 */

export const ADMIN_API_ENDPOINTS = {
  createMovie: '/api/admin/movies',
  requestMovieUploadSession: '/api/admin/movies/upload',
  updateMovie: (id: string) => `/api/admin/movies/${id}`,
  importChannels: '/api/admin/channels/import',
  updateChannel: (id: string) => `/api/admin/channels/${id}`,
} as const;

export interface PresignedUploadSessionStub {
  uploadSessionId: string;
  storageKey: string;
  presignedPutUrl: string;
  chunkSizeMb: number;
  maxAllowedGb: number;
}

export function allocateMockPresignedSession(fileName: string): PresignedUploadSessionStub {
  const safeName = fileName.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  const id = `upl_${Date.now()}`;
  return {
    uploadSessionId: id,
    storageKey: `raw-uploads/${id}/${safeName}`,
    presignedPutUrl: `https://storage-vault.somstream.example/upload/${id}`,
    chunkSizeMb: 16,
    maxAllowedGb: 10,
  };
}

export function validateVideoFile(file: { name: string; size: number }): {
  valid: boolean;
  error?: string;
} {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const allowed = ['mp4', 'mov', 'mkv', 'm3u8', 'webm'];
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported video container ".${ext}". Allowed formats: MP4, MOV, MKV, WEBM.`,
    };
  }
  const sizeGb = file.size / (1024 * 1024 * 1024);
  if (sizeGb > 10) {
    return {
      valid: false,
      error: 'File exceeds the 10 GB maximum single-asset upload policy.',
    };
  }
  return { valid: true };
}

export function formatMb(mb: number): string {
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(2)} GB`;
  }
  return `${Math.round(mb)} MB`;
}
