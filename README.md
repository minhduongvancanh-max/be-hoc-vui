# 🐉 Bé Học Vui v1.0 — Ứng Dụng Học Tập Tiểu Học Lớp 1–5

**Bé Học Vui** là ứng dụng web & PWA *"Học mà chơi – Chơi mà học"* dành cho học sinh tiểu học từ **Lớp 1 đến Lớp 5**, bám sát chương trình **GDPT 2018 của Bộ GD&ĐT** kết hợp chuyên đề nâng cao & ôn thi chuyển cấp Lớp 6. Giao diện phong cách **Thế Giới Khối Voxel 3D** vui mắt nhưng tinh gọn, tối ưu cho **Máy tính bảng (iPad/Android Tablet)**, **Điện thoại** và **PC**.

- 🌐 **Bản Web trực tuyến (Render)**: https://be-hoc-vui-k78g.onrender.com/
- 📦 **Kho mã nguồn GitHub**: https://github.com/minhduongvancanh-max/be-hoc-vui

---

## ✨ Tính năng nổi bật (Phiên bản hoàn thiện v1.0)

1. **🗺️ Bản đồ Hành trình 1.500 Ải (5 Khối × 3 Môn × 100 Ải)**:
   - **Toán · Tiếng Việt · Tiếng Anh** phân chia 4 bậc năng lực (*Cơ bản → Nâng cao → Chuyên sâu → Siêu nâng cao*).
   - Đan xen bài học tương tác, **Bắn Bóng Kiến Thức**, **Tàu Chuyển Ray**, **Rương Kho Báu** và **Lâu Đài Boss**.
   - Vòng lặp sư phạm 3 bước cùng **Rồng Bim**: *Ví dụ mẫu trước khi học → Gợi ý & giảng giải chi tiết khi sai → Vòng Thử Lại Để Hiểu Thật*.
2. **🔊 Giọng đọc AI Chuẩn Việt – Anh & Luyện Nói Chấm Phát Âm**:
   - Đọc đề tự động cho Lớp 1–2, nút **🔊 Nghe** & **🐢 Đọc chậm** chuẩn hóa ký hiệu toán học/đơn vị đo tiếng Việt.
   - **Phòng Chính tả · Truyện đọc · Hội thoại Tiếng Anh 2 nhân vật** (50 câu chính tả có bẫy chính tả, 30 truyện đọc hiểu, 30 hội thoại *Starters / Movers / Flyers* kèm chấm phát âm **🎙️ Đọc thử**).
3. **🎯 Kiểm tra Đầu vào 5 phút · Đề Thi Học Kỳ · Đấu Trường Tuần**:
   - **Test Đầu vào 3 môn (9 câu)** chẩn đoán năng lực ngay lần đầu.
   - **Đề Thi Học Kỳ (15 câu · 15 phút · Thang điểm 10)** cho *Giữa HK1, Cuối HK1, Giữa HK2, Cuối HK2*.
   - **Đấu Trường Tuần (10 câu · Bảng xếp hạng Huy chương Vàng/Bạc/Đồng)** và **Giấy Khen Kỹ Thuật Số PNG** (`1200×850`, 3 chủ đề).
4. **👨‍👩‍👧‍👦 Góc Phụ Huynh (Khóa PIN 4 số)**:
   - Quản lý tối đa **4 hồ sơ bé / gia đình** (hiển thị đúng Avatar & tên từng bé trên thanh điều hướng).
   - Báo cáo tiến độ 3 môn, biểu đồ Test Đầu vào, bảng điểm Thi Học Kỳ, cảnh báo đoán mò, cài đặt nhắc nghỉ mắt `20-20-20`, đổi quà sao thực tế.
   - Đổi mật khẩu, khôi phục mật khẩu bằng PIN + Email/SĐT, và **Sao lưu dữ liệu gia đình (`.json`)**.
5. **📲 Cài App Fullscreen (PWA) & Hỗ trợ Offline**:
   - Cài trực tiếp ra màn hình chính iPad, iPhone, Android và máy tính chạy tràn viền như ứng dụng gốc.

---

## 🚀 Chạy & Chỉnh sửa trên máy cá nhân

Yêu cầu: **Node.js >= 22.5** (khuyến nghị **Node.js 24 LTS**, có sẵn `node:sqlite` không cần cài đặt C++ build tools).

```bash
# 1. Cài đặt thư viện
npm install

# 2. Chạy môi trường phát triển (Frontend Vite + Backend Express port 3001)
npm run dev

# 3. Chạy bộ kiểm định tự động (TypeScript + Động cơ Mastery + 11.899+ câu hỏi + Bảo mật API)
npm test

# 4. Đóng gói bản Production và chạy thử ở http://localhost:3001
npm run build
npm start
```

- **Tài khoản trải nghiệm sẵn**: `behocvui` / mật khẩu `123456` (Mã PIN Góc Phụ Huynh cố định: `1234`).
- Chi tiết toàn bộ quy trình vận hành, chỉnh sửa câu hỏi, cập nhật Render và lộ trình thương mại hóa xem tại **[HUONG_DAN_BAN_GIAO.md](./HUONG_DAN_BAN_GIAO.md)**.
