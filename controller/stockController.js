// ===== Controller thêm mới: quản lý nhập/xuất kho sách =====
const StockMovement = require('../models/stockMovement');
const Book = require('../models/book');
const mongoose = require('mongoose');

const MESSAGES = {
  invalid: 'Dữ liệu không hợp lệ: chọn sách và nhập số lượng nguyên dương.',
  book: 'Không tìm thấy sách để ghi kho.',
  short: 'Tồn kho không đủ để xuất số lượng này.'
};

function parseQty(text) {
  const n = Number(text);
  if (!Number.isSafeInteger(n) || n < 1 || n > 100000) return null;
  return n;
}

// Trang kho: tồn hiện tại của từng sách, tổng nhập/xuất và 100 phiếu gần nhất.
exports.list = async (req, res, next) => {
  try {
    const [books, movements, agg] = await Promise.all([
      Book.find().select('title price image stock dailyRentalFee').sort({ title: 1 }).lean(),
      StockMovement.find()
        .populate('book', 'title')
        .populate('user', 'name')
        .sort({ createdAt: -1 }).limit(100).lean(),
      StockMovement.aggregate([
        { $group: { _id: '$type', total: { $sum: '$quantity' } } }
      ])
    ]);
    const totals = { import: 0, export: 0 };
    agg.forEach((x) => { totals[x._id] = x.total; });
    res.render('admin/kho', {
      title: 'Quản lý kho sách', user: req.user,
      books, movements, totals,
      notice: req.query.done || null,
      error: MESSAGES[req.query.error] || null
    });
  } catch (err) { next(err); }
};

// Nhập kho: tăng tồn + ghi phiếu import.
exports.importStock = async (req, res, next) => {
  try {
    const bookId = String(req.body.bookId || '');
    const qty = parseQty(req.body.quantity);
    const note = String(req.body.note || '').trim().slice(0, 200);
    if (!mongoose.isObjectIdOrHexString(bookId) || !qty) {
      return res.redirect(303, '/admin/kho?error=invalid');
    }
    const book = await Book.findByIdAndUpdate(
      bookId, { $inc: { stock: qty } }, { lean: true }
    );
    if (!book) return res.redirect(303, '/admin/kho?error=book');
    await StockMovement.create({
      book: bookId, type: 'import', quantity: qty, note,
      user: req.user._id
    });
    return res.redirect(303, '/admin/kho?done=imported');
  } catch (err) { next(err); }
};

// Xuất kho: chỉ trừ khi tồn đủ; ghi phiếu export.
exports.exportStock = async (req, res, next) => {
  try {
    const bookId = String(req.body.bookId || '');
    const qty = parseQty(req.body.quantity);
    const note = String(req.body.note || '').trim().slice(0, 200);
    if (!mongoose.isObjectIdOrHexString(bookId) || !qty) {
      return res.redirect(303, '/admin/kho?error=invalid');
    }
    const book = await Book.findOneAndUpdate(
      { _id: bookId, stock: { $gte: qty } },
      { $inc: { stock: -qty } },
      { lean: true }
    );
    if (!book) return res.redirect(303, '/admin/kho?error=short');
    await StockMovement.create({
      book: bookId, type: 'export', quantity: qty, note,
      user: req.user._id
    });
    return res.redirect(303, '/admin/kho?done=exported');
  } catch (err) { next(err); }
};
