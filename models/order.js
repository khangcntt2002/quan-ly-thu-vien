const mongoose = require('mongoose');
const {
  statuses,
  PAYMENT_METHODS,
  PAYMENT_STATUSES
} = require('../utils/order-status');

// Mỗi dòng đơn tham chiếu Book nhưng chụp lại title + unitPrice lúc đặt,
// để đổi tên/giá sách sau này không làm sai đơn cũ.
const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId,
    ref: 'User', required: true, index: true },
  requestId: { type: String, required: true },
  fingerprint: { type: String, required: true },
  address: { type: String, required: true, maxlength: 300 },
  items: [{
    _id: false,
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    title: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1, max: 10 }
  }],
  // Phí vận chuyển được máy chủ tính theo tuyến đường thực tế từ cửa hàng.
  subtotal: { type: Number, min: 0, default: 0 },
  shippingDistanceKm: { type: Number, min: 0, default: 0 },
  shippingRate: { type: Number, min: 0, default: 5000 },
  shippingFee: { type: Number, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  // pending → confirmed → shipping → completed; cancelled khi bị hủy.
  // Enum giới hạn các giá trị được lưu; utils/order-status.js quy định bước nào
  // được phép chuyển từ trạng thái hiện tại (bảng transitions).
  status: { type: String, enum: statuses, default: 'pending', index: true },
  // paymentMethod: 'cod' = trả tiền mặt khi nhận hàng; 'bankqr' = chuyển khoản QR (tài khoản demo)
  paymentMethod: {
    type: String, enum: Object.keys(PAYMENT_METHODS), default: 'cod', index: true
  },
  // paymentStatus: unpaid = chưa thu; paid = đã chuyển khoản / đã thu tiền
  paymentStatus: {
    type: String, enum: PAYMENT_STATUSES, default: 'unpaid'
  },
  paidAt: { type: Date, default: null },
  // Hủy đơn không xóa document: chỉ lưu thời điểm và người hủy
  cancelledAt: { type: Date, default: null },
  cancelledBy: { type: String, enum: ['user', 'admin', null], default: null }
}, { timestamps: true, collection: 'orders' });

// Chặn 2 request đồng thời cùng requestId tạo 2 đơn
orderSchema.index({ user: 1, requestId: 1 }, { unique: true });
// Danh sách đơn mới nhất (admin) và doanh thu bán sách theo tháng.
orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, paymentStatus: 1, paidAt: -1 });

module.exports = mongoose.model('Order', orderSchema);
