import * as Updates from 'expo-updates';

export interface OtaCheckResult {
  status: 'updated' | 'up_to_date' | 'dev_mode' | 'unavailable' | 'error';
  message: string;
  updateId?: string | null;
}

export function getCurrentOtaInfo() {
  return {
    isEnabled: Updates.isEnabled,
    runtimeVersion: Updates.runtimeVersion ?? '1.0.0',
    updateId: Updates.updateId ?? null,
    isEmbeddedLaunch: Updates.isEmbeddedLaunch,
    createdAt: Updates.createdAt ? Updates.createdAt.toISOString() : null,
  };
}

/**
 * Checks the configured SomStream OTA endpoint for a newly pushed JS/UI update,
 * downloads it silently, and reloads the app without requiring a new APK install.
 */
export async function checkAndApplyOtaUpdate(options?: {
  reloadImmediately?: boolean;
}): Promise<OtaCheckResult> {
  if (__DEV__) {
    return {
      status: 'dev_mode',
      message: 'Over-the-air updates run in installed release APK builds.',
    };
  }

  if (!Updates.isEnabled) {
    return {
      status: 'unavailable',
      message: 'Over-the-air updates are not enabled in this build.',
    };
  }

  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return {
        status: 'up_to_date',
        message: 'SomStream is already on the latest over-the-air version.',
        updateId: Updates.updateId ?? null,
      };
    }

    const fetched = await Updates.fetchUpdateAsync();
    if (fetched.isNew) {
      if (options?.reloadImmediately !== false) {
        await Updates.reloadAsync();
      }
      return {
        status: 'updated',
        message: 'New update downloaded! Restarting SomStream to apply it now...',
        updateId: fetched.manifest?.id ?? null,
      };
    }

    return {
      status: 'up_to_date',
      message: 'SomStream is already up to date.',
      updateId: Updates.updateId ?? null,
    };
  } catch (err) {
    return {
      status: 'error',
      message:
        err instanceof Error
          ? `Could not check for updates: ${err.message}`
          : 'Could not reach update server.',
    };
  }
}
