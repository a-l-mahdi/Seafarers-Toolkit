# گزارش مرحله اول — تحلیل کامل پروژه «Seafarers Toolkit»

> این گزارش پیش از هرگونه تغییر در سورس نوشته شده است. پروژه اندروید دست‌نخورده باقی می‌ماند و نسخه دسکتاپ در پوشه مستقل `desktop/` ساخته می‌شود.

## ۱. شناسنامه فنی پروژه

| مورد | مقدار |
|---|---|
| نام / نسخه | `seafarers-toolkit` — Expo `version` 6.8.5، Android `versionCode` 10، package `com.marine.seafarerstoolkit` |
| فریم‌ورک | Expo SDK **57.0.20** (Managed + Prebuild؛ پوشه `android/` موجود است) |
| React Native | **0.86.3** |
| React / React DOM | **19.2.3** |
| زبان | **TypeScript** (strict) — تمام ۹۰ فایل `src/` با `.ts/.tsx` |
| مسیرهای ماژول | `@/* → src/*` و `@/assets/* → assets/*` |
| Router | **expo-router ~57.0.19** (file-based، typedRoutes) |
| کامپایلر | `experiments.reactCompiler: true`، `react-native-worklets 0.10.1` |
| تست | Jest + jest-expo + @testing-library/react-native (۱۶ فایل تست دامنه/سرویس) |
| بیلد اندروید | EAS + بیلد محلی (README)، NSIS معادل آن در دسکتاپ ساخته می‌شود |

## ۲. معماری لایه‌ها

```
src/app/            ← مسیرها (expo-router): ۵ تب + ۱۶ صفحه Stack/Modal
src/components/     ← ۲۵ کامپوننت UI (کارت، تب‌بار شناور، تقویم، نمودار، …)
src/domain/         ← منطق خالص کسب‌وکار (۱۷ ماژول + ۱۵ فایل تست)
src/database/       ← SQLite (expo-sqlite) + ۱۱ ریپازیتوری
src/hooks/          ← TanStack Query hooks، تم، تاریخ، محافظ تغییرات ذخیره‌نشده
src/services/       ← فایل، بکاپ، PDF/Excel، OCR، نوتیفیکیشن، اشتراک‌گذاری
src/store/          ← Zustand (زبان/تم/تقویم) + SecureStore
src/i18n/           ← i18next، fa/en کامل (RTL/LTR)
src/utils/          ← تاریخ شمسی/میلادی، XOR codec، بکاپ container
modules/media-download ← Expo Module بومی اندروید (MediaStore / Downloads)
```

### سیستم Navigation
- ریشه: `Stack` (expo-router) با `headerShown:false`، `presentation:'card'`، `freezeOnBlur:true`؛ چهار صفحه به‌صورت `modal` (`document-form`, `trip-files`, `contract-form`, `vessel-form`, `profile-form`).
- تب‌ها: `(tabs)/_layout.tsx` با ۵ تب (`/`, `/documents`, `/contracts`, `/career`, `/more`)، تب‌بار کاملاً سفارشی (`FloatingTabBar`)، `lazy:false`، و یک **Pager افقی سفارشی** با Gesture.Pan + Reanimated SharedValue + Spring (`STRIP_SPRING`, `COMMIT_DISTANCE=0.3`, `COMMIT_VELOCITY=400`, `OVERSCROLL=0.35`).
- انتقال صفحات: انیمیشن‌های ورود `FadeIn`, `FadeInDown`, `FadeInLeft/Right`, `ZoomIn`, `FadeOut`/`FadeOutUp` و `LinearTransition` (layout animation) در ۳۰+ نقطه.
- Deep-link/پارامترها: `useLocalSearchParams` برای `id`, `note`, `tab` و nonce-based navigation از نوتیفیکیشن.

### State / داده
- **Zustand** فقط برای تنظیمات (locale/theme/calendar) با persist در SecureStore.
- **TanStack Query v5** برای همه کوئری‌ها/موتیشن‌ها (`src/hooks/queries.ts`, ۲۲KB) با `staleTime 60s`.
- **expo-sqlite** (WAL، foreign_keys=ON) با Schema کامل + مهاجرت‌های تدریجی + seed (رتبه‌ها، انواع مدرک، چک‌لیست) — ۵۷۷ خط.
- ۱۳ جدول: ranks, profile, vessels, contracts, sea_time_records, document_types, documents, document_files, trip_files, settings, notifications, checklist_items, trip_checklist, calendar_notes + ایندکس‌ها.

