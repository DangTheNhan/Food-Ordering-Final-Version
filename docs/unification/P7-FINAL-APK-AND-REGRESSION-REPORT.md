# Báo cáo P7 — APK Release Staging Hợp nhất & Hồi quy cuối

Ngày hoàn tất: **2026-12-07** · Nhánh: `feat/unify-old-and-new` · Base commit: `3c0f2b183a9c70a47329e125a1a8cfcf4e36325e`.

## 1. Phiếu APK Release Staging hợp nhất

Biên nhận JSON: [P7-staging-apk-receipt.json](../../artifacts/evidence/unification/P7-staging-apk-receipt.json)

| Thuộc tính | Giá trị đã xác minh |
|---|---|
| File APK | [FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk](../../artifacts/releases/FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk) |
| Kích thước | `51.228.744 bytes` (~48,9 MB) |
| APK SHA-256 | `0bd5742bd7e1d2b0068df80c7b8c29b7d05142e2d822f094ea034c8fc5aaa466` |
| ABIs | `arm64-v8a`, `x86_64` |
| Package / Version | `com.foodordernext.app` · `versionName=1.0`, `versionCode=1` |
| Firebase Project | `foodordernext-staging` (`google-services.json` release gồm `3` OAuth client) |
| Express API HTTPS | `https://foodordernext-staging-api.onrender.com/api/v1` (Render Oregon US West, `AI_PROVIDER=gemini`, `gemini-3.5-flash-lite`) |
| Xác minh chữ ký (`apksigner verify`) | **PASS** (APK Signature Scheme v2 = `true`) |
| Signing Cert SHA-256 | `4e5a11b46417abda0d544956ec3f313e28796f6a082c8559a01ac27caea6f128` |
| Signing Cert SHA-1 | `2173b579e01aa8aca8d2fa95b6c3d938ecea4c37` |
| Keystore local | `work/signing/foodordernext-staging-unified.keystore` (gitignored, tách biệt hoàn toàn với `debug.keystore`) |

> **Lưu ý về Google Sign-In OAuth trên APK mới ký:** Vì keystore ký mới nằm tại `work/signing/foodordernext-staging-unified.keystore` (SHA-1 `21:73:B5:79:E0:1A:A8:AC:A8:D2:FA:95:B6:C3:D9:38:EC:EA:4C:37`) và theo yêu cầu giữ nguyên cấu hình Firebase hiện có nên chưa tự động thêm SHA-1 mới lên Console. Nếu cần bấm đăng nhập Google OAuth trực tiếp trên APK mới ký này, chỉ cần thêm SHA-1 trên vào Firebase Console (`foodordernext-staging` → Android app `com.foodordernext.app`).

## 2. Kết quả kiểm thử APK Release Staging độc lập trên Firebase thật (`8/8 PASS`)

Chạy bản APK release độc lập (không chạy Metro, không chạy Firebase Emulator) trên Android Emulator `emulator-5554` kết nối trực tiếp vào **`foodordernext-staging` + `https://foodordernext-api-staging.onrender.com/api/v1`**.

Script: [android-unification-p7-staging.py](../../tests/e2e/android-unification-p7-staging.py) · Biên bản JSON: [P7-staging-android-smoke.json](../../artifacts/evidence/unification/P7-staging-android-smoke.json).

| # | Ca kiểm thử trên Staging thật | Kết quả | Ảnh chụp màn hình |
|---|---|---|---|
| 1 | Khởi động lạnh APK release → Onboarding → Login (có nút Google) | **PASS** | `p7-01-onboarding.png`, `p7-02-login.png` |
| 2 | Đăng nhập Khách trên `foodordernext-staging` → Home hợp nhất tải dữ liệu & ảnh migrated + badge thông báo thật (`9+` / `20+`) | **PASS** | `p7-03-staging-home.png` |
| 3 | Giữ phiên sau `am force-stop` và mở lạnh lại | **PASS** | — |
| 4 | Đọc quán SQL migrated `r1` (`Burger King`) + thực đơn VND (`Classic Cheeseburger · 150.000 đ`) + ảnh thật | **PASS** | `p7-04-staging-shop-r1.png`, `p7-04b-staging-menu-r1.png` |
| 5 | Tìm kiếm `Cheeseburger` trên dữ liệu Firestore staging thật | **PASS** | `p7-05-staging-search.png` |
| 6 | Giỏ hàng + Báo giá server qua Render HTTPS (`Thu khi nhận món`, phí giao `15.000 đ`) + Cổng bảo vệ D55 khóa đặt đơn khi chọn Thẻ Demo | **PASS** | `p7-06-staging-checkout-quote-d55.png` |
| 7 | Vai trò Quán (`merchant`) mở vận hành quán & `Báo cáo theo ngày` trên staging thật | **PASS** | `p7-07-staging-merchant.png` |
| 8 | Vai trò Tài xế (`driver`) mở `Chuyến giao` & tab `Thông báo` (`19` chưa đọc) trên staging thật | **PASS** | `p7-08-staging-driver.png` |

