/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';
import { cacheDirectory } from './expo-file-system';

/**
 * expo-sharing -> Windows "Save as" dialog.
 *
 * Android's share sheet lets the user hand a file to another app; on Windows the
 * equivalent, least-surprising action is a native Save dialog (and the file can
 * then be opened/shared by the user). The app's caller is unchanged.
 */
export async function isAvailableAsync(): Promise<boolean> {
  return true;
}

function baseName(uri: string): string {
  const clean = String(uri ?? '').split('?')[0];
  const parts = clean.split(/[\\/]/);
  return parts[parts.length - 1] || 'file';
}

export async function shareAsync(
  uri: string,
  options?: { mimeType?: string; dialogTitle?: string; UTI?: string },
): Promise<void> {
  const suggested = options?.dialogTitle?.includes('.') ? options.dialogTitle : baseName(uri);
  await bridge().fs.saveAs({ from: uri, suggestedName: suggested, mime: options?.mimeType });
}

export { cacheDirectory };
