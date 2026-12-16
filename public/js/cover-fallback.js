// Nếu ảnh bìa sách tải lỗi (link chết, ISBN sai...) thì thay bằng ảnh mặc định.
// Sự kiện "error" của <img> không nổi bọt nên phải bắt ở pha capture.
(function () {
  var FALLBACK = '/images/default-book.svg';
  var SELECTOR = '.book-cover img, .book-detail-cover img, .home-book-image, .book-thumb-cover';

  function swap(img) {
    if (!img || img.tagName !== 'IMG') return;
    if (!img.matches(SELECTOR)) return;
    if (img.getAttribute('src') === FALLBACK) return;
    img.src = FALLBACK;
  }

  document.addEventListener('error', function (e) {
    swap(e.target);
  }, true);

  // Open Library trả ảnh 1x1 khi không có bìa, hoặc ảnh có thể đã lỗi trước khi script chạy:
  // naturalWidth < 10 (bao gồm 0 khi tải lỗi và 1 khi là GIF 1x1) đều thay bằng ảnh mặc định.
  document.addEventListener('DOMContentLoaded', function () {
    document.querySelectorAll(SELECTOR).forEach(function (img) {
      function check() {
        if (img.naturalWidth < 10) swap(img);
      }
      if (img.complete) check();
      else img.addEventListener('load', check);
    });
  });
})();
