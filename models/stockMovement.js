// ===== Model thêm mới: phiếu xuất nhập kho sách =====
// import = nhập kho (tăng tồn), export = xuất kho (giảm tồn).
const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema({
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book', required: true, index: true
  },
  type: {
    type: String, enum: ['import', 'export'], required: true, index: true
  },
  quantity: { type: Number, required: true, min: 1, max: 100000 },
  note: { type: String, maxlength: 200, default: '' },
  ref: { type: String, maxlength: 60, default: '' },
  user: {
    type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true
  }
}, { timestamps: true, collection: 'stockmovements' });

module.exports = mongoose.model('StockMovement', stockMovementSchema);
