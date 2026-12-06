// Trạng thái đơn hàng và luồng chuyển hợp lệ, dùng chung cho người mua và admin.
// pending → confirmed → shipping → completed; hủy được từ pending hoặc confirmed.
const STATUSES = ['pending', 'confirmed', 'shipping', 'completed', 'cancelled'];

const LABELS = {
  pending: 'Chờ xử lý',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  completed: 'Hoàn thành',
  cancelled: 'Đã hủy'
};

// Màu badge Bootstrap cho từng trạng thái
const BADGES = {
  pending: 'bg-warning text-dark',
  confirmed: 'bg-info text-dark',
  shipping: 'bg-primary',
  completed: 'bg-success',
  cancelled: 'bg-secondary'
};

// Trạng thái hiện tại => các trạng thái được phép chuyển tới
const NEXT = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: []
};

const label = (s) => LABELS[s] || s;
const badge = (s) => BADGES[s] || 'bg-secondary';
const canMove = (from, to) => (NEXT[from] || []).includes(to);
const nextOf = (s) => NEXT[s] || [];

module.exports = { STATUSES, LABELS, label, badge, canMove, nextOf };

// ===== Phần thêm mới: phương thức & trạng thái thanh toán =====
// Hai tùy chọn khi bấm mua:
//  - cod    : đặt trước, admin kiểm duyệt rồi giao, trả tiền khi nhận hàng (COD)
//  - bankqr : quét mã QR Techcombank chuyển khoản trước, admin đối chiếu rồi giao
const PAYMENT_METHODS = {
  cod: 'Thanh toán khi nhận hàng (COD)',
  bankqr: 'Chuyển khoản QR – Techcombank'
};

const PAYMENT_STATUSES = ['unpaid', 'paid'];

const PAYMENT_LABELS = {
  unpaid: 'Chưa thanh toán',
  paid: 'Đã thanh toán'
};

const PAYMENT_BADGES = {
  unpaid: 'bg-warning text-dark',
  paid: 'bg-success'
};

// Đơn cũ chưa có field => mặc định coi như COD chưa thanh toán
const paymentMethodLabel = (m) => PAYMENT_METHODS[m] || PAYMENT_METHODS.cod;
const paymentStatusLabel = (s) => PAYMENT_LABELS[s] || PAYMENT_LABELS.unpaid;
const paymentStatusBadge = (s) => PAYMENT_BADGES[s] || PAYMENT_BADGES.unpaid;

Object.assign(module.exports, {
  PAYMENT_STATUSES, PAYMENT_METHODS, PAYMENT_LABELS, PAYMENT_BADGES,
  paymentMethodLabel, paymentStatusLabel, paymentStatusBadge
});
