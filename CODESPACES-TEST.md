# Test GPT-6.2 Sol bằng GitHub Codespaces

Môi trường này chỉ chạy bản thử nghiệm từ nhánh `feature/member-portal-wallet`. Không deploy lên Vercel và không thay đổi Production.

## 1. Tạo môi trường

1. Mở repository: https://github.com/changtraimientay2k13-tech/GPT-6.2-Sol
2. Chuyển sang nhánh `feature/member-portal-wallet`.
3. Bấm **Code → Codespaces → Create codespace on feature/member-portal-wallet**.
4. Chờ Codespaces cài dependencies (lần đầu có thể mất vài phút).

## 2. Thêm biến môi trường riêng tư

Trong Codespaces, tạo file `.env.local` ở thư mục gốc. Không commit file này và không gửi các giá trị bí mật qua chat.

Tối thiểu để kiểm tra luồng Supabase:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

Nếu kiểm tra Developer Mode/admin, cần thêm:
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`

Dùng đúng giá trị đang có trong Supabase/Vercel Preview. Không dùng Production secret nếu anh không muốn bản thử nghiệm truy cập dữ liệu Production. Tốt nhất dùng một Supabase project riêng cho thử nghiệm.

## 3. Chạy ứng dụng

Mở Terminal trong Codespaces và chạy:

```bash
npm run dev -- --hostname 0.0.0.0
```

Mở tab **Ports**, tìm cổng **3000**, rồi bấm **Open in Browser**. Cổng được cấu hình private, chỉ tài khoản GitHub có quyền truy cập Codespace mới mở được.

## 4. Dừng môi trường

Khi thử xong, vào menu Codespaces và chọn **Stop codespace** để tránh tiêu hao giờ sử dụng.

Lưu ý: Codespaces cần tài khoản/repository được cấp quyền sử dụng Codespaces và có quota khả dụng. Nếu GitHub không hiện mục Codespaces hoặc báo hết quota, không có gì được deploy; cần xử lý quyền/quota trước.
