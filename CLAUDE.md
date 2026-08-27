# Bối cảnh dự án — datpro.vn

Workspace phát triển child theme cho một site WordPress **đang bán hàng thật**. Mọi thay đổi
đẩy lên là chạm trực tiếp vào production — cẩn trọng tương ứng.

## Site
- URL: `https://datpro.vn` · WordPress + WooCommerce · server openresty · IP `103.255.237.26`
- Theme cha: **Flatsome** (không bao giờ sửa trực tiếp — sẽ mất khi cập nhật)
- Theme con đang kích hoạt: **`bac-tom`** → toàn bộ tuỳ biến nằm ở đây
- Transport: **FTP cổng 21** (SSH cổng 22/2222 đóng). REST API bật, có Application Passwords.
- Deploy chính: **GitHub → cPanel Git Version Control** (`.cpanel.yml` tự copy `themes/bac-tom/`
  vào `wp-content/themes/bac-tom` khi deploy). Repo: `github.com/ntanh23789/WP`.
  cPanel không có "Manage API Tokens" trên gói hosting này → không tự động hoá được bước deploy,
  bắt buộc thao tác tay 2 bước trong cPanel (xem bên dưới). Không dùng mật khẩu cPanel chính để
  tự động việc này — vượt quá phạm vi cần thiết.

## Cách làm việc
1. Sửa file trong `themes/bac-tom/`.
2. `git add` + `git commit` (message tiếng Việt, mô tả theo góc nhìn người dùng site) + `git push origin main`.
3. Báo chủ site vào cPanel → **Git™ Version Control → Manage** (repo tại `repositories/WP`)
   → tab **Pull or Deploy** → bấm **Update from Remote** rồi **Deploy HEAD Commit**.
   (Có Cron Job tự làm việc này định kỳ — xem bên dưới — nên bước tay này chỉ cần khi muốn
   deploy ngay lập tức, không đợi tới chu kỳ cron.)

Cron Job tự động (đã thiết lập trong cPanel, không cần bấm tay):
```
cd $HOME/repositories/WP && git pull origin main && cp -R themes/bac-tom/. $HOME/public_html/wp-content/themes/bac-tom/
```

FTP (`npm run pull` / `npm run push` / `tools/sync.mjs`) vẫn giữ lại làm kênh dự phòng:
- `npm run pull`: kéo lại từ host khi chủ site sửa trực tiếp qua wp-admin, tránh ghi đè mất.
- Không dùng FTP để push nữa (luồng chính giờ là Git) trừ khi cPanel Git gặp sự cố.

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
