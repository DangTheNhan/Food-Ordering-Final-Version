# P0 — Bảo toàn Baseline & Kiểm kê Dữ liệu (Unification FoodOrder_Mobile + FoodOrderNext)

Ngày kiểm kê: **2026-12-07** · Nhánh tích hợp: `feat/unify-old-and-new`.

## 1. Bảo toàn Baseline (P0.1)

### 1.1. Repository & Commit gốc

| Thành phần | Repository | Nhánh | Commit | Thời điểm commit | Bản sao local |
|---|---|---|---|---|---|
| Ứng dụng cũ (`foodOrder_Mobile`) | `https://github.com/DangTheNhan/foodOrder_Mobile.git` | `main` | `1bc4eabed01d1b975a60cf8e66396888a4538b07` | `2026-08-30T14:57:14+07:00` | `work/legacy-foodOrder_Mobile` (ngoài Git, `.gitignore`) |
| Ứng dụng mới (`FoodOrderNext`) | `https://github.com/DangTheNhan/foodOrderNext.git` | `main` (gốc tách nhánh) | `3c0f2b183a9c70a47329e125a1a8cfcf4e36325e` | Trước khi tách nhánh tích hợp | Workspace hiện tại |
| Nhánh tích hợp | `feat/unify-old-and-new` | `feat/unify-old-and-new` | Khởi tạo từ `3c0f2b1` | `2026-12-07` | Workspace hiện tại |

### 1.2. APK ổn định đã lưu & SHA-256

| Tệp APK | Môi trường | SHA-256 |
|---|---|---|
| [FoodOrderNext-v1.8-staging-arm64-x86_64-candidate.apk](../../artifacts/releases/FoodOrderNext-v1.8-staging-arm64-x86_64-candidate.apk) | Staging (`foodordernext-staging` + Render) | `0FEDEDD24DC7376BD628E9FC7E57F567F4AABF965DC4686B17890DF399CF6AAF` |
| [FoodOrderNext-v1.8-staging-x86_64-test.apk](../../artifacts/releases/FoodOrderNext-v1.8-staging-x86_64-test.apk) | Staging test x86_64 | `CD1ABCB00F4956D411C1C7713D19C806809A3BC56C36AB6109C0D909B084FF5F` |
| [FoodOrderNext-v1.8-local-x86_64-debug.apk](../../artifacts/releases/FoodOrderNext-v1.8-local-x86_64-debug.apk) | Local Emulator debug | `8AAE3E58069EAFC4500C7E770190BF0752474BDD1927291391060593405615D9` |

*(Ghi chú: trong `artifacts/` còn file untracked `artifacts/releases.rar` SHA-256 `00AF23C0A4E7DCB5C65D40E5F87F5BC6611D85021868A867C51743965AEAE7C2` chứa các bản local trước đó.)*

### 1.3. Kiểm tra baseline trước khi chỉnh sửa

Chạy trên nhánh `feat/unify-old-and-new` ngày `2026-12-07`:
- `@foodordernext/contracts`: **5/5 PASS**
- `@foodordernext/api`: **39/39 PASS**
- `scripts/seed` & `scripts/migration`: **7/7 PASS**
- `@foodordernext/mobile` (Jest): **48/48 PASS** (8 suites)

---

## 2. Kiểm kê toàn bộ nguồn dữ liệu cũ (P0.4 & P0.5)

### 2.1. Quyền sở hữu, thời điểm snapshot và nơi lưu bản sao lưu

- **Người sở hữu nguồn:** Chủ repository `DangTheNhan/foodOrder_Mobile` (tác giả commit `1bc4eab`).
- **Quyền đọc hiện tại:** Đã clone đầy đủ qua HTTPS công khai (`read-only` về workspace cục bộ). Không có thông tin kết nối tới SQL Server live nào khác trong repository (chỉ có `.env.example`).
- **Thời điểm snapshot dữ liệu:**
  - `FoodOrderingDB_Backup.sql`: sinh lúc **`2026-08-10T02:05:43.773Z`** bởi `BackendAPI/export_db.js`.
  - `FoodOrderingDB_Backup.rar`: nén cùng nội dung `FoodOrderingDB_Backup.sql` (đã giải nén kiểm chứng, chỉ khác ký tự xuống dòng CRLF/LF).
  - Commit cuối trên repo cũ: **`2026-08-30T14:57:14+07:00`** (`1bc4eab`).
- **Nơi lưu bản sao lưu local:** `work/legacy-foodOrder_Mobile/` (đã nằm trong `.gitignore`, **không commit** vào Git do chứa dữ liệu người dùng/hash trong `.sql`).

