# Kế hoạch Chi tiết Cập nhật Báo cáo FoodOrderNext (v1.8 → v2.0 Unified)

Ngày lập: **2026-12-07** · Đối chiếu trực tiếp với báo cáo `Report_Advanced_Mobile.docx` (bản v1.8) và bản dự án hoàn thiện **FoodOrderNext v2.0 Unified** (`feat/unify-old-and-new`, APK `FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk`, SHA-256 `0bd5742bd7e1d2b0068df80c7b8c29b7d05142e2d822f094ea034c8fc5aaa466`, API `https://foodordernext-staging-api.onrender.com/api/v1`, `AI_PROVIDER=gemini` / `gemini-3.5-flash-lite`).

Gói ảnh thay thế đi kèm:
- **`artifacts/report-update/FoodOrderNext_v2_Replacement_Screenshots.zip`** (20 ảnh PNG sạch, độ phân giải gốc, đã đặt tên sẵn theo đúng số `Figure` trong báo cáo).

---

## PHẦN 1 — DANH MỤC THAY THẾ HÌNH ẢNH (FIGURE 1 – FIGURE 25)

Giải nén `FoodOrderNext_v2_Replacement_Screenshots.zip` và thay thế theo bảng dưới đây.

| Figure trong báo cáo | Mức độ ưu tiên | Hành động | File ảnh trong file ZIP | Lý do & Ghi chú tiêu đề (Caption) mới |
|---|---|---|---|---|
| **Figure 1–7** (Kiến trúc, Stack, Use Case, ER, State Machine) | Giữ nguyên | **KHÔNG CẦN ĐỔI** | — | Kiến trúc 3 tầng, 4 vai trò, Firestore ER và State Machine vẫn đúng với bản v2.0. (Tùy chọn: sửa nhỏ trong Figure 2 từ `29 active routes` → `Bottom Tabs + 35+ routes` và Figure 3 từ `50 API / 46 mobile` → `55 API / 55 mobile`). |
| **Figure 8** (Login & Verify Email) | Nên thay ảnh trái | **THAY ẢNH TRÁI** (giữ nguyên ảnh phải *Email Verification*) | `Figure_08a_Onboarding.png` (tùy chọn thêm), `Figure_08b_Login_Google_SignIn.png` | Giao diện đăng nhập v2.0 màu đỏ `#FF4B3A` thống nhất với Onboarding và có nút `Tiếp tục với Google`. Caption: *Figure 8. Unified Onboarding/Firebase Login (with Google Sign-In) and Email Verification Gate*. |
| **Figure 9** (Customer Home & Profile) | **BẮT BUỘC THAY** | **THAY ẢNH TRÁI** *(ảnh phải Profile giữ tạm hoặc tự chụp lại 1 tấm từ tab Hồ sơ trên máy khi mở app)* | `Figure_09a_Customer_Home_Unified.png` | Ảnh cũ là giao diện nâu trơn không có ảnh món/danh mục, lệch hoàn toàn với màn hình Home đầu tiên khi demo. Ảnh mới có đủ thanh tìm kiếm, danh mục (`Burger`, `Pizza`, `Chicken`, `Drink`), ảnh quán/món thật và Bottom Tabs kèm badge thông báo. |
| **Figure 10** (Shop Menu Search/Filter) | **BẮT BUỘC THAY** | **THAY TOÀN BỘ** (ghép 2–3 ảnh ngang) | `Figure_10a_Shop_Detail_BurgerKing.png`, `Figure_10b_Shop_Menu_Real_Photos.png`, `Figure_10c_Global_Search_Migrated.png` | Ảnh cũ chỉ có 3 dòng chữ `Cơm gà / Mì rau / Trà`. Ảnh mới hiển thị quán `Burger King` (SQL migrated), thực đơn VND có ảnh món thật và màn hình Tìm kiếm toàn cục. |
| **Figure 11** (Food Detail & Favorites) | Nên thay khi mở app | **CHỤP BỔ SUNG** *(tùy chọn, mất 10 giây khi mở app)* | *(Không có trong ZIP do emulator đã tắt; ảnh cũ có thể giữ tạm nhưng đang hiện `"Chưa có ảnh món"` màu nâu)* | Khi mở app demo ngày mai, bấm vào `Classic Cheeseburger` → chụp màn hình thay ảnh trái để có ảnh burger thật thay vì ô trống `"Chưa có ảnh món"`. |
| **Figure 12** (Cart & Address Book) | **BẮT BUỘC BỎ ẢNH CŨ** | **XÓA ẢNH GIỎ HÀNG CŨ** *(có chữ `"Quán NhanNgu"`)* | *(Dùng ảnh `Figure_13a_Checkout_ServerQuote_D55.png` hoặc tự chụp 1 tấm tab Giỏ hàng Burger King khi mở app)* | **Cảnh báo quan trọng:** Ảnh giỏ hàng cũ chứa tên quán nhạy cảm `"Quán NhanNgu"` — bắt buộc xóa khỏi báo cáo học thuật. |
| **Figure 13** (COD Checkout & Order Success) | **BẮT BUỘC THAY** | **THAY CẢ 2 ẢNH** | `Figure_13a_Checkout_ServerQuote_D55.png`, `Figure_13b_Order_Success_Receipt.png` | Thể hiện giao diện Checkout v2.0 có đủ báo giá từ Render HTTPS, 3 phương thức thanh toán theo quyết định `D55` (COD đặt thật, Thẻ/Ví gắn nhãn `Demo` và khóa nút đặt) và biên lai đặt hàng mới. |
| **Figure 14** (Customer Orders) | Nên thay | **THAY / BỔ SUNG** | `Figure_14_Customer_Order_History.png` | Cho thấy danh sách đơn hàng v2.0 có ô tìm kiếm mã đơn, bộ lọc trạng thái (`Tất cả / Đang xử lý / Hoàn thành / Đã hủy`) và Bottom Bar có khoảng đệm cử chỉ Android chuẩn. (Giữ lại ảnh phải chi tiết đơn đã giao nếu muốn minh họa nút `Đánh giá đơn`). |
| **Figure 15** (Merchant Operations & Queue) | **NÊN THAY** | **THAY ẢNH TRÁI** (giữ ảnh phải xử lý đơn nếu cần) | `Figure_15a_Merchant_Shops_RedDot_Live.png` | Khoe tính năng mới nổi bật: khu vực nhà hàng quản lý đủ 7 quán migrated (`Burger King`, `KFC`, `McDonald's`...) kèm **chấm đỏ realtime (`● 1 đơn`)** báo quán đang có đơn chờ xử lý. |
| **Figure 16** (Stock & Daily COD Report) | Nên thay ảnh phải | **THAY ẢNH PHẢI** (Báo cáo ngày) | `Figure_16_Merchant_Daily_COD_Report.png` | Giao diện báo cáo doanh thu COD theo giờ Việt Nam đồng bộ theme `#FF4B3A` mới (`COD đã thu · 35.000 đ`). |
| **Figure 17** (Admin Governance) | Nên thay ảnh trái | **THAY ẢNH TRÁI** (giữ ảnh phải `Tài khoản chưa được phép truy cập`) | `Figure_17a_Admin_Operations_Home.png`, `Figure_17b_Admin_Users_Directory.png` | Thể hiện màn hình danh bạ tài khoản quản trị với bộ lọc vai trò/trạng thái giao diện `#FF4B3A` mới. |
| **Figure 18** (Order Chat & Notification Inbox) | **BẮT BUỘC THAY** | **THAY CẢ 2 ẢNH** | `Figure_18a_TwoWay_Order_Chat_Clean.png`, `Figure_18b_Notification_Inbox_Badge.png` | **Bắt buộc thay:** Ảnh chat cũ chứa `"Quán NhanNgu"`, `"Shipper DiBD"`, `"anh shipper ne hi 2 dua"`. Ảnh mới hoàn toàn lịch sự (`Cho minh them tuong ot nhe` / `Quan da nhan tin nhan tu khach`), có cả **banner thông báo nổi realtime** và **badge số chưa đọc** ở tab Thông báo. |
| **Figure 19** (Live FCM Foreground & Background) | Giữ nguyên | **GIỮ NGUYÊN** | — | Bằng chứng thực tế rất tốt về FCM foreground alert và thông báo nền không lộ PII trên thanh trạng thái Android. |
| **Figure 20** (Driver Trips & Foreground GPS) | **NÊN THAY** | **THAY CẢ 2 ẢNH** | `Figure_20a_Driver_Trips_Assigned.png`, `Figure_20b_Driver_GPS_Sharing_Active.png` | Đồng bộ giao diện `#FF4B3A` mới và chứng minh trực tiếp bản vá GPS + đồng bộ đồng hồ server trên `foodordernext-staging` (`Đã cập nhật vị trí · Cập nhật cuối · 15:59:16`). |
| **Figure 21** (Customer Live GPS Map & Stale Warning) | **NÊN THAY** | **THAY CẢ 2 ẢNH** | `Figure_21a_Customer_Tracking_5Step_LivePin.png`, `Figure_21b_Customer_Tracking_Stale_Warning.png` | Ảnh trái mới đẹp hơn hẳn bản cũ vì có thêm **Timeline tiến trình đơn hàng 5 bước realtime** + ghim tài xế xanh lá; ảnh phải chứng minh cảnh báo `"Vị trí đã cũ."` trên đơn staging thật `Burger King`. |
| **Figure 22** (AI Menu Assistant) | Nên thay ảnh trái | **THAY ẢNH TRÁI** *(hoặc giữ cả 2)* | `Figure_22_AI_Menu_Assistant_Bilingual.png` | Chứng minh AI Menu Assistant v2.0 hỗ trợ tìm món **song ngữ Việt–Anh** trên thực đơn thật `Burger King` (nhập `"Ga cay"` → gợi ý đúng `Spicy Chicken Sandwich · 200.000 đ`). |
| **Figure 23** (AI Review Insights) | Giữ nguyên | **GIỮ NGUYÊN** | — | Đã thể hiện rõ nhóm chủ đề AI Ollama và mở chi tiết đánh giá nguồn. |
| **Figure 24–25** (Charts Benchmark & Performance) | Giữ nguyên | **GIỮ NGUYÊN** | — | Số liệu benchmark 10.003 đơn và Firebase Performance Console vẫn chính xác. |

