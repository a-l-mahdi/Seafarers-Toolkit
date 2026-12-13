# گزارش انتقال — نسخه دسکتاپ Seafarers Toolkit

## ۱. راهبرد

پروژه یک اپ Expo/React Native (SDK 57، RN 0.86.3، React 19.2.3، expo-router) است که از قبل
`react-native-web` را در وابستگی‌ها دارد. به‌جای بازنویسی رابط کاربری با React/HTML، **همان کد**
با `react-native-web` باندل می‌شود و داخل Electron اجرا می‌شود:

- ظاهر: همان `StyleSheet`ها، اعداد، رنگ‌ها، گرادیان‌ها، سایه‌ها، `borderRadius`ها.
- انیمیشن: همان `react-native-reanimated` (شامل spring تب‌ها و entering/exitingها) و
  `react-native-gesture-handler` (پیدجر تب‌ها، تقویم، ژست‌ها).
- ناوبری: همان `expo-router` (Stack + Tabs + Modal) با همان مسیرها و پارامترها.
- منطق: همان `src/domain`، `src/database`، `src/hooks`، `src/services` بدون تغییر.

تنها لایه‌ای که عوض شده، **ماژول‌های بومی** است: هر ماژول اندرویدی با یک shim نازک به فرایند
اصلی Electron وصل می‌شود. این کار با alias در Metro انجام می‌شود، پس `desktop/src` بایت‌به‌بایت
با `src` پروژه اندروید یکسان می‌ماند.

## ۲. نقشه کامل جایگزینی

| ماژول اصلی | مصرف‌کننده‌ها | جایگزین دسکتاپ | حفظ رفتار |
|---|---|---|---|
| `expo-sqlite` | `database/db.ts` + ۱۱ ریپازیتوری، `services/backup.ts` | SQLite 3 (sql.js/WASM) در Main؛ APIهای `execAsync/getAllAsync/getFirstAsync/runAsync/withTransactionAsync` | همان SQL، همان اسکیما، WAL، Foreign Keys؛ ذخیره اتمیک tmp+rename؛ `changes`/`lastInsertRowid` |
| `expo-file-system/legacy` | file-storage، backup، cv-export، vessels-repository | `fs` در Main + scheme `sf-file://` برای نمایش تصاویر | همان URIها (`documentDirectory`/`cacheDirectory`)، خواندن Base64 با offset/length، پوشه‌سازی، کپی، حذف idempotent |
| `expo-document-picker` | انتخاب مدرک/بکاپ | `dialog.showOpenDialog` | خروجی `{canceled, assets[]}`، مسیر واقعی فایل |
| `expo-image-picker` | گالری عکس | دیالوگ فایل با فیلتر تصویر | همان `{canceled, assets[]}`، مجوزها همیشه granted |
| `react-native-image-picker` (دوربین) | `services/image-capture.ts` | پنجره مودال وب‌کم (`getUserMedia`) + کپچر | خروجی `{didCancel, assets[]}`؛ پیام نبود دوربین |
| `react-native-image-crop-picker` | کراپ عکس مدارک/پروفایل/کشتی | پنجره کراپ تعاملی (زوم با wheel/اسلایدر، پن، نسبت ابعاد، قاب) | خروجی `{path}` و رفتار «لغو = نگه‌داشتن تصویر اصلی» |
| `expo-sharing` | اشتراک فایل PDF/عکس | دیالوگ Save As با نام پیشنهادی | `isAvailableAsync() === true` |
| ماژول بومی `media-download` | ذخیره در Downloads | `fs.saveToDownloads` + دیالوگ | (در نسخه وب مسیر `Platform.OS !== 'android'` از share استفاده می‌کند؛ shim هم آماده است) |
| `expo-print` | PDF رزومه | `webContents.printToPDF` روی همان HTML A4 (preferCSSPageSize) | همان خروجی PDF با پس‌زمینه رنگ‌ها و تصاویر |
| `expo-notifications` | `services/notification-service.ts`، `_layout`, `notifications.tsx` | زمان‌بند در Main + `Notification` ویندوز + رویدادهای IPC | همان API: schedule/cancel/getAll/getPresented/dismiss/پاسخ‌ها؛ یک بار در روز ۹:۰۰ / ۱۲:۰۰ و یادآورها |
| `expo-secure-store` | `store/settings-store.ts` | `safeStorage` (DPAPI) + JSON | یک کلید `app.settings.v1`، ماندگار بعد از آپدیت |
| `expo-splash-screen` | `_layout` | no-op + رنگ پس‌زمینه پنجره | اسپلش آبی تا اولین رندر |
| `expo-updates` | `_layout`, `settings` (تغییر RTL) | reload رندرر | جهت چیدمان پس از تغییر زبان درست اعمال می‌شود |
| `expo-haptics` | `document-sort` | no-op | فراخوانی‌ها بدون خطا resolve می‌شوند |
| `react-native-zoom-toolkit` | `components/zoom-viewer.tsx` | `shims/react-native-zoom-toolkit.tsx` | زوم دوبار-کلیک/پینچ، پن، سوایپ بین عکس‌ها، دکمه‌های کیبورد، `fitContainer` عیناً کپی شده |
| `@react-native-ml-kit/text-recognition` | — | استفاده نشده | OCR در کد فقط پارسر متنی خالص است (`parseDocumentText`) |

