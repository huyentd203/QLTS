//db.js
const { Pool } = require("pg");
require("dotenv").config();

const pool = new Pool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  max: 20, // Tối đa 20 kết nối trong pool
  idleTimeoutMillis: 30000, // Đóng các client nhàn rỗi sau 30 giây
  connectionTimeoutMillis: 2000,
});

module.exports = pool;