## 3. Tổng hợp hồi quy toàn dự án (P0–P7)

| Bộ kiểm thử | Kết quả mới nhất | Bằng chứng |
|---|---|---|
| Unit Backend + Contracts + Migration/Seed (`npm test`) | **56/56 PASS** | Đã bổ sung nhà cung cấp `AI_PROVIDER=gemini` (`D57`) và kiểm chứng live trên Render Oregon (`generatedBy: MODEL`, `292` in / `13` out tokens) |
| Mobile Jest (`apps/mobile`) | **9/9 suites · 55/55 PASS** | Đã thêm test `OrderHistoryScreen`, `MenuAssistant` song ngữ, chấm đỏ `OperationsHome` và đồng bộ độ lệch đồng hồ GPS (`clientCore.test.js`) |
| ESLint các file sửa trong P4–P7 | **0 lỗi** | Chạy sau chỉnh sửa cuối cùng (bao gồm `clientCore.js`, `deliveryTracking.js`, `ShopScreens.jsx`) |
| Kiểm chứng GPS foreground live trên `foodordernext-staging` | **PASS** | Driver bấm `Chia sẻ vị trí` ghi `orders/8XKe1dmhX8UQMAqoPLjx/deliveryTracking/current` (`HTTP 200`, `11.0542, 106.6678`, sai số `5 m`, `p7-11a-driver-gps-shared.png`) → Khách hàng mở `Theo dõi giao món` thấy ghim tài xế trên sơ đồ (`p7-11b-customer-gps-map.png`) |
| Firebase Emulator Security Rules & Integration (`run-emulator-tests.mjs --isolated`) | **56/56 PASS** | P5 |
| Android E2E Hợp nhất trên Emulator (`android-unification-p5.py`) | **15/15 PASS** | [P5-android-smoke.json](../../artifacts/evidence/unification/P5-android-smoke.json) |
| Migration lên Firebase Staging thật (`apply-staging.mjs --apply`) | **41/41 docs · 33/33 ảnh SHA-256 · idempotency PASS** | [P6-staging-migration.json](../../artifacts/evidence/unification/P6-staging-migration.json) |
| Firebase Staging + Render HTTPS Smoke (`firebase-smoke.mjs`) | **11/11 PASS** | P6 |
| Standalone Release APK trên `foodordernext-staging` (`android-unification-p7-staging.py`) | **8/8 PASS** | [P7-staging-android-smoke.json](../../artifacts/evidence/unification/P7-staging-android-smoke.json) |

## 4. Ghi chú bàn giao & bước tùy chọn sau P7

1. **Giữ snapshot gốc để đối chiếu/rollback:** giữ nguyên `work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql` (SHA-256 `6fa7afd16bf7c7da7d43cc29441756ded485d715e7472b320ad52bc2077e3c93`).
2. **Nếu muốn bật live Google Sign-In trên chính APK mới ký này:** thêm SHA-1 `21:73:B5:79:E0:1A:A8:AC:A8:D2:FA:95:B6:C3:D9:38:EC:EA:4C:37` vào Firebase Console `foodordernext-staging` (hoặc ký lại bằng keystore gốc của nhóm nếu có).
3. **Commit & push nhánh `feat/unify-old-and-new`:** toàn bộ file thay đổi hiện đang ở working tree sạch trên nhánh `feat/unify-old-and-new` (không chứa secret, keystore, `google-services.json` release hay PII); sẵn sàng commit/merge khi bạn xác nhận.
