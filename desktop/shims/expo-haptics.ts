/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * expo-haptics -> no-op on Windows.
 * There is no haptic hardware on a desktop PC; the calls (button ticks, drag lift)
 * keep their signatures so no app code changes, and they resolve immediately.
 */
export const ImpactFeedbackStyle = {
  Light: 'light',
  Medium: 'medium',
  Heavy: 'heavy',
  Soft: 'soft',
  Rigid: 'rigid',
} as const;

export const NotificationFeedbackType = {
  Success: 'success',
  Warning: 'warning',
  Error: 'error',
} as const;

export async function impactAsync(): Promise<void> {}
export async function notificationAsync(): Promise<void> {}
export async function selectionAsync(): Promise<void> {}
export async function performAndroidHapticsAsync(): Promise<void> {}
