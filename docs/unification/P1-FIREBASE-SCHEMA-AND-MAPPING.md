# P1 — Thiết kế Schema Firebase & Mapping Dữ liệu

Cập nhật: **2026-12-07** · Nhánh: `feat/unify-old-and-new` · Căn cứ: [P0-BASELINE-AND-INVENTORY.md](P0-BASELINE-AND-INVENTORY.md), [DATA_MODEL.md](../DATA_MODEL.md), `packages/contracts/src/index.js`.

---

## 1. Quy tắc chung & truy vết migration

- Mọi document được chuyển từ SQL Server (`FoodOrderingDB_Backup.sql`, snapshot `2026-08-10T02:05:43.773Z`) đều gắn metadata truy vết:
  - `legacyId`: chuỗi ID nguồn gốc từ SQL (`String(row.id)`).
  - `legacySource`: tên bảng nguồn (ví dụ `FoodOrderingDB.Categories`, `FoodOrderingDB.Restaurants`, `FoodOrderingDB.Foods`, `FoodOrderingDB.Orders`).
  - `migrationBatchId`: mã đợt chạy migration (ví dụ `legacy-sql-v1`).
- Toàn bộ tài liệu đích phải vượt qua validation schema dùng chung của `@foodordernext/contracts` (`shopDocumentSchema`, `menuItemDocumentSchema`, `orderDocumentSchema`).
- Không giữ SQL Server chạy song song sau cutover.

---

## 2. Quy đổi tiền tệ, thời gian & trạng thái

| Quy tắc | Nguồn cũ (`FoodOrderingDB`) | Đích Firebase (`FoodOrderNext`) |
|---|---|---|
| **Tiền tệ (đã duyệt)** | USD thập phân `DECIMAL(18,2)` (`2.99`–`16.99`) | Số nguyên VND (`currency: 'VND'`): `toVnd(usd) = Math.round((usd * 25000) / 1000) * 1000`. Giữ `legacyPriceUsd` / `legacyOriginalPriceUsd` để đối chiếu. |
| **Thời gian** | SQL `DATETIME` (`YYYY-MM-DD HH:mm:ss.SSS`, sinh bởi `export_db.js` / `GETDATE()`) | Firestore `Timestamp` UTC (parse tường minh dạng UTC ISO-8601 `...Z`, không phụ thuộc múi giờ máy chạy script). |
| **Trạng thái đơn** | `'ongoing'`, `'Cancelled'`, `'Completed'` | Chuẩn UPPERCASE 8 trạng thái: `'Cancelled'` → `'CANCELLED'`, `'Completed'` → `'COMPLETED'`. Nếu gặp `'ongoing'` cũ: chuyển sang `'PENDING'` không được tự trừ kho hoặc đưa vào luồng giao sống nếu thiếu dữ liệu, gắn nhãn `isLegacyArchive: true`. |
| **Soft-delete & Active** | Không có cột `active` | Thêm `active: true` cho danh mục/quán/món migrated; dữ liệu lịch sử giữ nguyên qua snapshot. |

---

## 3. Mapping từng bảng SQL sang Firestore

### 3.1. `dbo.Categories` (5 dòng) → `categories/{categoryId}`

| Cột nguồn | Kiểu nguồn | Trường đích Firestore | Quy tắc ánh xạ |
|---|---|---|---|
| `id` | `NVARCHAR(50)` | Document ID + `legacyId` | Dòng `id='all'` bị **loại trừ ở DB** (`EXCLUDED_FILTER_SENTINEL`) vì đây là nút lọc UI "Tất cả", không phải danh mục món. 4 danh mục thật (`burger`, `dessert`, `drink`, `pizza`) giữ nguyên ID. |
| `name` | `NVARCHAR(100)` | `name`, `nameKey` | `name` giữ nguyên; `nameKey = normalizeNameKey(name)`. |
| `icon` | `NVARCHAR(50)` | `icon` | Giữ tên Ionicons (`restaurant-outline`, `ice-cream-outline`, `cafe-outline`, `pizza-outline`) cho UI cũ. |
| *(bổ sung)* | — | `sortOrder`, `active`, `legacySource`, `migrationBatchId` | `sortOrder`: `burger=1`, `pizza=2`, `drink=3`, `dessert=4`; `active: true`. |

