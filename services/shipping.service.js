const ORIGIN_ADDRESS = '274 Nguyễn Văn Lượng, Gò Vấp, Thành phố Hồ Chí Minh, Việt Nam';
const RATE_PER_KM = 5000;
const geocodeCache = new Map();
let lastNominatimAt = 0;

function unique(values) {
  return [...new Set(values.map(x => String(x || '').replace(/\s+/g, ' ').trim()).filter(Boolean))];
}

// Thử nhiều cách viết địa chỉ vì người dùng thường nhập tên phường/tỉnh
// theo cách viết tắt; không yêu cầu địa chỉ phải khớp nguyên văn.
function addressVariants(address) {
  const original = String(address).trim();
  const expanded = original
    .replace(/\bTP\.?\s*HCM\b/gi, 'Thành phố Hồ Chí Minh')
    .replace(/\bTPHCM\b/gi, 'Thành phố Hồ Chí Minh')
    .replace(/\bQ\.?\s*/gi, 'Quận ')
    .replace(/\bP\.?\s*/gi, 'Phường ')
    .replace(/\bTX\.?\s*/gi, 'Thị xã ')
    .replace(/\bTP\.?\s*/gi, 'Thành phố ');
  const variants = [
    original,
    expanded,
    `${expanded}, Việt Nam`,
    `${original}, Việt Nam`
  ];

  // Nếu không tìm được số nhà/ngõ, thử phần địa chỉ cấp đường/khu phố/phường.
  // Tọa độ khi đó là vị trí gần đúng của khu vực, không phải số nhà cụ thể.
  const parts = expanded.split(',').map(x => x.trim()).filter(Boolean);
  if (parts.length >= 3) {
    variants.push(parts.slice(1).join(', ') + ', Việt Nam');
  }
  return unique(variants);
}

async function nominatimSearch(query) {
  const wait = Math.max(0, 1100 - (Date.now() - lastNominatimAt));
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.search = new URLSearchParams({
    q: query, format: 'jsonv2', limit: '1', countrycodes: 'vn',
    addressdetails: '1'
  });
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'PhucKhangBookstore/1.1 (shipping distance calculation)',
      'Accept-Language': 'vi,en'
    },
    signal: AbortSignal.timeout(12000)
  });
  lastNominatimAt = Date.now();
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
    headers: { 'User-Agent': 'PhucKhangBookstore/1.1 (shipping distance calculation)' },
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error('Dịch vụ tìm địa chỉ dự phòng đang bận.');
  const data = await response.json();
  const coordinates = data?.features?.[0]?.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const point = { lon: Number(coordinates[0]), lat: Number(coordinates[1]) };
  return Number.isFinite(point.lat) && Number.isFinite(point.lon) ? point : null;
}

async function geocode(address) {
  const key = address.trim().toLocaleLowerCase('vi-VN');
  if (geocodeCache.has(key)) return geocodeCache.get(key);

  const variants = addressVariants(address);
  for (const query of variants) {
    try {
      const point = await nominatimSearch(query);
      if (point) {
        geocodeCache.set(key, point);
        return point;
      }
    } catch (err) {
      // Tiếp tục thử nhà cung cấp/biến thể khác.
    }
  }

  for (const query of variants) {
    try {
      const point = await photonSearch(query);
      if (point) {
        geocodeCache.set(key, point);
        return point;
      }
    } catch (err) {
      // Báo lỗi chung bên dưới nếu cả hai dịch vụ đều không tìm được.
    }
  }

  throw new Error(
    'Chưa tìm thấy địa chỉ trên bản đồ. Vui lòng nhập theo dạng: số nhà, tên đường, phường/xã, thành phố hoặc tỉnh. ' +
    'Nếu địa chỉ mới đổi tên hành chính, hãy thêm tên phường/xã và tỉnh/thành cũ để bản đồ nhận diện.'
  );
}

let originPromise;
async function getOrigin() {
  if (!originPromise) originPromise = geocode(ORIGIN_ADDRESS).catch(err => {
    originPromise = null;
    throw err;
  });
  return originPromise;
}

async function calculateShipping(address) {
  if (typeof address !== 'string' || address.trim().length < 5 || address.trim().length > 300) {
    throw new Error('Vui lòng nhập địa chỉ nhận sách đầy đủ.');
  }

  const origin = await getOrigin();
  const destination = await geocode(address.trim());
  const url = `https://router.project-osrm.org/route/v1/driving/${origin.lon},${origin.lat};${destination.lon},${destination.lat}?overview=false`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('Không thể tính tuyến đường giao hàng lúc này.');
  const data = await response.json();
  const meters = data?.routes?.[0]?.distance;
  if (!Number.isFinite(meters) || meters <= 0) {
    throw new Error('Không tìm được tuyến đường phù hợp đến địa chỉ này.');
  }

  const distanceKm = Math.round((meters / 1000) * 10) / 10;
  const shippingFee = Math.round(distanceKm * RATE_PER_KM);
  return { originAddress: ORIGIN_ADDRESS, distanceKm, ratePerKm: RATE_PER_KM, shippingFee };
}

module.exports = { calculateShipping, ORIGIN_ADDRESS, RATE_PER_KM };
