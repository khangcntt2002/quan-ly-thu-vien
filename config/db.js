const mongoose = require('mongoose');

// Trên Vercel mỗi instance function được dùng lại cho nhiều request:
// giữ một kết nối duy nhất trong biến global thay vì mở mới mỗi lần.
const cached = global._mongoConn || (global._mongoConn = { promise: null });

function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve(mongoose.connection);
  if (!process.env.MONGO_URI) {
    return Promise.reject(new Error('Chưa cấu hình MONGO_URI'));
  }
  if (!cached.promise) {
    cached.promise = mongoose.connect(process.env.MONGO_URI, {
      // Mỗi instance chỉ cần vài kết nối; nhiều instance x 100 sẽ làm cạn giới hạn của Atlas.
      maxPoolSize: 5,
      // Báo lỗi sau 5 giây thay vì treo request khi không tới được Atlas.
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 20000
    }).then((m) => {
      console.log('✅ Connected to MongoDB');
      return m.connection;
    }).catch((err) => {
      cached.promise = null; // cho phép request sau thử kết nối lại
      console.error('❌ Error connecting to MongoDB:', err.message);
      throw err;
    });
  }
  return cached.promise;
}

module.exports = connectDB;
