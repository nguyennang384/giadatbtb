# Đất Tốt – Thẩm tra bất động sản trước khi xuống tiền

Công cụ web (chạy tốt trên điện thoại) giúp một chuyên viên làm **phiếu thẩm tra sơ bộ** cho người mua đất tại TP Vinh và Nghệ An trong khoảng 20–25 phút mỗi ca:

- **Khung giá tham chiếu** từ kho giao dịch riêng (so sánh có lọc không gian, chuẩn hóa chiều sâu, hình dáng, đất vườn, giá chào → giá giao dịch).
- **Ba mức đàm phán** (mở lời / nên mua / không nên vượt) và so sánh với giá chủ nhà chào.
- **15 điểm kiểm tra rủi ro** quy hoạch, pháp lý, hiện trạng; có mục "chặn giao dịch".
- **Phiếu gửi khách** in ra PDF, có sơ đồ vị trí; không lộ địa chỉ điểm so sánh.
- **Quản lý hồ sơ, doanh thu, nguồn khách** và **kho dữ liệu giá** (nhập/xuất CSV, phát hiện trùng và giá ảo).

> Kết quả chỉ mang tính tham khảo thị trường, không có giá trị pháp lý như văn bản định giá chính thức.

Sản phẩm được chọn sau báo cáo chiến lược: bán **dịch vụ thẩm tra theo ca** trước, công cụ là nền để làm nhanh và tích lũy dữ liệu; chưa bán SaaS đại trà.

## Chạy thử ngay

