import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

/** The desktop renderer's native bridge (absent on Android/iOS). */
type DesktopBridge = {
  fs?: { previewPath?: (uri: string, name?: string) => Promise<unknown>; openPath?: (uri: string) => Promise<unknown> };
};

function desktopBridge(): DesktopBridge | null {
  const scope = globalThis as unknown as { seafarer?: DesktopBridge };
  return scope.seafarer ?? null;
}

export function isPdfFile(name: string | null | undefined): boolean {
  return !!name && name.toLowerCase().endsWith('.pdf');
}

export function isImageFile(name: string | null | undefined): boolean {
  return !!name && /\.(jpe?g|png|webp|heic|gif)$/i.test(name);
}

/**
 * Opens an attached file.
 *
 * Windows: an in-app preview window (Chromium's PDF viewer) when the bridge is
 * available, otherwise the system default app.
 * Android: the system PDF viewer through a content:// URI (which grants the
 * reading app access), falling back to the share sheet if no viewer exists.
 */
export async function openAttachedFile(uri: string, name: string, mime: string): Promise<void> {
  if (Platform.OS === 'web') {
    const bridge = desktopBridge();
    try {
      if (bridge?.fs?.previewPath) {
        await bridge.fs.previewPath(uri, name);
        return;
      }
      if (bridge?.fs?.openPath) {
        await bridge.fs.openPath(uri);
        return;
      }
    } catch {
      /* fall through to a browser tab */
    }
    if (typeof window !== 'undefined') window.open(uri, '_blank');
    return;
  }

  const info = await FileSystem.getInfoAsync(uri);
  if (!info.exists) throw new Error('FILE_MISSING');
  const contentUri = await FileSystem.getContentUriAsync(uri);
  try {
    // Loaded lazily so the web bundle never includes a native-only module.
    const IntentLauncher = require('expo-intent-launcher') as typeof import('expo-intent-launcher');
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
      type: mime,
    });
  } catch {
    await Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name });
  }
}
