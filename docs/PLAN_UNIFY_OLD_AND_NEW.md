# Kế hoạch hợp nhất FoodOrder cũ và FoodOrderNext

## Mục tiêu

Giữ giao diện và toàn bộ chức năng của ứng dụng cũ, tích hợp các tính năng của FoodOrderNext, đồng thời chuyển đầy đủ dữ liệu cũ sang Firebase. Giao diện cũ là nền cho màn hình trùng nhau. Tính năng mới chưa có màn tương ứng sẽ có UI mới theo cùng design system.

Firebase là nền tảng dữ liệu chính gồm Firebase Auth, Cloud Firestore, Cloud Storage, FCM và Performance Monitoring. Express tiếp tục xử lý nghiệp vụ phía server, xác minh Firebase ID token, quyền, giao dịch đơn hàng, COD và AI. Không thêm SQL làm nguồn dữ liệu chạy song song sau cutover.

## Nguyên tắc không mất dữ liệu và tính năng

- Lập inventory trước khi sửa hoặc di chuyển dữ liệu.
- Không xóa, ghi đè hay chuyển nguồn cũ trước khi có bản sao lưu đã kiểm tra và đối chiếu migration đạt.
- Chuyển cả record, quan hệ, ảnh, file đính kèm và metadata; không chỉ chuyển dữ liệu đang hiển thị trên UI.
- Giữ ID nguồn trong tài liệu Firebase để truy vết và đối chiếu.
- Mọi mục trong bảng coverage phải có trạng thái, chủ sở hữu và bằng chứng nghiệm thu.
- Các mục chưa có nguồn dữ liệu, thiếu quyền truy cập hoặc chưa xác định được định dạng phải ghi thành blocker; không âm thầm bỏ qua.

## Các phase

### P0 — Bảo toàn baseline và kiểm kê phạm vi

1. Tạo nhánh tích hợp riêng, ghi lại commit cũ/mới, lưu APK ổn định và tạo bản sao source.
2. Lập danh sách tất cả screen, route, thao tác và quyền của hai ứng dụng.
3. Lập bảng trùng/riêng: UI cũ giữ lại, logic cũ được thay thế, tính năng mới bổ sung UI.
4. Kiểm kê toàn bộ nguồn dữ liệu cũ: database dump hoặc quyền kết nối, migrations/schema, seed, thư mục upload, image URLs, file đính kèm, local preferences và cấu hình có dữ liệu.
5. Xác định người sở hữu nguồn, quyền đọc, thời điểm snapshot và nơi lưu bản sao lưu.

**Cổng P0:** Có bảng feature coverage và data inventory; có thể truy cập bản sao database cũ cùng toàn bộ thư mục media. Nếu source gốc không kèm database hoặc ảnh, chưa thể tuyên bố đã có đủ dữ liệu.

### P1 — Thiết kế schema Firebase và mapping dữ liệu

1. Lập mapping cho từng bảng/cột cũ sang collection/document/field Firestore.
2. Ghi rõ cách ánh xạ khóa chính/khóa ngoại, ID Firebase UID, vai trò, trạng thái, thời gian, tiền tệ, địa chỉ và soft-delete.
3. Lập mapping cho dữ liệu nhị phân: ảnh trong BLOB/database, ảnh trong thư mục server, URL bên ngoài và file đính kèm.
4. Chốt bucket/path Firebase Storage, quyền đọc/ghi, quy tắc tên file, content type, kích thước và metadata.
5. Xác định dữ liệu nhạy cảm cần loại trừ hoặc chuyển theo quyền truy cập; không di chuyển mật khẩu dạng rõ, token hoặc secret.
6. Xác định xử lý dữ liệu không hợp lệ, bản ghi mồ côi, trùng lặp, ngày/giờ địa phương và tham chiếu bị thiếu.

**Cổng P1:** Mỗi bảng và mỗi loại file trong inventory có mapping đích hoặc quyết định xử lý được ghi lại.

### P2 — Viết công cụ migration an toàn và có thể chạy lại