### 3.2. `dbo.Restaurants` (7 dòng: `r1`–`r7`) → `shops/{shopId}`

| Cột nguồn | Kiểu nguồn | Trường đích Firestore | Quy tắc ánh xạ |
|---|---|---|---|
| `id` | `NVARCHAR(50)` | Document ID (`r1`..`r7`) + `legacyId` | ID không trùng với `shop1`..`shop3` của seed demo; thỏa `documentIdSchema`. |
| `name` | `NVARCHAR(100)` | `name` | Giữ nguyên tên nhà hàng (`Burger King`, `Pizza Hut`, ...). |
| `description` | `NVARCHAR(MAX)` | `description` | Giữ nguyên mô tả nhà hàng. |
| `distance` | `NVARCHAR(50)` | `distanceText`, `addressText` | `distanceText = distance` (ví dụ `"1.2 km"`); `addressText = "${name} (${distance})"` (tổng hợp có ghi chú vì SQL thiếu cột địa chỉ). |
| `rating` | `FLOAT` | `legacyRating` | Lưu riêng vào `legacyRating` để đối chiếu. `ratingSum: 0`, `ratingCount: 0`, `ratingAverage: 0` giữ đúng quy tắc `DATA_MODEL.md` (chỉ tăng từ `reviews` verified thật). |
| `image_url` | `NVARCHAR(255)` | `imagePath`, `legacyImageUrl` | Tải ảnh về, lưu Cloud Storage tại `shops/{shopId}/cover/legacy-{shopId}.{ext}` (xem mục 4) và lưu `legacyImageUrl`. |
| *(bổ sung theo contract)* | — | `ownerUid`, `location`, `active`, `acceptingOrders`, `activeOrderCount`, `openingHours`, `deliveryFeeVnd`, `createdAt`, `updatedAt` | `ownerUid`: trỏ tới merchant owner cấu hình (`legacy-merchant-owner` hoặc tài khoản merchant được chỉ định khi chạy script, đảm bảo user tồn tại & `role='merchant', active=true`). `location: null`, `active: true`, `acceptingOrders: true`, `activeOrderCount: 0`, `openingHours: { label: '08:00–22:00' }`, `deliveryFeeVnd: 15000`. |

### 3.3. `dbo.Foods` (26 dòng: `1`–`27`, khuyết `7`) → `menuItems/{foodId}`

| Cột nguồn | Kiểu nguồn | Trường đích Firestore | Quy tắc ánh xạ |
|---|---|---|---|
| `id` | `NVARCHAR(50)` | Document ID (`1`..`27`) + `legacyId` | Giữ nguyên ID chuỗi (`"1"`..`"27"`), tương thích `OrderDetails.food_id` và `documentIdSchema`. |
| `name` | `NVARCHAR(255)` | `name`, `nameKey` | `nameKey = normalizeNameKey(name)` phục vụ tìm kiếm prefix có dấu/không dấu. |
| `description` | `NVARCHAR(MAX)` | `description` | Giữ nguyên (trim). |
| `price` | `DECIMAL(18,2)` | `priceVnd`, `currency`, `legacyPriceUsd` | `priceVnd = toVnd(price)`, `currency = 'VND'`. |
| `original_price` | `DECIMAL(18,2)` | `originalPriceVnd`, `legacyOriginalPriceUsd`, `tags` | Nếu khác null (4 món: `12`, `16`, `21`, `27`): `originalPriceVnd = toVnd(original_price)` và `tags = ['flash_sale']`; ngược lại `null`, `tags = []`. |
| `rating` | `FLOAT` | `legacyRating` | Lưu riêng `legacyRating` (không coi là verified per-food rating của `FoodOrderNext`). |
| `category_id` | `NVARCHAR(50)` | `categoryId` | Kiểm tra tham chiếu tồn tại trong `categories` (`burger`, `pizza`, `drink`, `dessert`). |
| `restaurant_id` | `NVARCHAR(50)` | `shopId` | Kiểm tra tham chiếu tồn tại trong `shops` (`r1`..`r7`). |
| `delivery_time` | `NVARCHAR(50)` | `deliveryTimeText` | Giữ nguyên chuỗi (`"15-20 min"`) để hiển thị UI cũ. |
| `image_url` | `NVARCHAR(255)` | `imagePath`, `legacyImageUrl` | Upload lên `shops/{shopId}/menuPublished/{foodId}/legacy-{foodId}.{ext}` (khớp 100% `CatalogOperations.publicImage` & `customerData.imageUrl`). |
| *(bổ sung theo contract)* | — | `active`, `availablePortions`, `reservedPortions`, `soldPortions`, `optionGroups`, `revision`, `createdAt`, `updatedAt` | `active: true`, `availablePortions: 50`, `reservedPortions: 0`, `soldPortions: 0`, `optionGroups: []`, `revision: 1`. |

