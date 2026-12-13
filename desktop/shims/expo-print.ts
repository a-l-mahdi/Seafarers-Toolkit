/* eslint-disable @typescript-eslint/no-explicit-any */
import { bridge } from './bridge';

/**
 * expo-print -> Chromium's own printToPDF in a hidden window.
 * The app passes a complete A4 HTML document; the PDF is produced from that exact
 * markup, so the CV layout is identical to what the app renders.
 */
export async function printToFileAsync(options: { html: string; width?: number; height?: number }): Promise<{
  uri: string;
  numberOfPages: number;
}> {
  const result = await bridge().print.pdf(options?.html ?? '');
  return { uri: result.uri, numberOfPages: 1 };
}

export async function printAsync(options: { html?: string; uri?: string }): Promise<void> {
  if (options?.html) {
    const result = await bridge().print.pdf(options.html);
    await bridge().fs.openPath(result.uri);
    return;
  }
  if (options?.uri) await bridge().fs.openPath(options.uri);
}