1. Tạo script đọc snapshot cũ theo trang, không chỉnh sửa nguồn.
2. Tạo Firebase UID hoặc mapping ID ổn định; ghi `legacyId`, `legacySource` và `migrationBatchId` khi phù hợp.
3. Chuyển ảnh/file lên Cloud Storage, bảo toàn nội dung, đuôi, MIME type, metadata và quan hệ với record.
4. Ghi document Firestore bằng batch/transaction phù hợp giới hạn; ghi manifest cho từng batch.
5. Thiết kế chạy lại idempotent để retry không nhân đôi dữ liệu hoặc file.
6. Có chế độ dry-run, log lỗi không lộ PII/secret, checkpoint/resume, báo cáo rejected records và đối soát.
7. Giữ bản nguồn và manifest hash cho đến khi nghiệm thu migration.

**Cổng P2:** Có thể chạy dry-run và import vào Firebase Emulator mà không sửa nguồn, không nhân đôi khi chạy lại.

### P3 — Diễn tập migration và đối chiếu trên Emulator

1. Chạy migration trên snapshot đầy đủ hoặc snapshot được xác nhận là đại diện.
2. So sánh số lượng nguồn/đích theo từng bảng/collection, trạng thái, quan hệ và nhóm thời gian.
3. Đối chiếu checksum hoặc kích thước của từng ảnh/file; kiểm tra file có thể tải từ đường dẫn Storage đích.
4. Kiểm tra tham chiếu: user–profile, shop–menu, order–items, order–reviews, order–chat, ảnh–record và các quan hệ khác từ schema cũ.
5. Kiểm tra các mẫu ngẫu nhiên và các trường hợp biên: giá trị null, Unicode tiếng Việt, ngày giờ, ảnh thiếu, dữ liệu trùng và record mồ côi.
6. Chạy UI trên dữ liệu đã chuyển để xác nhận màn cũ vẫn hiển thị đúng ảnh, nội dung và quan hệ.

**Cổng P3:** Không còn chênh lệch chưa giải thích; lỗi import đã được xử lý hoặc có quyết định rõ; tất cả file có kết quả kiểm tra.

### P4 — Tích hợp UI cũ với logic Firebase mới

1. Giữ splash/onboarding và diện mạo Auth cũ; nối vào Firebase Auth, Google Sign-In, SessionContext, xác minh email, profile và role của bản mới.
2. Khôi phục Home, Search, Filter, Popular, Recommended, Flash Sale, restaurant/food detail và Favorites cũ; thay data source bằng Firestore/API mới.
3. Giữ Cart/Checkout/Payment/Order Success cũ; nối giỏ người dùng, địa chỉ, báo giá server, transaction đặt hàng, tồn kho và COD.
4. Giữ Order History/Detail/Tracking cũ; nối realtime, chat, notification inbox, review và delivery location.
5. Tạo màn hình theo phong cách cũ cho chức năng mới: vận hành quán, quản trị, tài xế, AI, hộp thư/FCM, cài đặt thông báo và báo cáo.
6. Không đưa lại service, auth store, mock API, SQL call hoặc tính toán đơn hàng cũ nếu chúng xung đột với Firebase/API mới.

**Điểm cần xác nhận trước khi triển khai thanh toán:** Bản cũ có giao diện Card/E-Wallet. Nếu đó chỉ là prototype, giữ UI và trạng thái demo rõ ràng. Thanh toán thật cần chọn nhà cung cấp, credentials, môi trường sandbox và xử lý webhook trước khi tuyên bố hoạt động.

### P5 — Nghiệm thu tính năng mới và phân quyền

- Auth: Email/Password, Google, xác minh email, khôi phục, đổi mật khẩu, session persistence, logout.
- Khách: truy vấn catalog, tìm/lọc/phân trang, favorites theo UID, giỏ, địa chỉ, báo giá, đặt COD, lịch sử, hủy, review.
- Quán/admin: món/ảnh/tồn, hàng đợi, cập nhật trạng thái, phân tài xế, quản lý người dùng, báo cáo ngày.
- Tài xế: chuyến được gán, nhận/giao, GPS foreground, thu đúng COD.
- Realtime: trạng thái đơn, chat hai chiều, reconnect, inbox, unread badge và FCM foreground/background/cold start.
- AI/Performance: chọn món, phân tích review có nguồn/fallback label, trace Performance và báo cáo tối ưu.
- Firebase Security Rules/Storage Rules: xác minh chủ thể, vai trò và phạm vi truy cập từng collection/file.

