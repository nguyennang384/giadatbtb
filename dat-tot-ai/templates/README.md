# File mẫu

| File | Dùng để |
|---|---|
| `mau-nhap-giao-dich.csv` | Nhập giao dịch thật vào màn **Dữ liệu → Nhập CSV** |
| `theo-doi-15-ngay.csv` | Ghi số liệu mỗi tối trong 15 ngày chạy thử, mở bằng Excel |

## Cách điền `mau-nhap-giao-dich.csv`

1. Mở bằng Excel, **xóa 2 dòng VÍ DỤ**, giữ dòng tiêu đề.
2. Mỗi dòng là một lô đã giao dịch hoặc đang chào bán.
3. Lưu lại bằng **File → Save As → CSV UTF-8**. Excel lưu dấu `;` và dấu phẩy thập phân đều đọc được.

| Cột | Bắt buộc | Cách ghi |
|---|---|---|
| `lat`, `lng` | Có | Bấm giữ trên Google Maps, sao chép 2 số, ví dụ `18,6712` và `105,6921` |
| `loai_duong` | Có | `1` đường lớn, `2` ô tô tránh, `3` ô tô vào tận đất, `4` ngõ xe máy |
| `dien_tich` | Có | m² |
| `don_gia` | Có | **triệu đồng/m² đất ở, đã trừ giá trị nhà**. Ví dụ lô 100 m² bán 3 tỷ, nhà còn 300 triệu → (3.000 − 300) / 100 = `27` |
| `loai_gia` | Nên có | `giao-dich`, `dau-gia`, `chao-da-kiem`, `chao` (bỏ trống = `chao`) |
| `ngay` | Nên có | `15/10/2026` hoặc `2026-10-15` |
| `hinh_dang` | Không | `VU` vuông vắn, `KV` không vuông, `KEM` méo/chữ L |
| `dia_chi`, `phuong_xa`, `mat_tien`, `nguon`, `ghi_chu` | Không | `nguon` ghi ngắn kiểu "MG Tuấn". **Không** ghi tên, số điện thoại chủ nhà |

Mục tiêu trước khi nhận ca trả tiền: **30–50 điểm**, mỗi phường đang bán ít nhất 8 điểm, tối thiểu một nửa là giao dịch thật hoặc đấu giá.
