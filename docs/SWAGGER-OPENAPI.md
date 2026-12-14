# Swagger / OpenAPI cho dự án SPK

## Mở Swagger UI
1. Chạy dự án như bình thường: `npm start` hoặc `npm run dev`.
2. Mở `http://localhost:3000/docs/`.
3. Đặc tả OpenAPI được tải từ `http://localhost:3000/openapi.json`.

## Thử API cần JWT
1. Gọi `POST /api/v1/login` với email và password hợp lệ.
2. Sao chép `accessToken` trong phản hồi.
3. Nhấn **Authorize** trong Swagger UI và dán token.
4. Thử các API yêu cầu đăng nhập hoặc quyền Admin.

## Kiểm tra đặc tả (`validate:api`)
- Enum `OrderStatus` và `OrderPaymentStatus` trong `public/openapi.json` phải khớp danh sách khai báo chung ở `utils/order-status.js`.
- Chạy `npm run validate:api` (`scripts/validate-openapi.js`); script in `✅` khi khớp và trả mã lỗi khác 0 nếu lệch.

## Ghi chú
- Các file Swagger được thêm mới, không chỉnh sửa file mã nguồn hiện có.
- `/docs/` và `/openapi.json` được phục vụ thông qua `express.static` hiện có trong `app.js`.
- Swagger UI tải thư viện giao diện từ jsDelivr, vì vậy trình duyệt cần kết nối Internet để tải CSS/JavaScript của Swagger UI.
- Quyền truy cập và phản hồi thực tế vẫn do các route/controller/middleware sẵn có quyết định.
