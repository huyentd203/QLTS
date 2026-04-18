const pool = require("../config/db");

const DataModel = {
  async getProvinces() {
    const query = "SELECT * FROM provinces";
    const result = await pool.query(query);
    return result.rows;
  },

  async getCommunesByProvince(province_id) {
    const query =
      "SELECT * FROM communes WHERE province_id = $1 ORDER BY commune_id";
    const result = await pool.query(query, [province_id]);
    return result.rows;
  },

  async getStandards() {
    const query = "SELECT * FROM standards";
    const result = await pool.query(query);
    return result.rows;
  },

  async getStations() {
    const query = `SELECT 
    s.station_id, s.station_name, s.address, s.type, s.is_mobile, 
    s.open_time, s.close_time, 
    s.sstatus, s.img_url, 
    ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
    p.province_name, c.commune_name,
    COALESCE(
      jsonb_agg(
        DISTINCT jsonb_build_object(
          'id',st.standard_id,
          'name',st.standard_name,
          'capacity',st.capacity,
          'quantity',ss.quantity,
          'used_quantity',ss.used_quantity
        )
      )FILTER (WHERE st.standard_id IS NOT NULL),'[]'
    ) AS charging_standards

            FROM stations s
            LEFT JOIN provinces p ON s.province_id=p.province_id
            LEFT JOIN communes c ON s.commune_id=c.commune_id
            LEFT JOIN station_standards ss ON s.station_id=ss.station_id
            LEFT JOIN standards st ON ss.standard_id=st.standard_id
            WHERE s.approval_status='approved'
            GROUP BY s.station_id, p.province_id, c.commune_id
            ORDER BY s.created_at DESC`;
    const { rows } = await pool.query(query);
    return rows;
  },

  async getStationByID(station_id) {
    const query = `SELECT 
      s.station_id,
      s.station_name,
      s.address,
      s.type,
      s.is_mobile,
      s.open_time,
      s.close_time,
      s.sstatus,
      s.img_url,
      ST_Y(s.geom) AS latitude,
      ST_X(s.geom) AS longitude,

      u.user_id AS owner_id,
      u.email AS owner_email,
      u.first_name,
      u.last_name,

      p.province_id,
      p.province_name,

      c.commune_id,
      c.commune_name,

      -- ⭐ Rating
      COALESCE(r.avg_rate, 0) AS avg_rate,
      COALESCE(r.total_reviews, 0) AS total_reviews,

      -- 🔌 Charging standards
      COALESCE(
        jsonb_agg(
          DISTINCT jsonb_build_object(
            'id', st.standard_id,
            'name', st.standard_name,
            'capacity', st.capacity,
            'quantity', ss.quantity,
            'used_quantity',ss.used_quantity,
            'img_url',st.img_url
          )
        ) FILTER (WHERE st.standard_id IS NOT NULL),
        '[]'
      ) AS charging_standards

      FROM stations s

      LEFT JOIN users u ON s.owner_id = u.user_id
      LEFT JOIN provinces p ON s.province_id = p.province_id
      LEFT JOIN communes c ON s.commune_id = c.commune_id
      LEFT JOIN station_standards ss ON s.station_id = ss.station_id
      LEFT JOIN standards st ON ss.standard_id = st.standard_id

      -- ⭐ JOIN aggregate reviews
      LEFT JOIN (
          SELECT 
              station_id,
              ROUND(AVG(rate)::numeric, 1) AS avg_rate,
              COUNT(*) AS total_reviews
          FROM reviews
          GROUP BY station_id
      ) r ON r.station_id = s.station_id

      WHERE s.approval_status = 'approved'
      AND s.station_id = $1

      GROUP BY 
      s.station_id,
      u.user_id,
      p.province_id,
      c.commune_id,
      r.avg_rate,
      r.total_reviews

      ORDER BY s.created_at DESC;`;
    const { rows } = await pool.query(query, [station_id]);
    return rows[0];
  },

  async getReviewByStationId(stationId) {
    const { rows } = await pool.query(
      `
      SELECT r.*, u.first_name, u.last_name, u.avatar_url
      FROM reviews r
      JOIN users u ON r.user_id = u.user_id
      WHERE r.station_id = $1
      ORDER BY r.created_at DESC
`,
      [stationId],
    );
    return rows;
  },

  async incrementClickCount(station_id) {
    const query = `UPDATE stations SET click_count = COALESCE(click_count, 0) + 1 WHERE station_id = $1 RETURNING click_count, station_id`;
    const res = await pool.query(query, [station_id]);
    return res.rows[0];
  },

  async incrementNavigateCount(station_id) {
    const query = `UPDATE stations SET navigate_count = COALESCE(navigate_count, 0) + 1 WHERE station_id = $1 RETURNING navigate_count, station_id`;
    const res = await pool.query(query, [station_id]);
    return res.rows[0];
  },

  async incrementArrivalCount(station_id) {
    const query = `UPDATE stations SET arrival_count = COALESCE(arrival_count, 0) + 1 WHERE station_id = $1 RETURNING arrival_count, station_id`;
    const res = await pool.query(query, [station_id]);
    return res.rows[0];
  },
};
module.exports = DataModel;
