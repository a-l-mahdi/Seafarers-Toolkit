/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-file-system (legacy) -> real files in the Windows app-data folder.
 *
 * The app keeps thinking in Expo URIs (`documentDirectory` + relative path) and
 * keeps calling the same async functions. Here those URIs are `sf-file:///...`,
 * a private scheme the main process serves read-only to the renderer, so images
 * render inside the app exactly like a file:// URI did on Android.
 */

const boot = (typeof window !== 'undefined' && window.__SEAFARER_BOOT__) || null;
const paths = (typeof window !== 'undefined' && window.__SEAFARER_PATHS__) || null;

export const documentDirectory: string =
  paths?.documentDirectory ?? boot?.documentDirectory ?? 'sf-file:///documents/';
export const cacheDirectory: string = paths?.cacheDirectory ?? boot?.cacheDirectory ?? 'sf-file:///cache/';
export const bundleDirectory: string | null = null;

export const EncodingType = {
  UTF8: 'utf8',
  Base64: 'base64',
} as const;

export type EncodingTypeValue = (typeof EncodingType)[keyof typeof EncodingType];

export interface FileInfo {
  exists: boolean;
  isDirectory: boolean;
  size?: number;
  modificationTime?: number;
  uri: string;
}

const enc = (value: unknown): 'utf8' | 'base64' => (value === EncodingType.Base64 ? 'base64' : 'utf8');

export function getInfoAsync(uri: string): Promise<FileInfo> {
  return bridge().fs.getInfo(uri) as Promise<FileInfo>;
}

export async function makeDirectoryAsync(uri: string, options?: { intermediates?: boolean }): Promise<void> {
  await bridge().fs.makeDir(uri, options?.intermediates ?? false);
}

export async function copyAsync(options: { from: string; to: string }): Promise<void> {
  await bridge().fs.copy(options.from, options.to);
}

export async function moveAsync(options: { from: string; to: string }): Promise<void> {
  await bridge().fs.move(options.from, options.to);
}

export async function deleteAsync(uri: string, options?: { idempotent?: boolean }): Promise<void> {
  await bridge().fs.remove(uri, options?.idempotent ?? false);
}

export async function readAsStringAsync(
  uri: string,
  options?: { encoding?: EncodingTypeValue; position?: number; length?: number },
): Promise<string> {
  if (enc(options?.encoding) === 'base64') {
    return bridge().fs.readBase64(uri, options?.position, options?.length);
  }
  return bridge().fs.readText(uri);
}

export async function writeAsStringAsync(
  uri: string,
  data: string,
  options?: { encoding?: EncodingTypeValue },
): Promise<void> {
  if (enc(options?.encoding) === 'base64') {
    await bridge().fs.writeBase64(uri, data);
    return;
  }
  await bridge().fs.writeText(uri, data);
}

export function readDirectoryAsync(uri: string): Promise<string[]> {
  return bridge().fs.readDirectory(uri);
}

export async function createDownloadResumable(): Promise<never> {
  throw new Error('Downloads are not supported in the desktop app');
}

export async function downloadAsync(): Promise<never> {
  throw new Error('Downloads are not supported in the desktop app');
}

export async function getFreeDiskStorageAsync(): Promise<number> {
  return Number.MAX_SAFE_INTEGER;
}

export async function getTotalDiskCapacityAsync(): Promise<number> {
  return Number.MAX_SAFE_INTEGER;
}
