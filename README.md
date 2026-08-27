# Workspace theme — datpro.vn

Nơi phát triển **child theme `bac-tom`** (theme con của Flatsome) cho `https://datpro.vn`.
Sửa code dưới máy → tự động đẩy lên hosting → có git để hoàn tác khi hỏng.

## Cài đặt lần đầu (chỉ làm 1 lần)

**1. Tạo tài khoản FTP riêng cho việc deploy** (trong cPanel/DirectAdmin → FTP Accounts).
Giới hạn thư mục của nó ở `public_html/wp-content/themes/bac-tom`. Đừng dùng tài khoản FTP chính.

**2. Điền thông tin vào `.env`:**

```bash
cp .env.example .env
```

Mở `.env`, điền `FTP_USER` và `FTP_PASS`. File này đã nằm trong `.gitignore`, không bao giờ lên git.

**3. Dò đường dẫn theme trên hosting:**

```bash
npm run probe
```

Lệnh này in ra đường dẫn đúng — chép vào `REMOTE_THEME_PATH` trong `.env`.

**4. Kéo bản theme đang chạy trên host về máy:**

```bash
npm run pull
```

Bắt buộc làm bước này trước khi sửa bất cứ thứ gì, để không ghi đè mất các tuỳ biến sẵn có.

**5. Lưu mốc gốc vào git:**

```bash
git add -A && git commit -m "Bản theme bac-tom gốc từ hosting"
```

## Dùng hằng ngày — deploy qua Git (chính)

Từ khi cPanel Git Version Control được thiết lập, luồng đẩy code chính là qua Git, không phải FTP:

1. Sửa file trong `themes/bac-tom/`.
2. `git add -A && git commit -m "..." && git push origin main`.
3. Site tự cập nhật trong vòng chu kỳ Cron Job (xem bên dưới) — không cần bấm gì.
   Muốn deploy ngay lập tức: cPanel → **Git™ Version Control → Manage** (repo `repositories/WP`) →
   tab **Pull or Deploy** → bấm **Update from Remote** → bấm **Deploy HEAD Commit**.

`.cpanel.yml` ở gốc repo khai báo tác vụ deploy (copy `themes/bac-tom/` → `wp-content/themes/bac-tom`).
Gói hosting này không có "Manage API Tokens" nên không gọi API cPanel trực tiếp được, và cố tình
không dùng mật khẩu cPanel chính để làm việc đó (rủi ro vượt quá mức cần thiết) — thay vào đó dùng
**Cron Job** có sẵn trong cPanel để tự động hoá mà không cần chia sẻ thêm quyền gì:

```
cd $HOME/repositories/WP && git pull origin main && cp -R themes/bac-tom/. $HOME/public_html/wp-content/themes/bac-tom/
```

Đặt lịch "Once per 15 minutes" (hoặc tuỳ chỉnh) trong cPanel → **Cron Jobs**.

## FTP — kênh dự phòng

| Lệnh | Tác dụng |
|---|---|
| `npm run pull` | Kéo lại từ host (khi có người sửa trực tiếp trên wp-admin, hoặc lần đầu thiết lập) |
| `npm run push` | Đẩy thủ công qua FTP — chỉ dùng khi cPanel Git gặp sự cố |
| `npm run push -- --dry` | Xem trước sẽ đẩy file nào, không ghi gì lên host |
| `npm run watch` | Tự động đẩy qua FTP khi lưu file — không phải luồng chính nữa |

## Cơ chế an toàn

- **Tự sao lưu:** trước khi ghi đè bất kỳ file nào trên host, bản đang chạy được tải về `.backups/<thời-gian>/`.
- **Git:** mọi thay đổi đều có lịch sử, hỏng thì `git revert` rồi `npm run push`.
- **Chỉ đụng vào child theme:** công cụ chỉ đọc/ghi trong `themes/bac-tom`, không chạm tới core WordPress, plugin, hay theme cha Flatsome.
- **Không đụng database:** không có lệnh nào ghi vào CSDL.

## Quy tắc sửa theme

- Chỉ sửa trong `themes/bac-tom/`. **Không bao giờ sửa file trong theme cha `flatsome`** — cập nhật Flatsome sẽ xoá sạch.
- Cần đổi 1 template của Flatsome: copy file đó từ `flatsome/` sang `bac-tom/` giữ nguyên cấu trúc thư mục, rồi sửa bản copy.
- Template WooCommerce: đặt tại `bac-tom/woocommerce/...`.
- Hàm PHP tuỳ biến: thêm vào `bac-tom/functions.php`.
- CSS: thêm vào `bac-tom/style.css`.

## Việc tồn đọng cần xử lý

- [ ] Đổi mật khẩu tài khoản `admin` (đã bị lộ qua ảnh chụp màn hình)
- [ ] Đổi tên đăng nhập `admin` sang tên khác + bật xác thực 2 lớp
- [ ] Bản quyền Flatsome báo *"purchase code is already registered on another site"* → không nhận được bản vá bảo mật của theme
- [ ] WooCommerce có bản cập nhật mới đang chờ
