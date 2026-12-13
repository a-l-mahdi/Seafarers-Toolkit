/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';
import { cacheDirectory } from './expo-file-system';

/**
 * The app's small Android Expo module (MediaStore Downloads).
 * On Windows the same operation is a native "Save as" dialog defaulting to the
 * user's Downloads folder. `file-share.ts` already routes non-Android platforms to
 * the share/save path, so this is a safety net for any direct use.
 */
const MediaDownload = {
  isSupported: true,
  async saveToDownloads(base64: string, fileName: string, _mimeType: string): Promise<string> {
    const temp = `${cacheDirectory}download-${Date.now()}-${fileName}`;
    await bridge().fs.writeBase64(temp, base64);
    const result = await bridge().fs.saveToDownloads({ from: temp, suggestedName: fileName });
    await bridge().fs.remove(temp, true);
    return result?.name ?? fileName;
  },
};

export default MediaDownload;
