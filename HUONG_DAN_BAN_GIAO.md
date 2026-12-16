# 📋 Hồ Sơ Bàn Giao & Hướng Dẫn Vận Hành — Bé Học Vui v1.0

Tài liệu này giúp chủ sở hữu sản phẩm nắm toàn quyền quản trị, cập nhật nội dung, vận hành máy chủ và mở rộng thương mại hóa ứng dụng **Bé Học Vui**.

---

## 1. Thông tin tài sản bàn giao

| Hạng mục | Thông tin chi tiết |
| :--- | :--- |
| **Tên ứng dụng** | **Bé Học Vui** (Phiên bản `v1.0.0`) |
| **Link Web chính thức** | `https://be-hoc-vui-k78g.onrender.com/` |
| **Link kiểm tra sức khỏe máy chủ** | `https://be-hoc-vui-k78g.onrender.com/api/health` |
| **Kho mã nguồn GitHub** | `https://github.com/minhduongvancanh-max/be-hoc-vui` (nhánh `main`) |
| **Thư mục mã nguồn trên máy** | `C:\Users\PC\.gemini\antigravity\scratch\tieu-hoc-vui` |
| **Cơ sở dữ liệu** | **PostgreSQL** trên Render (khi chạy online) · **SQLite** tự động (khi chạy máy cá nhân) |
| **Tài khoản dùng thử chung** | Tên đăng nhập: `behocvui` · Mật khẩu: `123456` · PIN Phụ huynh cố định: `1234` |

> **Bảo vệ tài khoản dùng thử**: Hệ thống đã khóa cố định mật khẩu và mã PIN `1234` của tài khoản `behocvui` để khách vào trải nghiệm nhanh không thể vô tình đổi mất mật khẩu dùng chung. Phụ huynh tạo tài khoản riêng sẽ được toàn quyền đặt mật khẩu, mã PIN 4 số và Email/SĐT khôi phục riêng.

---

## 2. Cấu trúc thư mục mã nguồn (Dễ tra cứu khi cần sửa)

```text
tieu-hoc-vui/
├── public/
│   ├── images/                # Hình nền bản đồ Voxel, Avatar Rồng Bim, Icon cài App PWA (192px & 512px)
│   ├── manifest.json          # Cấu hình cài App Fullscreen ra màn hình chính iPad / Điện thoại
│   └── sw.js                  # Service Worker lưu đệm tài nguyên & giọng đọc ngoại tuyến
├── server/
│   ├── index.mjs              # Máy chủ API Express 5 (Đăng nhập, Khôi phục MK, Tiến độ, Đấu trường, Sao lưu)
│   ├── db.mjs                 # Kết nối kép PostgreSQL (Render) & SQLite (Local), tự động tạo bảng
│   ├── tts.mjs                # Tổng hợp giọng đọc AI Microsoft Neural Việt (HoaiMy) & Anh (Ana/Guy)
│   ├── mastery.mjs            # Thuật toán đánh giá mức độ thành thạo & phát hiện bấm đoán mò
│   └── daily.mjs              # Nhiệm vụ hằng ngày & giữ chuỗi ngày học (Streak Freeze)
├── src/
│   ├── data/
│   │   ├── mathLessons.ts         # Bài học Toán chuẩn & nâng cao Lớp 1–5 (Chặng đầu)
│   │   ├── vietnameseLessons.ts   # Bài học Tiếng Việt chuẩn & nâng cao Lớp 1–5
│   │   ├── englishLessons.ts      # Bài học Tiếng Anh Lớp 1–5
│   │   ├── mathGenerator.ts       # Sinh đề Toán ngẫu nhiên & Cộng trừ có nhớ (Dễ/Khó)
│   │   ├── literacyContent.ts     # Kho Chính tả, Truyện đọc hiểu & Hội thoại Tiếng Anh
│   │   ├── literacyExtended.ts    # Kho mở rộng Học kỳ 1 & Học kỳ 2 cho cả 5 khối
│   │   ├── placementGenerator.ts  # Sinh Đề Test Đầu Vào (9 câu), Đấu Trường (10 câu) & Thi Học Kỳ (15 câu)
│   │   ├── journey.ts             # Bản đồ 100 ải mỗi môn × 5 khối = 1.500 ải
│   │   └── v2/                    # Ngân hàng câu hỏi mở rộng ải 16–100 (Toán, Tiếng Việt, Tiếng Anh)
│   ├── components/                # Toàn bộ giao diện (SagaMap, LessonPlayer, BubblePopGame, ParentCorner...)
│   └── utils/                     # Chuẩn hóa giọng đọc tiếng Việt (speech.ts), hiệu ứng âm thanh, PWA...
└── scripts/
    └── verify_release.mjs         # Bộ kiểm thử tự động toàn diện (chạy bằng lệnh `npm test`)
```

---

## 3. Quy trình cập nhật lên Web Online (Render)

