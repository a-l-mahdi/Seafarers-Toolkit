/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-image-picker -> Windows file dialog (gallery) and webcam window (camera).
 * Permission requests are always granted: Windows has no per-app media library
 * permission and the camera prompt is handled by the capture window itself.
 */

const IMAGE_FILTERS = [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif'] }];

export async function requestMediaLibraryPermissionsAsync(): Promise<{ granted: boolean; status: string }> {
  return { granted: true, status: 'granted' };
}

export async function getMediaLibraryPermissionsAsync(): Promise<{ granted: boolean; status: string }> {
  return { granted: true, status: 'granted' };
}

export async function requestCameraPermissionsAsync(): Promise<{ granted: boolean; status: string }> {
  return { granted: true, status: 'granted' };
}

export async function getCameraPermissionsAsync(): Promise<{ granted: boolean; status: string }> {
  return { granted: true, status: 'granted' };
}

export async function launchImageLibraryAsync(_options?: any): Promise<{ canceled: boolean; assets: any[] }> {
  const picked = await bridge().fs.pickFiles({ filters: IMAGE_FILTERS });
  if (!picked || picked.length === 0) return { canceled: true, assets: [] };
  const file = picked[0];
  return {
    canceled: false,
    assets: [
      {
        uri: file.uri,
        fileName: file.name,
        fileSize: file.size ?? 0,
        mimeType: file.mimeType ?? 'image/jpeg',
        width: 0,
        height: 0,
      },
    ],
  };
}

export async function launchCameraAsync(_options?: any): Promise<{ canceled: boolean; assets: any[] }> {
  const result = await bridge().media.camera();
  if (!result || result.canceled || !result.path) return { canceled: true, assets: [] };
  return {
    canceled: false,
    assets: [
      {
        uri: result.path,
        fileName: 'camera.png',
        fileSize: 0,
        mimeType: 'image/png',
        width: 0,
        height: 0,
      },
    ],
  };
}

export const MediaTypeOptions = { All: 'all', Images: 'images', Videos: 'videos' };
export const UIImagePickerControllerQualityType = { High: 1 };
