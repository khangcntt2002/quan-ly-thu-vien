// ===== Quản trị đơn hàng (đơn mua sách từ giỏ hàng) =====
// Mục 3 bài hướng dẫn: router riêng cho khu vực admin.
// Middleware ở đầu router buộc đăng nhập và kiểm tra vai trò admin cho mọi route bên dưới.
const router = require('express').Router();
const mongoose = require('mongoose');
const { requireAuth, requireRole } = require('../middlewares/auth');
const Order = require('../models/order');
const orderStatus = require('../utils/order-status');
const vietqr = require('../utils/vietqr');
const qrImage = require('../utils/qrImage');

router.use(requireAuth, requireRole('admin'));

// GET /admin/orders – danh sách đơn hàng mới nhất.
router.get('/orders', async (req, res, next) => {
  try {
    const orders = await Order.find().populate('user', 'name email')
      .sort({ createdAt: -1 }).limit(200).lean();
    res.render('admin/orders', { title: 'Quản lý đơn hàng', user: req.user, orders });
  } catch (err) { next(err); }
});

// GET /admin/orders/:id/qr.png – mã QR động để admin đối chiếu số tiền khách cần chuyển.
router.get('/orders/:id/qr.png', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(404).render('error', { status: 404, title: 'Không tìm thấy đơn hàng' });
    }
    const order = await Order.findById(req.params.id).select('total paymentMethod').lean();
    if (!order) {
      return res.status(404).render('error', { status: 404, title: 'Không tìm thấy đơn hàng' });
    }
    if (order.paymentMethod !== 'bankqr') {
      return res.status(404).render('error', { status: 404, title: 'Đơn không dùng QR' });
    }
    const payload = vietqr.buildVietQrPayload({
      amount: order.total,
      purpose: 'DH' + String(order._id).slice(-6)
    });
    const buf = await qrImage.pngFromPayload(payload);
    qrImage.sendImage(res, buf);
  } catch (err) { next(err); }
});

// GET /admin/orders/:id – chi tiết đơn kèm các nút chuyển trạng thái hợp lệ.
router.get('/orders/:id', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(404).render('error', { status: 404, title: 'Không tìm thấy đơn hàng' });
    }
    const order = await Order.findById(req.params.id).select('-fingerprint')
      .populate('user', 'name email').lean();
    if (!order) {
      return res.status(404).render('error', { status: 404, title: 'Không tìm thấy đơn hàng' });
    }
    res.render('admin/order-detail', {
      title: 'Chi tiết đơn hàng', user: req.user, order,
      // Bảng transitions trong utils/order-status.js liệt kê bước đi tiếp được.
      nextStatuses: orderStatus.nextOf(order.status)
    });
  } catch (err) { next(err); }
});

// POST /admin/orders/:id/status – đổi trạng thái theo luồng hợp lệ.
// Chỉ cho phép các bước nằm trong transitions[trạng thái hiện tại].
// Cập nhật có điều kiện để 2 admin thao tác cùng lúc không ghi đè nhau.
router.post('/orders/:id/status', async (req, res, next) => {
  try {
    const id = req.params.id;
    const target = String(req.body.status || '');
    if (!mongoose.isObjectIdOrHexString(id) || !orderStatus.statuses.includes(target)) {
      return res.status(400).render('error', { status: 400, title: 'Yêu cầu không hợp lệ' });
    }
    const order = await Order.findById(id).select('status').lean();
    if (!order) {
      return res.status(404).render('error', { status: 404, title: 'Không tìm thấy đơn hàng' });
    }
    const allowed = orderStatus.transitions[order.status] || [];
    if (!allowed.includes(target)) {
      return res.status(409).render('error', {
        status: 409,
        title: 'Không thể đổi trạng thái',
        message: `Từ trạng thái “${orderStatus.label(order.status)}” không được chuyển sang “${orderStatus.label(target)}”.`
      });
    }
    const set = { status: target };
    if (target === 'cancelled') {
      set.cancelledAt = new Date();
      set.cancelledBy = 'admin';
    }
    const updated = await Order.findOneAndUpdate(
      { _id: id, status: order.status },
      { $set: set },
      { returnDocument: 'after' }
    );
    if (!updated) {
      return res.status(409).render('error', {
        status: 409, title: 'Không thể đổi trạng thái',
        message: 'Đơn không tồn tại hoặc trạng thái hiện tại vừa được cập nhật bởi người khác.'
      });
    }
    return res.redirect(303, '/admin/orders/' + id);
  } catch (err) { next(err); }
});

// POST /admin/orders/:id/paid – admin đối chiếu sao kê QR (hoặc thu tiền COD khi giao)
// rồi đánh dấu đã thanh toán.
router.post('/orders/:id/paid', async (req, res, next) => {
  try {
    const id = req.params.id;
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).render('error', { status: 400, title: 'Yêu cầu không hợp lệ' });
    }
    const updated = await Order.findByIdAndUpdate(id,
      { $set: { paymentStatus: 'paid', paidAt: new Date() } },
      { returnDocument: 'after' });
    if (!updated) {
      return res.status(404).render('error', {
        status: 404, title: 'Không tìm thấy đơn hàng'
      });
    }
    return res.redirect(303, '/admin/orders/' + id);
  } catch (err) { next(err); }
});

module.exports = router;
