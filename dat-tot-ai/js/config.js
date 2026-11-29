// Cấu hình nghiệp vụ của Đất Tốt.
// Mọi hệ số ghi [Giả định] là điểm khởi đầu, cần hiệu chỉnh bằng backtest dữ liệu giao dịch thật.
// Đơn vị tiền trong toàn bộ app: triệu đồng.

export const APP = {
  name: 'Đất Tốt',
  tagline: 'Thẩm tra bất động sản trước khi xuống tiền',
  version: '1.0.0',
  storageKey: 'dattot.v1',
};

// Tên loại đường giữ đúng như app giadatbtb để dữ liệu dùng chung được.
export const ROAD_TYPES = {
  1: 'Đường lớn / Quốc lộ / Tỉnh lộ',
  2: 'Đường ô tô tránh nhau',
  3: 'Đường ô tô vào tận đất',
  4: 'Ngõ xe máy',
};

export const ROAD_SHORT = { 1: 'Đường lớn', 2: 'Ô tô tránh', 3: 'Ô tô vào', 4: 'Ngõ xe máy' };

export const SHAPES = {
  VU: { label: 'Vuông vắn', factor: 1.0 },
  KV: { label: 'Không vuông', factor: 0.98 },
  KEM: { label: 'Kém (méo, chữ L, đâm đường)', factor: 0.9 },
};

// Loại giá và độ tin cậy [Giả định].
export const PRICE_TYPES = {
  'giao-dich': { label: 'Giao dịch thật', short: 'Giao dịch', confidence: 1.0, isOffer: false },
  'dau-gia': { label: 'Trúng đấu giá', short: 'Đấu giá', confidence: 0.9, isOffer: false },
  'chao-da-kiem': { label: 'Chào bán đã kiểm tra', short: 'Chào đã kiểm', confidence: 0.7, isOffer: true },
  chao: { label: 'Chào bán chưa kiểm tra', short: 'Chào bán', confidence: 0.5, isOffer: true },
};

export const BUILDING_TYPES = {
  none: { label: 'Không có / không tính', cost: 0, life: 1 },
  cap4: { label: 'Nhà cấp 4', cost: 3.0, life: 30 },
  tang23: { label: 'Nhà 2–3 tầng', cost: 6.0, life: 50 },
  tang4: { label: 'Nhà 4 tầng trở lên', cost: 7.25, life: 60 },
};

export const WARDS = [
  'Trường Vinh',
  'Thành Vinh',
  'Vinh Hưng',
  'Vinh Phú',
  'Vinh Lộc',
  'Cửa Lò',
  'Khác',
];

export const SOURCES = {
  zalo: 'Zalo',
  facebook: 'Facebook',
  video: 'Video TikTok/Reels',
  'moi-gioi': 'Môi giới giới thiệu',
  'quen-biet': 'Người quen',
  khac: 'Khác',
};

export const CASE_STATUS = {
  moi: { label: 'Mới nhận', tone: 'info' },
  'dang-xu-ly': { label: 'Đang xử lý', tone: 'warn' },
  'da-giao': { label: 'Đã giao phiếu', tone: 'good' },
  huy: { label: 'Hủy', tone: 'muted' },
};

// Bảng dịch vụ (khớp giadatbtb v5, thêm gói 990k theo báo cáo chiến lược).
export const SERVICES = {
  phieu: { label: 'Phiếu tham chiếu giá', price: 0.15, desc: 'Khung giá + giá mua hợp lý, giao trong ngày' },
  combo: { label: 'Combo giá + quy hoạch', price: 0.3, desc: 'Thêm soi quy hoạch, lộ giới, rủi ro', popular: true },
  khaosat: { label: 'Khảo sát thực địa', price: 0.5, desc: 'Cộng tác viên ra hiện trường, ảnh, hỏi giá quanh khu' },
  thamtra: { label: 'Thẩm tra trước khi cọc', price: 0.99, desc: 'Giá + quy hoạch + pháp lý + thực địa + tư vấn đàm phán' },
};

export const PLANS = {
  free: { label: 'Miễn phí', price: 0, reportsPerMonth: 3, maxComps: 60, watermark: true },
  pro: { label: 'Pro', price: 0.249, reportsPerMonth: Infinity, maxComps: Infinity, watermark: false },
  team: { label: 'Đội nhóm', price: 1.49, reportsPerMonth: Infinity, maxComps: Infinity, watermark: false },
};

// Tham số thuật toán mặc định (sửa được trong Cài đặt).
export const DEFAULT_PARAMS = {
  radiusUrban: 2000, // m
  radiusRural: 5000, // m
  depthBase: 25, // m: phần sâu ≤ 25 m tính 100%
  depthExcessRate: 0.575, // phần vượt tính 55–60%
  gardenRate: 0.35, // đất vườn tính 35% đơn giá đất ở
  outlierPct: 0.25, // lọc nhiễu ±25% trung vị khi có ≥ 4 điểm
  offerDiscountUrban: 0.08, // [Giả định] giá chào → giao dịch, đô thị
  offerDiscountRural: 0.12, // [Giả định] vùng ven
  maxComps: 5, // xét 5 điểm gần nhất
  formulaComps: 3, // đưa 3 điểm vào công thức
  controlPass: 0.1, // lệch ≤ 10%: đạt
  controlMax: 0.15, // lệch ≤ 15%: trần
  ageFullMonths: 12, // điểm ≤ 12 tháng: trọng số đầy đủ
  ageMaxMonths: 24, // điểm > 24 tháng: không dùng
  roadFactor: { 1: 1.0, 2: 0.7, 3: 0.5, 4: 0.35 }, // [Giả định] chỉ dùng khi phải mượn loại đường liền kề
};

export const DEFAULT_SETTINGS = {
  businessName: 'Đất Tốt Vinh',
  expertName: 'Chuyên viên Đất Tốt',
  contact: '09xx xxx xxx',
  targetRevenue: 100, // triệu đồng/tháng
  plan: 'free',
  params: DEFAULT_PARAMS,
};
