const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const Book = require('../models/book');
const User = require('../models/mongoUser');
const Borrow = require('../models/borrow');
const mongoose = require('mongoose');
const Expense = require('../models/expense');
const Income = require('../models/income');
const Order = require('../models/order');
const Cart = require('../models/cart');

router.use(requireAuth, requireRole('admin'));

// Trang chủ quản trị: thống kê nhanh. Doanh thu gồm phí mượn + đơn mua hoàn tất.
router.get('/', async (req, res, next) => {
  try {
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const [bookCount, userCount, borrowCount, activeBorrowCount, monthlyPayments, monthlyOrders] = await Promise.all([
      Book.countDocuments(),
      User.countDocuments(),
      Borrow.countDocuments(),
      Borrow.countDocuments({ status: 'borrowing' }),
      Borrow.aggregate([
        { $match: { paymentDate: { $gte: monthStart }, paymentStatus: 'paid' } },
        { $group: { _id: null, total: { $sum: '$paidAmount' }, late: { $sum: '$lateFee' } } }
      ]),
      Order.aggregate([
        { $match: { status: 'completed', paymentStatus: 'paid' } },
        { $addFields: { saleDate: { $ifNull: ['$paidAt', '$updatedAt'] } } },
        { $match: { saleDate: { $gte: monthStart } } },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ])
    ]);
    const borrowRevenue = monthlyPayments[0]
      ? (monthlyPayments[0].total || 0) + (monthlyPayments[0].late || 0)
      : 0;
    const orderRevenue = monthlyOrders[0] ? monthlyOrders[0].total || 0 : 0;
    const monthlyRevenue = borrowRevenue + orderRevenue;
    res.render('admin/index', {
      title: 'Quản trị hệ thống', user: req.user,
      stats: {
        books: bookCount, users: userCount, borrows: borrowCount,
        activeBorrows: activeBorrowCount, monthlyRevenue,
        orderRevenue, borrowRevenue
      }
    });
  } catch (err) { next(err); }
});

router.get('/users', async (req, res, next) => {
  try {
    const users = await User.find().select('name email role createdAt').sort({ createdAt: -1 }).lean();
    res.render('admin/users', { title: 'Quản lý tài khoản', user: req.user, users, query: req.query });
  } catch (err) { next(err); }
});

// ===== Quản lý thu chi =====

// Lọc theo tháng: ?month=YYYY-MM; mặc định tháng hiện tại, không xem được tháng tương lai.
function resolveMonth(queryMonth) {
  const now = new Date();
  const currentStart = new Date(now.getFullYear(), now.getMonth(), 1);
  let start = currentStart;
  if (typeof queryMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(queryMonth)) {
    const [y, m] = queryMonth.split('-').map(Number);
    const candidate = new Date(y, m - 1, 1);
    if (candidate.getTime() <= currentStart.getTime()) start = candidate;
  }
  const end = new Date(start.getFullYear(), start.getMonth() + 1, 1);
  return { start, end, currentStart };
}

function monthQuery(start) {
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
}

function monthRedirect(month, extra) {
  return '/admin/thu-chi' + (month ? `?month=${encodeURIComponent(month)}&${extra}` : `?${extra}`);
}

// Kiểm tra dùng chung cho form ghi thu và ghi chi.
function validateRecordInput({ title, category, amount, dateRaw, dateValue, note }) {
  if (!title || title.length > 120) return 'Tên khoản không hợp lệ (tối đa 120 ký tự).';
  if (category.length > 60) return 'Danh mục quá dài.';
  if (!Number.isFinite(amount) || amount <= 0) return 'Số tiền phải là số lớn hơn 0.';
  if (!dateRaw || Number.isNaN(dateValue.getTime())) return 'Ngày ghi nhận không hợp lệ.';
  if (dateValue.getTime() > Date.now()) return 'Không được ghi ngày trong tương lai.';
  if (note.length > 500) return 'Ghi chú tối đa 500 ký tự.';
  return null;
}

