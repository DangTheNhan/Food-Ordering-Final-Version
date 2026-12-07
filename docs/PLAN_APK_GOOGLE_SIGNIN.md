# Kế hoạch cập nhật APK có Google Sign-In

## Mục tiêu

Tạo APK staging từ code mới nhất có Google Sign-In, cài được trên Android Emulator có Google Play Services và xác nhận đăng nhập thành công với Firebase staging cùng Express API trên Render.

## Trạng thái hiện tại

- Source đã có nút Google Sign-In và luồng xác thực Firebase trong `AuthService.loginWithGoogle()`.
- Runtime Android release lấy Firebase project và OAuth Web Client ID từ cấu hình native staging.
- `google-services.json` staging hiện có trên máy. Sau khi bật hoặc thay đổi Google provider/OAuth, tải lại file này.
- Theo tiến độ dự án, SHA-1 debug và release đã được đăng ký trong Firebase. Cần kiểm tra lại khi chữ ký APK thay đổi.
- Máy hiện tại chưa có keystore release của nhóm. File APK release và keystore không được theo dõi trong Git.
- Bản debug local dùng Firebase Emulator; để thử Google Sign-In với Firebase thật cần APK staging release.

## Kế hoạch thực hiện

### 1. Xác nhận cấu hình Firebase

1. Mở Firebase Console của project `foodordernext-staging`.
2. Vào Authentication → Sign-in method và bật Google provider.
3. Kiểm tra Android app `com.foodordernext.app` có SHA-1 tương ứng với keystore dùng để ký APK.
4. Nếu vừa thay đổi provider hoặc fingerprint, tải lại `google-services.json` release.
5. Không đưa file cấu hình release hoặc thông tin xác thực riêng vào GitHub.

**Cổng hoàn tất:** Google provider bật, fingerprint đúng với chữ ký APK, cấu hình release thuộc project `foodordernext-staging`.

### 2. Chuẩn bị chữ ký

Ưu tiên dùng keystore release chung của nhóm để APK mới có thể cài đè bản cùng chữ ký. Xin thành viên đang giữ keystore cung cấp qua kênh riêng:

- Đường dẫn keystore trên máy hoặc bản sao chuyển an toàn.
- Key alias.
- Store password và key password.

Lưu keystore ngoài Git, ví dụ trong `work/signing/`. Không gửi mật khẩu trong tin nhắn GitHub, không commit keystore và không đưa mật khẩu vào file cấu hình.

Nếu nhóm chưa thể chia sẻ keystore, thành viên đã build có thể gửi APK staging mới đã ký. APK đó dùng để cài demo, nhưng chỉ có thể cập nhật đè một bản đã ký bằng cùng key.

**Cổng hoàn tất:** Có APK được ký bằng key hợp lệ; nhóm giữ lại bản sao keystore an toàn.

### 3. Build APK staging

Chạy PowerShell ở thư mục gốc repository. Cấp các biến môi trường trong phiên PowerShell hiện tại, nhập mật khẩu bằng prompt để không ghi chúng vào lệnh hoặc file:

```powershell
Set-Location 'C:\Users\dangt\Documents\Codex\FoodOrderNext'
$env:FOODORDER_ANDROID_API_BASE_URL = 'https://foodordernext-api-staging.onrender.com/api/v1'
$env:FOODORDER_ANDROID_KEYSTORE = 'C:\duong-dan-rieng\foodordernext-group-release.keystore'
$env:FOODORDER_ANDROID_KEY_ALIAS = 'foodordernext-release'
$env:FOODORDER_ANDROID_STORE_PASSWORD = Read-Host 'Store password' -AsSecureString | ForEach-Object { [System.Net.NetworkCredential]::new('', $_).Password }
$env:FOODORDER_ANDROID_KEY_PASSWORD = Read-Host 'Key password' -AsSecureString | ForEach-Object { [System.Net.NetworkCredential]::new('', $_).Password }

Push-Location 'apps\mobile\android'
try {
    .\gradlew.bat ':app:assembleRelease' '-PreactNativeArchitectures=arm64-v8a,x86_64' '--no-daemon'
} finally {
    Pop-Location
}
```

APK đầu ra mặc định:

```text
apps/mobile/android/app/build/outputs/apk/release/app-release.apk
```

Sau khi build, xóa biến mật khẩu khỏi phiên PowerShell:

```powershell
Remove-Item Env:FOODORDER_ANDROID_STORE_PASSWORD
Remove-Item Env:FOODORDER_ANDROID_KEY_PASSWORD
```

**Cổng hoàn tất:** Gradle báo `BUILD SUCCESSFUL`; APK dùng đúng API staging và Firebase staging.

### 4. Cài và kiểm tra Google Sign-In

1. Khởi động Android Emulator có Google Play Services trong Android Studio Device Manager.
2. Cài APK staging vừa build.
3. Mở app và bấm **Tiếp tục với Google**.
4. Chọn tài khoản Google thử nghiệm.
5. Xác nhận app đăng nhập, tải hồ sơ và đi tới màn hình chính.
6. Đăng xuất, mở lại app, đăng nhập lại để kiểm tra khôi phục phiên.
7. Kiểm tra API staging và Firebase staging ghi nhận đúng người dùng.

Nếu app đã cài bản cũ có chữ ký khác và Android báo lỗi cập nhật chữ ký, gỡ bản cũ khỏi Emulator rồi cài APK mới. Việc gỡ app xóa dữ liệu local trên máy ảo.

Nếu gặp `DEVELOPER_ERROR` hoặc mã 10, kiểm tra Google provider, SHA-1 của keystore, OAuth Web Client ID và `google-services.json` release. Nếu Google Play Services không có hoặc quá cũ, dùng một AVD có Google Play image.

**Cổng hoàn tất:** Đăng nhập Google và khôi phục phiên thành công trên Emulator; ghi lại ảnh/video và kết quả kiểm tra.

### 5. Chuẩn bị cho buổi demo

- Cài APK lên Emulator trước buổi thuyết trình.
- Mở app và thử đăng nhập Google một lượt để hoàn tất chọn tài khoản, chấp thuận quyền và xác minh mạng.
- Giữ email/mật khẩu staging đã xác minh làm phương án đăng nhập dự phòng.
- Lưu APK, SHA-256, phiên bản/commit và evidence kiểm tra cùng hồ sơ demo.
- Nếu build tại máy không kịp, dùng APK staging mới nhất đã được thành viên build bằng keystore nhóm.

## Thứ tự ưu tiên khi thời gian gấp

1. Xin APK staging mới đã ký từ thành viên đang giữ keystore.
2. Xác nhận Google provider bật và APK đó được build từ source mới nhất.
3. Cài thử trên Emulator và đăng nhập Google trước buổi demo.
4. Sau buổi demo, build lại tại máy và lưu quy trình ký chung an toàn cho cả nhóm.

## Điều kiện bảo mật

- Không commit `.jks`, `.keystore`, mật khẩu, service account key hoặc token.
- Không gửi mật khẩu ký trong GitHub issue, commit, log hoặc file `.env` được theo dõi.
- Không chia sẻ APK debug local như APK staging; cấu hình debug trỏ đến Firebase Emulator.