### P6 — Di chuyển staging và cutover có kiểm soát

1. Lấy snapshot cuối từ nguồn cũ và lưu bản sao không chỉnh sửa.
2. Chạy migration lên Firebase staging theo batch có manifest.
3. Đối soát counts, foreign references, checksum files và smoke test toàn bộ role.
4. Cho thành viên kiểm tra các màn cũ trên dữ liệu thật đã chuyển.
5. Chỉ sau khi người sở hữu dữ liệu xác nhận, chốt Firebase làm nguồn chạy duy nhất; giữ snapshot cũ để rollback/đối chiếu trong thời hạn đã định.
6. Ghi lại batch ID, thời gian, số dòng/file thành công/thất bại và bằng chứng nghiệm thu.

**Cổng P6:** Chủ sở hữu xác nhận dữ liệu đủ và ứng dụng đọc được; không xóa nguồn cũ trong chính lượt migration.

### P7 — Kiểm thử hồi quy và APK cuối

1. Chạy feature matrix trên Firebase Emulator và staging.
2. Kiểm cài mới, nâng cấp APK, session, role, dữ liệu migrated, ảnh, offline/reconnect và quyền thông báo/vị trí.
3. Build APK staging bằng cấu hình Firebase thật và keystore nhóm.
4. Cài lên Android Emulator; thử luồng khách–quán–tài xế và các màn cũ đại diện.
5. Lưu APK, SHA-256, commit, migration manifest, test evidence và video demo.

## Feature matrix bắt buộc

Các nhóm dưới đây phải được đối chiếu tới từng screen và thao tác cụ thể:

- Bản cũ: splash, onboarding, đăng nhập/đăng ký/xác minh, Home, danh mục, search/filter, popular/recommended/flash sale, nhà hàng/món, favorites, cart, checkout, delivery options, payment choices, success, tracking, order history/detail, profile/settings.
- Bản mới: Google Sign-In, session/profile/role, Firestore catalog pagination, favorites per-user, address book, server quote, atomic COD order, idempotency, inventory/voucher, merchant/admin operations, driver assignment/tracking, realtime chat, notification inbox/FCM, AI menu/review insights, report/performance traces.
- Dữ liệu cũ: mọi bảng/collection, user/role, shop/menu/product/category, order/order lines, status/payment, address, review/rating, image/file/blob, URL/media metadata, configuration/state có giá trị nghiệp vụ và quan hệ giữa chúng.

## Tiêu chí hoàn tất

- Từng mục UI/chức năng cũ và mới có trạng thái và bằng chứng; không có mục bị bỏ trống.
- Dữ liệu nguồn được kiểm kê đầy đủ; bản ghi và file có báo cáo counts/checksums hoặc lý do loại trừ được phê duyệt.
- Firebase Emulator và staging kiểm tra được dữ liệu migrated; UI hiển thị đúng bản ghi và ảnh.
- Luồng nghiệp vụ ba vai trò, Google Sign-In, realtime, FCM và các tính năng AI đạt smoke test.
- APK staging được ký đúng, cài thử và lưu receipt/checksum.

## Phụ thuộc cần cung cấp để đảm bảo migration đủ

Repo mã nguồn cũ tự nó chưa chứng minh chứa database production hoặc toàn bộ ảnh. Trước P1 cần có một trong các cách truy cập nguồn: SQL Server backup/dump, database tạm đọc-only, hoặc export đầy đủ kèm thư mục media. Nếu ảnh nằm ở hosting ngoài, cần danh sách URL còn truy cập được hoặc bản sao file gốc. Không thể xác nhận đủ dữ liệu chỉ từ tên screen hoặc ảnh chụp app.
