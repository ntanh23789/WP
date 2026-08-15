# Bối cảnh dự án — datpro.vn

Workspace phát triển child theme cho một site WordPress **đang bán hàng thật**. Mọi thay đổi
đẩy lên là chạm trực tiếp vào production — cẩn trọng tương ứng.

## Site
- URL: `https://datpro.vn` · WordPress + WooCommerce · server openresty · IP `103.255.237.26`
- Theme cha: **Flatsome** (không bao giờ sửa trực tiếp — sẽ mất khi cập nhật)
- Theme con đang kích hoạt: **`bac-tom`** → toàn bộ tuỳ biến nằm ở đây
- Transport: **FTP cổng 21** (SSH cổng 22/2222 đóng). REST API bật, có Application Passwords.

## Cách làm việc
1. Sửa file trong `themes/bac-tom/`.
2. Đẩy lên bằng `npm run push` (hoặc để `npm run watch` chạy nền thì tự đẩy khi lưu).
3. Commit git sau mỗi thay đổi có ý nghĩa, message tiếng Việt, mô tả thay đổi theo góc nhìn người dùng site.

Trước khi sửa lần đầu trong phiên: chạy `npm run pull` để chắc chắn bản local khớp với host
(chủ site có thể đã sửa gì đó qua wp-admin).

## Ràng buộc
- **Chỉ** ghi trong `themes/bac-tom/`. Không đụng core WordPress, plugin, theme cha.
- Không chạy lệnh nào ghi vào database.
- Cần override 1 template Flatsome: copy sang `bac-tom/` giữ nguyên đường dẫn tương đối, sửa bản copy.
- Template WooCommerce override đặt ở `bac-tom/woocommerce/`.
- Sửa PHP xong phải kiểm tra cú pháp trước khi đẩy — lỗi PHP làm trắng trang cả site đang bán.
- Không đọc, không in, không commit nội dung file `.env`.

## Bảo mật đã ghi nhận
- Tài khoản `admin` từng bị lộ mật khẩu qua ảnh chụp màn hình → cần đổi mật khẩu và đổi tên đăng nhập.
- Bản quyền Flatsome đang báo trùng site khác → theme không nhận được bản cập nhật.