// GET /admin/thu-chi – tổng thu (phí mượn, phụ trễ, đơn bán hoàn tất, thu ghi tay),
// tổng chi, chênh lệch và danh sách giao dịch trong tháng đang xem.
router.get('/thu-chi', async (req, res, next) => {
  try {
    const { start, end, currentStart } = resolveMonth(req.query.month);

    const [payments, latePayments, expenses, incomes, borrowPayments, salesOrdersAll] = await Promise.all([
      Borrow.aggregate([
        { $match: { paymentStatus: 'paid', paymentDate: { $gte: start, $lt: end } } },
        { $group: { _id: null, total: { $sum: '$paidAmount' }, count: { $sum: 1 } } }
      ]),
      Borrow.aggregate([
        { $match: { returnDate: { $gte: start, $lt: end }, lateFee: { $gt: 0 } } },
        { $group: { _id: null, total: { $sum: '$lateFee' } } }
      ]),
      Expense.find({ expenseDate: { $gte: start, $lt: end } })
        .sort({ expenseDate: -1 }).lean(),
      Income.find({ incomeDate: { $gte: start, $lt: end } })
        .sort({ incomeDate: -1 }).lean(),
      Borrow.find({
        paymentStatus: 'paid',
        paymentDate: { $gte: start, $lt: end }
      }).populate('user', 'name email').populate('book', 'title')
        .sort({ paymentDate: -1 }).lean(),
      // Lọc theo tháng ngay trong MongoDB (ngày bán = paidAt, nếu chưa có thì updatedAt)
      // thay vì tải mọi đơn đã hoàn tất về rồi lọc bằng JavaScript.
      Order.find({
        status: 'completed',
        paymentStatus: 'paid',
        $or: [
          { paidAt: { $gte: start, $lt: end } },
          { paidAt: null, updatedAt: { $gte: start, $lt: end } }
        ]
      })
        .populate('user', 'name email')
        .sort({ updatedAt: -1 }).lean()
    ]);

    const salesOrders = salesOrdersAll.filter((order) => {
      const saleDate = order.paidAt || order.updatedAt;
      return saleDate && saleDate >= start && saleDate < end;
    });

    const rentalRevenue = payments[0] ? payments[0].total : 0;
    const lateRevenue = latePayments[0] ? latePayments[0].total : 0;
    const orderSales = salesOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const manualIncome = incomes.reduce((sum, i) => sum + Number(i.amount || 0), 0);
    const totalIncome = rentalRevenue + lateRevenue + orderSales + manualIncome;
    const totalExpense = expenses.reduce((sum, i) => sum + Number(i.amount || 0), 0);

    const prevMonth = new Date(start.getFullYear(), start.getMonth() - 1, 1);
    const canGoNext = start.getTime() < currentStart.getTime();
    const nextMonth = canGoNext
      ? new Date(start.getFullYear(), start.getMonth() + 1, 1)
      : null;

    res.render('admin/thu-chi', {
      title: 'Quản lý thu chi',
      user: req.user,
      monthLabel: start.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' }),
      monthValue: monthQuery(start),
      prevMonth: monthQuery(prevMonth),
      nextMonth: nextMonth ? monthQuery(nextMonth) : null,
      canGoNext,
      summary: {
        rentalRevenue,
        lateRevenue,
        orderSales,
        manualIncome,
        totalIncome,
        totalExpense,
        profit: totalIncome - totalExpense,
        paymentCount: payments[0] ? payments[0].count : 0,
        orderSaleCount: salesOrders.length
      },
      expenses,
      incomes,
      salesOrders,
      borrowPayments,
      query: req.query
    });
  } catch (err) {
    next(err);
  }
});

// POST /admin/thu-chi/expense – ghi nhận một khoản chi.
router.post('/thu-chi/expense', async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || 'Khác').trim();
    const amount = Number(req.body.amount);
    const expenseDate = new Date(req.body.expenseDate);
    const note = String(req.body.note || '').trim();
    const month = String(req.body.month || '');

    const invalid = validateRecordInput({
      title, category, amount, dateRaw: req.body.expenseDate,
      dateValue: expenseDate, note
    });
    if (invalid) {
      return res.status(400).redirect(monthRedirect(month, 'error=invalid'));
    }

    await Expense.create({
      title, category, amount, expenseDate, note,
      createdBy: req.user._id
    });
    return res.redirect(monthRedirect(month, 'saved=expense'));
  } catch (err) {
    next(err);
  }
});

// POST /admin/thu-chi/income – ghi nhận một khoản thu thủ công.
router.post('/thu-chi/income', async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim();
    const category = String(req.body.category || 'Khác').trim();
    const amount = Number(req.body.amount);
    const incomeDate = new Date(req.body.incomeDate);
    const note = String(req.body.note || '').trim();
    const month = String(req.body.month || '');

    const invalid = validateRecordInput({
      title, category, amount, dateRaw: req.body.incomeDate,
      dateValue: incomeDate, note
    });
    if (invalid) {
      return res.status(400).redirect(monthRedirect(month, 'error=invalid'));
    }

    await Income.create({
      title, category, amount, incomeDate, note,
      createdBy: req.user._id
    });
    return res.redirect(monthRedirect(month, 'saved=income'));
  } catch (err) {
    next(err);
  }
});

// POST /admin/thu-chi/expense/:id/delete – xóa một khoản chi đã ghi nhầm.
router.post('/thu-chi/expense/:id/delete', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).redirect(monthRedirect(req.body.month || req.query.month || '', 'error=invalid'));
    }
    await Expense.findByIdAndDelete(req.params.id);
    return res.redirect(monthRedirect(req.body.month || req.query.month || '', 'deleted=expense'));
  } catch (err) {
    next(err);
  }
});

// POST /admin/thu-chi/income/:id/delete – xóa một khoản thu ghi nhầm.
router.post('/thu-chi/income/:id/delete', async (req, res, next) => {
  try {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) {
      return res.status(400).redirect(monthRedirect(req.body.month || req.query.month || '', 'error=invalid'));
    }
    await Income.findByIdAndDelete(req.params.id);
    return res.redirect(monthRedirect(req.body.month || req.query.month || '', 'deleted=income'));
  } catch (err) {
    next(err);
  }
});

// Admin chỉ được xóa tài khoản user thường, không thể tự xóa mình hoặc xóa admin khác.
router.post('/users/:id/delete', async (req, res, next) => {
  try {
    const userId = req.params.id;
    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).redirect('/admin/users?error=invalid');
    }

    if (String(req.user._id) === String(userId)) {
      return res.status(400).redirect('/admin/users?error=self');
    }

    const account = await User.findById(userId);
    if (!account) return res.redirect('/admin/users?error=notfound');

    if (account.role === 'admin') {
      return res.status(403).redirect('/admin/users?error=admin');
    }

    // Không xóa tài khoản khi người đó vẫn còn sách chưa trả.
    const activeBorrow = await Borrow.exists({
      user: account._id,
      status: { $in: ['borrowing', 'overdue'] }
    });
    if (activeBorrow) {
      return res.status(409).redirect('/admin/users?error=active');
    }

    // Xóa lịch sử mượn của tài khoản cùng lúc để không để lại dữ liệu tham chiếu mồ côi.
    await Borrow.deleteMany({ user: account._id });
    await Cart.deleteMany({ user: account._id });
    await User.findByIdAndDelete(account._id);

    return res.redirect('/admin/users?deleted=1');
  } catch (err) {
    next(err);
  }
});

module.exports = router;
