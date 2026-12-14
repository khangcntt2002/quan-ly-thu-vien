// Khai báo quy trình chuyển trạng thái đơn hàng, dùng chung cho người mua và admin.
// pending → confirmed → shipping → completed; hủy được từ pending hoặc confirmed.
const labels = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy'
};

// Trạng thái hiện tại => các trạng thái admin được phép chuyển sang.
const transitions = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: []
};

// Danh sách mã trạng thái hợp lệ cho enum trong model và OpenAPI.
const statuses = Object.keys(labels);

// Màu badge Bootstrap cho từng trạng thái.
const badges = {
  pending: 'bg-warning text-dark',
  confirmed: 'bg-info text-dark',
  shipping: 'bg-primary',
  completed: 'bg-success',
  cancelled: 'bg-secondary'
};

const label = (s) => labels[s] || s;
const badge = (s) => badges[s] || 'bg-secondary';
const canMove = (from, to) => (transitions[from] || []).includes(to);
const nextOf = (s) => transitions[s] || [];

// ===== Phần thanh toán: phương thức & trạng thái thanh toán =====
// Hai tùy chọn khi bấm mua:
//  - cod    : đặt trước, admin kiểm duyệt rồi giao, trả tiền khi nhận hàng (COD)
//  - bankqr : quét mã QR chuyển khoản trước (tài khoản demo), admin đối chiếu rồi giao
const paymentMethods = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  bankqr: 'Chuyển khoản QR (tài khoản demo)'
};

const paymentStatuses = ['unpaid', 'paid'];

const paymentLabels = {
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán'
};

const paymentBadges = {
  unpaid: 'bg-warning text-dark',
  paid: 'bg-success'
};

// Đơn cũ chưa có field => mặc định coi như COD chưa thanh toán.
const paymentMethodLabel = (m) => paymentMethods[m] || paymentMethods.cod;
const paymentStatusLabel = (s) => paymentLabels[s] || paymentLabels.unpaid;
const paymentStatusBadge = (s) => paymentBadges[s] || paymentBadges.unpaid;

module.exports = {
  // Xuất theo bài hướng dẫn: labels, transitions, statuses.
  labels, transitions, statuses,
  // Bí danh và hàm dùng lại trong các route/view của dự án.
  LABELS: labels,
  STATUSES: statuses,
  BADGES: badges,
  label, badge, canMove, nextOf,
  // Thanh toán.
  PAYMENT_STATUSES: paymentStatuses,
  PAYMENT_METHODS: paymentMethods,
  PAYMENT_LABELS: paymentLabels,
  PAYMENT_BADGES: paymentBadges,
  paymentMethodLabel, paymentStatusLabel, paymentStatusBadge
};
