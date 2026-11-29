// Danh mục kiểm tra rủi ro quy hoạch – pháp lý – hiện trạng.
// Trọng số là [Giả định] từ kinh nghiệm thực tế, chỉnh được về sau.

export const RISK_GROUPS = ['Quy hoạch', 'Pháp lý', 'Hiện trạng'];

export const RISK_ITEMS = [
  { id: 'qh_giaothong', group: 'Quy hoạch', label: 'Dính quy hoạch mở đường, giao thông', weight: 30, blocker: true,
    advice: 'Xin thông tin quy hoạch tại UBND xã/phường; chưa đặt cọc khi chưa rõ phần diện tích bị ảnh hưởng.' },
  { id: 'qh_congcong', group: 'Quy hoạch', label: 'Dính quy hoạch đất công cộng, cây xanh, trường học', weight: 30, blocker: true,
    advice: 'Đất có thể bị thu hồi. Chỉ cân nhắc khi giá đã trừ đủ rủi ro và có văn bản xác nhận.' },
  { id: 'lo_gioi', group: 'Quy hoạch', label: 'Có lộ giới, hành lang làm giảm diện tích dùng được', weight: 12,
    advice: 'Tính lại giá theo diện tích sau khi trừ lộ giới, trừ vào đất ở trước.' },
  { id: 'qh_chuaro', group: 'Quy hoạch', label: 'Chưa đối chiếu được quy hoạch chi tiết 1/500 hoặc 1/2000', weight: 8,
    advice: 'Đối chiếu bản đồ quy hoạch được phê duyệt trước khi ký.' },
  { id: 'pl_chuaso', group: 'Pháp lý', label: 'Chưa có Giấy chứng nhận (giấy tay, đang làm sổ)', weight: 25, blocker: true,
    advice: 'Không thanh toán phần lớn tiền khi chưa có Giấy chứng nhận; ghi rõ tiến độ và điều kiện hoàn cọc.' },
  { id: 'pl_tranchap', group: 'Pháp lý', label: 'Có dấu hiệu tranh chấp, kê biên, ngăn chặn giao dịch', weight: 30, blocker: true,
    advice: 'Tra cứu ngăn chặn tại văn phòng công chứng trước khi cọc.' },
  { id: 'pl_sochung', group: 'Pháp lý', label: 'Sổ chung, đồng sở hữu, chưa tách thửa', weight: 15,
    advice: 'Cần đủ chữ ký đồng sở hữu; kiểm tra điều kiện tách thửa tối thiểu.' },
  { id: 'pl_mucdich', group: 'Pháp lý', label: 'Phần lớn là đất vườn/nông nghiệp, chưa chuyển mục đích', weight: 10,
    advice: 'Tính thêm tiền chuyển mục đích và thời gian xin phép vào giá mua.' },
  { id: 'pl_lechdt', group: 'Pháp lý', label: 'Diện tích thực tế lệch so với sổ trên 5%', weight: 8,
    advice: 'Đo đạc lại, ghi diện tích giao dịch theo kết quả đo.' },
  { id: 'pl_thechap', group: 'Pháp lý', label: 'Đang thế chấp, cần giải chấp khi giao dịch', weight: 6,
    advice: 'Thống nhất cách giải chấp và dòng tiền ba bên trước khi cọc.' },
  { id: 'ht_duong', group: 'Hiện trạng', label: 'Đường vào hẹp dưới 3 m hoặc ngõ cụt sâu', weight: 6,
    advice: 'Kiểm tra lối đi chung có trên sổ không, tránh lối đi nhờ.' },
  { id: 'ht_hinhdang', group: 'Hiện trạng', label: 'Mặt tiền dưới 4 m hoặc hình dáng méo', weight: 6,
    advice: 'Kiểm tra khả năng xây dựng theo quy chuẩn mật độ, khoảng lùi.' },
  { id: 'ht_amphan', group: 'Hiện trạng', label: 'Gần nghĩa trang, cột điện cao thế, trạm biến áp, bãi rác', weight: 8,
    advice: 'Yếu tố này làm giảm thanh khoản; trừ thêm khi đàm phán.' },
  { id: 'ht_ngap', group: 'Hiện trạng', label: 'Thường ngập khi mưa lớn', weight: 8,
    advice: 'Hỏi cư dân xung quanh, tính chi phí tôn nền.' },
  { id: 'ht_xaydung', group: 'Hiện trạng', label: 'Công trình xây vượt ranh hoặc không phép', weight: 8,
    advice: 'Đối chiếu hiện trạng với sơ đồ thửa; công trình không phép có thể không được công nhận.' },
];

export const RISK_LEVELS = {
  thap: { label: 'Thấp', tone: 'good', discount: 0 },
  'trung-binh': { label: 'Trung bình', tone: 'info', discount: 0.03 },
  cao: { label: 'Cao', tone: 'warn', discount: 0.07 },
  'rat-cao': { label: 'Rất cao', tone: 'bad', discount: 0.12 },
};

// answers: { [id]: 'co' | 'khong' | 'chua-ro' }
export function assessRisk(answers = {}) {
  let score = 0;
  const flagged = [];
  const unknown = [];
  let blocker = false;
  let answered = 0;
  for (const item of RISK_ITEMS) {
    const a = answers[item.id];
    if (a) answered += 1;
    if (a === 'co') {
      score += item.weight;
      flagged.push(item);
      if (item.blocker) blocker = true;
    } else if (a === 'chua-ro') {
      score += item.weight * 0.4;
      unknown.push(item);
    }
  }
  score = Math.min(100, Math.round(score));
  const code = blocker ? 'rat-cao' : score >= 40 ? 'cao' : score >= 20 ? 'trung-binh' : 'thap';
  const level = RISK_LEVELS[code];
  const recommendations = [
    ...flagged.map((i) => ({ id: i.id, label: i.label, advice: i.advice, kind: 'co' })),
    ...unknown.map((i) => ({ id: i.id, label: i.label, advice: i.advice, kind: 'chua-ro' })),
  ];
  return {
    score,
    code,
    level: level.label,
    tone: level.tone,
    discount: level.discount,
    blocker,
    flagged: flagged.map((i) => i.id),
    unknown: unknown.map((i) => i.id),
    answered,
    total: RISK_ITEMS.length,
    recommendations,
  };
}
