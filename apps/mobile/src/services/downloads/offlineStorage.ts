import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

/**
 * Real App-Private Offline Media Storage Engine (expo-file-system).
 *
 * Stores downloaded authorized movies inside the application's private sandbox
 * directory (FileSystem.documentDirectory + 'somstream_offline/') so files are
 * isolated from public gallery/media folders and playable offline without internet.
 *
 * Note: App-sandbox isolation protects against casual file copying; commercial
 * Widevine/FairPlay hardware DRM requires an external DRM license server.
 */

const OFFLINE_DIR = FileSystem.documentDirectory
  ? `${FileSystem.documentDirectory}somstream_offline/`
  : null;

const activeResumables = new Map<string, FileSystem.DownloadResumable>();

async function ensureOfflineDir(): Promise<string | null> {
  if (Platform.OS === 'web' || !OFFLINE_DIR) return null;
  const info = await FileSystem.getInfoAsync(OFFLINE_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(OFFLINE_DIR, { intermediates: true });
  }
  return OFFLINE_DIR;
}

export function buildLocalMediaPath(movieId: string): string {
  const safe = movieId.replace(/[^a-zA-Z0-9_-]/g, '_');
  if (!OFFLINE_DIR) return `somstream://web-offline-cache/${safe}.mp4`;
  return `${OFFLINE_DIR}${safe}.mp4`;
}

export async function startNativeOfflineDownload(params: {
  downloadId: string;
  movieId: string;
  mediaUrl: string;
  onProgress: (progress: number) => void;
  onComplete: (localUri: string, actualBytes: number) => void;
  onError: (message: string) => void;
}): Promise<boolean> {
  const dir = await ensureOfflineDir();
  if (!dir) {
    // Web platform does not have native local filesystem downloads
    return false;
  }

  const targetUri = buildLocalMediaPath(params.movieId);
  const resumable = FileSystem.createDownloadResumable(
    params.mediaUrl,
    targetUri,
    {},
    (progressData) => {
      if (progressData.totalBytesExpectedToWrite > 0) {
        const ratio = Math.min(
          1,
          progressData.totalBytesWritten / progressData.totalBytesExpectedToWrite
        );
        params.onProgress(ratio);
      }
    }
  );

  activeResumables.set(params.downloadId, resumable);

  resumable
    .downloadAsync()
    .then(async (result) => {
      activeResumables.delete(params.downloadId);
      if (result && result.uri) {
        const info = await FileSystem.getInfoAsync(result.uri);
        const bytes = info.exists && 'size' in info ? info.size : 0;
        params.onComplete(result.uri, bytes);
      }
    })
    .catch((err) => {
      activeResumables.delete(params.downloadId);
      params.onError(
        err instanceof Error ? err.message : 'Offline download interrupted.'
      );
    });

  return true;
}

export async function pauseNativeOfflineDownload(downloadId: string): Promise<void> {
  const task = activeResumables.get(downloadId);
  if (task) {
    try {
      await task.pauseAsync();
    } catch {
      // Ignore pause errors if already finished
    }
  }
}

export async function resumeNativeOfflineDownload(
  downloadId: string,
  onComplete: (localUri: string, actualBytes: number) => void,
  onError: (message: string) => void
): Promise<boolean> {
  const task = activeResumables.get(downloadId);
  if (!task) return false;
  task
    .resumeAsync()
    .then(async (result) => {
      activeResumables.delete(downloadId);
      if (result && result.uri) {
        const info = await FileSystem.getInfoAsync(result.uri);
        const bytes = info.exists && 'size' in info ? info.size : 0;
        onComplete(result.uri, bytes);
      }
    })
    .catch((err) => {
      activeResumables.delete(downloadId);
      onError(err instanceof Error ? err.message : 'Resume failed.');
    });
  return true;
}

export async function deleteLocalOfflineFile(localUri: string, downloadId?: string): Promise<void> {
  if (downloadId) {
    const task = activeResumables.get(downloadId);
    if (task) {
      try {
        await task.cancelAsync();
      } catch {
        // ignore
      }
      activeResumables.delete(downloadId);
    }
  }

  if (Platform.OS === 'web' || !localUri.startsWith('file://')) return;
  try {
    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists) {
      await FileSystem.deleteAsync(localUri, { idempotent: true });
    }
  } catch {
    // ignore cleanup error
  }
}

export async function verifyLocalOfflineFileExists(localUri: string): Promise<boolean> {
  if (Platform.OS === 'web' || !localUri.startsWith('file://')) return false;
  try {
    const info = await FileSystem.getInfoAsync(localUri);
    return Boolean(info.exists);
  } catch {
    return false;
  }
}

export async function getDeviceFreeStorageMb(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  try {
    const freeBytes = await FileSystem.getFreeDiskStorageAsync();
    return Math.round(freeBytes / (1024 * 1024));
  } catch {
    return null;
  }
}