### 3.4. `dbo.Users` (3 dòng) → **Loại trừ PII & Auth (theo xác nhận của chủ sở hữu)**

- Theo quyết định đã xác nhận: **không** import 3 tài khoản test SQL (`id=1, 2, 5`) sang Firebase Auth, **không** chuyển `password_hash`, `verification_code`, `code_expires_at`, `email`, `phone`, `address` thật sang Firestore hoặc Git.
- Tạo bảng ánh xạ ẩn danh phục vụ đối chiếu khóa ngoại đơn cũ:
  - `Users.id = 5` → `customerUid = "legacy-archived-user-5"` (chỉ là ID tham chiếu lưu trữ cho đơn lịch sử `ORD-20E359AC`, không tạo Firebase Auth user, không chứa PII).

### 3.5. `dbo.Orders` (1 dòng) + `dbo.OrderDetails` (1 dòng) → `orders/{orderId}` + `orders/{orderId}/events/legacy-import`

| Nguồn cũ | Đích Firestore (`orders/ORD-20E359AC`) | Quy tắc ánh xạ & xử lý chênh lệch |
|---|---|---|
| `Orders.id` (`ORD-20E359AC`) | Document ID + `legacyOrderId` | Giữ nguyên `ORD-20E359AC`. |
| `Orders.user_id` (`5`) | `customerUid: "legacy-archived-user-5"` | Không lộ PII của user cũ. |
| `Orders.restaurant_id` (`r4`) | `shopId: "r4"`, `shopNameSnapshot: "KFC"` | Tra cứu tên từ `Restaurants('r4')`. |
| `Orders.order_date` (`2026-08-08 16:10:32.887`) | `createdAt`, `updatedAt`, `cancelledAt` | Parse UTC `2026-08-08T16:10:32.887Z`. |
| `Orders.status` (`'Cancelled'`) | `status: "CANCELLED"`, `statusVersion: 1` | `activeParticipantUids: []`, `stockReservation: "RELEASED"`, `voucherReservation: "NONE"`, `assignmentStatus: "UNASSIGNED"`, `assignmentVersion: 0`. |
| `OrderDetails` (`id=15`, `food_id='12'`, `qty=1`, `sub_total=11.99`) | `items: [{ lineId: 'legacy-15', foodId: '12', nameSnapshot: 'Truffle Mushroom Burger', unitPriceVnd: 300000, quantity: 1, optionsSnapshot: [], lineTotalVnd: 300000, imagePathSnapshot }]` | Snapshot giá quy đổi VND; không trừ tồn kho của món `12`. |
| `Orders.total_price` (`14.38`), `delivery_fee` (`0`), `discount` (`0`) | `subtotalVnd: 300000`, `discountVnd: 0`, `deliveryFeeVnd: 60000`, `grandTotalVnd: 360000`, `amountDueVnd: 360000`, `currency: 'VND'` | Chênh lệch `14.38 - 11.99 = 2.39 USD` (`60.000 VND`) được ghi rõ vào `deliveryFeeVnd` + `legacyPriceDiscrepancyNote` để bảo toàn tổng gốc `14.38 USD` (`360.000 VND`) mà không làm sai `subtotalVnd`. |
| `Orders.payment_method` (`Cash on Delivery`) | `paymentMethod: "COD"`, `paymentStatus: "UNPAID"` | Gắn `isLegacyArchive: true`, `legacyPaymentMethod: "Cash on Delivery"`. |
| `Orders.delivery_address` | `addressSnapshot` | Redact địa chỉ thử nghiệm: `{ receiverName: "Khách lưu trữ #5", phone: "0000000000", addressText: "Địa chỉ lưu trữ kế thừa (đã ẩn)", location: null }`. |
| *(audit)* | `orders/ORD-20E359AC/events/legacy-import` | `{ type: 'LEGACY_MIGRATED', toStatus: 'CANCELLED', statusVersion: 1, assignmentVersion: 0, actorUid: 'system-migration', actorRole: 'admin', note: 'Imported from FoodOrderingDB_Backup.sql', createdAt }`. |