### اصلاحات مخصوص وب (بدون تغییر کد اپ)

1. **RTL**: `I18nManager` در react-native-web یک stub بی‌اثر است. در `index.js` همان آبجکت
   پچ می‌شود (`isRTL` واقعی، `forceRTL`) و `dir/lang` روی `<html>` تنظیم می‌شود تا flexbox
   و متن مثل اندروید آینه شوند.
2. **Slot + آرایه استایل**: `expo-router` برای `<Link asChild>` از Radix Slot استفاده می‌کند و
   Radix آرایه استایل RN را با spread خراب می‌کند. یک Slot سازگار (`shims/radix-slot.tsx`) با
   `StyleSheet.flatten` جایگزین شد؛ ماژول Slot خود expo-router هم در dev به آن alias شده تا
   assert مخصوص dev (که با آرایه استایل throw می‌کرد) حذف شود.
3. **اعتبارسنج استایل RNW**: نسخه 0.21 در dev ویژگی `direction` را حذف می‌کند در حالی که
   کامپایلر production آن را پشتیبانی می‌کند (برای نمودارها و CV لازم است). اعتبارسنج dev
   غیرفعال شد تا رفتار dev و production یکسان باشد.
4. **ظهور رنگ تم**: `Appearance.setColorScheme` در RNW وجود ندارد؛ no-op شد (تم توسط خود اپ اعمال می‌شود).

## ۲.۱ لایه ظاهر دسکتاپ (بدون تغییر `src`)

1. **ستون ۶۰۰px:** اپ موبایلی است و چیدمانش بر اساس عرض صفحه است. در فول‌اسکرین، عرض
   واقعی پنجره باعث کشیده‌شدن کارت‌ها و ناهماهنگی پیجر تب‌ها می‌شد. در `index.js` ریشه اپ
   داخل یک ستون ۶۰۰ پیکسلی وسط‌چین قرار می‌گیرد و `window.innerWidth` نیز به همان مقدار
   محدود می‌شود؛ بنابراین `useWindowDimensions` و محاسبات پیجر با عرض واقعی رندر یکی است.
   حداقل عرض پنجره هم ۶۴۰ شد تا ستون هرگز فشرده نشود.
2. **پس‌زمینه هم‌تم:** رنگ ناحیه اطراف ستون از تم اپ (`Appearance.setColorScheme`) و
   `prefers-color-scheme` گرفته می‌شود و با تغییر تم در تنظیمات به‌روز می‌شود.
3. **فونت وزیرمتن:** فایل variable با مجوز OFL در `public/fonts` قرار دارد و در
   زمان export داخل باندل کپی می‌شود (کاملاً آفلاین). قاعده `html[lang="fa"] body *`
   همه متن‌ها را هدف می‌گیرد (کلاس‌های RNW در build تولیدی مینیفای می‌شوند، بنابراین
   انتخاب‌گر بر اساس نام کلاس شکننده است) و `svg text/tspan` هم صریحاً پوشش داده می‌شود.
   Ionicons با `font-family` inline خودش دست‌نخورده می‌ماند.
