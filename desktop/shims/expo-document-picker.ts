/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-document-picker -> the native Windows file dialog.
 * Returns the same shape the app expects (canceled + assets[]), with a real path.
 */
export async function getDocumentAsync(options?: {
  type?: string | string[];
  copyToCacheDirectory?: boolean;
  multiple?: boolean;
}): Promise<{ canceled: boolean; assets: any[] }> {
  const picked = await bridge().fs.pickFiles({
    multiple: !!options?.multiple,
    filters: undefined,
  });
  if (!picked || picked.length === 0) return { canceled: true, assets: [] };
  return {
    canceled: false,
    assets: picked.map((file) => ({
      uri: file.uri,
      name: file.name,
      mimeType: file.mimeType ?? 'application/octet-stream',
      size: file.size ?? 0,
      lastModified: Date.now(),
    })),
  };
}

export default { getDocumentAsync };
