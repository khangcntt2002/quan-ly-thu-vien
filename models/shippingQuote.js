const mongoose = require('mongoose');

// Bộ nhớ đệm phí ship theo địa chỉ, dùng chung cho mọi instance trên Vercel
// (bộ nhớ RAM của function mất sau mỗi lần khởi động lại).
const shippingQuoteSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // địa chỉ đã chuẩn hoá
  distanceKm: { type: Number, required: true, min: 0 },
  // Tự xoá sau 30 ngày để đường sá / tên hành chính thay đổi vẫn được tính lại.
  createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 30 }
}, { collection: 'shippingquotes', versionKey: false });

module.exports = mongoose.model('ShippingQuote', shippingQuoteSchema);