---

## PHẦN 2 — CHI TIẾT CÁC ĐOẠN NỘI DUNG CẦN SỬA TRONG WORD

Các đoạn chữ tiếng Anh bên dưới đã viết sẵn đúng văn phong học thuật của báo cáo — bạn chỉ cần tìm đúng mục và thay thế.

### 2.1. Sửa các số liệu lỗi thời & không nhất quán (Dùng Find & Replace toàn tài liệu)

| Vị trí xuất hiện | Nội dung cũ trong báo cáo | Nội dung mới cần thay |
|---|---|---|
| Abstract, Sec 1.2, Sec 5.4, Sec 6.1 | Lúc ghi `29 active routes`, lúc ghi `28 dedicated screens/tabs` | Thống nhất thành **`35+ active role-routed screens and bottom tabs`** (hoặc `over 30 role-routed screens across four role-specific bottom-tab navigators`) |
| Abstract, Table 9, Table 12 | `50 backend/contract/seed unit tests, 46 mobile Jest tests, 56 Firebase Emulator & Security Rules tests` | **`56 backend/contract/migration/seed unit tests, 55 mobile Jest tests (9 suites), 56 Firebase Emulator & Security Rules tests, plus 15 Android Emulator E2E and 8 live staging standalone APK smoke cases`** |
| Sec 2.14, Table 11, Table 12 | `FoodOrderNext-v1.8-staging-arm64-x86_64-candidate.apk (SHA-256 d2a0d595...)` | **`FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk (51,228,744 bytes, SHA-256 0bd5742bd7e1d2b0068df80c7b8c29b7d05142e2d822f094ea034c8fc5aaa466)`** pointing to **`https://foodordernext-staging-api.onrender.com/api/v1`** (Render Oregon US West, live Gemini `gemini-3.5-flash-lite`) |
| **Section 5.1 (mục 5)** *(LỖI KỸ THUẬT)* | `driverLocations/{orderId}` | **`orders/{orderId}/deliveryTracking/current`** |
| **Section 5.1 (mục 4)** *(LỖI KỸ THUẬT)* | `an in-memory review-hash cache with TTL invalidation` | **`Firestore TTL-backed caches (aiMenuCache with 5-minute TTL and aiInsightCache with 15-minute TTL)`** |
| **Table 1, 4, 5, 6** *(LỖI VỠ CỘT WORD)* | Các chuỗi có ký tự escape `` `customer \ | merchant \ `` hoặc `` `RESERVED \ | RELEASED `` bị cắt nhầm sang cột khác | Thay toàn bộ `\|` trong bảng thành `/` (ví dụ: `customer / merchant / driver / admin`, `RESERVED / RELEASED / CONSUMED`, `PENDING / PROCESSING / RETRY / SENT / FAILED / SKIPPED`) và kiểm tra lại cột Table 6 (cột cuối đang bị lặp tiêu đề `Path / Collection`). |