---

## 4. Mapping dữ liệu nhị phân & Cloud Storage (P1.3 & P1.4)

| Loại tài nguyên nguồn | Số lượng | Bucket / Path đích Firebase Storage | Quyền đọc/ghi & Metadata |
|---|---|---|---|
| `Foods.image_url` (`images.unsplash.com`, 26 món / 20 URL duy nhất) | 26 objects | `shops/{shopId}/menuPublished/{foodId}/legacy-{foodId}.{ext}` | Chỉ backend/migration ghi. Kiểm tra magic bytes (`jpeg`/`png`/`webp`) và `size <= 5 MiB`. Metadata: `ownerUid`, `state: 'published'`, `foodId`, `legacySourceUrl`, `sha256`, `migrationBatchId`. Client đọc qua `GET /api/v1/menu-items/:foodId/image` (có ETag & kiểm `active`). |
| `Restaurants.image_url` (`images.unsplash.com`, 7 quán / 7 URL duy nhất) | 7 objects | `shops/{shopId}/cover/legacy-{shopId}.{ext}` | Chỉ backend/migration ghi. Kiểm tra magic bytes và `size <= 5 MiB`. Metadata: `ownerUid`, `state: 'published'`, `shopId`, `legacySourceUrl`, `sha256`, `migrationBatchId`. Bổ sung route/Storage read ở P4 để hiển thị ảnh quán. |
| Promo banner (`HomeScreen.jsx` dòng 153) | 1 ảnh | Giữ asset tĩnh hoặc tải về `apps/mobile/src/assets/images/promo_banner.jpg` ở P4 | Không lưu trong DB. |
| Onboarding (`onboarding_1..3.jpg`) | 3 ảnh local | Giữ nguyên trong `apps/mobile/src/assets/images/onboarding/` | Đóng gói sẵn trong APK. |

**Tổng tài sản Storage cần chuyển từ DB cũ:** **33 objects** (26 ảnh món + 7 ảnh nhà hàng), đều có checksum SHA-256 kiểm chứng khi đối soát ở P2/P3.

---

## 5. Xử lý dữ liệu nhạy cảm, lỗi & trường hợp biên (P1.5 & P1.6)

1. **Không di chuyển mật khẩu, OTP, token, secret, PII:**
   - Các cột `Users.password_hash`, `Users.verification_code`, `Users.code_expires_at`, `Users.email`, `Users.phone`, `Users.address`, `Orders.delivery_address` bị loại bỏ hoặc ẩn danh trước khi ghi Firestore/manifest/log.
2. **Dữ liệu khuyết ID:**
   - `Foods` có ID `1`..`27` nhưng khuyết `7` → giữ nguyên ID gốc theo nguồn, ghi nhận trong manifest là `26` dòng thực tế (không tự tạo món số 7 giả).
3. **Bản ghi mồ côi & toàn vẹn tham chiếu:**
   - Script P2 bắt buộc kiểm tra mọi `Foods.restaurant_id ∈ Restaurants.id`, `Foods.category_id ∈ Categories.id`, `Orders.restaurant_id ∈ Restaurants.id`, `OrderDetails.order_id ∈ Orders.id`, `OrderDetails.food_id ∈ Foods.id`; bất kỳ bản ghi mồ côi nào sẽ bị đưa vào danh sách `rejectedRecords` thay vì ghi mù.
4. **Dữ liệu trùng & chạy lại idempotent:**
   - Dùng Document ID xác định theo `legacyId` và đường dẫn Storage xác định theo `legacy-{id}.{ext}`.
   - So sánh fingerprint/manifest trong `migrationManifests/{batchId}` trước khi ghi; chạy lại trên cùng snapshot phải cho `created = 0` và không nhân đôi file hay document.
