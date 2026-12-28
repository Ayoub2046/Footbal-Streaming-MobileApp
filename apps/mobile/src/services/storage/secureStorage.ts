import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'somstream_auth_token';
const REFRESH_TOKEN_KEY = 'somstream_refresh_token';
const FALLBACK_TOKEN_KEY = 'somstream:fallback_auth_token';
const FALLBACK_REFRESH_TOKEN_KEY = 'somstream:fallback_refresh_token';

/**
 * Secure token and preference storage abstraction.
 * Uses Keychain (iOS) / Android Keystore (Android) via expo-secure-store,
 * with a resilient AsyncStorage fallback if a device's Android Keystore rejects
 * large JWT payloads (>2048 bytes) or throws an OEM keystore error, so users
 * stay signed in across app restarts until they explicitly log out.
 */
export async function saveSecureToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(TOKEN_KEY, token);
    return;
  }
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    // Clean up any older fallback entry once SecureStore succeeds
    await AsyncStorage.removeItem(FALLBACK_TOKEN_KEY).catch(() => {});
  } catch {
    await AsyncStorage.setItem(FALLBACK_TOKEN_KEY, token);
  }
}

export async function getSecureToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(TOKEN_KEY);
  }
  try {
    const secureVal = await SecureStore.getItemAsync(TOKEN_KEY);
    if (secureVal) return secureVal;
  } catch {
    // Fall through to AsyncStorage fallback
  }
  try {
    return await AsyncStorage.getItem(FALLBACK_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function deleteSecureToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(TOKEN_KEY);
    return;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {}),
    AsyncStorage.removeItem(FALLBACK_TOKEN_KEY).catch(() => {}),
  ]);
}

export async function saveRefreshToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(REFRESH_TOKEN_KEY, token);
    return;
  }
  try {
    await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
    await AsyncStorage.removeItem(FALLBACK_REFRESH_TOKEN_KEY).catch(() => {});
  } catch {
    await AsyncStorage.setItem(FALLBACK_REFRESH_TOKEN_KEY, token);
  }
}

export async function getRefreshToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(REFRESH_TOKEN_KEY);
  }
  try {
    const secureVal = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (secureVal) return secureVal;
  } catch {
    // Fall through to AsyncStorage fallback
  }
  try {
    return await AsyncStorage.getItem(FALLBACK_REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export async function deleteRefreshToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(REFRESH_TOKEN_KEY);
    return;
  }
  await Promise.all([
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY).catch(() => {}),
    AsyncStorage.removeItem(FALLBACK_REFRESH_TOKEN_KEY).catch(() => {}),
  ]);
}

export async function saveAppPreference<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(`somstream:${key}`, JSON.stringify(value));
}

export async function loadAppPreference<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(`somstream:${key}`);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function removeAppPreference(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(`somstream:${key}`);
  } catch {
    // Ignore storage removal errors
  }
}
