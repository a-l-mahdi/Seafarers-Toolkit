/**
 * Shared typing for the preload bridge available as `window.seafarer`.
 * Runtime implementation lives in electron-app/preload/index.js.
 */

export interface DesktopBoot {
  rtl: boolean;
  locale: string;
  theme: string;
  calendar: string;
  documentDirectory: string;
  cacheDirectory: string;
  platform: string;
  version: string;
  userData: string;
}

export interface DesktopFileInfo {
  exists: boolean;
  isDirectory: boolean;
  size?: number;
  modificationTime?: number;
  uri: string;
}

export interface DesktopPickedFile {
  uri: string;
  name: string;
  mimeType: string | null;
  size: number | null;
}

export interface DesktopCropResult {
  canceled: boolean;
  path?: string;
  uri?: string;
}

export interface DesktopNotificationContent {
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
  sound?: string | boolean;
}

export interface DesktopNotificationRequest {
  identifier: string;
  content: DesktopNotificationContent;
  trigger?: { type?: string; date?: number | string; value?: number; timestamp?: number } | null;
}

export interface DesktopNotification {
  date: string;
  request: {
    identifier: string;
    content: DesktopNotificationContent & { data: Record<string, unknown> };
    trigger: { type: string; date: string };
  };
}

export interface DesktopNotificationResponse {
  actionIdentifier: string;
  notification: DesktopNotification;
}

export interface DesktopLog {
  (level: 'log' | 'warn' | 'error', args: unknown[]): void;
}

export interface SeafarerBridge {
  boot: DesktopBoot;
  isDesktop: true;
  db: {
    open(name?: string): Promise<unknown>;
    exec(sql: string): Promise<unknown>;
    all(sql: string, params?: unknown[]): Promise<Record<string, unknown>[]>;
    first(sql: string, params?: unknown[]): Promise<Record<string, unknown> | null>;
    run(sql: string, params?: unknown[]): Promise<{ changes: number; lastInsertRowid: number }>;
    begin(): Promise<unknown>;
    commit(): Promise<unknown>;
    rollback(): Promise<unknown>;
    flush(): Promise<unknown>;
  };
  fs: {
    getInfo(uri: string): Promise<DesktopFileInfo>;
    makeDir(uri: string, intermediates?: boolean): Promise<unknown>;
    copy(from: string, to: string): Promise<unknown>;
    move(from: string, to: string): Promise<unknown>;
    remove(uri: string, idempotent?: boolean): Promise<unknown>;
    readBase64(uri: string, position?: number, length?: number): Promise<string>;
    readText(uri: string): Promise<string>;
    writeBase64(uri: string, data: string): Promise<unknown>;
    writeText(uri: string, data: string): Promise<unknown>;
    readDirectory(uri: string): Promise<string[]>;
    pickFiles(options?: {
      filters?: { name: string; extensions: string[] }[];
      multiple?: boolean;
      title?: string;
    }): Promise<DesktopPickedFile[] | null>;
    pickDirectory(): Promise<{ uri: string; name: string } | null>;
    saveAs(options: { from: string; suggestedName?: string; mime?: string }): Promise<{ saved: boolean; path?: string }>;
    saveToDownloads(options: { from: string; suggestedName?: string }): Promise<{ saved: boolean; path?: string; name?: string }>;
    openExternal(url: string): Promise<unknown>;
    openPath(uri: string): Promise<unknown>;
    previewPath(uri: string, name?: string): Promise<unknown>;
    revealPath(uri: string): Promise<unknown>;
  };
  secure: {
    get(key: string): Promise<string | null>;
    set(key: string, value: string): Promise<unknown>;
    remove(key: string): Promise<unknown>;
  };
  notifications: {
    schedule(request: DesktopNotificationRequest): Promise<string>;
    cancel(identifier: string): Promise<unknown>;
    getAll(): Promise<DesktopNotificationRequest[]>;
    getPresented(): Promise<DesktopNotification[]>;
    dismiss(identifier: string): Promise<unknown>;
    dismissAll(): Promise<unknown>;
    lastResponse(): Promise<DesktopNotificationResponse | null>;
    test(payload: { title?: string; body?: string; data?: Record<string, unknown> }): Promise<unknown>;
    onResponse(callback: (response: DesktopNotificationResponse) => void): { remove(): void };
    onReceived(callback: (notification: DesktopNotification) => void): { remove(): void };
  };
  media: {
    crop(uri: string, aspect?: { width: number; height: number } | null): Promise<DesktopCropResult>;
    camera(): Promise<DesktopCropResult>;
  };
  print: {
    pdf(html: string): Promise<{ uri: string; path: string }>;
  };
  windowControls: {
    minimize(): Promise<unknown>;
    toggleMaximize(): Promise<unknown>;
    close(): Promise<unknown>;
    getState(): Promise<{ maximized: boolean; fullScreen: boolean; focused: boolean }>;
    onState(
      callback: (state: { maximized: boolean; fullScreen: boolean; focused: boolean }) => void,
    ): { remove(): void };
  };
  app: {
    reload(): Promise<unknown>;
    restart(): Promise<unknown>;
    clearData(): Promise<unknown>;
    info(): Promise<{ version: string; platform: string; electron: string; userData: string }>;
    openUserData(): Promise<unknown>;
    confirm(payload: {
      title?: string;
      message?: string;
      detail?: string;
      buttons?: string[];
      type?: 'question' | 'danger';
    }): Promise<{ response: number }>;
    log(level: 'log' | 'warn' | 'error', args: unknown[]): void;
  };
}

declare global {
  interface Window {
    seafarer: SeafarerBridge;
    __SEAFARER_BOOT__: DesktopBoot;
    __SEAFARER_PATHS__?: { documentDirectory: string; cacheDirectory: string };
  }
}

export function bridge(): SeafarerBridge {
  if (typeof window === 'undefined' || !window.seafarer) {
    throw new Error('Electron bridge unavailable');
  }
  return window.seafarer;
}

export function hasBridge(): boolean {
  return typeof window !== 'undefined' && !!window.seafarer;
}
