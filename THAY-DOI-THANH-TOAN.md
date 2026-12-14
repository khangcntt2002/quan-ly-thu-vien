# Thay đổi: Thanh toán QR (tài khoản demo) + 2 tùy chọn khi bấm mua

> Nguyên tắc: **chỉ thêm mới**, không sửa/xóa logic và giao diện cũ. Các file cũ giữ nguyên dòng code gốc; phần bổ sung là field mới, route mới, block giao diện mới và file mới.

## 2 tùy chọn thanh toán khi đặt hàng (trang Giỏ hàng `/cart`)

1. **Thanh toán khi nhận hàng (COD)**
   - Đặt hàng → đơn ở trạng thái `pending` (chờ duyệt) → admin kiểm duyệt xác nhận (`confirmed`) → giao hàng (`shipping`) → hoàn thành (`completed`).
   - Trả tiền mặt cho shipper khi nhận sách; admin bấm "Xác nhận đã thanh toán" khi thu tiền.

2. **Chuyển khoản QR – Tài khoản demo (thanh toán trước)**
   - Quét mã VietQR demo, chuyển đúng số tiền đơn, nội dung `DHxxxxxx` (6 ký tự cuối của mã đơn).
   - Sau khi chuyển, khách bấm **"Tôi đã chuyển khoản"** → đơn chuyển `paid` (Đã thanh toán), chờ admin đối chiếu sao kê.
   - Admin bấm **"Xác nhận đã thanh toán"** rồi duyệt trạng thái đơn để giao hàng.

## Tài khoản nhận tiền (DEMO – không dùng tài khoản thật)

- Ngân hàng demo: MB Bank (VietQR / Napas247), BIN `970422`
- Chủ tài khoản (demo): NGUYEN VAN DEMO
- Số tài khoản (demo): `0123 4567 89`
- Ảnh QR demo tĩnh: `public/images/qr-demo.png` (sinh từ payload chuẩn, không gắn số tiền).
- Lưu ý: đây là **tài khoản demo** chỉ để trình diễn luồng thanh toán; chuyển tiền thật tới số TK này sẽ không thành công. Khi triển khai thật, thay `BIN`, `ACCOUNT_NO` trong `utils/vietqr.js` bằng tài khoản nhận tiền chính thức.

### QR động – quét là hiện sẵn số tiền

Mã QR hiển thị cho từng đơn/trang mượn được sinh động theo chuẩn EMV VietQR, gắn sẵn:

- **Tag 54 – số tiền:** đúng tổng đơn (hoặc phí mượn), app ngân hàng tự điền, không phải nhập tay.
- **Tag 62-08 – nội dung chuyển khoản:** `DHxxxxxx` cho đơn mua, `MUONxxxxxx` cho phí mượn.
- CRC16 hợp lệ nên app quét được như mã ngân hàng phát hành.

Endpoint ảnh PNG:

| URL | Dùng cho |
| --- | --- |
| `GET /orders/:id/qr.png` | Khách xem QR của đơn QR của mình |
| `GET /admin/orders/:id/qr.png` | Admin đối chiếu QR từng đơn |
| `GET /borrow/payment/qr.png?bookId=...&dueDate=...` | Trang thanh toán phí mượn |

Trang thanh toán phí mượn (`/borrow/payment`) cũng dùng QR động này, nội dung `MUONxxxxxx`.

## Trạng thái đơn & thanh toán

- Đơn: `pending` (Chờ duyệt – chờ xác nhận) → `confirmed` (Đã xác nhận) → `shipping` (Đang giao) → `completed` (Hoàn thành); `cancelled` (Đã hủy).
- Thanh toán: `unpaid` (Chưa thanh toán) → `paid` (Đã thanh toán), kèm thời điểm `paidAt`.

## File chính đã sửa

