// ===== Thêm mới: sinh ảnh QR động, có ảnh QR tĩnh demo làm dự phòng =====
// Nếu thư viện qrcode chưa cài hoặc sinh lỗi, trả về QR tĩnh của TÀI KHOẢN DEMO để
// trang không bao giờ hiển thị ảnh vỡ (broken image).
const path = require('node:path');
const fs = require('node:fs');

const FALLBACK_PATH = path.join(__dirname, '../public/images/qr-demo.png');
const fallbackPng = fs.existsSync(FALLBACK_PATH)
  ? fs.readFileSync(FALLBACK_PATH)
  : null;
const fallbackMime = /\.jpe?g$/i.test(FALLBACK_PATH) ? 'image/jpeg' : 'image/png';

function loadQrLib() {
  try {
    return require('qrcode');
  } catch (err) {
    console.error('Thư viện qrcode chưa sẵn sàng, dùng QR tĩnh dự phòng:', err.message);
    return null;
  }
}

// Trả về Buffer ảnh QR động nếu thành công; null nếu phải dùng dự phòng.
async function pngFromPayload(payload) {
  const QRCode = loadQrLib();
  if (!QRCode) return null;
  try {
    return await QRCode.toBuffer(payload, {
      type: 'png',
      width: 480,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' }
    });
  } catch (err) {
    console.error('Sinh QR động thất bại, dùng QR tĩnh dự phòng:', err.message);
    return null;
  }
}

// Gửi ảnh ra response: ưu tiên QR động; lỗi thì dùng QR tĩnh của tài khoản demo.
function sendImage(res, buf) {
  const useFallback = !buf;
  res.setHeader('Content-Type', useFallback ? fallbackMime : 'image/png');
  res.setHeader('Cache-Control', 'private, max-age=60');
  res.end(useFallback ? fallbackPng : buf);
}

module.exports = { pngFromPayload, sendImage, fallbackPng, fallbackMime };
