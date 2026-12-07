# P4 — Báo cáo Tích hợp Giao diện cũ với Logic Firebase Mới

Cập nhật: **2026-12-07** · Nhánh: `feat/unify-old-and-new` · Quyết định liên quan: `D54`, `D55`.

---

## 1. Các thay đổi đã triển khai ở P4

### 1.1. Đồng nhất Design System (`Theme` cũ cho cả màn cũ & mới)
- [CustomerUI.jsx](../../apps/mobile/src/screens/P02/CustomerUI.jsx): Đồng bộ `palette` và styles (`Card`, `Tile`, `Button`, `Field`, `Choice`, `Notice`, `FoodPhoto`) về bảng màu & bo góc/shadow chuẩn của bản cũ (`#FF4B3A`, `#F9F9F9`, `#FFFFFF`, `#1A1A1A`, `#8E8E93`, `#E0E0E0`, `Theme.radius`, `Theme.shadows.light`). Nhờ đó toàn bộ màn hình `P04`–`P07` (Merchant, Driver, Admin, Chat, Inbox, AI) dùng chung hệ thống thiết kế với bản cũ.
- [PriceTag.jsx](../../apps/mobile/src/common/atoms/PriceTag.jsx) & [FoodCard.jsx](../../apps/mobile/src/common/organisms/FoodCard.jsx): Chuyển hiển thị sang **số nguyên VND** (`formatVnd`), hỗ trợ giá gốc gạch ngang + badge `%` Flash Sale, badge `Hết suất`, giải quyết ảnh từ `customerData.imageUrl(imagePath)`, và gỡ bỏ hoàn toàn `useFavoriteStore` RAM cũ.

### 1.2. Backend & Client hỗ trợ ảnh nhà hàng migrated
- [menuMedia.js](../../services/api/src/menuMedia.js), [catalogOperations.js](../../services/api/src/catalogOperations.js), [operationsRoutes.js](../../services/api/src/operationsRoutes.js), [firebase.js](../../services/api/src/firebase.js), [server.js](../../services/api/src/server.js): Thêm `shopImageReader` và endpoint công khai `GET /api/v1/shops/:shopId/image` phục vụ ảnh cover quán (`shops/{shopId}/cover/...`) khi quán `active: true` và ảnh `state: 'published'`.
- [customerData.js](../../apps/mobile/src/services/customerData.js) & [customerQueries.js](../../apps/mobile/src/services/customerQueries.js): Cập nhật `imageUrl(path)` phân giải cả `menuPublished` lẫn `cover`, bổ sung `discoveryFoods()` (truy vấn giới hạn `active == true`, không cần composite index mới) và `shopReviews()`.

### 1.3. Auth, Onboarding & Profile
- [OnboardingScreen.jsx](../../apps/mobile/src/screens/Auth/OnboardingScreen.jsx): Giữ 3 slide minh họa cũ (`onboarding_1..3.jpg`), lưu cờ `@foodordernext/has_seen_onboarding` trong `AsyncStorage` (tách khỏi Auth state).
- [SessionScreens.jsx](../../apps/mobile/src/screens/P01/SessionScreens.jsx): Khôi phục diện mạo Splash, Login (kèm Google Sign-In và nút hiện/ẩn mật khẩu), Register (kèm `PasswordStrengthIndicator`), VerifyEmail (xác minh link Firebase Auth), ResetPassword, Profile (avatar chữ cái đầu) và ChangePassword; giữ nguyên `AuthService`, `ProfileService` (`Idempotency-Key`) và `SessionContext`.

### 1.4. Khám phá Catalog, Favorites, Giỏ, Checkout & Payment (`D55`)
- [CatalogScreens.jsx](../../apps/mobile/src/screens/P02/CatalogScreens.jsx): `CustomerHome` khôi phục giao diện cũ (greeting, chuông thông báo kèm badge chưa đọc, thanh tìm kiếm, banner Flash Sale, dải danh mục Ionicons, các mục Flash Sale / Phổ biến / Gợi ý, danh sách quán đang mở kèm ảnh cover); `ShopScreen` bổ sung ảnh quán, đánh giá đã xác minh, thực đơn nổi bật và nút `Trợ lý AI chọn món`; `FoodScreen` khôi phục hero image, nút tim yêu thích theo UID, bộ đếm số lượng 1–99 và `optionGroups`; `FavoritesScreen` dùng `FoodCard` thật theo UID.
- [SearchScreen.jsx](../../apps/mobile/src/screens/Home/SearchScreen.jsx), [FilterScreen.jsx](../../apps/mobile/src/screens/Home/FilterScreen.jsx), [RestaurantsScreen.jsx](../../apps/mobile/src/screens/Home/RestaurantsScreen.jsx), [PopularFoodsScreen.jsx](../../apps/mobile/src/screens/Home/PopularFoodsScreen.jsx), [FlashSaleScreen.jsx](../../apps/mobile/src/screens/Home/FlashSaleScreen.jsx), [RecommendedFoodsScreen.jsx](../../apps/mobile/src/screens/Home/RecommendedFoodsScreen.jsx): Đã thay hoàn toàn `FoodService` cũ bằng Firestore (`customerData`, `normalizePrefix`) và tiền VND.
- [CartScreens.jsx](../../apps/mobile/src/screens/P02/CartScreens.jsx): Khôi phục thẻ giỏ hàng kèm ảnh món, stepper, tổng tạm tính VND và màn hồ sơ nhóm chức năng thật (không còn mục "Coming Soon").
- [paymentMethods.js](../../apps/mobile/src/constants/paymentMethods.js), [CheckoutScreen.jsx](../../apps/mobile/src/screens/P03/CheckoutScreen.jsx), [PaymentScreen.jsx](../../apps/mobile/src/screens/Cart/PaymentScreen.jsx): Thực hiện đúng **`D55`** — hiển thị 3 phương thức thanh toán (`COD`, `Credit Card`, `E-Wallet`), chỉ cho đặt đơn thật bằng **COD** (`POST /api/v1/orders` với `Idempotency-Key` & `expectedQuoteKey`), gắn nhãn **Demo** rõ ràng và khóa nút đặt thật khi chọn Card/E-Wallet.

