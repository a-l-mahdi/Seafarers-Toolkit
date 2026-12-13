/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * react-native-image-crop-picker -> interactive crop window.
 *
 * Returns the same `{ path }` shape. `path` is a plain Windows path, exactly like
 * the Android library, because the caller (image-capture.ts) prefixes it itself.
 */
export async function openCropper(options: {
  path: string;
  width?: number;
  height?: number;
  mediaType?: string;
  freeStyleCropEnabled?: boolean;
  compressImageQuality?: number;
}): Promise<{ path: string; mime?: string; width?: number; height?: number } | null> {
  const aspect =
    options?.width && options?.height ? { width: Number(options.width), height: Number(options.height) } : null;
  const result = await bridge().media.crop(options.path, aspect);
  if (!result || result.canceled || !result.path) return null;
  return { path: result.path, mime: 'image/png' };
}

export async function openPicker(_options?: any): Promise<any[]> {
  const picked = await bridge().fs.pickFiles({
    multiple: true,
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
  });
  return (picked ?? []).map((file) => ({ path: file.uri, mime: file.mimeType, size: file.size }));
}

export async function openCamera(_options?: any): Promise<any> {
  const result = await bridge().media.camera();
  if (!result || result.canceled || !result.path) throw new Error('E_PICKER_CANCELLED');
  return { path: result.path, mime: 'image/png' };
}

export async function cleanup(): Promise<void> {
  /* nothing cached by the desktop implementation */
}

export default { openCropper, openPicker, openCamera, cleanup };
