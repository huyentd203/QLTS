//owner.js

const pool = require("../config/db");

const OwnerModel = {
  async getOwnerStations(owner_id) {
    const query = `SELECT 
    s.station_id, s.station_name, s.address, s.type, s.is_mobile, s.open_time, s.close_time, s.sstatus, s.img_url, ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
    s.owner_id, u.email AS owner_email, u.first_name, u.last_name,s.click_count, s.navigate_count,s.arrival_count,
    p.province_id, p.province_name,
    c.commune_id, c.commune_name,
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
            LEFT JOIN users u ON s.owner_id=u.user_id
            LEFT JOIN provinces p ON s.province_id=p.province_id
            LEFT JOIN communes c ON s.commune_id=c.commune_id
            LEFT JOIN station_standards ss ON s.station_id=ss.station_id
            LEFT JOIN standards st ON ss.standard_id=st.standard_id
            WHERE s.approval_status='approved'
            AND s.owner_id = $1
            GROUP BY s.station_id, u.user_id, p.province_id, c.commune_id
            ORDER BY s.created_at DESC`;
    const { rows } = await pool.query(query, [owner_id]);
    return rows;
  },

  async getOwnerPendingStations(owner_id) {
    const query = `SELECT 
    s.station_id, s.station_name, s.address, s.type, s.is_mobile, s.open_time, s.close_time, s.sstatus, s.img_url, ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
    u.user_id AS owner_id, u.email AS owner_email, u.first_name, u.last_name, s.created_at,
    p.province_id, p.province_name,
    c.commune_id, c.commune_name,
    COALESCE(
      jsonb_agg(
        DISTINCT jsonb_build_object(
          'id',st.standard_id,
          'name',st.standard_name,
          'capacity',st.capacity,
          'quantity',ss.quantity
        )
      )FILTER (WHERE st.standard_id IS NOT NULL),'[]'
    ) AS charging_standards

            FROM stations s
            LEFT JOIN users u ON s.owner_id=u.user_id
            LEFT JOIN provinces p ON s.province_id=p.province_id
            LEFT JOIN communes c ON s.commune_id=c.commune_id
            LEFT JOIN station_standards ss ON s.station_id=ss.station_id
            LEFT JOIN standards st ON ss.standard_id=st.standard_id
            WHERE s.approval_status='pending'
            AND s.owner_id = $1
            GROUP BY s.station_id, u.user_id, p.province_id, c.commune_id
            ORDER BY s.created_at DESC`;
    const { rows } = await pool.query(query, [owner_id]);
    return rows;
  },

  async getOwnerRejectedStations(owner_id) {
    const query = `
    SELECT DISTINCT ON (s.station_id)
        s.station_id, s.station_name, s.address, s.type, s.is_mobile, s.open_time, s.close_time, 
        s.sstatus, s.img_url, ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
        u.user_id AS user_id, u.email AS owner_email, u.first_name, u.last_name,
        p.province_id, p.province_name,
        c.commune_id, c.commune_name,
        -- Lấy lý do từ chối từ bảng lịch sử
        sah.reject_reason,
        sah.changed_at AS rejected_at,
        COALESCE(
            (SELECT jsonb_agg(
                jsonb_build_object(
                    'id', st.standard_id,
                    'name', st.standard_name,
                    'capacity', st.capacity,
                    'quantity', ss.quantity
                )
            )
            FROM station_standards ss
            JOIN standards st ON ss.standard_id = st.standard_id
            WHERE ss.station_id = s.station_id
            ), '[]'
        ) AS charging_standards
    FROM stations s
    LEFT JOIN users u ON s.owner_id = u.user_id
    LEFT JOIN provinces p ON s.province_id = p.province_id
    LEFT JOIN communes c ON s.commune_id = c.commune_id
    -- Join với lịch sử phê duyệt để lấy lý do mới nhất
    LEFT JOIN station_approval_history sah ON s.station_id = sah.station_id AND sah.new_status = 'rejected'
    WHERE s.approval_status = 'rejected' -- Lưu ý: Trong DB của bạn là 'rejected' (có ed)
    AND s.owner_id = $1
    ORDER BY s.station_id, sah.changed_at DESC`;

    const { rows } = await pool.query(query, [owner_id]);
    return rows;
  },

  async createStation(stationData, standardsList, documentsUrls) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // 1. Chèn thông tin trạm sạc chính
      const stationQuery = `
          INSERT INTO stations (owner_id, station_name, province_id, commune_id, address, geom, open_time, close_time, is_mobile, type, approval_status, sstatus, img_url)
          VALUES ($1, $2, $3, $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326), $8, $9, $10, $11, 'pending', $12, $13)
          RETURNING station_id
        `;
      const stationResult = await client.query(stationQuery, [
        stationData.user_id || null,
        stationData.station_name,
        stationData.province_id,
        stationData.commune_id,
        stationData.address,
        stationData.longitude,
        stationData.latitude,
        stationData.open_time,
        stationData.close_time,
        stationData.is_mobile,
        stationData.type,
        stationData.sstatus,
        stationData.img_url,
      ]);
      const station_id = stationResult.rows[0].station_id;

      // 2. Batch Insert Chuẩn sạc (Sử dụng unnest để tránh vòng lặp)
      if (standardsList && standardsList.length > 0) {
        const stdIds = standardsList.map((s) => s.standard_id);
        const stdQtys = standardsList.map((s) => s.quantity);
        await client.query(
          `
                INSERT INTO station_standards (station_id, standard_id, quantity)
                SELECT $1, unnest($2::int[]), unnest($3::int[])
            `,
          [station_id, stdIds, stdQtys],
        );
      }

      // 3. Chèn lịch sử phê duyệt
      const sahResult = await client.query(
        `
            INSERT INTO station_approval_history (station_id, changed_by, old_status, new_status) 
            VALUES ($1, $2, NULL, 'pending') 
            RETURNING approval_id
        `,
        [station_id, stationData.user_id],
      );
      const approval_id = sahResult.rows[0].approval_id;

      // 4. Batch Insert Tài liệu & Liên kết phê duyệt
      if (documentsUrls && documentsUrls.length > 0) {
        // Chèn tài liệu và lấy danh sách ID trả về bằng 1 câu lệnh
        const docResult = await client.query(
          `
                INSERT INTO station_documents (station_id, document_url, uploaded_by)
                SELECT $1, unnest($2::text[]), $3
                RETURNING document_id
            `,
          [station_id, documentsUrls, stationData.user_id],
        );

        const documentIds = docResult.rows.map((r) => r.document_id);

        // Chèn liên kết phê duyệt bằng 1 câu lệnh
        await client.query(
          `
                INSERT INTO approval_documents (approval_id, document_id)
                SELECT $1, unnest($2::int[])
            `,
          [approval_id, documentIds],
        );
      }

      await client.query("COMMIT");
      return stationResult.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  },

  async getPendingDocumentsByStationId(station_id) {
    const query = `
    SELECT 
      s.station_id,
      sah.approval_id,
      sah.changed_by,
      sah.changed_at,
      COALESCE(
          jsonb_agg(
              DISTINCT jsonb_build_object(
                  'document_id', d.document_id,
                  'document_url', d.document_url
              )
          ) FILTER (WHERE d.document_id IS NOT NULL),
          '[]'
      ) AS documents
    FROM stations s
    JOIN station_approval_history sah 
        ON sah.station_id = s.station_id
    JOIN approval_documents ad 
        ON ad.approval_id = sah.approval_id
    JOIN station_documents d 
        ON d.document_id = ad.document_id
    WHERE s.station_id = $1
    AND sah.new_status = 'pending'
    AND sah.changed_at = (
        SELECT MAX(changed_at)
        FROM station_approval_history sah2
        WHERE sah2.station_id = s.station_id
    )
    GROUP BY 
        s.station_id, sah.approval_id;

    `;

    const result = await pool.query(query, [station_id]);
    return result.rows[0];
  },

  async getRejectedDocumentsByStationId(station_id) {
    const query = `
    SELECT 
      s.station_id,
      sah.approval_id,
      sah.changed_by,
      sah.changed_at,
      COALESCE(
          jsonb_agg(
              DISTINCT jsonb_build_object(
                  'document_id', d.document_id,
                  'document_url', d.document_url
              )
          ) FILTER (WHERE d.document_id IS NOT NULL),
          '[]'
      ) AS documents
    FROM stations s
    JOIN station_approval_history sah 
        ON sah.station_id = s.station_id
    JOIN approval_documents ad 
        ON ad.approval_id = sah.approval_id
    JOIN station_documents d 
        ON d.document_id = ad.document_id
    WHERE s.station_id = $1
    AND sah.new_status = 'rejected'
    AND sah.changed_at = (
        SELECT MAX(changed_at)
        FROM station_approval_history sah2
        WHERE sah2.station_id = s.station_id
    )
    GROUP BY 
        s.station_id, sah.approval_id;

    `;

    const result = await pool.query(query, [station_id]);
    return result.rows[0];
  },

  async updateStationStatus(station_id, sstatus, owner_id) {
    const checkQuery = `SELECT station_id FROM stations WHERE station_id = $1 AND owner_id = $2`;
    const checkResult = await pool.query(checkQuery, [station_id, owner_id]);
    if (checkResult.rowCount === 0) {
      throw new Error("Station not found or unauthorized");
    }

    const query = `
        UPDATE stations 
        SET sstatus = $1 
        WHERE station_id = $2 AND owner_id = $3 
        RETURNING station_id, sstatus`;
    const result = await pool.query(query, [sstatus, station_id, owner_id]);
    return result.rows[0];
  },

  async updateStationPorts(station_id, standard_id, used_quantity, owner_id) {
    const checkQuery = `SELECT station_id FROM stations WHERE station_id = $1 AND owner_id = $2`;
    const checkResult = await pool.query(checkQuery, [station_id, owner_id]);
    if (checkResult.rowCount === 0) {
      throw new Error("Station not found or unauthorized");
    }

    const query = `
        UPDATE station_standards 
        SET used_quantity = $1 
        WHERE station_id = $2 AND standard_id = $3 
        RETURNING station_id, standard_id, used_quantity`;
    const result = await pool.query(query, [
      used_quantity,
      station_id,
      standard_id,
    ]);
    return result.rows[0];
  },
  async editStation(stationData) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const standardsList = stationData.standardsList;

      // 1. Kiểm tra quyền sở hữu trước khi cập nhật
      const checkQuery = `SELECT station_id FROM stations WHERE station_id = $1 AND owner_id = $2`;
      const checkResult = await client.query(checkQuery, [
        stationData.station_id,
        stationData.owner_id,
      ]);
      if (checkResult.rowCount === 0) {
        throw new Error("Trạm sạc không tồn tại hoặc bạn không có quyền chỉnh sửa");
      }

      // 2. Cập nhật thông tin trạm sạc chính
      const stationQuery = `
          UPDATE stations 
          SET 
            station_name = $1, 
            province_id = $2, 
            commune_id = $3, 
            address = $4, 
            geom = ST_SetSRID(ST_MakePoint($5, $6), 4326), 
            open_time = $7, 
            close_time = $8, 
            is_mobile = $9, 
            type = $10, 
            sstatus = $11
          WHERE station_id = $12 AND owner_id = $13
          RETURNING station_id;
        `;

      const stationResult = await client.query(stationQuery, [
        stationData.station_name,
        stationData.province_id,
        stationData.commune_id,
        stationData.address,
        stationData.longitude,
        stationData.latitude,
        stationData.open_time,
        stationData.close_time,
        stationData.is_mobile,
        stationData.type,
        stationData.sstatus,
        stationData.station_id,
        stationData.owner_id,
      ]);

      // 3. Xóa các chuẩn sạc cũ của trạm này
      await client.query(
        "DELETE FROM station_standards WHERE station_id = $1",
        [stationData.station_id],
      );

      // 4. Batch Insert Chuẩn sạc mới
      if (standardsList && standardsList.length > 0) {
        const stdIds = standardsList.map((s) => s.standard_id);
        const stdQtys = standardsList.map((s) => s.quantity);

        await client.query(
          `
            INSERT INTO station_standards (station_id, standard_id, quantity)
            SELECT $1, unnest($2::int[]), unnest($3::int[])
          `,
          [stationData.station_id, stdIds, stdQtys],
        );
      }

      await client.query("COMMIT");
      return stationResult.rows[0];
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Error in editStation model:", err.message);
      throw err;
    } finally {
      client.release();
    }
  },

  async deleteStation(stationId, ownerId) {
    const query = "DELETE FROM stations WHERE station_id = $1 AND owner_id = $2";
    const result = await pool.query(query, [stationId, ownerId]);
    if (result.rowCount === 0) {
      throw new Error("Không tìm thấy trạm sạc hoặc bạn không có quyền xóa");
    }
    return result;
  },

  async updateReviewReply(review_id, reply) {
    const query = `
      UPDATE reviews 
      SET reply = $1 
      WHERE review_id = $2 
      RETURNING *`;
    const { rows } = await pool.query(query, [reply, review_id]);
    return rows[0];
  },
};

module.exports = OwnerModel;
