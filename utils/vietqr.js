// Sinh mã VietQR động (NAPAS) gắn sẵn số tiền và nội dung chuyển khoản.
// Cấu trúc EMV-CoP: mỗi trường là TLV: tag 2 ký tự + độ dài 2 ký tự (thập phân) + giá trị.

// TÀI KHOẢN DEMO – không dùng tài khoản thật. QR chỉ để trình diễn luồng thanh toán:
// cấu trúc payload hợp lệ (app quét giải mã được) nhưng chuyển tiền tới số TK demo sẽ không thành công.
// Ngân hàng demo: MB Bank (BIN 970422) – chủ TK NGUYEN VAN DEMO
const BIN = '970422';
const ACCOUNT_NO = '0123456789';

const tlv = (tag, value) => tag + String(value.length).padStart(2, '0') + value;

// CRC-16/CCITT-FALSE dùng riêng cho QR thanh toán EMV (poly 0x1021, init 0xFFFF)
function crc16(payload) {
  let crc = 0xFFFF;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000)
        ? ((crc << 1) ^ 0x1021) & 0xFFFF
        : (crc << 1) & 0xFFFF;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// amount: số VĐ cần chuyển (số nguyên); purpose: nội dung CK ngắn gọn, không dấu
function buildVietQrPayload({ amount, purpose }) {
  // Merchant Account Information – thẻ 38: GUID NAPAS, BIN + số TK, dịch vụ QRIBFTTA
  // Cấp thẻ theo chuẩn NAPAS: 00 = GUID, 01 = thông tin TK (00 BIN + 01 số TK),
  // 02 = dịch vụ QRIBFTTA đặt NGANG hàng với 01, không nằm trong 01.
  const subMerchant = tlv('00', BIN) + tlv('01', ACCOUNT_NO);
  const merchantAccount = tlv('00', 'A000000727') + tlv('01', subMerchant) + tlv('02', 'QRIBFTTA');

  let payload = '';
  payload += tlv('00', '01');            // Payload Format Indicator
  payload += tlv('01', '12');            // 12 = Dynamic (mã có số tiền, dùng 1 lần)
  payload += tlv('38', merchantAccount);
  payload += tlv('52', '6011');          // Merchant Category Code
  payload += tlv('53', '704');           // VND
  if (Number.isSafeInteger(amount) && amount > 0) {
    payload += tlv('54', String(amount)); // Tag 54: số tiền chuyển (app tự điền)
  }
  payload += tlv('58', 'VN');
  payload += tlv('59', 'DEMO');          // Tên viết tắt đơn vị nhận (tài khoản demo)
  payload += tlv('60', 'Hanoi');
  if (purpose) {
    const clean = String(purpose).replace(/[^\w-]/g, '').slice(0, 25);
    if (clean) payload += tlv('62', tlv('08', clean)); // Tag 62-08: nội dung CK
  }
  payload += '6304';                     // CRC placeholder
  return payload + crc16(payload);
}

module.exports = { buildVietQrPayload, crc16, BIN, ACCOUNT_NO };
