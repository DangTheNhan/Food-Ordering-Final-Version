# Báo cáo Nghiệm thu P5 — Hợp nhất UI cũ & Tính năng mới trên Firebase Emulator + Android Emulator

Ngày chạy: **2026-12-07** · Nhánh: `feat/unify-old-and-new` · Thiết bị: `emulator-5554` (`sdk_gphone64_x86_64`).

## 1. Môi trường & Dữ liệu kiểm thử

- **Firebase Emulators**: Auth (`127.0.0.1:9099`), Firestore (`127.0.0.1:18080`, dùng cổng riêng do tiến trình nền Steam trên host chiếm `127.0.0.1:8080`; `runtime.config.js` đã hoàn nguyên về mặc định `8080` sau kiểm thử), Storage (`127.0.0.1:9199`), dự án `demo-foodordernext`.
- **Dữ liệu đồng thời (không xung đột ID)**:
  - Seed demo `foodordernext-seed-v1`: 8 tài khoản (4 vai trò + 1 tài khoản khóa), 40 tài liệu (`shop1..shop3`, `meals/drinks`, voucher `DEMO10K`).
  - Migration SQL snapshot cũ (`scripts/migration/migrate.mjs --apply`): 40 tài liệu (`4` danh mục `burger/pizza/drink/dessert`, `7` quán `r1..r7`, `26` món, `1` đơn lưu trữ `ORD-20E359AC`, `1` owner `legacy-merchant-owner`, `1` manifest), `33/33` ảnh tải lên Storage và đối soát `reconciliation.ok = true`, `0` bản ghi bị từ chối. Bằng chứng: [P5-migrate-apply.json](../../artifacts/evidence/unification/P5-migrate-apply.json).
