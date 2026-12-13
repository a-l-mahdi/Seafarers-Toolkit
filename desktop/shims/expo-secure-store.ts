/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-secure-store -> DPAPI-encrypted file in the main process.
 * Values are scoped to the Windows user, like the Android Keystore was to the app.
 */

export async function getItemAsync(key: string): Promise<string | null> {
  return bridge().secure.get(key);
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  await bridge().secure.set(key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  await bridge().secure.remove(key);
}

export function getItem(key: string): string | null {
  // The desktop store is synchronous behind the bridge; this mirrors the value
  // already read for boot where possible.
  return (window as any).__SEAFARER_SECURE__?.[key] ?? null;
}

export function setItem(key: string, value: string): void {
  void setItemAsync(key, value);
}

export function deleteItem(key: string): void {
  void deleteItemAsync(key);
}

export async function isAvailableAsync(): Promise<boolean> {
  return true;
}

export const AFTER_FIRST_UNLOCK = 'AFTER_FIRST_UNLOCK';
export const WHEN_UNLOCKED = 'WHEN_UNLOCKED';
