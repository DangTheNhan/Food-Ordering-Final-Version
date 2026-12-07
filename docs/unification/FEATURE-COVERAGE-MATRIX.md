# Bảng Đối Chiếu Tính Năng & Màn Hình (Feature Coverage Matrix)

Cập nhật: **2026-12-07** · Nhánh: `feat/unify-old-and-new`.
Phân loại hành động hợp nhất:
- **KEEP_UI_REPLACE_LOGIC**: Giữ layout/design system màn hình cũ, thay toàn bộ data source/store/API bằng Firebase Auth, Firestore và Express `/api/v1`.
- **MERGE_CONSOLIDATE**: Gộp nhiều màn tương đương của bản cũ hoặc hợp nhất màn trùng giữa bản cũ và `P01..P07`, giữ trải nghiệm cũ làm nền.
- **NEW_UI_OLD_DESIGN**: Tính năng mới của `FoodOrderNext` chưa có màn cũ; dựng lại UI theo `Theme` cũ (`#FF4B3A` / `#FA4A0C`, bo góc, shadow, typography).
- **REPLACE_MOCK_WITH_REAL**: Thành phần cũ là mock/placeholder, thay bằng dữ liệu thật hoặc gắn nhãn demo rõ ràng nếu chưa kích hoạt.

---

## 1. Màn hình & Route phía Mobile

### 1.1. Nhóm màn hình cũ (27 file trong `apps/mobile/src/screens/{Auth,Home,Cart,Order,Profile,Settings}`)