---

### 2.2. Các đoạn nội dung cần bổ sung / cập nhật theo từng Chương

#### A. Abstract (Trang 1)
- **Đoạn 2:** Sau cụm `Firebase Authentication`, bổ sung `(Email/Password and Google Sign-In)` và đề cập việc chuyển đổi dữ liệu an toàn từ backup SQL cũ sang Cloud Firestore.
- **Đoạn 3 (cuối Abstract) — thay câu thống kê kiểm thử bằng:**
  > *"The report presents the updated system requirements, four-actor use-case design, Firestore NoSQL schema and security architecture, a complete walkthrough of the unified mobile routes (role-specific bottom tabs and stacks) and `/api/v1` endpoints, and empirical verification results across automated suites (55 backend/contract/migration/seed unit tests, 55 mobile Jest tests across 9 suites, 56 Firebase Emulator & Security Rules tests), a 10,003-order performance benchmark, staging Firestore read-count analysis, four Firebase Performance Console traces, an idempotent SQL-to-Firestore staging migration (41 documents, 33 verified media assets), and live staging runs on `FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk`."*

#### B. Chapter 1 — Section 1.1 & 1.3 (Unified UI & Legacy Data Migration)
- **Bổ sung 1 đoạn ngắn cuối Section 1.1 (Introduction):**
  > *"To preserve visual familiarity and catalog assets from the legacy `foodOrder_Mobile` baseline without retaining SQL Server, FoodOrderNext v2.0 unifies the legacy storefront design system (`#FF4B3A` primary accent, `#F9F9F9` surface, discovery feeds, global search/filter, and onboarding) with the Firebase/Express core. An idempotent migration CLI (`scripts/migration/`) safely transforms legacy SQL backup data into Cloud Firestore (4 categories, 7 restaurants `r1..r7`, 26 dishes converted to integer VND at 1 USD = 25,000 VND under decision D54, and 1 archived receipt) while preserving payment integrity (COD-only live checkout; Card/Wallet marked as Demo and blocked from order submission under D55)."*

