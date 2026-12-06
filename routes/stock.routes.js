// ===== Route thêm mới: trang Quản lý kho (chỉ admin) =====
const router = require('express').Router();
const { requireAuth, requireRole } = require('../middlewares/auth');
const c = require('../controller/stockController');

router.use(requireAuth, requireRole('admin'));

router.get('/', c.list);
router.post('/import', c.importStock);
router.post('/export', c.exportStock);

module.exports = router;