Không cần cài gói nào, chỉ cần [Node.js 20+](https://nodejs.org).

```bash
cd dat-tot-ai
npm start            # mở http://localhost:5173
```

- Trang giới thiệu + bảng giá: `http://localhost:5173/`
- Công cụ: `http://localhost:5173/app.html`

Lần đầu mở, app nạp **dữ liệu mẫu minh họa** (62 điểm giá quanh 6 phường khu Vinh cũ, 3 hồ sơ). Đây **không phải giá thật**. Vào *Cài đặt → Xóa dữ liệu mẫu* trước khi dùng thật.

## Kiểm thử

```bash
npm run check        # cú pháp 25 file JavaScript
npm test             # 24 bài test: thuật toán giá, rủi ro, CSV, trùng/giá ảo, doanh thu, từ cấm
npm run test:e2e     # 58 kiểm tra trên trình duyệt thật (điện thoại 390px + máy tính 1366px)
```

`test:e2e` cần Playwright: `npm install --no-save playwright && npx playwright install chromium`. GitHub Actions (`.github/workflows/dat-tot-ai.yml`) chạy cả ba bước mỗi lần đẩy mã.

## Công nghệ

| Phần | Lựa chọn | Lý do |
|---|---|---|
| Giao diện | HTML + CSS + JavaScript thuần (ES modules) | Không cần build, người không biết lập trình vẫn sửa được chữ, giá |
| Bản đồ | Leaflet 1.9.4 (đóng gói trong `vendor/`), nền OpenStreetMap / ảnh vệ tinh Esri | Miễn phí, không cần API key |
| Lưu trữ | `localStorage` qua một module duy nhất `js/store.js` | Chi phí 0; giai đoạn 2 thay bằng Supabase/Cloudflare D1 mà không đổi giao diện |
| In phiếu | CSS `@media print` → Lưu PDF từ trình duyệt | Không cần thư viện PDF |
| Ngoại tuyến | Service worker `sw.js` + manifest | Cài lên màn hình điện thoại như app |
| Hosting | Vercel / Cloudflare Pages / GitHub Pages (tĩnh) | Miễn phí ở quy mô hiện tại |

## Cấu trúc thư mục

```
dat-tot-ai/
├── index.html            Trang giới thiệu + bảng giá
├── app.html              Ứng dụng (Tổng quan, Thẩm tra, Hồ sơ, Dữ liệu, Cài đặt, Phiếu)
├── assets/               CSS, biểu tượng
├── js/
│   ├── config.js         Gói dịch vụ, hệ số, tham số mặc định  ← sửa giá/hệ số ở đây
│   ├── core/             Thuật toán (không phụ thuộc giao diện, có test)
│   │   ├── valuation.js  So sánh có trọng số, chuẩn hóa, kiểm soát, đàm phán, lợi suất
│   │   ├── risk.js       Danh mục 15 rủi ro và cách chấm
│   │   ├── quality.js    CSV, trùng lặp, giá ảo
│   │   ├── analytics.js  Doanh thu, nguồn khách
│   │   └── geo.js, format.js
│   ├── store.js          Lưu trữ (điểm thay thế khi lên máy chủ)
│   ├── demo-data.js      Dữ liệu mẫu minh họa
│   └── views/            Từng màn hình
├── tests/                Test lõi (node:test) + test đầu-cuối (Playwright)
├── docs/                 Hướng dẫn sử dụng, triển khai, thương mại hóa
├── vercel.json, manifest.webmanifest, sw.js, .env.example
```

## Thuật toán tóm tắt

1. Bỏ điểm cũ hơn 24 tháng; điểm 12–24 tháng giảm trọng số tới 50%.
2. Lọc cùng loại đường trong 2 km (đô thị) / 5 km (nông thôn); thiếu thì nới gấp đôi; vẫn thiếu thì mượn loại đường liền kề có quy đổi hệ số.
3. Chuẩn hóa từng điểm: giá chào trừ 8% (đô thị) / 12% (vùng ven) [giả định], hình dáng về "vuông", chiều sâu về lớp 25 m đầu (phần vượt tính 57,5%).
4. Lọc nhiễu ±25% quanh trung vị khi có ≥ 4 điểm.
5. Lấy 5 điểm gần nhất, đưa 3 điểm vào công thức: `W = độ tin cậy × hệ số thời gian / (d² + 100)`.
6. Kiểm soát lệch từng điểm: ≤ 10% đạt, ≤ 15% sát trần, > 15% vượt.
7. `Giá trị đất = Đơn giá × (S × r + S × (1 − r) × 35%)` + công trình (đơn giá xây mới × sàn × (1 − hao mòn)).
8. Biên độ khung giá theo độ phân tán của điểm (5–25%); giá nên mua trừ thêm 0–12% theo mức rủi ro.

Các hệ số [giả định] sửa được trong *Cài đặt → Tham số tính giá*. Chỉ sửa sau khi backtest trên giao dịch thật.

## Giới hạn hiện tại (nói thẳng)

| Chưa có | Hệ quả | Phương án |
|---|---|---|
| Máy chủ, đăng nhập | Dữ liệu chỉ nằm trên một trình duyệt; gói Pro/Đội nhóm chỉ là chế độ dùng thử | Giai đoạn 2: Supabase hoặc Cloudflare D1, xem `docs/trien-khai.md` |
| Cổng thanh toán | Chưa tự động đối soát tiền | Giai đoạn 1 thu qua VietQR thủ công (như giadatbtb); giai đoạn 2 nối SePay/Casso |
| Dữ liệu quy hoạch | Mục quy hoạch là danh sách kiểm, chuyên viên tự tra | Dùng bản đồ quy hoạch công khai của tỉnh khi tra từng ca |
| Dữ liệu giá thật | Dữ liệu mẫu chỉ để chạy thử | Nhập 200–500 điểm thật theo `docs/thuong-mai-hoa.md` |

## Tài liệu

- [Hướng dẫn sử dụng](docs/huong-dan-su-dung.md) – cho người không biết lập trình
- [Hướng dẫn triển khai](docs/trien-khai.md) – đưa lên mạng miễn phí, tên miền, giai đoạn 2
- [Thương mại hóa](docs/thuong-mai-hoa.md) – bảng giá, kịch bản môi giới, 100 khách đầu tiên, kiểm chứng 100 triệu/tháng