### انیمیشن / گرافیک
- **React Native Reanimated 4.5.1** (+ worklets): shared values، `withSpring`، `useAnimatedStyle`، انیمیشن‌های entering/exiting، `LinearTransition`.
- **react-native-gesture-handler 2.32**: Pan برای Pager تب‌ها و تقویم، Pressable سفارشی، GestureDetector.
- **react-native-svg 15.15.4**: نمودار خطی، نمودار گزارش‌ها، اپولت (insignia)، لوگو/آرت تنظیمات.
- `react-native-zoom-toolkit 5.1.1`: `Gallery` + `fitContainer` در `zoom-viewer.tsx` (زوم/پن/سوایپ تصاویر).
- Lottie: **استفاده نشده** (هیچ فایل/وابستگی Lottie وجود ندارد).

### ذخیره‌سازی و فایل
- `expo-sqlite` → `seafarer.db`.
- `expo-file-system/legacy`: `documentDirectory`, `cacheDirectory`, `getInfoAsync`, `makeDirectoryAsync`, `copyAsync`, `deleteAsync`, `readAsStringAsync` (Base64/UTF8 + offset), `writeAsStringAsync`, `readDirectoryAsync`.
- `expo-secure-store`: یک کلید `app.settings.v1` (JSON زبان/تم/تقویم).
- `expo-document-picker`: انتخاب PDF/عکس/بکاپ.
- `expo-image-picker` + `react-native-image-picker` + `react-native-image-crop-picker`: گالری/دوربین/کراپ.
- `expo-sharing` + ماژول بومی `media-download` (MediaStore) برای «ذخیره در Downloads».
- `expo-print` (`printToFileAsync`) برای PDF CV؛ **exceljs** برای XLSX؛ `buffer` به‌عنوان polyfill.

### شبکه / سرویس‌های خارجی
- هیچ API آنلاین، ثبت‌نام، تحلیل یا crash-report وجود ندارد؛ برنامه **کاملاً آفلاین** است.
- لینک‌های خارجی فقط با `Linking.openURL`: VesselFinder / MarineTraffic / تلگرام / بله / وب‌سایت.
- `expo-notifications`: نوتیفیکیشن‌های **محلی زمان‌بندی‌شده** (بدون FCM) برای انقضای مدارک، شروع/پایان سفر و یادآور تقویم + مرکز نوتیفیکیشن داخل اپ.
- `expo-updates`: فقط برای `reloadAsync` هنگام تغییر جهت RTL/LTR.
- `expo-splash-screen`: نگه‌داشتن اسپلش تا آماده شدن DB.

### Native / Android-only
| ماژول | کاربرد | وضعیت انتقال |
|---|---|---|
| `expo-sqlite` | دیتابیس | جایگزین: SQLite (WASM) در Main + IPC |
| `expo-file-system/legacy` | فایل‌های کاربر | جایگزین: fs در Main + URI scheme اختصاصی |
| `expo-secure-store` | تنظیمات | جایگزین: `safeStorage` + فایل JSON |
| `expo-document-picker` | انتخاب فایل | جایگزین: `dialog.showOpenDialog` |
| `expo-image-picker` | گالری | جایگزین: دیالوگ فایل |
| `react-native-image-picker` (`launchCamera`) | دوربین | جایگزین: پنجره وب‌کم (getUserMedia) |
| `react-native-image-crop-picker` | کراپ تصویر | جایگزین: پنجره کراپ تعاملی Electron |
| `expo-sharing` | Share sheet | جایگزین: Save As / shell |
| `expo-print` | PDF | جایگزین: `webContents.printToPDF` |
| `expo-notifications` | نوتیف محلی | جایگزین: Scheduler در Main + `Notification` |
| `expo-splash-screen` | اسپلش | معادل: اسپلش HTML/پنجره |
| `expo-updates.reloadAsync` | ری‌لود | معادل: `location.reload()` |
| `expo-haptics` | لرزش | no-op (بدون معادل سخت‌افزاری) |
| `modules/media-download` | ذخیره در Downloads | جایگزین: Save dialog |
| `react-native-zoom-toolkit` | زوم گالری | جایگزین: پیاده‌سازی web با Gesture/Reanimated |
| `@react-native-ml-kit/text-recognition` | OCR | **در کد استفاده نشده** (فقط پارسر خالص `parseDocumentText`) |
| `@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-image-manipulator`, `expo-device`, `expo-web-browser`, `expo-system-ui`, `uuid`, `zod`, `country-flag-icons`, `i18n-iso-countries` | — | **در `src/` استفاده نشده‌اند** (یا فقط وابستگی گذرا هستند) |