4. **تغییر زبان و دکمه بازگشت:** اپ برای اعمال جهت، `Updates.reloadAsync` را صدا می‌زند.
   shim این کار را به «ثبت مسیر فعلی در sessionStorage + reload از ریشه» تبدیل می‌کند؛
   bootstrap بعد از بالا آمدن روتر همان صفحه را روی خانه push می‌کند. نتیجه: جهت/زبان عوض
   می‌شود، کاربر در همان صفحه می‌ماند و دکمه بازگشت history معتبر دارد (قبلاً صفحه بعد از
   reload تبدیل به تنها ورودی history می‌شد و بازگشت کار نمی‌کرد).
5. **هایلایت تب در RTL:** کد `FloatingTabBar` به رفتار RN تکیه دارد که `right` را در RTL
   به لبه چپ منطقی تبدیل می‌کند. react-native-web این تبدیل را انجام نمی‌دهد؛ نتیجه این بود
   که با انتخاب «بیشتر» پیل روی «خانه» می‌ماند. یک قاعده CSS مخصوص `html[dir="rtl"]` پیل را
   روی `left: 0` لنگر می‌کند (فقط همان عنصر، با `:has` و `!important` روی inline style)،
   بنابراین `translateX = tab.x` دقیقاً مثل اندروید کار می‌کند. با اندازه‌گیری DOM برای هر
   پنج تب، اختلاف مرکز پیل و تب ۰ تا ۱ پیکسل است.
6. **آیکون و هویت ویندوز:** ICO از هفت اندازه (۱۶/۲۴/۳۲/۴۸/۶۴/۱۲۸/۲۵۶) ساخته می‌شود و
   برای پنجره یک PNG جدا (`resources/icon.png`) به‌صورت NativeImage استفاده می‌شود؛ هر دو
   با `extraResources` بیرون از `app.asar` هستند، چون پوسته ویندوز آیکون داخل asar را
   قابل اتکا بارگذاری نمی‌کند. علاوه بر آن، AppUserModelID در زمان نصب در رجیستری
   (`HKCU\Software\Classes\AppUserModelId\...` با DisplayName/IconUri) و در زمان اجرا با
   یک شورتکات Start Menu ثبت می‌شود؛ بدون این ثبت، ویندوز اعلان‌ها را به «Electron» نسبت
   می‌داد و آیکون توست/تسک‌بار پیش‌فرض Electron می‌شد.

## ۳. فرایند Main

- پنجره: قابل تغییر اندازه، حداقل ۳۶۰×۵۶۰، ذخیره/بازیابی اندازه و maximize، آیکون اختصاصی،
  منوی استاندارد ویندوز، بازیابی رندرر پس از crash.
- پروتکل‌ها: `app://bundle/...` برای باندل UI و `sf-file:///...` برای فایل‌های کاربر
  (هر دو standard+secure؛ SPA fallback برای مسیرهای expo-router).
- دیتابیس: sql.js در Main؛ نوشتن با debounce و flush در quit.
- فایل: محدود به پوشه‌های اپ + مسیرهای انتخاب‌شده در دیالوگ.
- امنیت: preload با APIهای نام‌دار؛ `sandbox:true`؛ مسدودسازی ناوبری بیرونی؛ بازکردن لینک‌ها
  با `shell.openExternal` فقط برای http/https.
- تک‌نمونه‌ای بودن (single instance) برای جلوگیری از دو نویسنده روی یک دیتابیس.

## ۴. موارد بدون معادل مستقیم

| مورد | تصمیم |
|---|---|
| Share sheet اندروید | Save As (کاربر فایل را ذخیره و سپس به هر اپی می‌دهد) |
| Haptics | no-op |
| دوربین سیستم (ACTION_IMAGE_CAPTURE) | وب‌کم |
| MediaStore Downloads | ذخیره مستقیم در پوشه Downloads با نام یکتا |
| اسپلش Native | رنگ پنجره + گیت آماده‌سازی اپ (بدون کد اضافه) |
| Toast ویندوز | با شورتکات Start Menu ثبت‌شده توسط نصاب کار می‌کند |
