# Capacitor: app Android và iOS

WBS 6.2, task `WBS-REL-REL-007` ([`reminder-wbs.md`](../plans/reminder-wbs.md) §4.1). App Android và iOS là vỏ Capacitor 8 nạp đúng bundle của bản web/PWA; bản PWA không đổi.

## Cấu trúc

| Thứ | Ở đâu |
|---|---|
| Cấu hình | `apps/web/capacitor.config.ts`: `appId` `com.memox.learning` (như `WBS-REL-REL-002`), `webDir` `dist`, không có `server.url` (bản build không bao giờ tải từ máy dev) |
| Dự án Android | `apps/web/android/` (có commit; `app/src/main/assets/public` và file cấu hình sinh ra bị ignore) |
| Dự án iOS | `apps/web/ios/` (có commit, Swift Package Manager; `App/App/public` bị ignore) |
| Nhận biết nền tảng | `apps/web/src/infrastructure/capacitor/platform.ts`: `appPlatform` (`web` / `android` / `ios`), `isNativeApp`. Là nơi duy nhất hỏi Capacitor; `architecture-guard.test.ts` chặn import `@capacitor/*` ngoài `infrastructure/capacitor/` |
| Gói | `@capacitor/core`, `@capacitor/android`, `@capacitor/ios`, `@capacitor/app` (dependencies), `@capacitor/cli` (devDependencies), cùng một phiên bản 8.x; SQLite native ở mục dưới |

`appId` là khoá của app trên Google Play và App Store: đổi sau khi đã phát hành là một app khác. Chốt trước khi nộp store (ngoài phạm vi task này).

## Lệnh

Chạy trong `apps/web` (hoặc `pnpm --filter @memox/web <script>` từ gốc):

```bash
pnpm cap:sync      # pnpm build (tsc -b && vite build) rồi cap sync: chép dist vào hai dự án native, cập nhật plugin
pnpm cap:android   # mở Android Studio (cần Android SDK)
pnpm cap:ios       # mở Xcode (cần macOS)
```

Không cần bước tay nào giữa `pnpm build` và `cap sync`. `cap sync` ghi đường dẫn tới plugin trong `node_modules/.pnpm` (có số phiên bản) vào `android/capacitor.settings.gradle` và `ios/App/CapApp-SPM/Package.swift`: nâng phiên bản plugin thì chạy lại `pnpm cap:sync` và commit hai file đó. Build native (Gradle, Xcode) cần SDK của máy; môi trường agent không có, nên chưa build APK/IPA ở đây (xem "Đã kiểm").

## Build APK trên GitHub (`.github/workflows/build-apk.yml`)

Chỉ chạy tay: tab **Actions → Build APK → Run workflow** (hoặc `gh workflow run build-apk.yml -f build_type=debug -f version_name=0.1.0`). Workflow cài pnpm/Node 22, chạy `pnpm --filter @memox/web cap:sync` (build web với `apps/web/.env.local` rồi chép vào `android/`), cài Java 21 (Temurin) và chạy `./gradlew assembleDebug` hoặc `assembleRelease`. APK là artifact của lần chạy, tên `studybloom-<versionName>-<số lần chạy>-<loại>.apk`, giữ 14 ngày. Bản `release` với `publish_release` bật (mặc định) còn được đính vào một **GitHub Release** tag `v<versionName>-build.<số lần chạy>` trên đúng commit đã build: link tải cố định, không hết hạn, ở trang Releases của repo. Workflow cần quyền `contents: write` cho việc này. Repo đang riêng tư, nên chỉ người có quyền đọc repo tải được APK từ Release; muốn phát cho người ngoài thì tải về rồi gửi, hoặc đưa lên store.

| Đầu vào | Ý nghĩa |
|---|---|
| `build_type: debug` | Ký bằng khoá debug tạm của runner. Cài để thử (bật "cài từ nguồn không xác định"); mỗi lần chạy là một khoá khác, nên cài đè bản debug trước có thể bị từ chối: gỡ bản cũ trước (mất dữ liệu cục bộ chưa đồng bộ) |
| `build_type: release` | Ký bằng khoá phát hành lấy từ secret. Thiếu secret nào thì job dừng ở bước đầu, không bao giờ ra một APK release chưa ký |
| `version_name` | `versionName` người dùng thấy; `versionCode` là số lần chạy của workflow (`GITHUB_RUN_NUMBER`), luôn tăng |
| `publish_release` | Chỉ có tác dụng với `release`: tạo GitHub Release kèm APK (mặc định bật). Bản `debug` không bao giờ tạo Release |