| ID | Màn cũ (`src/screens/...`) | Route cũ | Màn tương ứng ở `FoodOrderNext` (`P01..P07`) | Hành động hợp nhất | Trạng thái | Bằng chứng mục tiêu |
|---|---|---|---|---|---|---|
| U01 | `Auth/SplashScreen.jsx` | `Splash` | `SessionGateScreen` (`P01/SessionScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ splash branding + fade animation; thay `authStore.hydrate()` bằng `SessionContext` (`onAuthStateChanged` + `GET /me` / bootstrap) + kiểm tra `hasSeenOnboarding`. | VERIFIED_EMULATOR | `P5-android-smoke.json` (cold start + force-stop restore) |
| U02 | `Auth/OnboardingScreen.jsx` | `Onboarding` | Chưa có ở `P01..P07` | **KEEP_UI_REPLACE_LOGIC**: Giữ 3 slide & ảnh `src/assets/images/onboarding/*`; lưu cờ `hasSeenOnboarding` ở AsyncStorage; hoàn tất chuyển `Login`. | VERIFIED_EMULATOR | `01-onboarding.png` + `P5-android-smoke.json` |
| U03 | `Auth/LoginScreen.jsx` | `Login` | `LoginScreen` (`P01/SessionScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ layout form + nút Google cũ; thay JWT/mockLogin bằng `AuthService.login()` + `AuthService.loginWithGoogle()` (`default_web_client_id`) + link `ResetPassword` & `Register`. | VERIFIED_EMULATOR_NEEDS_STAGING | Email/Pass + locked rejection + nút Google (`02-login.png`); Google OAuth live chờ P7 staging |
| U04 | `Auth/RegisterScreen.jsx` | `Register` | `RegisterScreen` (`P01/SessionScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ UI + `PasswordStrengthIndicator`; thay `/auth/register` bằng `AuthService.register()` (Firebase Auth + bootstrap `customer`). | VERIFIED_EMULATOR | P01 auth smoke + `UnificationP4.test.jsx` |
| U05 | `Auth/EmailVerificationScreen.jsx` | `EmailVerification` | `VerifyEmailScreen` (`P01/SessionScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ khung UI hướng dẫn xác minh; thay ô nhập OTP 6 số (backend cũ dùng Nodemailer OTP) bằng cơ chế link xác minh Firebase Auth (nút `Kiểm tra lại`, `Gửi lại email`, `Đăng xuất`). | VERIFIED_EMULATOR | P01 auth smoke + unit API tests |
| U06 | *(Mới từ Auth)* | — | `ResetPasswordScreen` (`P01/SessionScreens.jsx`) | **NEW_UI_OLD_DESIGN**: Bổ sung màn khôi phục mật khẩu theo style `AuthLayout` cũ (`AuthService.resetPassword`). | VERIFIED_EMULATOR | P01 auth smoke + Jest |
| U07 | `Home/HomeScreen.jsx` | `HomeMain` | `CustomerHome` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ greeting, search bar, promo banner, category chips, sections (Popular, Flash Sale, Recommended, Nearby Restaurants); nối Firestore catalog + chuông thông báo thật (`NotificationInbox` + badge chưa đọc) + lối vào `MenuAssistant` AI. | VERIFIED_EMULATOR | `03-customer-home.png` + `P5-android-smoke.json` |
| U08 | `Home/SearchScreen.jsx` | `Search` | `MenuScreen` mode `name` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ giao diện Search + chip gợi ý; thay `FoodService.searchFoods` (SQL LIKE) bằng Firestore query `nameKey` prefix + phân trang cursor theo `API_CONTRACT`, tắt tổ hợp không hỗ trợ. | VERIFIED_EMULATOR | `05-search-migrated.png` (`Classic Cheeseburger`) |
| U09 | `Home/FilterScreen.jsx` | `Filter` (modal) | Bộ lọc trong `MenuScreen` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ modal UI; chỉ giữ chế độ lọc hợp lệ với Firestore (`categoryId`, `priceVnd` range/sort, `rating` quán nếu index hỗ trợ); ẩn/nhãn rõ tiêu chí chưa hỗ trợ (`q + price`, `deliveryTime`). | VERIFIED_EMULATOR | `UnificationP4.test.jsx` + `04b-migrated-menu-r1.png` |
| U10 | `Home/FoodDetailScreen.jsx` | `FoodDetail` | `FoodScreen` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ hero image overlay + content sheet + stepper; hiển thị giá VND nguyên, suất còn (`availablePortions`), `optionGroups` nếu có, nút yêu thích theo UID và thêm giỏ qua `PUT /api/v1/me/cart` (chống trùng quán). | VERIFIED_EMULATOR | `P5-android-smoke.json` (toggle-favorite + add-to-cart) |
| U11 | `Home/MenuScreen.jsx` | `Menu` | `MenuScreen` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ UI danh mục chip + search + list `FoodCard`; nối query Firestore có cursor pagination theo shop/category. | VERIFIED_EMULATOR | `04b-migrated-menu-r1.png` + emulator rules tests |
| U12 | `Home/PopularFoodsScreen.jsx` | `PopularFoods` | Gộp logic từ `FoodCatalog` (`P02`) | **KEEP_UI_REPLACE_LOGIC**: Giữ layout màn cũ; tải món active sắp theo `soldPortions` hoặc `rating` thật (chỉ dùng trường có index kiểm chứng, bỏ `ORDER BY NEWID()`). | VERIFIED_EMULATOR | `03-customer-home.png` + `UnificationP4.test.jsx` |
| U13 | `Home/FlashSaleScreen.jsx` | `FlashSale` | Gộp logic từ `FoodCatalog` (`P02`) | **KEEP_UI_REPLACE_LOGIC**: Giữ UI Flash Sale + nhãn ưu đãi cho món có `originalPriceVnd > priceVnd` hoặc voucher thật (không giả lập giảm giá không kiểm chứng ở server). | VERIFIED_EMULATOR | `03-customer-home.png` (`-20%`, `-11%` giá VND migrated) |
| U14 | `Home/RecommendedFoodsScreen.jsx` | `RecommendedFoods` | Gộp logic từ `FoodCatalog` (`P02`) | **KEEP_UI_REPLACE_LOGIC**: Giữ màn đề xuất thông thường (dựa trên rating/chọn lọc từ catalog thật, không gắn nhãn AI) + nút mở `MenuAssistant` AI thật. | VERIFIED_EMULATOR | `03-customer-home.png` + `09c-ai-assistant.png` |
| U15 | `Home/RestaurantsScreen.jsx` | `Restaurants` | `CustomerHome` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ card danh sách quán cũ; đọc `shops` active + phân trang cursor + trạng thái mở/đóng nhận đơn (`acceptingOrders`). | VERIFIED_EMULATOR | `P5-android-smoke.json` (`shop1..3` + `r1..r7`) |
| U16 | `Home/RestaurantDetailScreen.jsx` | `RestaurantDetail` | `ShopScreen` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ hero image + info quán cũ; bổ sung thực đơn của quán, phí giao VND, rating đã xác minh, review công khai và nút `Trợ lý chọn món (AI)`. | VERIFIED_EMULATOR | `04-migrated-shop-r1.png` (`Burger King`, ảnh Storage HTTP 200) |
| U17 | `Home/FavoriteScreen.jsx` | `Favorite` | `FavoritesScreen` (`P02/CatalogScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ card grid/list cũ; thay `useFavoriteStore` RAM bằng `users/{uid}/favorites` Firestore + `PUT/DELETE /api/v1/me/favorites/:foodId`, xử lý món bị ẩn/hết bán. | VERIFIED_EMULATOR | `P5-android-smoke.json` + emulator tests |
| U18 | `Cart/CartScreen.jsx` | `CartMain` | `CartScreen` (`P02/CartScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ card món + summary sheet cũ; thay `useCartStore` RAM bằng `users/{uid}/carts/active` + `PUT/DELETE /api/v1/me/cart` (`expectedCartVersion`, VND nguyên, max 20 dòng, 1 quán). | VERIFIED_EMULATOR | `P5-android-smoke.json` + emulator tests |
| U19 | `Cart/CheckoutScreen.jsx` | `Checkout` | `CheckoutScreen` (`P03/CheckoutScreen.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ UI chọn địa chỉ, phương thức giao, ghi chú, summary; nối `Addresses` (`users/{uid}/addresses`), nhập mã voucher, gọi `POST /api/v1/orders/quote` tính giá từ server. | VERIFIED_EMULATOR | `06-checkout-d55-demo-guard.png` (`DEMO10K` -> `25.000 đ`) |
| U20 | `Cart/PaymentScreen.jsx` | `Payment` | Gộp phần xác nhận đặt vào `CheckoutScreen` (`P03`) | **KEEP_UI_REPLACE_LOGIC + D55**: Giữ 3 lựa chọn (`COD`, `Thẻ`, `Ví`); chỉ **COD** đặt đơn thật qua `POST /api/v1/orders`. **Card/E-Wallet** gắn nhãn `Demo · Chưa hỗ trợ thanh toán online thật` và khóa nút đặt đơn thật. | VERIFIED_EMULATOR | `06-checkout-d55-demo-guard.png` + `UnificationP4.test.jsx` |
| U21 | `Cart/OrderSuccessScreen.jsx` | `OrderSuccess` | `OrderSuccessScreen` (`P03/OrderScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ animation/card thành công cũ; chỉ điều hướng vào sau khi `POST /api/v1/orders` commit; hiển thị mã đơn + tổng tiền VND thật + nút theo dõi đơn. | VERIFIED_EMULATOR | `07-order-receipt.png` |
| U22 | `Cart/TrackOrderScreen.jsx` | `TrackOrder` | `DeliveryTrackingScreen` (`P06`) + `OrderDetailScreen` (`P03`) | **REPLACE_MOCK_WITH_REAL**: Giữ UI timeline stepper + card tài xế cũ; **bỏ hoàn toàn** `MOCK_COURIER`, `MOCK_ESTIMATED_TIME`, `CURRENT_STEP_INDEX = 1`; nối listener `orders/{id}` + `deliveryTracking/current` + stale timestamp + sơ đồ tọa độ & chat. | VERIFIED_EMULATOR | `08-order-tracking-live.png` |
| U23 | `Order/OrderHistoryScreen.jsx` | `OrderHistory` | `OrderHistoryScreen` (`P03/OrderScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ search + filter chips + order cards cũ; ánh xạ filter sang 8 trạng thái chuẩn (`PENDING..COMPLETED/CANCELLED/REJECTED`), đọc Firestore cursor + realtime trang đầu. | VERIFIED_EMULATOR | `P5-android-smoke.json` + emulator tests |
| U24 | `Order/OrderDetailScreen.jsx` | `OrderDetail` | `OrderDetailScreen` (`P03/OrderScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ layout card chi tiết món & tổng tiền cũ; nối listener `orders/{id}` + `events`, hủy `PENDING` qua `POST /orders/:id/cancel`, nút `TrackOrder`, `OrderChat`, `Review`. | VERIFIED_EMULATOR | `P5-android-smoke.json` (cancel + live DELIVERING + review) |
| U25 | `Profile/ProfileScreen.jsx` | `ProfileMain` | `ProfileScreen` & `CustomerAccountScreen` (`P01/P02`) | **KEEP_UI_REPLACE_LOGIC**: Giữ avatar chữ cái + info card + action rows cũ; bỏ "Coming Soon" ở địa chỉ/thông báo, nối thẳng tới `Addresses`, `OrderHistory`, `Notifications`, `NotificationSettings`, `Help/Support`, `EditProfile`, `ChangePassword`, `Logout`. | VERIFIED_EMULATOR | `P5-android-smoke.json` (logout & chuyển 4 vai trò) |
| U26 | `Profile/EditProfileScreen.jsx` | `EditProfile` | `EditProfileScreen` (`P01/SessionScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ form cũ; bỏ sửa `email` / `address` tự do không đúng contract (đổi sang `displayName`, `phone`, liên kết sang `Addresses`), gọi `PATCH /api/v1/me` với `Idempotency-Key`. | VERIFIED_EMULATOR | P01 smoke + API unit tests |
| U27 | `Profile/ChangePasswordScreen.jsx` | `ChangePassword` | `ChangePasswordScreen` (`P01/SessionScreens.jsx`) | **KEEP_UI_REPLACE_LOGIC**: Giữ form + strength indicator cũ; gọi `AuthService.changePassword()` (Firebase re-auth), chỉ hiện cho tài khoản provider `password`. | VERIFIED_EMULATOR | P01 auth smoke + Jest |
| U28 | `Settings/SettingsScreen.jsx` | `Settings` | `SettingsScreen` (`P02`) + `NotificationSettings` (`P05`) | **KEEP_UI_REPLACE_LOGIC**: Giữ grouped settings cards cũ; thay toggle giả bằng `PATCH /api/v1/me/settings`, trạng thái OS notification permission + FCM device token (`PUT/DELETE /me/devices`), mở `SupportAbout`. | VERIFIED_EMULATOR_NEEDS_STAGING | Local settings PASS; FCM push thật kiểm tra lại trên APK staging P7 |

---

### 1.2. Nhóm tính năng mới của `FoodOrderNext` (Chưa có màn trong `foodOrder_Mobile`)

| ID | Route/Component hiện có (`P01..P07`) | Vai trò | Nghiệp vụ | Hành động hợp nhất | Trạng thái |
|---|---|---|---|---|---|
| N01 | `CustomerAddresses`, `CustomerAddressForm` (`P02/AccountScreens.jsx`) | Customer | Sổ địa chỉ (tối đa 20 mục, mặc định, tọa độ GPS/manual) | **NEW_UI_OLD_DESIGN**: Thiết kế theo card/input/button `Theme` cũ. | VERIFIED_EMULATOR |
| N02 | `NotificationInbox` (`P05/ChatInboxScreens.jsx`) + Banner nổi | All roles | Hộp thư thông báo realtime, đánh dấu đã đọc, badge tab, deep link theo quyền | **NEW_UI_OLD_DESIGN**: Thiết kế list card + unread dot theo `Theme` cũ. | VERIFIED_EMULATOR_NEEDS_STAGING |
| N03 | `OrderChatScreen` (`P05/ChatInboxScreens.jsx`) | Customer / Merchant / Driver / Admin(read) | Chat 2 chiều theo đơn (`POST /orders/:id/messages`, listener + cursor 30) | **NEW_UI_OLD_DESIGN**: Bong bóng chat theo `Theme.colors.primary` / surface cũ. | VERIFIED_EMULATOR |
| N04 | `MenuAssistant` (`P07/MenuAssistant.jsx`) | Customer | AI 1: Trợ lý chọn món theo nhu cầu/ngân sách/số người (`POST /ai/menu-assistant`) | **NEW_UI_OLD_DESIGN**: Form nhu cầu + thẻ gợi ý món + xác nhận thêm giỏ theo `Theme` cũ. | VERIFIED_EMULATOR |
| N05 | `ReviewScreen` (`P03/OrderScreens.jsx`) | Customer | Đánh giá 1–5 sao + nhận xét sau `COMPLETED + COD_CONFIRMED` | **NEW_UI_OLD_DESIGN**: Modal/màn chọn sao + input theo `Theme` cũ. | VERIFIED_EMULATOR |
| N06 | `HelpScreen` (`P02/AccountScreens.jsx`) | All roles | Trợ giúp & thông tin ứng dụng thật (thay thế placeholder) | **NEW_UI_OLD_DESIGN**: Giữ style Settings/Profile cards cũ. | VERIFIED_EMULATOR |
| N07 | `OperationsHome`, `OperationsShop`, `ShopSettings` (`P04/ShopScreens.jsx`) | Merchant / Admin | Dashboard vận hành quán, bật/tắt nhận đơn, giờ mở cửa, phí giao | **NEW_UI_OLD_DESIGN**: Dựng bằng card/header/button `Theme` cũ. | VERIFIED_EMULATOR |
| N08 | `MerchantQueue`, `MerchantOrderDetail`, `AssignDriver`, `ShopDrivers` (`P04/QueueScreens.jsx`) | Merchant / Admin | Hàng đợi đơn realtime, nhận/từ chối/chế biến/sẵn sàng, gán tài xế đã duyệt | **NEW_UI_OLD_DESIGN**: Dựng tabs filter + card đơn + sheet chọn tài xế theo `Theme` cũ. | VERIFIED_EMULATOR |
| N09 | `MerchantMenu`, `MenuItemEditor`, `StockEditor` (`P04/MenuScreens.jsx`) | Merchant / Admin | CRUD món, upload ảnh Storage, options, điều chỉnh suất tồn kho | **NEW_UI_OLD_DESIGN**: Dựng form/list `Theme` cũ. | VERIFIED_EMULATOR |
| N10 | `ShopReport` (`P04/ShopScreens.jsx`) | Merchant / Admin | Báo cáo ngày (số đơn, COMPLETED, COD confirmed, cursor `includeTotals=false`) | **NEW_UI_OLD_DESIGN**: Thẻ KPI + danh sách đơn theo `Theme` cũ. | VERIFIED_EMULATOR |
| N11 | `ReviewInsights` (`P07/ReviewInsights.jsx`) | Merchant / Admin | AI 2: Phân tích đánh giá theo khoảng ngày, dẫn nguồn `reviewId` | **NEW_UI_OLD_DESIGN**: Card chủ đề khen/chê + trích dẫn nguồn theo `Theme` cũ. | VERIFIED_EMULATOR |
| N12 | `DriverTrips`, `DriverOrderDetail`, `DriverLocation` (`P05/P06`) | Driver | Danh sách chuyến được gán (`driverUid`), nhận chuyến, lấy món, GPS foreground, thu COD atomic | **NEW_UI_OLD_DESIGN**: Dựng giao diện chuyến giao + banner GPS theo `Theme` cũ. | VERIFIED_EMULATOR |
| N13 | `AdminUsers`, `AdminUser`, `ApproveDriver` (`P04/AdminScreens.jsx`) | Admin | Tìm/lọc người dùng, cấp vai trò, khóa/mở tài khoản, duyệt tài xế theo quán | **NEW_UI_OLD_DESIGN**: Dựng màn quản trị theo `Theme` cũ. | VERIFIED_EMULATOR |

---

## 2. Backend, State Management & Rules

| Thành phần cũ (`foodOrder_Mobile`) | Thành phần mới (`FoodOrderNext`) | Quyết định | Ghi chú |
|---|---|---|---|
| `BackendAPI/routes/auth.js` (JWT + bcrypt + Nodemailer OTP + OAuth backend) | Firebase Auth SDK + `POST /api/v1/me/bootstrap` + `services/api/src/auth.js` | **REPLACE** | Không giữ route JWT/OTP song song |
| `BackendAPI/routes/users.js` | `GET/PATCH /api/v1/me`, `customerRoutes.js`, `adminOperations.js` | **REPLACE** | Kiểm tra `users/{uid}.active/role`, cấm tự sửa role/email |
| `BackendAPI/routes/categories.js`, `foods.js`, `restaurants.js` | Firestore client query (`customerQueries.js`) + `operationsRoutes.js` | **REPLACE** | Có cursor pagination, `nameKey` prefix, composite index |
| `BackendAPI/routes/orders.js` (client gửi `total_price`, không kiểm quyền status) | `services/api/src/orders.js` + `orderPricing.js` + `orderRoutes.js` | **REPLACE** | Transaction giữ suất/voucher, idempotency, state machine 8 trạng thái, COD atomic |
| `BackendAPI/db.js` (`mssql` SQL Server) | `services/api/src/firebase.js` (Firestore + Storage + FCM) | **REPLACE** | Không chạy SQL Server song song sau cutover |
| `apps/mobile/src/stores/{authStore,cartStore,favoriteStore,filterStore}.js` | `SessionContext` + Firestore scoped listeners/queries + API mutations | **REPLACE / REFACTOR** | `authStore.js` đã là alias `SessionContext`; thay nốt `cartStore` & `favoriteStore` bằng dữ liệu theo UID, giữ `filterStore` thuần UI nếu cần |
| `apps/mobile/src/services/{FoodService,OrderService}.js` | `customerData.js`, `orderData.js`, `operationsData.js`, `realtimeData.js`, `aiData.js` | **REPLACE** | Loại bỏ endpoint Express cũ (`/foods`, `/restaurants`, `/orders`) khỏi app |
| Chưa có trong bản cũ | `firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json` | **KEEP_NEW** | Áp dụng đầy đủ bảo mật deny-by-default cho client |
| Chưa có trong bản cũ | `services/api/src/{aiGateway,aiMenu,aiReviews,outboxWorker,locationTracking,orderChat}.js` | **KEEP_NEW** | Giữ nguyên kiến trúc server tin cậy & AI/FCM/GPS |

---

## 3. Phân quyền theo vai trò

| Vai trò | Phạm vi bản cũ | Phạm vi sau hợp nhất (`FoodOrderNext`) |
|---|---|---|
| `customer` | Mọi user (`role='user'`) — tự đăng ký, xem món, đặt đơn, xem lịch sử | Tự đăng ký / Google Sign-In; quản lý hồ sơ, sổ địa chỉ, yêu thích, giỏ, đặt COD, hủy `PENDING`, theo dõi vị trí khi `DELIVERING`, chat, review, AI `MenuAssistant`, nhận thông báo. |
| `merchant` | Không có UI/API | Quản lý quán được gán (`shops.ownerUid`), CRUD món/ảnh/tồn kho, xử lý hàng đợi đơn (`ACCEPTED/PREPARING/READY_FOR_PICKUP/REJECTED`), phân công tài xế đã duyệt, chat, báo cáo ngày, AI `ReviewInsights`. |
| `driver` | Không có UI/API | Chỉ xem chuyến được phân công (`driverUid`), nhận chuyến (`accept-assignment`), lấy món (`pickup`), gửi GPS foreground khi `DELIVERING`, chat, hoàn tất + xác nhận thu COD (`complete`). |
| `admin` | Chỉ có dòng comment trong docs | Quản trị user/role/active (`adminUsers`), duyệt tài xế theo quán (`shops/{id}/drivers`), hỗ trợ từ chối/gán tài xế và đọc báo cáo/chat theo `API_CONTRACT`. |
