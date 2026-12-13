/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * react-native-image-picker -> webcam capture window on Windows.
 * The Android app used the system camera via ACTION_IMAGE_CAPTURE; here the
 * equivalent is a modal capture window with a live preview.
 */
export async function launchCamera(_options?: any): Promise<{
  didCancel?: boolean;
  errorCode?: string;
  assets?: any[];
}> {
  const result = await bridge().media.camera();
  if (!result || result.canceled || !result.path) return { didCancel: true };
  return {
    assets: [
      {
        uri: result.path,
        fileName: 'camera.png',
        type: 'image/png',
        width: 0,
        height: 0,
      },
    ],
  };
}

export async function launchImageLibrary(_options?: any): Promise<{
  didCancel?: boolean;
  errorCode?: string;
  assets?: any[];
}> {
  const picked = await bridge().fs.pickFiles({
    filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif'] }],
  });
  if (!picked || picked.length === 0) return { didCancel: true };
  const file = picked[0];
  return {
    assets: [{ uri: file.uri, fileName: file.name, type: file.mimeType, width: 0, height: 0 }],
  };
}

export default { launchCamera, launchImageLibrary };