#### C. Chapter 2 — Sections 2.1, 2.3, 2.8 (Native Kotlin, Bottom Tabs, Google Sign-In)
- **Section 2.1 (Kotlin Native Modules) — cập nhật mô tả 2 module Kotlin:**
  > - **`DeliveryLocationPackage.kt`:** *"Combines Android's `LocationManager.GPS_PROVIDER` with `FUSED_PROVIDER` (API 31+) / `NETWORK_PROVIDER` and a 2.5-second foreground last-known fallback when `LifecycleState.RESUMED` and `ACCESS_FINE_LOCATION` are active, ensuring reliable fixes on stationary emulators and indoor devices while cancelling updates immediately on pause or destroy."*
  > - **`RuntimeConfigPackage.kt`:** *"Exposes `BuildConfig.STAGING_API_BASE_URL` and automatically reads the Android resource `default_web_client_id` generated from `google-services.json` for Google Sign-In OAuth."*
- **Section 2.3 (React Navigation v7) — bổ sung Bottom Tab Navigator:**
  > *"Alongside `NativeStackNavigator`, `PhaseOneNavigator.jsx` mounts role-specific Bottom Tab Navigators (`@react-navigation/bottom-tabs`) respecting Android system gesture insets via `useSafeAreaInsets()`: Customer (`Trang chủ`, `Giỏ hàng`, `Đơn hàng`, `Thông báo` with unread badge, `Hồ sơ`), Merchant/Admin (`Vận hành`, optional `Tài khoản`, `Thông báo`, `Hồ sơ`), and Driver (`Chuyến giao`, `Thông báo`, `Hồ sơ`)."*
