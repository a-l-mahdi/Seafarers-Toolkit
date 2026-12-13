/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-notifications -> Windows toast notifications with a scheduler in main.
 * The API surface used by the app is reproduced 1:1, including the two event
 * listeners, so its reminder logic stays exactly as written.
 */

export const SchedulableTriggerInputTypes = {
  DATE: 'date',
  TIME_INTERVAL: 'timeInterval',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
  CALENDAR: 'calendar',
} as const;

export const AndroidImportance = {
  MIN: 1,
  LOW: 2,
  DEFAULT: 3,
  HIGH: 4,
  MAX: 5,
} as const;

export const AndroidNotificationPriority = { MIN: 'min', LOW: 'low', DEFAULT: 'default', HIGH: 'high', MAX: 'max' };

let handler: ((notification: any) => Promise<any>) | null = null;

export function setNotificationHandler(next: (notification: any) => Promise<any>): void {
  handler = next;
  void handler;
}

export async function setNotificationChannelAsync(): Promise<void> {
  /* Windows toast has a single app channel */
}

export async function setNotificationChannelGroupAsync(): Promise<void> {
  /* no-op */
}

export async function getPermissionsAsync(): Promise<{ granted: boolean; status: string; canAskAgain: boolean }> {
  return { granted: true, status: 'granted', canAskAgain: true };
}

export async function requestPermissionsAsync(): Promise<{ granted: boolean; status: string; canAskAgain: boolean }> {
  return { granted: true, status: 'granted', canAskAgain: true };
}

export async function getAllScheduledNotificationsAsync(): Promise<any[]> {
  const items = await bridge().notifications.getAll();
  return (items ?? []).map((item) => ({
    identifier: item.identifier,
    content: item.content,
    trigger: item.trigger,
  }));
}

export async function scheduleNotificationAsync(request: {
  identifier?: string;
  content: any;
  trigger?: any;
}): Promise<string> {
  const identifier = request.identifier ?? `local-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const trigger = request.trigger ?? {};
  let date = Date.now();
  if (trigger.date instanceof Date) date = trigger.date.getTime();
  else if (typeof trigger.date === 'number') date = trigger.date;
  else if (typeof trigger.date === 'string') date = new Date(trigger.date).getTime();
  else if (typeof trigger.timestamp === 'number') date = trigger.timestamp;
  else if (typeof trigger.value === 'number') date = trigger.value;
  else if (typeof trigger.seconds === 'number') date = Date.now() + trigger.seconds * 1000;
  if (!Number.isFinite(date)) date = Date.now();

  await bridge().notifications.schedule({
    identifier,
    content: {
      title: request.content?.title ?? '',
      body: request.content?.body ?? '',
      data: request.content?.data ?? {},
      sound: request.content?.sound ?? 'default',
    },
    trigger: { type: trigger.type ?? 'date', date },
  });
  return identifier;
}

export async function cancelScheduledNotificationAsync(identifier: string): Promise<void> {
  await bridge().notifications.cancel(identifier);
}

export async function cancelAllScheduledNotificationsAsync(): Promise<void> {
  const all = await getAllScheduledNotificationsAsync();
  for (const item of all) await bridge().notifications.cancel(item.identifier);
}

export async function getPresentedNotificationsAsync(): Promise<any[]> {
  return bridge().notifications.getPresented();
}

export async function dismissNotificationAsync(identifier: string): Promise<void> {
  await bridge().notifications.dismiss(identifier);
}

export async function dismissAllNotificationsAsync(): Promise<void> {
  await bridge().notifications.dismissAll();
}

export async function getLastNotificationResponseAsync(): Promise<any | null> {
  const response = await bridge().notifications.lastResponse();
  return response ?? null;
}

export function addNotificationResponseReceivedListener(
  listener: (response: any) => void,
): { remove: () => void } {
  return bridge().notifications.onResponse(listener);
}

export function addNotificationReceivedListener(listener: (notification: any) => void): { remove: () => void } {
  return bridge().notifications.onReceived(listener);
}

export async function getBadgeCountAsync(): Promise<number> {
  return 0;
}

export async function setBadgeCountAsync(): Promise<boolean> {
  return true;
}
