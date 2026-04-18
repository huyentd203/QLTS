const pool = require("../config/db");

const userModel = {
  async getUserById(userId) {
    const result = await pool.query(`SELECT * FROM users WHERE user_id = $1`, [
      userId,
    ]);
    return result.rows[0];
  },

  async updateAvatar(userId, avatarUrl) {
    await pool.query(`UPDATE users SET avatar_url = $1 WHERE user_id = $2`, [
      avatarUrl,
      userId,
    ]);
  },

  async deleteUserVehicle(userId, vehicleId) {
    await pool.query(
      `DELETE FROM user_vehicles
     WHERE user_id = $1 AND vehicle_id = $2`,
      [userId, vehicleId],
    );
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

  async postReview(data) {
    const query = `
            INSERT INTO reviews (user_id, station_id, rate, comment) 
       VALUES ($1, $2, $3, $4) RETURNING review_id;
        `;
    await pool.query(query, [
      data.userId,
      data.stationId,
      data.rate,
      data.comment,
    ]);
  },

  async getAllVehicles() {
    const query = `
      SELECT 
          v.vehicle_id,
          v.vehicle_name,
          b.brand_name
      FROM vehicles v
      LEFT JOIN brands b ON v.brand_id = b.brand_id
      ORDER BY v.vehicle_name
  `;

    const { rows } = await pool.query(query);
    return rows;
  },

  async getUserProfile(userId) {
    const { rows } = await pool.query(
      `
    SELECT 
        u.user_id,
        u.email,
        u.first_name,
        u.last_name,
        u.avatar_url,
        u.role,
        u.created_at,

        COALESCE(
            JSON_AGG(
                JSON_BUILD_OBJECT(
                    'vehicle_id', v.vehicle_id,
                    'vehicle_name', v.vehicle_name,
                    'brand_name', b.brand_name,
                    'logo_url', b.logo_url,
                    'is_primary', uv.is_primary
                )
            ) FILTER (WHERE v.vehicle_id IS NOT NULL),
            '[]'
        ) AS vehicles

    FROM users u
    LEFT JOIN user_vehicles uv ON u.user_id = uv.user_id
    LEFT JOIN vehicles v ON uv.vehicle_id = v.vehicle_id
    LEFT JOIN brands b ON v.brand_id = b.brand_id

    WHERE u.user_id = $1
    GROUP BY u.user_id;
  `,
      [userId],
    );

    return rows[0];
  },

  async addUserVehicle(userId, vehicleId) {
    const query = `
            INSERT INTO user_vehicles (user_id, vehicle_id)
            VALUES ($1, $2);
        `;
    await pool.query(query, [userId, vehicleId]);
  },

  async deleteUserVehicle(userId, vehicleId) {
    await pool.query(
      `DELETE FROM user_vehicles
     WHERE user_id = $1 AND vehicle_id = $2`,
      [userId, vehicleId],
    );
  },

  async setPrimaryVehicle(userId, vehicleId) {
    await pool.query(
      `UPDATE user_vehicles
     SET is_primary = FALSE
     WHERE user_id = $1`,
      [userId],
    );

    await pool.query(
      `UPDATE user_vehicles
     SET is_primary = TRUE
     WHERE user_id = $1 AND vehicle_id = $2`,
      [userId, vehicleId],
    );
  },

  async findNearestCompatibleStation(userId, userLat, userLng) {
    const primaryCheckQuery = `
      SELECT 1 
      FROM user_vehicles 
      WHERE user_id = $1 AND is_primary = TRUE
      LIMIT 1
    `;
    const primaryCheck = await pool.query(primaryCheckQuery, [userId]);

    if (primaryCheck.rowCount === 0) {
      return {
        success: false,
        error:
          "Bạn chưa chọn xe chính. Vui lòng chọn xe chính để tìm trạm sạc phù hợp.",
      };
    }
    const standardsQuery = `
      SELECT DISTINCT vs.standard_id 
      FROM user_vehicles uv
      JOIN vehicle_standards vs ON uv.vehicle_id = vs.vehicle_id
      WHERE uv.user_id = $1 
      AND uv.is_primary = TRUE
    `;
    const { rows: standardRows } = await pool.query(standardsQuery, [userId]);
    const standardIds = standardRows.map((row) => row.standard_id);

    if (standardIds.length === 0) {
      return {
        success: false,
        error: "Xe không có chuẩn sạc nào",
      };
    }

    const stationsQuery = `
              SELECT 
            s.station_id, 
            s.station_name, 
            s.address, 
            ST_Y(s.geom) AS latitude, 
            ST_X(s.geom) AS longitude,
            s.img_url, 
            s.open_time, 
            s.close_time, 
            s.type, 
            s.is_mobile,
            p.province_name, c.commune_name,

            ST_DistanceSphere(s.geom, ST_MakePoint($2, $1)) AS distance_straight,

            jsonb_agg(
                jsonb_build_object(
                    'id', st.standard_id,
                    'name', st.standard_name,
                    'capacity', st.capacity,
                    'quantity', ss.quantity,
                    'used_quantity', ss.used_quantity
                )
            ) AS charging_standards

        FROM stations s
        LEFT JOIN provinces p ON s.province_id = p.province_id
        LEFT JOIN communes c ON s.commune_id = c.commune_id

        -- chỉ lấy chuẩn phù hợp + còn slot
        JOIN station_standards ss 
            ON s.station_id = ss.station_id
          AND ss.standard_id = ANY($3::int[])
          AND (ss.quantity - ss.used_quantity) > 0

        JOIN standards st 
            ON ss.standard_id = st.standard_id

        WHERE 
            s.approval_status = 'approved' 
            AND s.sstatus = 'active'

        GROUP BY s.station_id, p.province_name, c.commune_name

        -- đảm bảo khoảng cách gần nhất
        ORDER BY distance_straight ASC

        LIMIT 20;
    `;

    // $1: lat, $2: lng, $3: standards array
    const { rows: stationRows } = await pool.query(stationsQuery, [
      userLat,
      userLng,
      standardIds,
    ]);

    if (stationRows.length === 0) {
      return {
        success: false,
        error:
          "Không tìm thấy trạm sạc phù hợp nào (có cổng trống) ở gần khu vực của bạn.",
      };
    }

    const coords =
      `${userLng},${userLat};` +
      stationRows.map((s) => `${s.longitude},${s.latitude}`).join(";");
    const url = `http://router.project-osrm.org/table/v1/driving/${coords}?sources=0&annotations=distance`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (data.code === "Ok" && data.distances && data.distances[0]) {
        const distances = data.distances[0];
        for (let i = 0; i < stationRows.length; i++) {
          stationRows[i].road_distance = distances[i + 1] / 1000;
        }
        stationRows.sort((a, b) => a.road_distance - b.road_distance);
        return { success: true, stations: stationRows };
      } else {
        // Fallback đường chim bay
        stationRows.forEach(
          (s) => (s.road_distance = s.distance_straight / 1000),
        );
        return { success: true, stations: stationRows };
      }
    } catch (err) {
      console.error("Lỗi khi gọi OSRM:", err);
      // Fallback
      stationRows.forEach(
        (s) => (s.road_distance = s.distance_straight / 1000),
      );
      return { success: true, stations: stationRows };
    }
  },

  async toggleSaveStation(userId, stationId) {
    const checkQuery = `SELECT 1 FROM user_saved_stations WHERE user_id = $1 AND station_id = $2`;
    const { rowCount } = await pool.query(checkQuery, [userId, stationId]);

    if (rowCount > 0) {
      await pool.query(
        `DELETE FROM user_saved_stations WHERE user_id = $1 AND station_id = $2`,
        [userId, stationId],
      );
      return { saved: false };
    } else {
      await pool.query(
        `INSERT INTO user_saved_stations (user_id, station_id) VALUES ($1, $2)`,
        [userId, stationId],
      );
      return { saved: true };
    }
  },

  async getSavedStations(userId) {
    const query = `
      SELECT 
        s.station_id, s.station_name, s.address, s.img_url,
        ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
        p.province_name, c.commune_name
      FROM user_saved_stations uss
      JOIN stations s ON uss.station_id = s.station_id
      LEFT JOIN provinces p ON s.province_id = p.province_id
      LEFT JOIN communes c ON s.commune_id = c.commune_id
      WHERE uss.user_id = $1
      ORDER BY uss.saved_at DESC
    `;
    const { rows } = await pool.query(query, [userId]);
    return rows;
  },

  async isStationSaved(userId, stationId) {
    const query = `SELECT 1 FROM user_saved_stations WHERE user_id = $1 AND station_id = $2`;
    const { rowCount } = await pool.query(query, [userId, stationId]);
    return rowCount > 0;
  },
};
module.exports = userModel;
