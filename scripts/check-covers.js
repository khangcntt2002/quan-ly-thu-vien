// Kiểm tra ảnh bìa trong data/books.json: ISBN hợp lệ, không trùng, và (khi có mạng) link ảnh còn sống.
// Chạy: npm run check:covers   (thêm --online để gọi thử từng link)
const books = require('../data/books.json');

function isbn13Ok(i) {
  if (!/^\d{13}$/.test(i)) return false;
  const sum = [...i.slice(0, 12)].reduce((s, c, n) => s + Number(c) * (n % 2 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(i[12]);
}

(async () => {
  const seen = new Map();
  let problems = 0;
  const online = process.argv.includes('--online');
  const validOnline = [];
  for (const b of books) {
    const m = /isbn\/(\d+)/.exec(b.image || '');
    if (!m) { console.log('Thiếu ảnh/ISBN:', b.title); problems++; continue; }
    if (!isbn13Ok(m[1])) { console.log('ISBN sai checksum:', b.title, m[1]); problems++; }
    if (seen.has(m[1])) { console.log('Trùng ISBN:', b.title, '=', seen.get(m[1])); problems++; }
    seen.set(m[1], b.title);
    if (online) validOnline.push(b);
  }
  if (online) {
    const CONCURRENCY = 5;
    async function checkUrl(url) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          return await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) });
        } catch (err) {
          if (attempt === 1) throw err;
        }
      }
    }
    for (let i = 0; i < validOnline.length; i += CONCURRENCY) {
      const batch = validOnline.slice(i, i + CONCURRENCY);
      await Promise.all(batch.map(async (b) => {
        try {
          const r = await checkUrl(b.image.replace('-L.jpg', '-L.jpg?default=false'));
          if (!r.ok) { console.log(`Ảnh lỗi (${r.status}):`, b.title, b.image); problems++; }
        } catch (e) { console.log('Không gọi được:', b.title, e.message); problems++; }
      }));
    }
  }
  console.log(`${books.length} sách, ${problems} vấn đề.`);
  process.exitCode = problems ? 1 : 0;
})();