**Khoá phát hành** (một lần, giữ khoá ở nơi an toàn: mất khoá là không cập nhật được app đã cài):

```bash
keytool -genkeypair -v -keystore studybloom-release.keystore -alias studybloom -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 studybloom-release.keystore   # dán vào secret ANDROID_KEYSTORE_BASE64
```

Repository secrets (*Settings → Secrets and variables → Actions*): `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. `android/app/build.gradle` chỉ đọc khoá từ biến môi trường `ANDROID_KEYSTORE_FILE` và ba biến mật khẩu/alias; repo không chứa khoá hay mật khẩu nào. Build release ở máy mình: đặt bốn biến đó rồi `./gradlew assembleRelease`.

**Đã thử ở môi trường agent (2026-11-14,** Android SDK platform 36, build-tools 36.0.0, OpenJDK 21, Gradle 8.14.3**):** các bước của workflow chạy hết. `assembleDebug` ra APK 22 MB (`com.studybloom`, app ID lúc đó, `versionName` 0.1.0, minSdk 24, targetSdk 36); `assembleRelease` với một keystore thử được ký đúng khoá đó (`apksigner verify`) và nhận `versionCode` truyền vào. Chưa cài lên máy thật. Plugin gộp vào ba quyền app không cần: `SCHEDULE_EXACT_ALARM` (`@capacitor/local-notifications`; nhắc ôn đặt báo thức không chính xác) và `USE_BIOMETRIC`/`USE_FINGERPRINT` (`@capacitor-community/sqlite`, chỉ dùng khi DB mã hoá, mà app không bật). `android/app/src/main/AndroidManifest.xml` bỏ cả ba bằng `tools:node="remove"`; `architecture-guard.test.ts` giữ ba dòng đó. APK sau khi bỏ chỉ còn `INTERNET`, `RECEIVE_BOOT_COMPLETED` (plugin đặt lại thông báo sau khi khởi động máy), `WAKE_LOCK`, `POST_NOTIFICATIONS` và quyền nội bộ `<app ID>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` do AndroidX tự thêm (kiểm bằng `aapt dump badging`).

## Service worker

App native nạp tài nguyên từ gói cài đặt, nên không đăng ký service worker (WBS 6.1): `main.tsx` chỉ gắn `PwaUpdatePrompt` (nơi duy nhất gọi `useRegisterSW`) khi `isNativeApp` là false. Bản build web vẫn sinh `sw.js` như cũ vì dùng chung `dist`; trong app native nó không được đăng ký.

## SQLite native cho PowerSync (`WBS-REL-REL-008`)

| Thứ | Giá trị |
|---|---|
| Gói | `@powersync/capacitor` **0.10.0** (beta, ghim đúng bản: 0.10.0 khớp `@powersync/web` 2.6.0 và `@powersync/shared-internals` 1.5.0 đang dùng; 0.10.1 đòi web 2.7.0), `@capacitor-community/sqlite` 8.1.x |
| Chọn driver | `createPowerSyncDatabase()` trong `infrastructure/powersync/database.ts`, một lần lúc tạo DB: web → `PowerSyncDatabase` của `@powersync/web` (WA-SQLite, như cũ); Android/iOS → `PowerSyncDatabase` của `@powersync/capacitor` (SQLite native). Cùng schema, connector, SQL đóng gói, cùng tên file `studybloom.sqlite` |
| Bundle web | SDK native nạp bằng `import()` chỉ khi chạy trong app, thành chunk riêng (~22 KB) bản web không tải |
| Đồng bộ | Trên native SDK mặc định nối bằng HTTP (NDJSON) thay WebSocket, vì cầu nối SQLite native xử lý payload nhị phân chậm |
| Mã hoá | Không: SDK chưa hỗ trợ mã hoá trên Android/iOS; bản web hiện cũng không mã hoá. `capacitor.config.ts` đặt `iosIsEncryption`/`androidIsEncryption` là false cho rõ; trên iOS file nằm trong `Library/CapacitorDatabase` |
| Lỗi mở DB | Như web: `startSync` ném lỗi, `AppSyncProvider` ghi log `opening the local database failed` và chuyển trạng thái `failed`; không có DB rỗng thay thế |

**Giới hạn của driver cần nhớ khi viết code:**

- Trên Android, `execute` trên kết nối ghi chỉ trả dòng khi câu SQL bắt đầu bằng `select` (cả `INSERT … RETURNING` không trả gì). Repo đọc dòng qua `getAll`/`getOptional`/`watch` (`queryAll`, `watchAll` của `sql-statement.ts`), chạy trên kết nối chỉ-đọc nên không bị ảnh hưởng. Không đọc kết quả của `execute`.
- `executeRaw` không hỗ trợ kết quả có hai cột trùng tên.
- Không có nhiều tab trên native (một WebView), nên khoá giữa các tab không dùng tới.

**Kiểm trên máy (chưa làm, cần thiết bị):** mở DB khi mất mạng sau lần đồng bộ đầu, đồng bộ lần đầu, hàng đợi tải lên, đổi tài khoản (xoá dữ liệu của tài khoản trước), đăng xuất xoá dữ liệu. Ghi kết quả vào đây khi có máy (`EXT-ANDROID-DEVICE`, `EXT-IOS-DEVICE`).

## Vòng đời app, deep link, nút back, safe area (`WBS-REL-REL-009`)

| Thứ | Ở đâu |
|---|---|
| Vòng đời | `infrastructure/capacitor/app-lifecycle.ts` (`appLifecycle`): `onActiveChange` (lên/xuống nền), `onUrlOpen`, `launchUrl` (link mở app lúc khởi động lạnh), `onBackButton`, `exit`. Là chỗ duy nhất dùng `@capacitor/app`; trên web mọi đăng ký là no-op (web giữ `browserPageVisibility` của `sync-lifecycle.ts`). Nhắc ôn (WBS 6.9) nghe ở đây |
| Scheme của app | `com.memox.learning://app/<đường dẫn>` (`infrastructure/capacitor/deep-link.ts`); khai báo ở `android/app/src/main/AndroidManifest.xml` (intent-filter `VIEW`/`BROWSABLE`) và `ios/App/App/Info.plist` (`CFBundleURLTypes`). Chưa dùng App Link/Universal Link (link `https://` mở thẳng app). Làm được ngay trên domain production hiện tại `https://study-bloom-mu.vercel.app` (đặt `assetlinks.json` và `apple-app-site-association` trong `apps/web/public/.well-known/`, khai báo host trong manifest và entitlement Associated Domains), nhưng liên kết gắn với host: khi mua tên miền riêng (WBS 6.4) phải khai báo và xác minh lại, link email đã gửi theo host cũ thì thôi mở app. Vì vậy để tới khi có tên miền; scheme riêng không phụ thuộc domain nào |
| Link email | `AuthService` nhận `authRedirectOrigin(...)`: trên app là `com.memox.learning://app`, nên `emailRedirectTo`/`redirectTo` là `com.memox.learning://app/auth/callback?next=…`. PKCE giữ `code_verifier` trong localStorage của WebView, tức cùng app đã gửi yêu cầu. Supabase phải cho phép URL này (`supabase-auth-setup.md` §1) |
| Mở link | `app/routing/native-navigation.ts` (`installNativeNavigation`, gọi trong `main.tsx`): chỉ theo các đường dẫn trong `DEEP_LINK_PATHS` (`/auth/callback`); đường dẫn lạ, scheme hay host khác, link hỏng → `/` |
| Nút back Android | Có hộp thoại/sheet/menu/listbox đang mở (`[role=…][data-open]` của Base UI) → đóng như phím Escape; không thì `router.history.back()` nếu còn lịch sử; ở màn đầu → thoát app |
| Safe area | Android dùng `SystemBars.insetsHandling: 'native'` và `initialViewportFitValueHint: 'contain'` để Capacitor chừa vùng thanh hệ thống và tai thỏ cho toàn bộ WebView. Hook sau `cap copy` và `cap sync` chạy `scripts/android-viewport.mjs` để đặt `viewport-fit=contain` trong bản sao Android. Web, PWA và iOS giữ `viewport-fit=cover` và dùng `env(safe-area-inset-*)`. |

