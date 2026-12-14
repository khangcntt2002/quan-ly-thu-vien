const mongoose = require('mongoose');

// Khoản thu ghi tay ngoài các luồng tự động (ví dụ: thu tiền mặt khác, bán lẻ, biếu tặng...).
// Doanh thu tự động (phí mượn, đơn mua sách hoàn tất) được tổng hợp ở route /admin/thu-chi.
const incomeSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, trim: true, default: 'Khác', maxlength: 60 },
  amount: { type: Number, required: true, min: 1 },
  incomeDate: { type: Date, required: true, default: Date.now },
  note: { type: String, trim: true, maxlength: 500, default: '' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

incomeSchema.index({ incomeDate: -1 });

module.exports = mongoose.model('Income', incomeSchema);
