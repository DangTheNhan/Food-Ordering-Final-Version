# Báo cáo P6 — Di chuyển dữ liệu lên Firebase Staging thật (`foodordernext-staging`)

Ngày thực hiện: **2026-12-07** · Nhánh: `feat/unify-old-and-new` · Batch ID: `legacy-sql-v1`.

## 1. Cấu hình Firebase Staging giữ nguyên (không phá vỡ hiện trạng)

- **Project ID:** `foodordernext-staging` (`201222548655`), gói Spark (`billingEnabled: false`).
- **Firestore Indexes:** `21/21` chỉ mục tổng hợp ở trạng thái `READY` (không phải sửa hay xóa chỉ mục nào).
- **Firestore Security Rules:** giữ nguyên `firebase/firestore.rules`; xác minh trực tiếp bằng client SDK thật trên staging (`orders/ORD-20E359AC` bị từ chối `permission-denied` khi chưa đăng nhập).
- **Express API HTTPS:** `https://foodordernext-api-staging.onrender.com/api/v1` (`/health` HTTP `200`, smoke `11/11 PASS`).
- **Dữ liệu staging hiện có (`p09-staging-demo-v1-*`, `p08-staging-report-v1`):** bảo toàn 100% (chỉ dùng `currentDocument: { exists: false }` cho các tài liệu migration chưa tồn tại).

## 2. Kết quả chạy Migration lên `foodordernext-staging`

Script: [apply-staging.mjs](../../scripts/migration/apply-staging.mjs) · Bằng chứng đối soát & checksum: [P6-staging-migration.json](../../artifacts/evidence/unification/P6-staging-migration.json).

| Hạng mục | Dry-run trước khi ghi | Apply lên Staging thật | Dry-run xác minh Idempotency |
|---|---:|---:|---:|
| Source snapshot SHA-256 | `6fa7afd16bf7c7...e3c93` | `6fa7afd16bf7c7...e3c93` | `6fa7afd16bf7c7...e3c93` |
| Tài liệu tạo mới (`createdDocs`) | `0` (`wouldCreate: 41`) | **`41`** (`40` dữ liệu + `1` manifest) | `0` (`wouldCreate: 0`) |
| Tài liệu bỏ qua (`skippedDocs`) | `0` | `0` | **`41`** |
| Tổng tài liệu đối soát trên Firestore thật | — | **`41/41`** (`reconciliationOk: true`) | — |
| Bản ghi bị từ chối (`rejectedRecords`) | `0` | **`0`** | `0` |
| Ảnh xác minh HTTP 200 + magic bytes + SHA-256 | `33/33` | **`33/33`** | `33/33` |

### Chi tiết 41 tài liệu đã ghi lên Firestore `foodordernext-staging`
- `users/legacy-merchant-owner` (`1` tài liệu chủ sở hữu kỹ thuật cho quán migrated, không chứa PII/hash từ 3 tài khoản SQL cũ theo `D54`).
- `categories/{burger,pizza,drink,dessert}` (`4` danh mục, loại trừ `all`).
- `shops/{r1..r7}` (`7` quán: Burger King, Domino's Pizza, KFC, McDonald's, Pizza Hut, Baskin-Robbins, ...).
- `menuItems/{1..6,8..27}` (`26` món ăn quy đổi integer VND theo tỷ giá `1 USD = 25.000 VND` làm tròn nghìn đồng).
- `orders/ORD-20E359AC` + `orders/ORD-20E359AC/events/legacy-import` (`1` đơn lưu trữ lịch sử `isLegacyArchive: true`, đối soát chênh lệch `2.39 USD` thành `deliveryFeeVnd: 60000`, ẩn danh `legacy-archived-user-5`).
- `migrationManifests/legacy-sql-v1` (`1` biên bản đối soát fingerprint + danh sách 33 SHA-256 ảnh).

## 3. Xử lý ảnh trên gói Spark (`D56`)

