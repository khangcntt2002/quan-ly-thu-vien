// Kiểm tra đặc tả OpenAPI (public/openapi.json) có khớp danh sách trạng thái
// khai báo trong utils/order-status.js hay không.
// Chạy: npm run validate:api
const fs = require('node:fs');
const path = require('node:path');
const {
  statuses,
  transitions,
  PAYMENT_STATUSES
} = require('../utils/order-status');

const specPath = path.join(__dirname, '..', 'public', 'openapi.json');
const errors = [];

let spec;
try {
  spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
} catch (err) {
  console.error('❌ openapi.json không phải JSON hợp lệ:', err.message);
  process.exit(1);
}

const orderStatusSchema = spec.components
  && spec.components.schemas
  && spec.components.schemas.OrderStatus;

if (!orderStatusSchema || !Array.isArray(orderStatusSchema.enum)) {
  errors.push('Thiếu components.schemas.OrderStatus.enum trong openapi.json.');
} else if (JSON.stringify(orderStatusSchema.enum) !== JSON.stringify(statuses)) {
  errors.push(
    `OrderStatus.enum = [${orderStatusSchema.enum.join(', ')}]; ` +
    `mong đợi [${statuses.join(', ')}] theo utils/order-status.js.`
  );
}

const paymentStatusSchema = spec.components
  && spec.components.schemas
  && spec.components.schemas.OrderPaymentStatus;

if (!paymentStatusSchema || !Array.isArray(paymentStatusSchema.enum)) {
  errors.push('Thiếu components.schemas.OrderPaymentStatus.enum trong openapi.json.');
} else if (JSON.stringify(paymentStatusSchema.enum) !== JSON.stringify(PAYMENT_STATUSES)) {
  errors.push('OrderPaymentStatus.enum không khớp PAYMENT_STATUSES trong utils/order-status.js.');
}

// Mọi trạng thái trong bảng chuyển tiếp transitions phải nằm trong danh sách hợp lệ.
for (const [from, tos] of Object.entries(transitions)) {
  if (!statuses.includes(from)) {
    errors.push(`transitions chứa trạng thái gốc không hợp lệ: ${from}`);
  }
  for (const to of tos) {
    if (!statuses.includes(to)) {
      errors.push(`transitions[${from}] chứa trạng thái đích không hợp lệ: ${to}`);
    }
  }
}

if (errors.length) {
  console.error('❌ Kiểm tra OpenAPI thất bại:');
  errors.forEach((e) => console.error('  - ' + e));
  process.exit(1);
}

console.log(
  `✅ OpenAPI khớp danh sách trạng thái chung: ${statuses.length} trạng thái đơn ` +
  `(${statuses.join(', ')}), ${PAYMENT_STATUSES.length} trạng thái thanh toán.`
);
