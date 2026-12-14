const ShippingQuote = require('../models/shippingQuote');

const ORIGIN_ADDRESS = '274 Nguyễn Văn Lượng, Gò Vấp, Thành phố Hồ Chí Minh, Việt Nam';
// Toạ độ cửa hàng cố định (trước đây phải tra bản đồ lại sau mỗi lần function khởi động).
// Có thể ghi đè bằng SHOP_LAT / SHOP_LON trong biến môi trường.
const ORIGIN = {
  lat: Number(process.env.SHOP_LAT) || 10.8386451,
  lon: Number(process.env.SHOP_LON) || 106.67266
};
const RATE_PER_KM = 5000;

// Giới hạn thời gian để một request tính phí không bao giờ treo quá lâu.
const LOOKUP_TIMEOUT_MS = 4000;   // mỗi lần gọi dịch vụ bản đồ
const GEOCODE_BUDGET_MS = 9000;   // tổng thời gian tìm toạ độ một địa chỉ
const ROUTE_TIMEOUT_MS = 6000;    // gọi OSRM tính quãng đường

const USER_AGENT = 'PhucKhangBookstore/1.2 (shipping distance calculation)';
const memoryCache = new Map(); // cache nhanh trong instance, cache chính nằm ở MongoDB
let lastNominatimAt = 0;

function unique(values) {
  return [...new Set(values.map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
}

function cacheKey(address) {
  return String(address).replace(/\s+/g, ' ').trim().toLocaleLowerCase('vi-VN');
}

// Thử vài cách viết địa chỉ vì người dùng thường nhập tên phường/tỉnh viết tắt.
// Chỉ giữ tối đa 3 biến thể để không gọi dịch vụ bản đồ quá nhiều lần.
function addressVariants(address) {
  const original = String(address).trim();
  const expanded = original
    .replace(/\bTP\.?\s*HCM\b/gi, 'Thành phố Hồ Chí Minh')
    .replace(/\bTPHCM\b/gi, 'Thành phố Hồ Chí Minh')
    .replace(/\bQ\.?\s*/gi, 'Quận ')
    .replace(/\bP\.?\s*/gi, 'Phường ')
    .replace(/\bTX\.?\s*/gi, 'Thị xã ')
    .replace(/\bTP\.?\s*/gi, 'Thành phố ');
  const variants = [original, `${expanded}, Việt Nam`];

  // Nếu không tìm được số nhà/ngõ, thử phần địa chỉ cấp đường/khu phố/phường.
  // Tọa độ khi đó là vị trí gần đúng của khu vực, không phải số nhà cụ thể.
  const parts = expanded.split(',').map(x => x.trim()).filter(Boolean);
  if (parts.length >= 3) {
    variants.push(parts.slice(1).join(', ') + ', Việt Nam');
  }
  return unique(variants).slice(0, 3);
}

async function nominatimSearch(query) {
  // Chính sách Nominatim: tối đa 1 yêu cầu/giây.
  const wait = Math.max(0, 1100 - (Date.now() - lastNominatimAt));
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
  lastNominatimAt = Date.now();
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({
    q: query, format: 'jsonv2', limit: '1', countrycodes: 'vn'
  });
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'vi,en' },
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error('Dịch vụ tìm địa chỉ OpenStreetMap đang bận.');
  const data = await response.json();
  if (!Array.isArray(data) || !data.length) return null;
  const point = { lat: Number(data[0].lat), lon: Number(data[0].lon) };
  return Number.isFinite(point.lat) && Number.isFinite(point.lon) ? point : null;
}

async function photonSearch(query) {
  const url = new URL('https://photon.komoot.io/api/');
  url.search = new URLSearchParams({ q: query, limit: '1', lang: 'en' });
  const response = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  });
  if (!response.ok) throw new Error('Dịch vụ tìm địa chỉ dự phòng đang bận.');
  const data = await response.json();
  const coordinates = data?.features?.[0]?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const point = { lon: Number(coordinates[0]), lat: Number(coordinates[1]) };
  return Number.isFinite(point.lat) && Number.isFinite(point.lon) ? point : null;
}

async function geocode(address) {
  const deadline = Date.now() + GEOCODE_BUDGET_MS;
  const variants = addressVariants(address);

  // Với mỗi biến thể: thử Nominatim, lỗi/không thấy thì thử ngay Photon.
  // Hết thời gian cho phép thì dừng, không thử tiếp.
  for (const query of variants) {
    for (const search of [nominatimSearch, photonSearch]) {
      if (Date.now() >= deadline) break;
      try {
        const point = await search(query);
        if (point) return point;
      } catch {
        // Thử nhà cung cấp/biến thể khác.
      }
    }
  }

  throw new Error(
    'Chưa tìm thấy địa chỉ trên bản đồ. Vui lòng nhập theo dạng: số nhà, tên đường, phường/xã, thành phố hoặc tỉnh. ' +
    'Nếu địa chỉ mới đổi tên hành chính, hãy thêm tên phường/xã và tỉnh/thành cũ để bản đồ nhận diện.'
  );
}

async function routeDistanceKm(destination) {
  const url = `https://router.project-osrm.org/route/v1/driving/${ORIGIN.lon},${ORIGIN.lat};${destination.lon},${destination.lat}?overview=false`;
  const response = await fetch(url, { signal: AbortSignal.timeout(ROUTE_TIMEOUT_MS) });
  if (!response.ok) throw new Error('Không thể tính tuyến đường giao hàng lúc này.');
  const data = await response.json();
  const meters = data?.routes?.[0]?.distance;
  if (!Number.isFinite(meters) || meters <= 0) {
    throw new Error('Không tìm được tuyến đường phù hợp đến địa chỉ này.');
  }
  return Math.round((meters / 1000) * 10) / 10;
}

function toQuote(distanceKm) {
  return {
    originAddress: ORIGIN_ADDRESS,
    distanceKm,
    ratePerKm: RATE_PER_KM,
    shippingFee: Math.round(distanceKm * RATE_PER_KM)
  };
}

async function calculateShipping(address) {
  if (typeof address !== 'string' || address.trim().length < 5 || address.trim().length > 300) {
    throw new Error('Vui lòng nhập địa chỉ nhận sách đầy đủ.');
  }
  const key = cacheKey(address);

  // 1) Cache trong instance, 2) cache MongoDB dùng chung: giỏ hàng và đặt hàng
  // cùng một địa chỉ chỉ phải gọi dịch vụ bản đồ một lần.
  if (memoryCache.has(key)) return toQuote(memoryCache.get(key));
  try {
    const saved = await ShippingQuote.findOne({ key }).lean();
    if (saved) {
      memoryCache.set(key, saved.distanceKm);
      return toQuote(saved.distanceKm);
    }
  } catch (err) {
    console.error('Không đọc được cache phí ship:', err.message);
  }

  const destination = await geocode(address.trim());
  const distanceKm = await routeDistanceKm(destination);

  memoryCache.set(key, distanceKm);
  // Phải await: trên Vercel, function có thể bị dừng ngay sau khi trả response.
  try {
    await ShippingQuote.updateOne(
      { key },
      { $set: { distanceKm, createdAt: new Date() } },
      { upsert: true }
    );
  } catch (err) {
    console.error('Không lưu được cache phí ship:', err.message);
  }

  return toQuote(distanceKm);
}

module.exports = { calculateShipping, ORIGIN_ADDRESS, RATE_PER_KM };