### 1.5. Đơn hàng, Tracking & Điều hướng
- [OrderScreens.jsx](../../apps/mobile/src/screens/P03/OrderScreens.jsx): Khôi phục màn thành công vòng xanh đồng tâm, lịch sử đơn có thanh tìm kiếm & chip lọc trạng thái, chi tiết đơn đầy đủ và màn chọn sao đánh giá.
- [DeliveryTrackingScreen.jsx](../../apps/mobile/src/screens/P06/DeliveryTrackingScreen.jsx): Tích hợp timeline tiến trình giao hàng trực tiếp theo `order.status` realtime + sơ đồ tọa độ GPS foreground + nhãn stale + lối vào `OrderChat` (bỏ hoàn toàn dữ liệu mock cố định của bản cũ).
- [PhaseOneNavigator.jsx](../../apps/mobile/src/navigation/PhaseOneNavigator.jsx): Nối luồng `Onboarding` → `Login/Register/ResetPassword`, `CustomerTabs` (`CustomerHome` header gọn theo thiết kế mới), và mount đầy đủ `Search`, `FilterModal`, `Restaurants`, `PopularFoods`, `FlashSale`, `RecommendedFoods`, `Payment` cùng toàn bộ stack `P01`–`P07`.

---

## 2. Kết quả kiểm thử đã chạy sau chỉnh sửa P4

| Kiểm thử | Kết quả | Chi tiết |
|---|---|---|
| `npm test` (contracts + API + seed/migration) | **55/55 PASS** | `@foodordernext/contracts` **5/5**, `@foodordernext/api` **39/39**, `scripts/seed` & `scripts/migration` **11/11**. |
| `npm test --prefix apps/mobile -- --watchAll=false` | **9 suites / 51 tests PASS** | Bao gồm suite mới [UnificationP4.test.jsx](../../apps/mobile/__tests__/UnificationP4.test.jsx) kiểm tra `formatVnd`, `PriceTag`, `imageUrl` (món + cover quán) và `D55` Demo guard trên `CheckoutScreen`. |
| ESLint (`lint:p01`, `lint:p02`, P03/P06/Home/Cart/Auth/common) | **0 errors** | Chạy sạch ở `apps/mobile` (`0 errors`, 9 warnings minor `no-void`/`no-inline-styles`). |
| `node scripts/migration/rehearse-emulator.mjs` | **PASS (exit 0)** | Đạt cả 40 docs + 33 ảnh Storage, idempotent rerun (`0` duplicate), `GET /menu-items/{1,12,27}/image` và `GET /shops/{r1,r4}/image` trả HTTP `200` khớp SHA-256, Rules/queries đạt. |
| `node scripts/dev/run-emulator-tests.mjs --isolated` | **56/56 PASS** | Toàn bộ bộ hồi quy Emulator & Rules (`P01`–`P07`, Storage Rules, Security Rules). |
| Android Debug Build (`:app:assembleDebug` `x86_64`) | **BUILD SUCCESSFUL** | Biên dịch native & Kotlin/Java thành công (`1m 21s`). |
| Metro Android JS Bundle (`react-native bundle`) | **PASS (exit 0)** | Đóng gói sạch `index.js` không lỗi import/syntax. |

---

## 3. Việc còn lại thuộc P5 / P6 / P7 (Chưa đóng trong phiên này)

1. **P5 / P3.6 — Kiểm thử UI thực tế trên Android Emulator (`emulator-5554`):** Cài bản APK debug/staging lên Android Emulator kết nối Firebase Emulator + Express API chạy dữ liệu migrated (`r1`–`r7`, 26 món) và kiểm tra trực quan từng màn hình (Customer, Merchant, Driver, Admin, Google Sign-In, FCM, AI).
2. **P6 — Di chuyển Staging & Cutover có kiểm soát:** Chạy `migrate.mjs` lên `foodordernext-staging` (khi có quyền/service-account staging & xác nhận từ chủ dữ liệu), đối soát counts/checksums và smoke test 3 vai trò trên staging.
3. **P7 — Build APK Staging cuối & Hồi quy:** Build APK staging ký bằng keystore nhóm (`docs/PLAN_APK_GOOGLE_SIGNIN.md`), lưu SHA-256, video demo và bằng chứng cuối.
