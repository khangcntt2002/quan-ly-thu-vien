// Thêm mới: nếu ảnh QR động không tải được (server chưa khởi động lại,
// tạm lỗi sinh mã...) thì tự thay bằng ảnh QR tĩnh của TÀI KHOẢN DEMO,
// tránh hiển thị ô ảnh vỡ trên trang.
(function () {
  'use strict';

  function swap(img) {
    var fallback = img.getAttribute('data-qr-fallback');
    if (!fallback) return;
    if (img.getAttribute('src') !== fallback) {
      img.setAttribute('data-swapped', '1');
      img.src = fallback;
    }
  }

  function watch(img) {
    img.addEventListener('error', function () { swap(img); });
    // Ảnh lỗi trước khi gắn trình nghe cũng được xử lý khi DOM sẵn sàng.
    if (img.complete && img.naturalWidth === 0) swap(img);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var imgs = document.querySelectorAll('img[data-qr-fallback]');
    Array.prototype.forEach.call(imgs, watch);
  });
})();