- **Section 2.4 (Axios & Client Session Guard) — bổ sung 1 gạch đầu dòng:**
  > - *"Server Clock-Offset Synchronization: `clientCore.js` parses the HTTP `Date` response header from Express to compute `serverClockOffsetMs`, allowing `deliveryTracking.js` to adjust foreground GPS timestamps and automatically retry once on `422 LOCATION_TIME_INVALID` even when a handset or emulator clock drifts from server UTC."*
- **Section 2.8 (Firebase Authentication) — bổ sung Google Sign-In:**
  > *"In addition to Email/Password authentication, the mobile client integrates `@react-native-google-signin/google-signin` (`AuthService.loginWithGoogle()`), exchanging Google OAuth ID tokens via `GoogleAuthProvider.credential()` and automatically bootstrapping a verified customer profile on `/api/v1/me/bootstrap`."*

#### D. Chapter 3 — Section 3.4.2 & 3.4.3 (Schema bổ sung `legacyImageUrl`)
- Ở **Table 2 (Shops)** và **Table 3 (Menu Items)**, ghi chú thêm dòng ngắn cho trường `imagePath`:
  > *"Optional `legacyImageUrl` (verified HTTPS URL with SHA-256 manifest) serves as a read-only fallback when Cloud Storage billing is disabled on the Firebase Spark staging tier (Decision D56); when `imagePath` is populated on Storage-enabled environments, Express `/api/v1/menu-items/:foodId/image` and `/api/v1/shops/:shopId/image` take precedence."*

#### E. Chapter 4 — Sections 4.2, 4.4, 4.5, 4.6, 4.7, 4.8
- **Section 4.2.1 & 4.2.2 (Customer Home & Discovery):** Cập nhật mô tả `CustomerHome` phản ánh giao diện hợp nhất v2.0 (Onboarding, thanh tìm kiếm, danh mục chuẩn hóa gồm `Burger`, `Pizza`, `Chicken`, `Drink`, các màn hình khám phá `PopularFoodsScreen`, `RecommendedFoodsScreen`, `FlashSaleScreen`, `RestaurantsScreen`, `SearchScreen`, `FilterScreen` đọc trực tiếp từ Firestore theo từng `shopId` active để tuân thủ chặt `firestore.rules`).
- **Section 4.2.5 (Checkout & D55 Guard):** Bổ sung 1 câu về cổng bảo vệ `D55`:
  > *"To retain UI parity with the legacy payment picker while strictly preserving the COD-only core scope (D55), `CheckoutScreen` displays Cash on Delivery (active) alongside Demo Card and Demo E-Wallet options that visibly lock order submission when selected."*
- **Section 4.4.1 (Merchant Operations):** Bổ sung 1 câu về **chấm đỏ báo đơn realtime**:
  > *"`OperationsHome` attaches scoped Firestore `onSnapshot` listeners across all merchant-owned shops (`useLiveShopOrderCounts`), rendering a live red indicator dot and active order count badge (`● N đơn`) on any shop with non-terminal orders (`PENDING` through `DELIVERING`)."*
- **Section 4.5.3 (Tracking Screen):** Bổ sung 1 câu về **Timeline 5 bước realtime**:
  > *"`DeliveryTrackingScreen` pairs the North-up relative coordinate map with a real-time 5-step status timeline (`Đã đặt đơn` → `Quán đang chuẩn bị` → `Chờ tài xế lấy món` → `Đang giao hàng` → `Hoàn tất giao hàng`) and foreground clock-drift-compensated GPS updates."*
- **Section 4.6.1 (AI Menu Assistant):** Bổ sung 1 câu về **khớp từ khóa song ngữ Việt–Anh**:
  > *"Both `aiMenu.js` (server) and `menuMatcher.js` (client fallback refinement) normalize Vietnamese diacritics and map bilingual Vietnamese–English food synonyms (e.g., `gà cay` ↔ `spicy chicken`, `trà sữa` ↔ `milk tea`) so relevant dishes are matched even when `AI_PROVIDER=disabled` on staging."*
- **Table 7 (REST API Endpoint Summary) — bổ sung 1 dòng ngay dưới `GET /api/v1/menu-items/:foodId/image`:**
  - `GET /api/v1/shops/:shopId/image` | `Public (Active Shop)` | `Serve validated shop cover bytes (ETag 304)` | `customerData.shopImageUrl`
- **Table 8 (Four-Role Summary):** Ở dòng 1, sửa `YES (Firebase Auth)` → **`YES (Firebase Auth: Email/Password + Google Sign-In)`**.