Sau khi đổi cấu hình, chạy `pnpm --filter @memox/web cap:sync` rồi build lại APK. Không sửa tay tệp sinh trong `android/app/src/main/assets`. Kiểm tra trên Android với WebView từ 140 trở lên ở cả hai chiều màn hình. Logo và nút phải nằm ngoài vùng camera, thanh dưới không bị đệm hai lần và bàn phím không che ô nhập.

Đã kiểm bằng test: chọn đường dẫn của link (`deep-link.test.ts`), hành động của nút back và đóng hộp thoại thật bằng Escape giả (`native-navigation.test.tsx`), vòng đời là no-op trên web (`app-lifecycle.test.ts`). **Chưa kiểm trên máy:** link đặt lại mật khẩu mở màn đặt lại, link xác nhận đăng nhập trong app, nút back, ảnh 360 px không có nội dung dưới thanh trạng thái/thanh home (cần thiết bị, `WBS-REL-REL-010`).

## Thông báo cục bộ cho nhắc ôn (`WBS-FND-COM-011`, `WBS-SRS-COM-001`)

**Gói:** `@capacitor/local-notifications` 8.3.1 (chủ dự án duyệt trong MDEC-006). Hợp: lên lịch thông báo theo thời điểm tuyệt đối, đúng cách nhắc ôn được thiết kế (tính trước, không chạy nền). Bảo trì: plugin chính thức của nhóm Capacitor (Ionic/OutSystems), bản 8.x đi cùng Capacitor 8. Giấy phép MIT. Android + iOS (bản web của plugin không dùng tới). Nhẹ: phần JS khoảng 2 KB gzip. Không thêm gói chạy nền hay gói báo thức chính xác. `architecture-guard.test.ts` giữ mọi `@capacitor/*` trong `infrastructure/capacitor/` và mọi gói `@capacitor/*` cùng major với `@capacitor/core`.

