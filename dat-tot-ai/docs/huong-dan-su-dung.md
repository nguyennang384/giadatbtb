# Hướng dẫn sử dụng Đất Tốt

Dành cho người không biết lập trình. Mở `app.html` trên điện thoại hoặc máy tính.

## 1. Lần đầu mở

- App có sẵn **dữ liệu mẫu minh họa** để bạn bấm thử. Giá trong đó **không phải giá thật**.
- Khi đã quen, vào **Cài đặt → Xóa dữ liệu mẫu**. Dữ liệu bạn tự nhập được giữ nguyên.
- Vào **Cài đặt → Thông tin đơn vị** để điền tên hiển thị, người phụ trách, số Zalo. Các thông tin này in trên phiếu.
- Trên điện thoại: mở menu trình duyệt → **Thêm vào màn hình chính** để dùng như một app.

## 2. Làm một ca thẩm tra (màn **Thẩm tra**)

| Bước | Làm gì | Mẹo |
|---|---|---|
| 1. Khách hàng và dịch vụ | Chọn gói, nhập tên, số Zalo, khách đến từ đâu, tích "Đã nhận tiền" khi khách chuyển khoản | Ghi đúng nguồn khách để biết kênh nào hiệu quả |
| 2. Vị trí | Chạm bản đồ để đặt ghim cam, hoặc dán link Google Maps vào ô "Dán link" | Link rút gọn `goo.gl` cần mở ra rồi sao chép link đầy đủ |
| 3. Thông số | Diện tích, tỷ lệ đất ở, loại đường, hình dáng, nhà trên đất, giá chủ nhà chào | Giá nhập theo **triệu đồng**: 3,2 tỷ nhập `3200` |
| 4. Rủi ro | Mỗi dòng chọn Có / Không / Chưa rõ | "Chưa rõ" vẫn bị tính một phần rủi ro |

Kết quả hiện ngay bên phải (máy tính) hoặc cuối trang (điện thoại; bấm nút vàng **Khung … ↓** để nhảy xuống):

- **Khung giá tham chiếu** và mức giữa.
- **Giá mở đàm phán / Giá mua hợp lý / Không nên vượt** (đã trừ rủi ro).
- **So với giá chào**: chênh bao nhiêu, nên đàm phán giảm bao nhiêu.
- **Điểm so sánh 1-2-3**: khoảng cách, loại giá, đơn giá sau chuẩn hóa, trọng số, kiểm soát lệch.
- **Độ tin cậy**: Thấp khi ít điểm, điểm xa hoặc toàn giá rao. Khi Thấp, nên bán gói Khảo sát thực địa.

Bấm **Lưu và xem phiếu** để lưu hồ sơ và mở phiếu.

## 3. Gửi phiếu cho khách (màn **Phiếu**)

- **In / Lưu PDF**: chọn máy in "Lưu thành PDF", khổ A4. Gửi file PDF qua Zalo.
- **Sao chép tóm tắt gửi Zalo**: dán đoạn tóm tắt vào tin nhắn khi khách cần nhanh.
- Phiếu **không ghi địa chỉ điểm so sánh**, chỉ ghi khoảng cách và loại giá, để bảo vệ kho dữ liệu.
- Gói Miễn phí in dấu "BẢN MIỄN PHÍ" trên phiếu.

## 4. Quản lý hồ sơ (màn **Hồ sơ**)

- Tìm theo mã, tên, số điện thoại, địa chỉ. Lọc theo trạng thái.
- Đổi trạng thái ngay trên thẻ: Mới nhận → Đang xử lý → Đã giao phiếu.
- **Đánh dấu đã thu** để doanh thu ở màn Tổng quan đúng.
- **Xuất CSV** để mở bằng Excel, đối soát với sao kê.

## 5. Kho dữ liệu giá (màn **Dữ liệu**)

Đây là tài sản quan trọng nhất. Mỗi ca làm xong, mỗi giao dịch môi giới báo, hãy thêm một điểm.

| Trường | Cách ghi |
|---|---|
| Đơn giá đất ở | triệu đồng/m², **đã tách giá trị nhà** trên đất |
| Loại giá | Giao dịch thật > Trúng đấu giá > Chào bán đã kiểm tra > Chào bán chưa kiểm tra |
| Ngày | Ngày giao dịch hoặc ngày ghi nhận giá rao |
| Nguồn | Ghi ngắn: "MG Tuấn", "khảo sát CTV", "đấu giá xã X". **Không** ghi tên, số điện thoại chủ nhà |

- **Nhập CSV**: tải file từ Excel (lưu dạng CSV). Cột bắt buộc: `lat, lng, loai_duong, dien_tich, don_gia`. Dòng lỗi được bỏ qua và báo số dòng.
- **Cảnh báo**: hàng tô vàng là **nghi trùng** (cách < 30 m, diện tích lệch < 5%, cách nhau < 60 ngày) hoặc **lệch giá** (> 25% so với trung vị lân cận). Lọc nhanh bằng ô "Loại giá / cảnh báo".
- **Bản đồ**: bật để xem điểm phủ tới đâu, chỗ nào còn trống.

## 6. Sao lưu (rất quan trọng)

Dữ liệu chỉ nằm trên trình duyệt đang dùng. Xóa lịch sử duyệt web hoặc đổi máy là mất.

- Mỗi tuần: **Cài đặt → Tải bản sao lưu (.json)**, cất vào Google Drive.
- Đổi máy: mở app ở máy mới → **Khôi phục từ file**.

## 7. Câu hỏi thường gặp

**Kết quả "Không có điểm so sánh phù hợp"?** Khu đó chưa có dữ liệu cùng loại đường. Thêm điểm ở màn Dữ liệu hoặc đổi sang khu vực Nông thôn (bán kính 5 km).

**Muốn đổi giá dịch vụ?** Sửa `SERVICES` trong `js/config.js` và bảng giá trong `index.html`, hoặc nhờ người hỗ trợ kỹ thuật.

**Hệ số mặc định có đúng không?** Là điểm khởi đầu. Sau khi có 20–30 giao dịch thật, so kết quả app với giá thật rồi chỉnh ở Cài đặt.
