/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Development-only style validator for react-native-web.
 *
 * RNW 0.21 deletes `direction` from styles as "invalid" in development (it tells
 * you to use writingDirection) while its own production compiler supports and
 * emits `direction`. The app uses `direction: 'ltr'` to keep charts, the CV
 * preview and the photo viewer LTR inside the RTL page.
 *
 * Disabling the dev validator keeps development identical to the shipped build;
 * styles are still compiled atomically, just not policed.
 */
export function validate(_style: Record<string, unknown>): void {}
