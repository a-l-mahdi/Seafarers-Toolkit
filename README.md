# Seafarers Toolkit

A personal, offline-first management app for seafarers: documents, contracts, sea time, career progress, leave, reports and backups — available for **Windows** and **Android**.

Built with React Native + Expo (SDK 57), TypeScript, Expo Router, TanStack Query, Zustand and SQLite. The Windows edition uses Electron and shares the same application source.

![Seafarers Toolkit](docs/hero.svg)

## Download and install

The ready-to-install builds are on the [latest GitHub release](https://github.com/a-l-mahdi/Seafarers-Toolkit/releases/latest).

### Windows 10/11 (x64)

1. Download **`SeafarersToolkit-6.9.3-windows-x64-Setup.exe`** from the latest release.
2. Run the installer and follow the wizard. It installs for the current user and creates a Start-menu shortcut.
3. If Windows SmartScreen shows a warning, choose **More info → Run anyway** (the installer is not code-signed).
4. The app stores its database and attachments in `%APPDATA%\Seafarers Toolkit\`. Updates keep this data.

No separate database, server or account is required. The app works completely offline.

### Android (7.0 and newer)

1. Download the APK that matches your device:
   - **`SeafarersToolkit-v6.9.3-android-arm64-v8a.apk`** — recommended for nearly all modern phones and tablets (64-bit ARM).
   - **`SeafarersToolkit-v6.9.3-android-armeabi-v7a.apk`** — only for older 32-bit ARM devices.
2. Open the downloaded APK. If Android blocks it, allow **Install unknown apps** for your browser/file manager, then tap the APK again.
3. Keep **Play Protect** enabled; only install the file downloaded from this repository's release page.
4. Data stays on the device and survives normal app updates.

The Android app asks for file/storage and notification access when you use the corresponding features. Nothing is uploaded anywhere.

### iOS (source build only — no release download)

There is **no IPA/App Store build** in the GitHub releases. iOS is not a published target yet; the app can be built from source on macOS with Xcode if you need it:

```bash
npm install
npx expo prebuild -p ios
cd ios && pod install && cd ..
npx expo run:ios --configuration Release
```

The Android-only Downloads module falls back to the iOS share sheet, so the rest of the app works, but iOS builds are not tested or signed for distribution. For everyday installation use the Android APK or the Windows installer above.

### First launch

- Choose Persian or English and the calendar type from **Settings**.
- Add your rank, vessel and first contract to unlock the dashboard calculations.
- Use **Settings → Backup** regularly. Encrypted backups can be restored on both Android and Windows.

## Features

- **Dashboard** — current rank, contract countdown, sea time, document alerts and quick actions.
- **Documents** — certificates and PDF/JPG/PNG files, expiry reminders, archive and built-in PDF preview on Windows.
- **Contracts & vessels** — join/sign-off dates, automatic contract end, countdown, contract files and checklists.
- **Sea time** — calculated from contracts plus manually entered historical records, split by rank.
- **Career** — next-rank requirements, progress and estimated promotion date.
- **Leave** — onboard/leave ratio and expected return date.
- **Calendar** — onboard, leave and document-expiry events; Jalali and Gregorian calendars.
- **Reports** — sea time and contract summaries with charts.
- **CV** — generate a printable CV from profile, ranks and sea time.
- **Backup & restore** — encrypted backups that can be restored on both Android and Windows.
- **Bilingual RTL UI** — full English and Persian (Vazirmatn) layouts.
- **Offline-first** — local SQLite database; no account and no cloud dependency.

## Development

### Prerequisites

- **Node.js 20 LTS or newer** and npm
- **JDK 17** for Android builds
- **Android SDK** with platform 36 and build-tools 36.x; install the NDK version Gradle requests on the first build
- Set `ANDROID_HOME`, or create `android/local.properties` with `sdk.dir=<your Android SDK path>`

Install JavaScript dependencies:

```bash
npm install
```

### Run during development

```bash
npm start          # Expo dev server
npm run android    # build/run the native Android app
npm run ios        # iOS (requires macOS; not an official target of the releases)
npm test           # unit tests
npm run typecheck  # TypeScript check
npm run lint       # ESLint
```

Because the app includes a custom native module (`modules/media-download`), use a development/native build rather than relying only on Expo Go.

### Android release build

The `android/` folder is generated locally and is intentionally not committed.

```bash
npx expo prebuild -p android
```

Create a release keystore and `android/app/release-keystore.properties` as described in [`store/release-checklist.md`](store/release-checklist.md), then build from `android/`:

```bash
./gradlew :app:assembleRelease -ParmApkOnly   # ARM split APKs (arm64-v8a + armeabi-v7a)
./gradlew :app:bundleRelease                  # AAB for Play Store
```

APKs are written to `android/app/build/outputs/apk/release/`. Verify the signature before publishing:

```bash
$ANDROID_HOME/build-tools/36.0.0/apksigner verify --print-certs \
  app/build/outputs/apk/release/*.apk
```

Keep your keystore backed up: an installed Android app can only be updated with the same signing key. Never commit the keystore or its passwords.

### Windows desktop build

The `desktop/` folder is a separate Electron project that mirrors the shared `src/` source.

```bash
cd desktop
npm install
npm start          # runs the Electron app in development
npm run dist:win   # builds the NSIS installer in desktop/release/
npm run dist:dir   # unpacked build for quick testing
```

The desktop build may be blocked by Windows SmartScreen because it is unsigned. The app stores data in `%APPDATA%\Seafarers Toolkit\`.

## Project structure

```
src/
├── app/          # Expo Router screens (tabs + modals)
├── components/   # Reusable UI components
├── constants/    # Theme tokens
├── database/     # SQLite schema and repositories
├── domain/       # Pure business logic (contracts, sea time, career, leave)
├── hooks/        # TanStack Query hooks
├── i18n/         # English/Persian translations
├── services/     # Files, notifications, backup
├── store/        # Zustand settings store
├── types/        # Domain types
└── utils/        # Date utilities (timezone-safe, Jalali), validation

desktop/          # Electron + React Native Web Windows edition
modules/          # Local Exo native modules (media download)
store/            # Store listing and release checklist
```

## Privacy

All data is stored locally on the device. The app does not create an account and does not upload documents, contracts or personal data to a server. Backups are encrypted files that you choose where to save. Android backups and Windows backups use the same container and can be restored on either platform.

## License

See [LICENSE](LICENSE).