**Wrapper:** `infrastructure/capacitor/local-notifications.ts` (`localNotifications`, `createLocalNotifications(plugin, platform)` để test bằng plugin giả): `permission`, `requestPermission`, `ensureChannel` (chỉ Android), `pendingIds`, `cancel`, `schedule`, `onTap`. Trên web mọi lệnh không làm gì, quyền là `unavailable`.

**Kiểm tương thích (đọc mã nguồn plugin 8.3.1, 2026-11-14):**

| Điều nhắc ôn cần | Kết quả |
|---|---|
| Không cần quyền báo thức chính xác | Mặc định plugin đặt báo thức **chính xác**, và trên Android 12+ khi thiếu quyền thì `schedule()` **mở màn "Báo thức và lời nhắc"** của hệ thống. Wrapper luôn đặt `isExactNotification: false` (báo thức không chính xác ngay từ đầu, không hỏi gì) và `allowWhileIdle: true` (vẫn báo trong Doze, tối đa một lần mỗi 9 phút cho mỗi app, đủ với giãn cách 5/60 phút). Test: `local-notifications.test.ts` |
| Manifest không khai báo `SCHEDULE_EXACT_ALARM` | **Plugin tự khai báo** `SCHEDULE_EXACT_ALARM` (cùng `POST_NOTIFICATIONS`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`) trong manifest của nó, và manifest này gộp vào app. Đã bỏ bằng `tools:node="remove"` trong `android/app/src/main/AndroidManifest.xml` (2026-11-14) |
| Quyền thông báo Android 13+ | `checkPermissions`/`requestPermissions` trả `display`; wrapper đổi thành `granted`/`denied`/`prompt`. Android từ chối `schedule` khi thông báo của app bị tắt; wrapper không gọi `schedule` khi chưa `granted` và trả `denied` |
| Còn sau khi khởi động lại máy | Android: plugin có receiver `BOOT_COMPLETED` đặt lại các thông báo đang chờ. iOS: hệ điều hành giữ |
| Giới hạn iOS 64 thông báo chờ | `reminderPlan` đặt tối đa 48 |
| Bấm thông báo khi app tắt hẳn | Cả hai nền tảng gửi sự kiện `localNotificationActionPerformed` với `retainUntilConsumed`, nên listener gắn sau khi app khởi động vẫn nhận được; `extra` mang dữ liệu để mở trang Hôm nay (`WBS-INT-INT-007`) |
| Web | Không có thông báo hẹn giờ (Notification Triggers API đã bị bỏ), nên bản web không có nhắc ôn và không hiện cài đặt nhắc ôn |

**Icon:** Android dùng `res/drawable/ic_stat_reminder.xml` (tấm thẻ của app với ngôi sao khoét rỗng, một màu như Android yêu cầu) qua `plugins.LocalNotifications.smallIcon`, tô bằng `iconColor` (màu nhấn của theme sáng). iOS hiện icon của app và không cần chuỗi xin quyền trong `Info.plist` cho thông báo cục bộ.

**Chưa kiểm trên máy:** thông báo đặt trước 5 phút hiện ra khi app ở nền, trên Android và iOS (cần thiết bị; đo đầy đủ ở `WBS-SRS-REL-002`).

## Origin của WebView và CORS

App native không chạy ở domain production: WebView có origin `https://localhost` (Android) và `capacitor://localhost` (iOS). Server nào chỉ cho phép một danh sách origin sẽ chặn câu trả lời gửi cho app.

| Dịch vụ | Trong app native |
|---|---|
| Supabase (Auth, PostgREST, RPC) | Chạy: Supabase cho mọi origin |
| Edge Function `media` (`MEDIA_ALLOWED_ORIGINS`, `docs/runbooks/media-r2.md`) | **Bị chặn** cho tới khi thêm `https://localhost` và `capacitor://localhost` vào secret `MEDIA_ALLOWED_ORIGINS` (hiện chỉ có `https://study-bloom-mu.vercel.app`). Người học gọi nó để lấy URL âm thanh của đề thi (`read-urls`, `features/exams/data/exam-attempts.ts`), nên thiếu thì âm thanh bài thi không phát trong app; site quản trị (tải tệp lên) cũng gọi nó. Function vẫn đòi JWT (`verify_jwt`), nên thêm hai origin này không mở function cho người lạ |
| R2 (bucket nháp, CORS của PUT tải lên) | Chỉ site quản trị tải lên; app native không dùng site quản trị. Thẻ `<audio>`/`<img>` đọc URL ký sẵn không cần CORS |
| PowerSync | Chưa kiểm trên máy (`WBS-REL-REL-008`) |

Không bật `CapacitorHttp` (vá `fetch` để đi qua lớp HTTP native, bỏ qua CORS): nó đổi đường đi của mọi request, kể cả luồng đồng bộ NDJSON của PowerSync.

Khi đổi domain production (tên miền riêng): sửa `MEDIA_ALLOWED_ORIGINS`, CORS của R2, Site URL và Redirect URLs của Supabase; hai origin `localhost` của app giữ nguyên.

## Mở cài đặt thông báo của máy (`WBS-SRS-UI-010`)

`capacitor-native-settings` 8.2 (MIT, chủ dự án duyệt 2026-11-14) mở trang thông báo của app (`AndroidSettings.AppNotification`, `IOSSettings.AppNotification`; iOS dưới 15.4 mở trang cài đặt của app). Chỉ `infrastructure/capacitor/system-settings.ts` import gói này (`architecture-guard.test.ts`). Gói không thêm quyền nào vào manifest Android. Nút "Mở cài đặt máy" của nhóm "Nhắc ôn" dùng nó khi hệ điều hành tắt thông báo; quay lại app thì quyền được đọc lại.

**E2E giả lập app Android:** spec đặt `window.androidBridge` (Capacitor nhận ra Android) và `window.__E2E_WEB_DATABASE__` (chỉ bản build e2e, `infrastructure/powersync/database.ts`) để DB vẫn chạy WA-SQLite, vì trình duyệt không trả lời được cầu nối SQLite native. Plugin không trả lời, nên quyền thông báo ở đó luôn là chưa biết.

## Ngoài phạm vi (task riêng)



- Kiểm khói trên máy thật: `WBS-REL-REL-010` (chờ thiết bị).

## Đã kiểm (2026-11-14)

- `pnpm cap:sync` chạy hết không lỗi, chạy lại không đổi file đã commit.
- Trình duyệt: bản web có 1 service worker đăng ký; cùng bản build với `window.androidBridge` giả (cách Capacitor nhận ra Android) có 0. Ca thứ hai là test `e2e/pwa.spec.ts` "inside the native app shell no service worker is registered".
- Chưa kiểm: build và mở app trên Android/iOS (không có SDK/thiết bị). Ca "bản debug Android mở tới màn đăng nhập" thuộc `WBS-REL-REL-010`, BLOCKED chờ `EXT-ANDROID-DEVICE`.
