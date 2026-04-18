//acount.js

const pool = require("../config/db");

const AuthModel = {
  //Tạo người dùng mới
  async createUser(first_name, last_name, email, password, role = "user") {
    const query = `
    INSERT INTO users(first_name, last_name, email, password, role)
    VALUES ($1, $2, $3, $4, $5)
     RETURNING user_id;
    `;
    const values = [first_name, last_name, email, password, role];
    const result = await pool.query(query, values);
    return result.rows[0];
  },

  async updateVerifyToken(userId, verifyToken) {
    const query = `
     UPDATE users
        SET verify_token = $2,
            expires_at = NOW() + INTERVAL '15 minutes'
        WHERE user_id = $1
    `;
    await pool.query(query, [userId, verifyToken]);
  },

  async updatePassword(userId, password) {
    const query = `
     UPDATE users
        SET password = $2
        WHERE user_id = $1
    `;
    await pool.query(query, [userId, password]);
  },

  //Xác thực token
  async verifyAccount(token) {
    const query = `
    SELECT user_id
    FROM users
    WHERE verify_token = $1
    AND expires_at > NOW()
    LIMIT 1
  `;

    const { rows } = await pool.query(query, [token]);

    if (!rows.length) return false;

    const userId = rows[0].user_id;

    await pool.query(
      `
    UPDATE users
    SET is_verified = true,
        verify_token = NULL,
        expires_at = NULL
    WHERE user_id = $1
  `,
      [userId],
    );

    return userId;
  },

  // Kiểm tra email đã tồn tại chưa
  async checkExist(email) {
    const { rows } = await pool.query(
      `SELECT user_id, is_verified FROM users WHERE email = $1 LIMIT 1`,
      [email],
    );

    if (!rows.length) return false;

    const { user_id, is_verified } = rows[0];

    if (!is_verified) {
      await pool.query(`DELETE FROM users WHERE user_id = $1`, [user_id]);
      return false;
    }

    return user_id;
  },

  //Lấy dữ liệu user thông qua email
  async getUserByEmail(email) {
    const query = `
 SELECT * FROM users
    WHERE email = $1
    LIMIT 1;
`;
    const result = await pool.query(query, [email]);
    return result.rows[0];
  },
};
module.exports = AuthModel;
