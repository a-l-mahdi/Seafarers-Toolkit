/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-updates -> a renderer restart.
 *
 * The app calls reloadAsync only to apply an RTL/LTR direction change after the
 * user switches language. A plain reload would make the current screen the first
 * history entry (its back button would then have nowhere to go), so we remember
 * the screen and let the bootstrap restore it on top of a fresh home entry.
 */

const RETURN_KEY = 'seafarer:reload-return';

export async function reloadAsync(): Promise<void> {
  try {
    const path = `${window.location.pathname}${window.location.search}`;
    if (path && path !== '/') window.sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    /* sessionStorage unavailable: the app will simply restart at home */
  }
  await bridge().app.reload();
}

export async function checkForUpdateAsync(): Promise<{ isAvailable: boolean; manifest: null }> {
  return { isAvailable: false, manifest: null };
}

export async function fetchUpdateAsync(): Promise<{ isNew: boolean }> {
  return { isNew: false };
}

export async function getUpdateMetadataAsync(): Promise<null> {
  return null;
}

export const updateId = null;
export const isEmbeddedLaunch = true;
export const runtimeVersion = '6.8.5';