- Kiểm tra thực tế cho thấy `foodordernext-staging` đang dùng gói **Firebase Spark miễn phí** (`billingEnabled: false`, chưa bật `firebasestorage.googleapis.com` nên không có GCS bucket).
- Để giữ nguyên cấu hình Firebase hiện có (không yêu cầu nâng cấp thanh toán Blaze) mà app staging vẫn hiển thị đầy đủ 33 ảnh thật:
  - Script P6 đặt `storageMode = "SPARK_VERIFIED_HTTPS_FALLBACK"`, để `imagePath: null` trên các doc migrated tại staging và giữ nguyên `legacyImageUrl` (đã xác minh 33/33 HTTP 200, JPEG magic bytes và SHA-256 checksum).
  - App mobile ([customerData.js](../../apps/mobile/src/services/customerData.js), [FoodCard.jsx](../../apps/mobile/src/common/organisms/FoodCard.jsx), [CatalogScreens.jsx](../../apps/mobile/src/screens/P02/CatalogScreens.jsx), [CustomerUI.jsx](../../apps/mobile/src/screens/P02/CustomerUI.jsx), [CartScreens.jsx](../../apps/mobile/src/screens/P02/CartScreens.jsx), [RestaurantsScreen.jsx](../../apps/mobile/src/screens/Home/RestaurantsScreen.jsx)) ưu tiên đọc `imagePath` (Storage qua Express khi chạy Emulator hoặc Blaze) và tự động dùng `legacyImageUrl` (chỉ chấp nhận `https://`) khi `imagePath == null`.
  - Nếu sau này dự án bật Firebase Storage (Blaze), chỉ cần chạy lại công cụ migration có bucket để tải 33 ảnh lên Storage và điền `imagePath`, không cần sửa UI.

## 4. Kiểm thử xác minh trên Staging thật & Hồi quy code

- **Truy vấn Client SDK thật lên `foodordernext-staging`:**
  - `categories where active == true orderBy sortOrder`: `6` danh mục (có đủ `burger`, `pizza`, `drink`, `dessert`).
  - `shops where active == true orderBy name`: `8` quán (có đủ `r1..r7` + `p09-staging-demo-v1-shop`).
  - `menuItems where shopId == 'r1' and active == true`: `4` món (`Classic Cheeseburger · 150.000 đ`, `Iced Caramel Macchiato · 113.000 đ`, `Spicy Chicken Sandwich · 200.000 đ`, `Veggie Burger · 225.000 đ`, đủ `legacyImageUrl`).
  - `menuItems where shopId == 'r2' and active == true`: `5` món.
  - Đọc `orders/ORD-20E359AC` không đăng nhập: bị chặn `permission-denied` đúng Security Rules.
- **Smoke Firebase Staging + Render HTTPS (`scripts/staging/firebase-smoke.mjs`):** **11/11 PASS**.
- **Hồi quy mã nguồn sau cập nhật `imageUrl` fallback:**
  - `npm test`: **55/55 PASS**.
  - `npm test --prefix apps/mobile -- --watchAll=false`: **9/9 suites, 51/51 tests PASS**.
  - ESLint 6 file mobile vừa chỉnh sửa: **0 lỗi**.

## 5. Bước tiếp theo (P7 & Cổng xác nhận)

1. **Chủ sở hữu dữ liệu kiểm tra** các quán `r1..r7` và 26 món trên Firebase Console (`foodordernext-staging`) / trên APK staging để ký xác nhận cổng P6; giữ nguyên bản backup gốc `work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql` để đối chiếu.
2. **P7 (APK Staging cuối):** build & ký APK release staging từ nhánh `feat/unify-old-and-new` trỏ thẳng `foodordernext-staging` + `https://foodordernext-api-staging.onrender.com/api/v1`, cài lên Android Emulator để nghiệm thu thực tế bản hợp nhất với dữ liệu staging thật (bao gồm Google Sign-In OAuth live, FCM thật và luồng 3 vai trò).
