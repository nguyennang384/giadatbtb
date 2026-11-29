# Hướng dẫn triển khai

Bản hiện tại là **web tĩnh**: chỉ gồm file HTML/CSS/JS, không có máy chủ, không cần API key. Đưa lên mạng miễn phí.

## Cách 1 (khuyên dùng): Vercel, miễn phí

1. Đăng nhập [vercel.com](https://vercel.com) bằng tài khoản GitHub.
2. **Add New → Project** → chọn repo chứa mã (hiện là `giadatbtb`, hoặc `dat-tot-ai` nếu đã tách repo).
3. Ở **Root Directory** chọn `dat-tot-ai`. Framework Preset: **Other**. Không cần Build Command.
4. Bấm **Deploy**. Sau khoảng 1 phút có link dạng `https://dat-tot-ai.vercel.app`.
5. Mỗi lần đẩy mã lên nhánh `main`, Vercel tự cập nhật.

File `vercel.json` đã cấu hình sẵn đường dẫn gọn và các header bảo mật.

## Cách 2: Cloudflare Pages hoặc GitHub Pages

- **Cloudflare Pages**: Create project → Connect to Git → Build output directory: `dat-tot-ai`, không có build command.
- **GitHub Pages**: Settings → Pages → Deploy from branch `main`, thư mục `/ (root)`, rồi mở `https://<tên>.github.io/giadatbtb/dat-tot-ai/`. Nếu tách repo riêng thì đặt các file của `dat-tot-ai/` ở gốc repo.

## Tên miền riêng

- Mua tên miền `.vn` hoặc `.com.vn` (khoảng 0,5–1 triệu đồng/năm, giá tham khảo tại nhà đăng ký).
- Trong Vercel: **Settings → Domains → Add**, làm theo hướng dẫn trỏ DNS (bản ghi CNAME/A).

## Bản đồ nền

- Mặc định dùng nền OpenStreetMap và ảnh vệ tinh Esri, không cần key. OpenStreetMap có chính sách sử dụng công bằng; khi lượng truy cập lớn, chuyển sang nhà cung cấp có key (MapTiler, Mapbox) trong `js/map.js`.
- Nếu mạng chặn nền bản đồ, app vẫn chạm để chọn vị trí được và phiếu dùng sơ đồ tự vẽ, không phụ thuộc nền.

## Giai đoạn 2: dữ liệu dùng chung, nhiều người dùng, thu tiền tự động

Làm khi có trợ lý hoặc trên 100 ca/tháng (theo báo cáo chiến lược). Không làm sớm hơn.

| Việc | Cách làm | Chi phí ước tính |
|---|---|---|
| Kho dữ liệu dùng chung | Viết lại `js/store.js` gọi Supabase (Postgres) hoặc Cloudflare Worker + D1. Giao diện giữ nguyên | Gói miễn phí của cả hai đủ cho vài nghìn điểm |
| Đăng nhập | Supabase Auth (email/Zalo OTP qua bên thứ ba) | Miễn phí ở quy mô nhỏ |
| Đơn khách tự đặt | Dùng lại wizard 4 bước của `giadatbtb/index.html`, gửi về cùng kho | — |
| Báo đơn | `worker/telegram-proxy.js` trong repo giadatbtb | Miễn phí |
| Đối soát chuyển khoản | Webhook SePay hoặc Casso → Worker đánh dấu hồ sơ "Đã thu" | Theo bảng giá nhà cung cấp |
| AI bóc tách tin rao | Worker gọi API Claude, trả về dòng CSV; người duyệt trước khi lưu | Vài chục nghìn đồng/tháng ở quy mô nhỏ [ước tính] |

Biến môi trường mẫu ở `.env.example`. **Không** đưa key thật vào mã nguồn hay commit file `.env`.

### Bảng dữ liệu gợi ý (Supabase/D1)

```sql
create table comps (
  id text primary key, lat double precision not null, lng double precision not null,
  address text, ward text, road_type int not null check (road_type between 1 and 4),
  area numeric not null, frontage numeric, shape text default 'VU',
  unit_price numeric not null,          -- triệu đồng/m² đất ở, đã tách công trình
  price_type text not null,             -- giao-dich | dau-gia | chao-da-kiem | chao
  date date not null, source text, note text,
  created_by uuid, created_at timestamptz default now()
);
create table cases (
  id text primary key, code text unique, status text, service text, fee numeric, paid boolean,
  customer jsonb, property jsonb, risk jsonb, notes text, snapshot jsonb,
  owner uuid, created_at timestamptz default now(), updated_at timestamptz
);
```

Tên trường khớp với object trong `js/store.js` để chuyển đổi 1-1.

## Kiểm tra sau khi triển khai

- [ ] Mở `/` thấy trang giới thiệu, bảng giá.
- [ ] Mở `/app` thấy Tổng quan có dữ liệu mẫu.
- [ ] Tạo một hồ sơ, lưu, mở phiếu, bấm In thấy bản xem trước A4.
- [ ] Trên điện thoại: thêm vào màn hình chính, mở lại khi tắt mạng vẫn vào được.
- [ ] Xóa dữ liệu mẫu trước khi gửi link cho khách hoặc cộng tác viên.
