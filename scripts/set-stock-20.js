require('dotenv').config();
if (process.env.DNS_SERVERS) {
  require('dns').setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));
}
const mongoose = require('mongoose');
const Book = require('../models/book');
const booksData = require('../data/books.json');

// Đặt tồn kho = 20 cho toàn bộ sách trong DB và đồng bộ lại ảnh bìa từ data/books.json
// (không ghi đè sách đã upload ảnh riêng lên Cloudinary).
async function run() {
  if (!process.env.MONGO_URI) throw new Error('Thiếu MONGO_URI trong .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Database:', mongoose.connection.name);

  const stockResult = await Book.updateMany({}, { $set: { stock: 20 } });
  console.log(`Đã đặt tồn kho = 20 cho ${stockResult.modifiedCount} sách (tổng ${stockResult.matchedCount} sách).`);

  let imageUpdated = 0;
  for (const item of booksData) {
    if (!item.image) continue;
    const res = await Book.updateMany(
      {
        title: item.title,
        $or: [{ imagePublicId: { $exists: false } }, { imagePublicId: '' }, { imagePublicId: null }]
      },
      { $set: { image: item.image } }
    );
    imageUpdated += res.modifiedCount || 0;
  }
  console.log(`Đã đồng bộ lại URL ảnh bìa cho ${imageUpdated} sách.`);
}

run().catch((err) => {
  console.error('Cập nhật thất bại:', err.message);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect();
});