| File | Nội dung |
| --- | --- |
| `models/order.js` | Thêm `paymentMethod` (cod/bankqr), `paymentStatus` (unpaid/paid), `paidAt` |
| `utils/order-status.js` | Nhãn và badge phương thức + trạng thái thanh toán |
| `utils/vietqr.js` | Dựng payload EMV VietQR động (số tiền + nội dung) + CRC16 |
| `routes/order.routes.js` | Nhận `paymentMethod` khi tạo đơn; `POST /orders/:id/paid`; `GET /orders/:id/qr.png` |
| `routes/admin.routes.js` | `POST /admin/orders/:id/paid`; `GET /admin/orders/:id/qr.png` |
| `controller/borrowController.js` + `routes/borrowRoute.js` | `GET /borrow/payment/qr.png` mã động cho phí mượn |
| `package.json` | Thêm thư viện `qrcode` sinh ảnh QR |
| `views/cart.pug` | 2 lựa chọn thanh toán + xem trước mã QR |
| `views/order-detail.pug` | Hiển thị QR thật, số tiền, nội dung CK, nút "Tôi đã chuyển khoản" |
| `views/orders.pug`, `views/admin/orders.pug` | Cột/badge trạng thái thanh toán |
| `views/admin/order-detail.pug` | Thông tin thanh toán, ảnh QR đối chiếu, nút xác nhận đã thanh toán |
| `views/borrow/payment.pug` | Thay thanh toán mô phỏng bằng QR chuyển khoản (tài khoản demo) |

## Chạy

```bash
npm install
npm run dev
```

Cần `MONGO_URI` trong `.env` như cấu hình sẵn; đơn cũ chưa có field thanh toán sẽ mặc định là COD, chưa thanh toán.

## Quản lý kho sách (thêm mới)

Trang **`/admin/kho`** chỉ dành cho admin, có nút ở thanh điều hướng (mục Kho sách) và thẻ trên Bảng điều khiển.

- **Nhập kho:** chọn sách + số lượng + ghi chú → tồn kho (`stock`) tăng, ghi phiếu `import`.
- **Xuất kho:** tồn đủ mới trừ (chống xuất âm kho bằng cập nhật có điều kiện), ghi phiếu `export`.
- **Tổng quan:** tổng nhập, tổng xuất, đầu sách, tổng tồn; bảng tồn theo sách (Hết / Sắp hết dưới 5 / Còn); lịch sử 100 phiếu gần nhất kèm người tạo.

| File mới | Vai trò |
| --- | --- |
| `models/stockMovement.js` | Phiếu nhập/xuất (`import`/`export`, số lượng, ghi chú, người tạo) |
| `controller/stockController.js` | Danh sách kho, nhập kho, xuất kho |
| `routes/stock.routes.js` | `GET /admin/kho`, `POST /admin/kho/import`, `POST /admin/kho/export` |
| `views/admin/kho.pug` | Giao diện kho: form nhập/xuất, bảng tồn, lịch sử |

| File cũ chỉ thêm | Nội dung thêm |
| --- | --- |
| `models/book.js` | Thêm field `stock` (mặc định 0) |
| `app.js` | Mount route `/admin/kho` |
| `views/partials/header.pug` | Thêm liên kết "Kho sách" cho admin |
| `views/admin/index.pug` | Thêm thẻ "Quản lý kho" trên bảng điều khiển |

## QR luôn hiển thị chắc chắn (bổ sung)

- `utils/qrImage.js` (mới): sinh PNG động; nếu thư viện `qrcode` chưa sẵn sàng hoặc sinh lỗi, tự trả về ảnh QR tĩnh của tài khoản demo (`public/images/qr-demo.png`) thay vì trả trang lỗi HTML.
- `public/js/qr-fallback.js` (mới): trình duyệt nếu chưa tải được ảnh QR động sẽ tự đổi sang ảnh QR tĩnh, không còn ô ảnh vỡ.
- `views/layout.pug`: thêm 1 dòng nạp script mới; 3 thẻ ảnh QR (đơn người dùng, đơn admin, trang mượn) thêm thuộc tính `data-qr-fallback`.
- Nếu trang vẫn chưa hiện QR động: tắt server cũ (Ctrl+C) và chạy lại `npm run dev` để nạp route/JS mới; ảnh tĩnh sẽ hiển thị ngay trong lúc đó.

## Sửa chuẩn cấu trúc mã VietQR cho app ngân hàng đọc được

- `utils/vietqr.js`: thẻ dịch vụ `02 QRIBFTTA` đặt ngang hàng với thẻ `01` ngay trong thẻ `38` theo chuẩn NAPAS (trước đây lồng nhầm vào trong `01` khiến app báo “lỗi trích xuất dữ liệu từ mã QR”).
- Kiểm tra: phần thẻ `38` giống hệt ảnh QR tĩnh gốc hợp lệ; thẻ `54` gắn đúng số tiền; thẻ `62-08` gắn nội dung `DH…` / `MUON…`; CRC-16 khớp; ảnh QR sinh ra giải mã lại đúng toàn bộ trường.