### Bước 1: Đưa bản mới nhất lên Render ngay hôm nay
1. Truy cập https://dashboard.render.com/ và chọn dịch vụ web **`be-hoc-vui`**.
2. Bấm nút **Manual Deploy** (góc phải trên) → chọn **Deploy latest commit**.
3. Đợi khoảng 1–2 phút tới khi hiện trạng thái **`Live`**. Mở `https://be-hoc-vui-k78g.onrender.com/api/health` thấy trả về `{"ok":true,"version":"1.0.0","dbDriver":"postgres",...}` là hoàn tất.
4. *(Khuyến nghị)* Vào mục **Settings** của dịch vụ trên Render → bật **Auto-Deploy: Yes (On Commit)** để từ lần sau mỗi khi đẩy code lên GitHub `main`, Render tự cập nhật sau 1 phút.

### Bước 2: Lưu ý về gói miễn phí / trả phí của Render
- Ở gói **Render Free**: nếu sau 15 phút không có ai mở app, máy chủ tạm nghỉ (lần mở đầu tiên mất ~25–30 giây để thức dậy; dữ liệu trong PostgreSQL vẫn giữ an toàn).
- Khi chia sẻ cho nhiều phụ huynh hoặc thương mại hóa: nâng Web Service lên gói **Starter (\$7/tháng)** và PostgreSQL lên gói **Basic (\$6/tháng)** trên Render để app **mở tức thì dưới 1 giây 24/7** và không bao giờ hết hạn cơ sở dữ liệu miễn phí.

---

## 4. Cách tự sửa hoặc thêm câu hỏi mới an toàn

1. Mở tệp môn học tương ứng trong `src/data/` (ví dụ `src/data/mathLessons.ts`, `src/data/vietnameseLessons.ts`, `src/data/englishLessons.ts` hoặc `src/data/literacyExtended.ts`).
2. Thêm hoặc chỉnh nội dung câu hỏi (`prompt`, `options`, `correctAnswer`, `hint`, `explanation`).
3. Mở Terminal tại thư mục dự án và chạy lệnh kiểm định tự động:
   ```bash
   npm test
   ```
   Lệnh này sẽ tự động rà lại toàn bộ hơn 11.800 câu hỏi — nếu có câu nào gõ nhầm đáp án không khớp với 4 lựa chọn hoặc lộ đáp án qua giọng đọc, hệ thống sẽ báo ngay vị trí dòng lỗi.
4. Khi `npm test` báo `🎉 BÉ HỌC VUI v1.0 ĐÃ SẴN SÀNG PHÁT HÀNH`, đẩy lên GitHub:
   ```bash
   git add -A
   git commit -m "Cập nhật thêm câu hỏi mới"
   git push origin main
   ```

---

## 5. Hướng dẫn chia sẻ cho phụ huynh cài lên iPad / Điện thoại

Phụ huynh **không cần lên App Store hay CH Play** vẫn cài được biểu tượng Rồng Bim tràn màn hình:
1. Gửi link `https://be-hoc-vui-k78g.onrender.com/` qua Zalo / Messenger (link đã có sẵn ảnh đại diện và mô tả đẹp mắt).
2. Trong ứng dụng, bấm vào hồ sơ bé ở góc phải trên → chọn **📲 Cài App Fullscreen** (hoặc vào **Góc Phụ Huynh → Cài App Fullscreen**):
   - **Trên iPad / iPhone (Safari)**: Bấm nút **Chia sẻ (Share)** → **Thêm vào Màn hình chính (Add to Home Screen)**.
   - **Trên máy tính bảng / điện thoại Android (Chrome)**: Bấm **Cài đặt ngay** trong hộp thoại hiện ra.

---

## 6. Lộ trình Thương mại hóa khi bạn muốn thu phí (Giai đoạn tiếp theo)

Mã nguồn **Bé Học Vui v1.0** thuộc 100% quyền sở hữu của bạn (không dính bản quyền bên thứ ba). Khi lượng học sinh đã đông và bạn muốn thu học phí:
1. **Gắn tên miền thương hiệu riêng** (VD: `behocvui.vn` hoặc `behocvui.edu.vn`): Vào Render → **Settings → Custom Domains**, trỏ CNAME về Render (Render cấp chứng chỉ bảo mật HTTPS miễn phí tự động).
2. **Mô hình Freemium + Thanh toán tự động VietQR (PayOS / SePay)**:
   - Cho học miễn phí **15–20 ải đầu mỗi môn + Kiểm tra Đầu vào 3 môn** để bé yêu thích ứng dụng.
   - Từ ải 21 trở đi + kho Đề Thi Học Kỳ mở khóa gói **VIP Gia đình** (ví dụ 199.000đ – 299.000đ/năm cho tối đa 4 bé) qua mã VietQR tự động kích hoạt trong 5 giây.
3. **Đóng gói lên Google Play & Apple App Store**:
   - Dùng **Capacitor** bọc trực tiếp thư mục `dist/` của dự án này thành tệp `.aab` (Android) và dự án Xcode (iOS) mà không phải viết lại giao diện.
