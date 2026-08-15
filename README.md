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

## Dùng hằng ngày

| Lệnh | Tác dụng |
|---|---|
| `npm run watch` | **Chế độ chính** — cứ lưu file là tự động đẩy lên host |
| `npm run push` | Đẩy thủ công các file đã đổi |
| `npm run push -- --dry` | Xem trước sẽ đẩy file nào, không ghi gì lên host |
| `npm run pull` | Kéo lại từ host (khi có người sửa trực tiếp trên wp-admin) |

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
