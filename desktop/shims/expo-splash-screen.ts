/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * expo-splash-screen -> no-op.
 * The desktop window shows its native background colour until the first paint, and
 * the app's own loading gate (`if (!hydrated || !dbReady) return null`) already
 * prevents a half-initialised UI from appearing. Hiding is therefore free.
 */
export async function preventAutoHideAsync(): Promise<boolean> {
  return true;
}

export async function hideAsync(): Promise<boolean> {
  return true;
}

export function hide(): void {}

export function preventAutoHide(): void {}

export async function setOptions(): Promise<void> {}