#### F. Chapter 5 — Table 9, Table 11, Table 12
- **Table 9 (Automated Tests):**
  - Dòng 1 (`Contracts, API & Seed Unit Tests`): đổi `50 / 50 PASS` → **`55 / 55 PASS`** (bổ sung `migration` unit tests + bilingual AI tests).
  - Dòng 2 (`Mobile Jest & Lint Checks`): đổi `46 / 46 PASS (8 suites)` → **`55 / 55 PASS (9 suites, ESLint 0 errors)`** (bổ sung `UnificationP4.test.jsx`, `ShopReport.test.jsx`, `AiScreens.test.jsx`, `clientCore.test.js` clock-sync test).
  - Thêm 1 dòng cuối: **`Unified v2.0 Android E2E (Emulator P5 + Live Staging APK P7)`** | `15/15 Emulator E2E + 8/8 Standalone Staging APK Smoke + Live Foreground GPS E2E` | **`23 / 23 PASS + Live GPS HTTP 200`**.
- **Table 11 (Staging Runs):** Cập nhật thêm 1 dòng cho bản v2.0 cuối:
  - **`v2.0 Unified Staging Migration & Standalone APK Verification`** | `FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk` (`SHA-256 f7fc96b7...`) on `foodordernext-staging` + Render HTTPS | **`41/41 docs migrated (0 overwrites), 33/33 images SHA-256 verified; 11/11 Firebase smoke PASS; 8/8 standalone APK smoke PASS; Driver foreground GPS upload HTTP 200 (11.0542, 106.6678, ±5 m) & live customer map verified`** | **`PASS`**.
- **Table 12 (`REQ-01` – `REQ-11`):**
  - `REQ-01`: cập nhật số màn hình và bổ sung Bottom Tab Navigator.
  - `REQ-08`: cập nhật `55/55 API/Contracts/Migration`, `55/55 Mobile Jest`, `56/56 Emulator/Rules`.
  - `REQ-09`: đổi tên APK sang `FoodOrderNext-v2.0-unified-staging-arm64-x86_64.apk`.
  - `REQ-11`: đổi từ `Pending Final Sign-Off` sang `Ready for Defense` (hoặc `Verified`) sau khi nhóm hoàn tất slide.

#### G. Chapter 6 — Section 6.2 (Known Limitations)
- Có thể ghi nhận thêm 1 ý ngắn gọn, minh bạch về **Firebase Spark plan trên staging (`D56`)**:
  > *"Staging Storage Tier (`D56`): Because the cloud staging project (`foodordernext-staging`) operates on the no-cost Firebase Spark tier without a provisioned Cloud Storage bucket, migrated legacy catalog images are served via verified HTTPS `legacyImageUrl` fallbacks with SHA-256 manifests, while full Storage pending→published upload validation is verified on the Firebase Emulator Suite (`33/33` assets uploaded and served with ETag 304)."*

---

## PHẦN 3 — CHECKLIST NHANH 15 PHÚT TRƯỚC KHI XUẤT PDF NỘP TRƯỜNG

- [ ] Giải nén `FoodOrderNext_v2_Replacement_Screenshots.zip`.
- [ ] **Xóa sạch** 2 ảnh cũ có tên `"Quán NhanNgu"` / `"Shipper DiBD"` (Figure 12 & Figure 18) và thay bằng ảnh mới.
- [ ] Thay **Figure 8, 9, 10, 13, 14, 15, 16, 17, 18, 20, 21, 22** bằng bộ ảnh `#FF4B3A` trong ZIP.
- [ ] Chạy **Find & Replace** sửa:
  - `driverLocations/{orderId}` → `orders/{orderId}/deliveryTracking/current`
  - `in-memory review-hash cache` → `Firestore TTL-backed caches (aiMenuCache / aiInsightCache)`
  - `v1.8-staging-arm64-x86_64-candidate.apk` → `v2.0-unified-staging-arm64-x86_64.apk`
  - `50` / `46` unit tests → `55` / `55` unit tests
- [ ] Kiểm tra lại **Table 1, 4, 5, 6** trong Word để sửa lỗi vỡ cột do ký tự `\|`.
- [ ] Nhấn **Update Field (F9)** trên **Table of Contents**, **List of Figures**, và **List of Tables** trong Word trước khi xuất PDF.
