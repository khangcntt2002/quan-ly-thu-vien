require('dotenv').config();
// Giống app.js: có thể dùng DNS công cộng để tra được địa chỉ mongodb+srv của Atlas
if (process.env.DNS_SERVERS) {
  require('dns').setServers(process.env.DNS_SERVERS.split(',').map((s) => s.trim()).filter(Boolean));
}
const mongoose = require('mongoose');
const Book = require('../models/book');
const books = require('../data/books.json');

// Nạp sách mẫu từ data/books.json. Chạy lại không tạo trùng (so theo tên sách).
async function seed() {
  if (!process.env.MONGO_URI) throw new Error('Thieu MONGO_URI trong .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Database:', mongoose.connection.name);

  let created = 0;
  let updated = 0;
  for (const item of books) {
    const existing = await Book.findOne({ title: item.title });
    if (existing) {
      const patch = {};
      if (existing.stock == null) patch.stock = 20;
      if (!existing.imagePublicId && item.image && existing.image !== item.image) {
        patch.image = item.image;
      }
      if (Object.keys(patch).length > 0) {
        await Book.updateOne({ _id: existing._id }, { $set: patch });
        updated += 1;
      }
      continue;
    }
    // Sách nạp mẫu cũng được nhập sẵn 20 cuốn vào kho.
    await Book.create({ ...item, stock: 20 });
    created += 1;
  }
  console.log(`Da them ${created} sach moi, cap nhat ${updated} sach, tong so sach: ${await Book.countDocuments()}`);
}

seed().catch((err) => {
  console.error('Seed that bai:', err.message);
  process.exitCode = 1;
}).finally(async () => {
  await mongoose.disconnect();
});