### 2.2. Kiểm kê các bảng SQL Server (`FoodOrderingDB_Backup.sql`)

Database cũ tên `FoodOrderingDB` (SQL Server, driver `mssql`), gồm **6 bảng**:

| Bảng SQL | Số dòng thực tế | Cột chính | Ghi chú & Giá trị đặc biệt cần xử lý ở P1 |
|---|---:|---|---|
| `Users` | **3** | `id` (INT IDENTITY), `name`, `email`, `password_hash`, `phone`, `address`, `role`, `avatar_url`, `verification_code`, `code_expires_at`, `is_verified` | Có `id=1, 2, 5`, đều `role='user'`; `password_hash` dùng bcrypt `$2b$10$...`; 1 tài khoản `is_verified=1` (có OTP hết hạn & địa chỉ/SĐT thử nghiệm), 2 tài khoản `is_verified=NULL`. **Không đưa email/SĐT/hash/OTP vào Git hoặc log công khai.** |
| `Categories` | **5** | `id`, `name`, `icon` | Gồm `all` (`All`), `burger` (`Burger`), `dessert` (`Desserts`), `drink` (`Drinks`), `pizza` (`Pizza`) kèm tên icon Ionicons. Lưu ý `'all'` là mục lọc UI chứ không phải danh mục món ăn thật. |
| `Restaurants` | **7** | `id`, `name`, `rating`, `distance`, `image_url`, `description` | IDs `r1`..`r7` (`Burger King`, `Pizza Hut`, `McDonald's`, `KFC`, `Starbucks`, `Domino's Pizza`, `Baskin-Robbins`). Thiếu `ownerUid`, `addressText`, tọa độ `location`, `deliveryFeeVnd`, `openingHours`, `active`, `acceptingOrders`. |
| `Foods` | **26** | `id`, `name`, `description`, `price`, `original_price`, `rating`, `image_url`, `category_id`, `restaurant_id`, `delivery_time` | IDs `1`..`27` (khuyết ID `7`). Giá `DECIMAL(18,2)` bằng USD (`2.99`–`16.99`); có 3 món có `original_price` (giảm giá Flash Sale: ID `12`, `16`, `21`). Thiếu `priceVnd`, `availablePortions`, `reservedPortions`, `soldPortions`, `optionGroups`, `active`. |
| `Orders` | **1** | `id`, `user_id`, `restaurant_id`, `order_date`, `status`, `total_price`, `delivery_address`, `payment_method`, `delivery_fee`, `discount` | 1 đơn thử nghiệm `ORD-20E359AC`: `user_id=5`, `restaurant_id='r4'`, `order_date='2026-08-08 16:10:32.887'`, `status='Cancelled'`, `total_price=14.38`, `delivery_fee=0`, `discount=0`, `payment_method='Cash on Delivery'`, địa chỉ thử nghiệm. Lưu ý lệch tổng `14.38` so với dòng `11.99` (do logic tính phí/giảm giá client cũ không lưu vào cột riêng). |
| `OrderDetails` | **1** | `id` (INT IDENTITY), `order_id`, `food_id`, `quantity`, `sub_total` | `id=15`, `order_id='ORD-20E359AC'`, `food_id='12'`, `quantity=1`, `sub_total=11.99`. |

### 2.3. Migrations / Schema / Seed script trong repo cũ

- `BackendAPI/schema.sql`: DDL tạo 6 bảng + seed tối thiểu (`5` categories, `2` restaurants `r1,r2`, `2` foods `1,2`).
- `BackendAPI/seed.js`: xóa và chèn lại `5` categories, `7` restaurants, `26` foods (trùng khớp với dữ liệu trong `FoodOrderingDB_Backup.sql`).
- `BackendAPI/alter_db.js`: script thêm cột `Restaurants.description`.
- `BackendAPI/update_img.js`: script cập nhật `Restaurants.image_url` cho `r1`.
- `BackendAPI/export_db.js`: script xuất toàn bộ schema + dữ liệu ra `FoodOrderingDB_Backup.sql`.
- Các script tiện ích dev khác: `check.js`, `cleanup.js`, `reset.js`, `test_login.js` (không chứa dữ liệu nghiệp vụ mới).

### 2.4. Media, ảnh, thư mục upload và tài nguyên tĩnh

- **Thư mục upload phía server:** **Không có** (`BackendAPI` không dùng `multer`, không có thư mục `uploads/`, không có cột `BLOB`/`VARBINARY` trong SQL).
- **URL ảnh ngoài trong DB (`FoodOrderingDB_Backup.sql`):**
  - Có tổng cộng **27 URL `images.unsplash.com` duy nhất** được tham chiếu bởi 7 nhà hàng và 26 món ăn.
  - Kiểm tra HTTP `HEAD` ngày `2026-12-07`: **27/27 URL trả HTTP 200**.
  - Ngoài ra: `HomeScreen.jsx` (dòng 153) hardcode 1 URL banner Unsplash (`photo-1504674900247-0877df9cc836`, HTTP **200**) và `schema.sql` (dòng 80) có 1 URL cũ cho `r1` (`photo-1571091718767-18b5b1457add`, HTTP **200**).
