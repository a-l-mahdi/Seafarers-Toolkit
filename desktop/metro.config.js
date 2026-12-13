/**
 * Metro configuration for the Electron (web) build.
 *
 * The application source in `src/` is byte-for-byte the Android source. The only
 * platform difference is which implementation of a handful of native modules is
 * loaded: here every Android-only module is redirected to a thin bridge that
 * talks to the Electron main process (see ../shims). No app file is edited.
 */
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;

/** module id (as written in the app) -> desktop bridge implementation */
const ALIASES = {
  'expo-sqlite': 'shims/expo-sqlite.ts',
  'expo-file-system': 'shims/expo-file-system.ts',
  'expo-file-system/legacy': 'shims/expo-file-system.ts',
  'expo-secure-store': 'shims/expo-secure-store.ts',
  'expo-document-picker': 'shims/expo-document-picker.ts',
  'expo-image-picker': 'shims/expo-image-picker.ts',
  'react-native-image-picker': 'shims/react-native-image-picker.ts',
  'react-native-image-crop-picker': 'shims/react-native-image-crop-picker.ts',
  'expo-sharing': 'shims/expo-sharing.ts',
  'expo-print': 'shims/expo-print.ts',
  'expo-notifications': 'shims/expo-notifications.ts',
  'expo-updates': 'shims/expo-updates.ts',
  'expo-haptics': 'shims/expo-haptics.ts',
  'expo-splash-screen': 'shims/expo-splash-screen.ts',
  'react-native-zoom-toolkit': 'shims/react-native-zoom-toolkit.tsx',
  // Radix Slot spreads RN style arrays into objects, which crashes RNW. Our
  // replacement flattens them (used by expo-router's <Link asChild>).
  '@radix-ui/react-slot': 'shims/radix-slot.tsx',
};

const MEDIA_DOWNLOAD_RE = /(^|[/\\])modules[/\\]media-download(\.(js|jsx|ts|tsx))?$/;

/** @type {import('@expo/metro-config').MetroConfig} */
const config = getDefaultConfig(projectRoot);

const defaultResolveRequest = config.resolver.resolveRequest;

const EXPO_ROUTER_SLOT_RE = /^(\.\/Slot|\.\.\/ui\/Slot|\.\.\/\.\.\/ui\/Slot)$/;
const RNW_STYLESHEET_DIR_RE = /react-native-web[\\/]dist[\\/]exports[\\/]StyleSheet[\\/]index\.js$/;

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' || platform == null) {
    if (ALIASES[moduleName]) {
      return context.resolveRequest(context, path.join(projectRoot, ALIASES[moduleName]), platform);
    }
    if (MEDIA_DOWNLOAD_RE.test(moduleName)) {
      return context.resolveRequest(context, path.join(projectRoot, 'shims/media-download.ts'), platform);
    }

    const origin = context.originModulePath ? path.normalize(context.originModulePath) : '';
    // expo-router's dev-only Slot assertion rejects RN style arrays (Link asChild).
    if (EXPO_ROUTER_SLOT_RE.test(moduleName) && origin.includes(`${path.sep}expo-router${path.sep}build${path.sep}`)) {
      return context.resolveRequest(context, path.join(projectRoot, 'shims/expo-router-slot.tsx'), platform);
    }
    // react-native-web deletes `direction` in dev although production supports it.
    if (moduleName === './validate' && RNW_STYLESHEET_DIR_RE.test(origin)) {
      return context.resolveRequest(context, path.join(projectRoot, 'shims/rnw-validate.ts'), platform);
    }
  }
  return (defaultResolveRequest ?? context.resolveRequest)(context, moduleName, platform);
};

module.exports = config;
