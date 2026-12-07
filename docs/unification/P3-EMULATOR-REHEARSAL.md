# P3 — Diễn tập Migration & Đối chiếu trên Firebase Emulator

Cập nhật: **2026-12-07** · Nhánh: `feat/unify-old-and-new` · Bằng chứng JSON: [P3-emulator-rehearsal.json](../../artifacts/evidence/unification/P3-emulator-rehearsal.json).

---

## 1. Phạm vi & điều kiện chạy diễn tập

- **Script chạy:** `node scripts/migration/rehearse-emulator.mjs` (khởi chạy cô lập `auth`, `firestore`, `storage` emulators trên project `demo-foodordernext`).
- **Nguồn snapshot:** `work/legacy-foodOrder_Mobile/FoodOrderingDB_Backup.sql` (SHA-256 `6fa7afd16bf7c7da7d43cc29441756ded485d715e7472b320ad52bc2077e3c93`, xuất ngày `2026-08-10T02:05:43.773Z`).
- **Quy tắc áp dụng:** [P1-FIREBASE-SCHEMA-AND-MAPPING.md](P1-FIREBASE-SCHEMA-AND-MAPPING.md) và quyết định `D54`.

---

## 2. Kết quả đối chiếu số lượng (Source vs Target)

| Bảng nguồn SQL | Số dòng nguồn | Collection đích Firestore | Số doc đích | Chênh lệch / Lý do đã phê duyệt |
|---|---:|---|---:|---|
| `Users` | 3 | `users/legacy-merchant-owner` | 1 (owner merchant) | **Loại trừ 3 user SQL** (không import auth/PII/hash theo `D54`); tạo 1 merchant owner hợp lệ cho 7 quán. |
| `Categories` | 5 | `categories/{id}` | 4 | Loại trừ `id='all'` (nút lọc UI cũ, không phải danh mục món). |
| `Restaurants` | 7 | `shops/{id}` | 7 | Đủ `r1`–`r7`. |
| `Foods` | 26 | `menuItems/{id}` | 26 | Đủ 26 món (`1`–`27`, khuyết `7` theo đúng snapshot). |
| `Orders` | 1 | `orders/{id}` | 1 | `ORD-20E359AC` (`CANCELLED`, `isLegacyArchive: true`). |
| `OrderDetails` | 1 | Nhúng `items[]` + `events/legacy-import` | 1 event | Chênh lệch `14.38 - 11.99 = 2.39 USD` ghi vào `deliveryFeeVnd: 60000` + `legacyPriceDiscrepancyNote`. |
| **Tổng Firestore** | — | — | **40 docs** | **0** bản ghi bị từ chối (`rejectedRecords: []`). |

---

## 3. Kết quả kiểm tra idempotency, Storage checksum & Rules

1. **Dry-run (`--dry-run`):** `writes = 0`, kiểm chứng tải **33/33** ảnh Unsplash (magic bytes hợp lệ, `mediaFailures: []`).
2. **Import lần 1 (`--apply`):**
   - Firestore: `createdDocs = 40`, `skippedDocs = 0`.
   - Storage: `uploadedAssets = 33`, `skippedAssets = 0` (`reconciliationOk = true`, `verifiedAssetCount = 33` tải về đối chiếu lại đúng SHA-256 và byte length).
3. **Chạy lại lần 2 (`--apply` không dùng checkpoint cũ):**
   - Firestore: `createdDocs = 0`, `skippedDocs = 40`.
   - Storage: `uploadedAssets = 0`, `skippedAssets = 33`.
   - Không nhân đôi document hay file.
4. **Express API phục vụ ảnh (`GET /api/v1/menu-items/:foodId/image`):**
   - Món `1`: HTTP `200`, `74,152` bytes, khớp SHA-256.
   - Món `12` (Flash Sale): HTTP `200`, `89,168` bytes, khớp SHA-256.
   - Món `27` (Flash Sale): HTTP `200`, `95,832` bytes, khớp SHA-256.
5. **Client Firestore SDK + Security Rules:**
   - Truy vấn `categories` (`active==true`, `sortOrder ASC`): **4** danh mục.
   - Truy vấn `shops` (`active==true`, `name ASC`): **7** quán.
   - Truy vấn `menuItems` (`r1`: **4** món theo `nameKey`; `r2`: **5** món theo `priceVnd`).
   - Đọc mẫu biên: món `8` (`8.50 USD` → `213,000 VND`), món `12` (`11.99/14.99 USD` → `300,000/375,000 VND`), đơn `ORD-20E359AC` (`CANCELLED`, `360,000 VND`).
   - Kiểm tra âm tính: user khác (`p3-customer`) và khách chưa đăng nhập bị **từ chối (`permission-denied`)** khi đọc `orders/ORD-20E359AC`; `admin` đọc kiểm toán được.

---

## 4. Lưu ý còn mở cho P4 (UI cũ + dữ liệu migrated)

- **Ảnh quán (`shops/{shopId}.imagePath`):** Dữ liệu đã lưu tại `shops/{shopId}/cover/legacy-{shopId}.jpg` trong Cloud Storage; ở **P4** cần bổ sung endpoint/helper đọc ảnh cover quán tương tự `/menu-items/:foodId/image` (vì `customerData.imageUrl()` hiện mới hỗ trợ `menuPublished`/`menu`).
- **Tài khoản mẫu chạy UI trên Emulator ở P3.6/P4:** Dữ liệu catalog migrated (`categories`, `shops`, `menuItems`) sẵn sàng đọc ngay cùng `scripts/seed` (ID không trùng nhau).