- **Ảnh đóng gói trong app (`apps/mobile/src/assets/images/onboarding/`):**
  - `onboarding_1.jpg` (`537,318` bytes)
  - `onboarding_2.jpg` (`728,617` bytes)
  - `onboarding_3.jpg` (`572,163` bytes)
- **File đính kèm khác:** Không có trong repo cũ.

### 2.5. Local Preferences, Config & Mock data phía Client cũ

- **AsyncStorage keys** (`FoodOrderingApp/src/stores/authStore.js`):
  - `userToken`: JWT 30 ngày của backend cũ (bỏ khi chuyển Firebase Auth).
  - `hasSeenOnboarding`: cờ boolean đã xem onboarding (giữ lại cho UI onboarding, tách khỏi Auth state).
- **Cấu hình client cũ** (`FoodOrderingApp/src/api/config.js`, `config.js.example`):
  - `API_URL = "http://10.0.2.2:5000/api"` và placeholder `GOOGLE_WEB_CLIENT_ID`.
- **File mock không phải dữ liệu production:**
  - `apps/mobile/src/api/mockDate.js`: 1 đơn mẫu (`Cà phê sữa`, `Bánh mì`, `150000`).
  - `apps/mobile/src/mocks/mockAccounts.js`: 2 tài khoản giả (`test@example.com`, `admin@example.com`).
  - Các file mock này cần loại bỏ khỏi đường chạy thật ở P4.

---

## 3. Blocker & Điểm cần xác nhận trước P1 / P4

Theo nguyên tắc *"không âm thầm bỏ qua; mục chưa xác định định dạng hoặc nguồn phải ghi blocker"*:

1. **Tính đầy đủ của nguồn dữ liệu cũ (Chốt cổng P0 trước P1):**
   - Trong `foodOrder_Mobile` hiện có snapshot `FoodOrderingDB_Backup.sql` (`2026-08-10`, gồm 3 user thử nghiệm, 5 danh mục, 7 quán, 26 món, 1 đơn đã hủy) và 27 URL ảnh Unsplash (đều HTTP 200).
   - **Cần xác nhận:** Đây đã là bản snapshot đầy đủ duy nhất của bản cũ, hay còn database SQL Server nào mới hơn trên máy thành viên/hosting khác có thêm đơn hàng, user hoặc ảnh cục bộ?
2. **Quy đổi tiền tệ USD → VND (Chốt ở P1):**
   - Dữ liệu `Foods` và `Orders` cũ lưu giá **USD thập phân** (`5.99`–`16.99`), trong khi `FoodOrderNext` quy định bắt buộc **số nguyên VND** (`priceVnd`, không tự quy đổi ngầm).
   - **Cần xác nhận:** Dùng bảng giá VND quy đổi tường minh (ví dụ tỷ giá cố định + làm tròn chuẩn 1.000 đ hoặc bảng giá gán tay cho 26 món) cho dữ liệu migrated, hay giữ nguyên số quy đổi được phê duyệt trong mapping P1?
3. **Chính sách di chuyển 3 tài khoản SQL cũ (Chốt ở P1):**
   - 3 dòng trong `Users` là tài khoản test/dev của tác giả (2 tài khoản chưa xác minh email, `role='user'`).
   - **Cần xác nhận:** Có import 3 tài khoản này sang Firebase Auth (qua `importUsers` BCRYPT hoặc reset) hay chỉ chuyển đổi có chọn lọc / giữ liên kết `legacyUserId` phục vụ đối chiếu đơn `ORD-20E359AC`?
4. **Thanh toán Card / E-Wallet ở UI cũ (Cổng trước P4):**
   - `PaymentScreen.jsx` cũ hiển thị `Cash on Delivery`, `Credit Card`, `E-Wallet`, nhưng `FoodOrderNext` core hiện chỉ có `COD` (`paymentMethod: 'COD'`).
   - **Quy tắc trong kế hoạch:** Nếu Card/E-Wallet chỉ là prototype, giữ giao diện lựa chọn với nhãn/trạng thái demo rõ ràng (không cho gửi đơn thật dưới danh nghĩa thanh toán online đã trừ tiền); thanh toán thật chỉ bật khi có nhà cung cấp, credentials sandbox và webhook.