## ۳. فهرست صفحات (۲۱ مسیر)
`(tabs)/index` داشبورد، `(tabs)/documents`، `(tabs)/contracts`، `(tabs)/career`، `(tabs)/more`، `document-form`، `document-detail`، `document-alert`، `document-types`، `contract-form`، `contract-detail`، `vessel-form`، `vessel-detail`، `vessels`، `profile-form`، `ranks`، `sea-time`، `trip-checklist`، `trip-files`، `calendar`، `reports`، `notifications`، `settings`.

## ۴. تصمیم معماری نسخه دسکتاپ

**گزینه انتخابی: همان کد React Native با `react-native-web` + باندلر Metro (Expo) + Electron.**

دلایل:
1. **حفظ حداکثری کد:** ۱۰۰٪ فایل‌های `src/` بدون بازنویسی در دسکتاپ اجرا می‌شوند (کامپوننت‌ها، استایل‌ها، منطق، تست‌ها).
2. **حفظ ظاهر و انیمیشن:** `react-native-web` همان `StyleSheet`، همان اعداد، همان Reanimated/Gesture و همان `expo-router` را اجرا می‌کند؛ بازنویسی به React/HTML دقیقاً همان چیزی است که کاربر از آن نهی کرده است.
3. **Vite؟** پروژه بر پایه `expo-router` + Metro + `babel-preset-expo` است؛ Vite برای این ترکیب مسیر پشتیبانی‌شده‌ای ندارد و انتقال به آن یعنی کنار گذاشتن Router و کل زنجیره Expo. طبق خواسته («Vite در صورت سازگاری با ساختار انتخابی»)، از **Metro** (باندلر رسمی Expo) برای build و از **Vite استفاده نمی‌شود**؛ Electron Builder برای Installer استفاده می‌شود.
4. **تفکیک کامل:** درخت اندروید دست‌نخورده می‌ماند؛ کد مشترک در `desktop/src` کپی و با اسکریپت sync بازتولید می‌شود؛ فقط ماژول‌های بومی از طریق **alias در Metro** به پل‌های Electron وصل می‌شوند (بدون تغییر در فایل‌های `src`).

### نقشه جایگزینی
```
Renderer (React Native Web, همان کد)
   └─ shims/  (expo-sqlite, expo-file-system, expo-secure-store, pickers,
               sharing, print, notifications, updates, haptics, media-download, zoom)
        └─ preload.js  (contextBridge، فقط API سفید)
             └─ main process (Electron)
                  ├─ sql.js (SQLite WASM) → userData/seafarer.db
                  ├─ fs → userData/documents, cache
                  ├─ safeStorage → settings
                  ├─ Notification scheduler + Electron Notification
                  ├─ hidden BrowserWindow → printToPDF (CV PDF)
                  ├─ modal windows → crop / camera
                  └─ protocol app:// (UI) و sf-file:// (فایل‌های کاربر)
```
امنیت: `nodeIntegration:false`, `contextIsolation:true`, `sandbox:true`, `webSecurity:true`، preload محدود، مسدودسازی `will-navigate`/`window.open`، فقط پروتکل‌های مجاز.

## ۵. ریسک‌ها و برنامه کاهش آن‌ها
| ریسک | برنامه |
|---|---|
| RTL در `react-native-web` (I18nManager بی‌اثر است) | پچ bootstrap: تعریف `isRTL` + `forceRTL` + `document.dir` پیش از رندر، خواندن تنظیمات به‌صورت sync از Main |
| Reanimated 4 روی web | تست build واقعی؛ در صورت خطا، alias به نسخه web-compatible و حفظ همان API/زمان‌بندی |
| بارگذاری تصاویر `sf-file://` در `<img>` | ثبت scheme امن `sf-file` + `protocol.handle` با MIME |
| sql.js و رونوشت همزمان | ذخیره اتمیک (tmp + rename) بعد از هر تراکنش نوشتن، با صف |
| عدم دسترسی به registry.npmjs.org در این شبکه | نصب با `registry.npmmirror.com` + `ELECTRON_MIRROR`/`ELECTRON_BUILDER_BINARIES_MIRROR` |
| یکسان‌بودن فونت | اندروید Roboto؛ ویندوز `Segoe UI`/`system-ui` — فقط خانواده فونت پیش‌فرض، اندازه‌ها/وزن‌ها/فاصله‌ها حفظ می‌شوند |

## ۶. معیار پذیرش مرحله بعد
1. `expo export -p web` بدون خطا.
2. اجرای Electron و باز شدن همه ۲۱ مسیر بدون خطای Console.
3. کارکرد CRUD روی SQLite واقعی + persist بین اجراها.
4. کارکرد فایل‌ها، PDF CV، Excel، بکاپ/بازیابی، نوتیفیکیشن، کراپ/دوربین.
5. `Setup.exe` ساخته‌شده و نصب/اجرای واقعی آن روی ویندوز.
