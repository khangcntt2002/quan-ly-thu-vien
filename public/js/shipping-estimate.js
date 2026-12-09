(() => {
  const address = document.getElementById('shipping-address');
  const distance = document.getElementById('shipping-distance');
  const fee = document.getElementById('shipping-fee');
  const total = document.getElementById('shipping-total');
  const message = document.getElementById('shipping-message');
  const submit = document.getElementById('checkout-submit');
  if (!address || !distance || !fee || !total || !message || !submit) return;

  const subtotal = Number(total.dataset.subtotal || 0);
  let timer;
  let controller;
  let lastAddress = '';
  const money = value => new Intl.NumberFormat('vi-VN').format(value) + ' đ';

  async function quote() {
    const value = address.value.trim();
    submit.disabled = true;
    distance.textContent = 'Đang tính...';
    fee.textContent = 'Đang tính...';
    total.textContent = money(subtotal);
    if (value.length < 5) {
      distance.textContent = 'Chưa tính'; fee.textContent = 'Chưa tính';
      message.textContent = 'Nhập địa chỉ nhận sách để tính phí vận chuyển.';
      return;
    }
    if (controller) controller.abort();
    controller = new AbortController();
    lastAddress = value;
    message.textContent = 'Đang xác định tuyến đường từ cửa hàng đến địa chỉ nhận...';
    try {
      const response = await fetch('/cart/shipping-quote?address=' + encodeURIComponent(value), {
        headers: { Accept: 'application/json' }, signal: controller.signal
      });
      const data = await response.json();
      if (address.value.trim() !== lastAddress) return;
      if (!response.ok || !data.success) throw new Error(data.message || 'Không tính được phí vận chuyển.');
      distance.textContent = data.distanceKm.toLocaleString('vi-VN') + ' km';
      fee.textContent = money(data.shippingFee);
      total.textContent = money(subtotal + data.shippingFee);
      message.textContent = 'Phí ship được tính theo quãng đường lái xe, đơn giá 5.000 đ/km.';
      message.classList.remove('text-danger'); message.classList.add('text-success');
      submit.disabled = false;
    } catch (err) {
      if (err.name === 'AbortError') return;
      distance.textContent = 'Chưa xác định'; fee.textContent = 'Chưa tính';
      message.textContent = err.message || 'Không thể tính phí ship. Vui lòng kiểm tra địa chỉ.';
      message.classList.remove('text-success'); message.classList.add('text-danger');
    }
  }
  address.addEventListener('input', () => {
    clearTimeout(timer);
    submit.disabled = true;
    timer = setTimeout(quote, 900);
  });
  address.addEventListener('blur', () => {
    clearTimeout(timer);
    if (address.value.trim().length >= 5) quote();
  });
})();
