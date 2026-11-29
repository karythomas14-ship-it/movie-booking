const dns = require("node:dns");
const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    try {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
    } catch {
      // Bỏ qua nếu hệ điều hành không cho phép đổi DNS cục bộ
    }
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`[Database Error]: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;