- **Express API**: `http://127.0.0.1:5000/api/v1` (`FIREBASE_MODE=emulator`, `fcmEnabled=false`, `AI_PROVIDER=disabled` → kiểm chứng nhãn dự phòng trung thực).
- **Ứng dụng Android**: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` kết nối Metro (`8081`).

## 2. Lỗi thật phát hiện và khắc phục trong P5

1. **Lỗi Firestore Security Rules khi tải món khám phá trên Home (`PERMISSION_DENIED`)**:
   - *Nguyên nhân*: `discoveryFoodsQuery` trước đó truy vấn `menuItems where active == true` không kèm `shopId`. Rule `firebase/firestore.rules` (dòng 66–67) yêu cầu kiểm tra `get(/databases/.../shops/$(resource.data.shopId)).data.active == true`, nên Firestore từ chối mọi truy vấn `list` không ràng buộc `shopId`.
   - *Khắc phục*: Giữ nguyên 100% Security Rules chặt chẽ; sửa `discoveryFoodsQuery` ([customerQueries.js](../../apps/mobile/src/services/customerQueries.js)) và `customerData.discoveryFoods` ([customerData.js](../../apps/mobile/src/services/customerData.js)) sang truy vấn song song theo từng quán `active` (`where('shopId', '==', shop.id)` + `where('active', '==', true)`), và truyền danh sách quán đã tải từ [CatalogScreens.jsx](../../apps/mobile/src/screens/P02/CatalogScreens.jsx).
2. **Đệm thanh trạng thái Android trên Home (`SafeAreaView`)**:
   - *Phát hiện*: Ảnh chụp đầu tiên cho thấy dòng `Xin chào,` sát thanh trạng thái do `HomeTab` tắt header mặc định.
   - *Khắc phục*: Bọc `CustomerHome` trong `SafeAreaView` (`edges={['top']}`) từ `react-native-safe-area-context` tại [CatalogScreens.jsx](../../apps/mobile/src/screens/P02/CatalogScreens.jsx) và xác nhận lại bằng ảnh chụp `03-customer-home.png`.

## 3. Kết quả kiểm thử tự động trên Android Emulator (`15/15 PASS`)

Script: [android-unification-p5.py](../../tests/e2e/android-unification-p5.py) · Biên bản JSON: [P5-android-smoke.json](../../artifacts/evidence/unification/P5-android-smoke.json).

| # | Nhóm nghiệm thu P5 | Kết quả | Bằng chứng / Ghi chú |
|---|---|---|---|
| 1 | Cold start Onboarding + Login (Email + nút Google) | **PASS** | `01-onboarding.png`, `02-login.png` |
| 2 | Từ chối tài khoản bị khóa (`locked@example.invalid`) | **PASS** | `lockedAccountRejected: true` |
| 3 | Khách đăng nhập + Home hợp nhất tải Firestore catalog + ảnh thật | **PASS** | `03-customer-home.png` (Flash Sale, Danh mục, ảnh Storage) |
| 4 | Khôi phục phiên sau `am force-stop` & mở lạnh lại | **PASS** | Giữ nguyên phiên khách, không quay lại Onboarding/Login |
| 5 | Express phục vụ ảnh migrated HTTP 200 | **PASS** | `/shops/r1/image` (133 KB), `/menu-items/1/image` (74 KB), `/menu-items/27/image` (95 KB) |
| 6 | Quán SQL migrated `r1` (`Burger King`) & thực đơn VND | **PASS** | `04-migrated-shop-r1.png`, `04b-migrated-menu-r1.png` (`Classic Cheeseburger · 150.000 đ`) |
| 7 | Tìm kiếm món migrated (`Cheeseburger`) | **PASS** | `05-search-migrated.png` |
| 8 | Yêu thích theo UID + Giỏ + Voucher `DEMO10K` + **Cổng D55** + Đặt COD + Hủy | **PASS** | `06-checkout-d55-demo-guard.png` (Thẻ & Ví hiện `Demo` và khóa `confirm-order`), `07-order-receipt.png` (đơn hủy `9yd0Yd5NJ2bj55H9UuB6`) |
| 9 | Đồng bộ trạng thái realtime đến `DELIVERING` | **PASS** | Đơn `gADwu6vSoSIU0iqYY1qb` cập nhật trực tiếp không cần tải lại |
| 10 | `DeliveryTrackingScreen` hiển thị tiến trình + sơ đồ GPS foreground | **PASS** | `08-order-tracking-live.png` |
| 11 | Chat hai chiều realtime + banner thông báo trong app | **PASS** | `09-order-chat.png` |
| 12 | Hoàn tất COD (`35.000 đ`) + mở khóa đánh giá xác minh 5 sao | **PASS** | `Bạn đã đánh giá đơn này.` |
| 13 | Hộp thư thông báo (`NotificationInbox`) | **PASS** | `09b-customer-inbox.png` |
| 14 | Trợ lý chọn món AI (`MenuAssistant`) | **PASS** | `09c-ai-assistant.png` (nhãn trung thực `Kết quả dự phòng`, gợi ý `2 × Cơm gà demo · 60.000 đ` theo menu thật) |
| 15 | Chuyển đổi 3 vai trò Quán / Tài xế / Admin | **PASS** | `10-merchant-report.png` (2 đơn trong ngày, 1 đơn COD `35.000 đ`), `11-driver-trips.png`, `12-admin-ops.png` (thấy đủ quán SQL migrated), `12b-admin-users.png` (`9` user) |

## 4. Hồi quy sau chỉnh sửa cuối cùng của P5

- `npm test` (contracts + API + seed/migration): **55/55 PASS** (`5/5` contracts, `39/39` API, `11/11` seed/migration).
- `npm test --prefix apps/mobile -- --watchAll=false`: **9/9 suites, 51/51 tests PASS**.
- ESLint trên các file sửa trong P5 (`customerQueries.js`, `customerData.js`, `CatalogScreens.jsx`): **0 lỗi**.
- `node scripts/dev/run-emulator-tests.mjs --isolated` (Firestore/Storage Security Rules + API/transaction/chat/AI integration): **56/56 PASS** (`0` fail, `0` skipped).

## 5. Giới hạn môi trường Emulator & Hạng mục chờ P6/P7 trên Staging thật

Các hạng mục sau **chưa thể chốt hoàn tất chỉ bằng Emulator** và sẽ được nghiệm thu ở P6–P7 trên `foodordernext-staging` + Render HTTPS:
1. **Google Sign-In live OAuth** (`default_web_client_id` + SHA-1 release + bật provider Google trên Firebase Console).
2. **FCM Push thật** (foreground / background / cold start với `FCM_SEND_ENABLED=true`).
3. **Firebase Performance Console traces** cho bản APK hợp nhất mới.
4. **Migration & đối soát dữ liệu SQL thật lên `foodordernext-staging`** kèm xác nhận của chủ sở hữu dữ liệu (cổng P6) và build/ký APK staging cuối (cổng P7).
