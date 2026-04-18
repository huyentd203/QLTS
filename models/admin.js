//admin.js

const pool = require("../config/db");

const AdminModel = {
  async getApprovedStations() {
    const query = `SELECT 
    s.station_id, s.station_name, s.address, s.type, s.is_mobile, s.open_time, s.close_time, s.sstatus, s.img_url, ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
    u.user_id AS owner_id, u.email AS owner_email, u.first_name, u.last_name,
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
            LEFT JOIN users u ON s.owner_id =u.user_id
            LEFT JOIN provinces p ON s.province_id=p.province_id
            LEFT JOIN communes c ON s.commune_id=c.commune_id
            LEFT JOIN station_standards ss ON s.station_id=ss.station_id
            LEFT JOIN standards st ON ss.standard_id=st.standard_id
            WHERE s.approval_status='approved'
            GROUP BY s.station_id, u.user_id, p.province_id, c.commune_id
            ORDER BY s.created_at DESC`;
    const result = await pool.query(query);
    return result.rows;
  },

  async getPendingStations() {
    const query = `SELECT 
    s.station_id, s.station_name, s.address, s.type, s.is_mobile, s.open_time, s.close_time, s.sstatus, s.img_url, ST_Y(s.geom) AS latitude, ST_X(s.geom) AS longitude,
    s.owner_id, u.email AS owner_email, u.first_name, u.last_name,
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
            LEFT JOIN station_standards ss ON ss.station_id=s.station_id
            LEFT JOIN standards st ON ss.standard_id=st.standard_id
            WHERE s.approval_status='pending'
            GROUP BY s.station_id, u.user_id, p.province_id, c.commune_id
            ORDER BY s.created_at ASC`;
    const result = await pool.query(query);
    return result.rows;
  },

  async createStation(stationData) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const standardsList = stationData.standardsList;
      const documentUrls = stationData.documentUrls;

      // 1. Chèn thông tin trạm sạc chính
      const stationQuery = `
          INSERT INTO stations (owner_id, station_name, province_id, commune_id, address, geom, open_time, close_time, is_mobile, type, approval_status, sstatus, img_url)
          VALUES ($1, $2, $3, $4, $5, ST_SetSRID(ST_MakePoint($6, $7), 4326), $8, $9, $10, $11, 'approved', $12, $13)
          RETURNING station_id
        `;
      const stationResult = await client.query(stationQuery, [
        stationData.owner_id || null,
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
            VALUES ($1, $2, NULL, 'approved') 
            RETURNING approval_id
        `,
        [station_id, stationData.admin_id],
      );
      const approval_id = sahResult.rows[0].approval_id;

      // 4. Batch Insert Tài liệu & Liên kết phê duyệt
      if (documentUrls && documentUrls.length > 0) {
        // Chèn tài liệu và lấy danh sách ID trả về bằng 1 câu lệnh
        const docResult = await client.query(
          `
                INSERT INTO station_documents (station_id, document_url, uploaded_by)
                SELECT $1, unnest($2::text[]), $3
                RETURNING document_id
            `,
          [station_id, documentUrls, stationData.admin_id],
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

  async deleteStation(stationId) {
    const query = "DELETE FROM stations WHERE station_id = $1";
    const result = await pool.query(query, [stationId]);
    // Nếu không xóa được dòng nào, coi đây là một lỗi
    if (result.rowCount === 0) {
      throw new Error("Không tìm thấy trạm sạc với ID này");
    }

    return result;
  },

  async getProvinces() {
    const query = "SELECT * FROM provinces";
    const result = await pool.query(query);
    return result.rows;
  },

  async getCommunesByProvince(provinceId) {
    const query =
      "SELECT * FROM communes WHERE province_id = $1 ORDER BY commune_id";
    const result = await pool.query(query, [provinceId]);
    if (result.rowCount === 0) {
      throw new Error("Danh sách xã phường trống");
    }
    return result.rows;
  },

  async getOwner() {
    const query = "SELECT * FROM users WHERE ROLE = 'owner'";
    const result = await pool.query(query);
    return result.rows;
  },

  async getStandards() {
    const query = "SELECT * FROM standards";
    const result = await pool.query(query);
    return result.rows;
  },

  async getApprovedDocumentsByStationId(station_id) {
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
    AND sah.new_status = 'approved'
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

  async rejectStation(station_id, admin_id, reject_reason) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // 1. Cập nhật trạng thái chính của trạm
      await client.query(
        `UPDATE stations SET approval_status = 'rejected' WHERE station_id = $1`,
        [station_id],
      );

      // 2. Tạo bản ghi lịch sử phê duyệt mới
      const sahResult = await client.query(
        `INSERT INTO station_approval_history (station_id, changed_by, old_status, new_status, reject_reason) 
       VALUES ($1, $2, 'pending', 'rejected',$3) 
       RETURNING approval_id`,
        [station_id, admin_id, reject_reason],
      );
      const new_approval_id = sahResult.rows[0].approval_id;

      // 3. Sao chép các tài liệu từ lần 'pending' cuối cùng sang bản ghi mới
      await client.query(
        `INSERT INTO approval_documents (approval_id, document_id)
   SELECT $1, document_id
   FROM approval_documents
   WHERE approval_id = (
       SELECT approval_id 
       FROM station_approval_history 
       WHERE station_id = $2 AND new_status = 'pending'
       ORDER BY changed_at DESC 
       LIMIT 1
   )`,
        [new_approval_id, station_id],
      );

      await client.query("COMMIT");
      return { success: true, approval_id: new_approval_id };
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Error in approvalStation:", err);
      throw err;
    } finally {
      client.release();
    }
  },

  async approvalStation(station_id, admin_id) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      // 1. Cập nhật trạng thái chính của trạm
      const result = await client.query(
        `UPDATE stations SET approval_status = 'approved' WHERE station_id = $1 AND approval_status = 'pending'`,
        [station_id],
      );

      if (result.rowCount === 0) {
        throw new Error("Không tìm được trạm phù hợp");
      }

      // 2. Tạo bản ghi lịch sử phê duyệt mới
      const sahResult = await client.query(
        `INSERT INTO station_approval_history (station_id, changed_by, old_status, new_status) 
       VALUES ($1, $2, 'pending', 'approved') 
       RETURNING approval_id`,
        [station_id, admin_id],
      );
      const new_approval_id = sahResult.rows[0].approval_id;

      // 3. Sao chép các tài liệu từ lần 'pending' cuối cùng sang bản ghi 'approved' mới
      await client.query(
        `INSERT INTO approval_documents (approval_id, document_id)
   SELECT $1, document_id
   FROM approval_documents
   WHERE approval_id = (
       SELECT approval_id 
       FROM station_approval_history 
       WHERE station_id = $2 AND new_status = 'pending'
       ORDER BY changed_at DESC 
       LIMIT 1
   )`,
        [new_approval_id, station_id],
      );

      await client.query("COMMIT");
      return { success: true, approval_id: new_approval_id };
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Error in approvalStation:", err);
      throw err;
    } finally {
      client.release();
    }
  },

  async editStation(stationData) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const standardsList = stationData.standardsList;

      // 1. Cập nhật thông tin trạm sạc chính
      const stationQuery = `
          UPDATE stations 
          SET 
            owner_id = $1,
            station_name = $2, 
            province_id = $3, 
            commune_id = $4, 
            address = $5, 
            geom = ST_SetSRID(ST_MakePoint($6, $7), 4326), 
            open_time = $8, 
            close_time = $9, 
            is_mobile = $10, 
            type = $11, 
            sstatus = $12
          WHERE station_id = $13
          RETURNING station_id;
        `;

      const stationResult = await client.query(stationQuery, [
        stationData.owner_id || null,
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
      ]);

      // 2. Xóa các chuẩn sạc cũ của trạm này
      await client.query(
        "DELETE FROM station_standards WHERE station_id = $1",
        [stationData.station_id],
      );

      // 3. Batch Insert Chuẩn sạc mới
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
      return stationResult.rows[0]; // Trả về thông tin trạm sau khi update thành công
    } catch (err) {
      await client.query("ROLLBACK");
      console.error("Error in editStation model:", err.message);
      throw err;
    } finally {
      client.release();
    }
  },

  async getAllStandards() {
    const query = "SELECT * FROM standards ORDER BY standard_id DESC";
    const result = await pool.query(query);
    return result.rows;
  },
  async createStandard(name, capacity, imgUrl, desc) {
    const query =
      "INSERT INTO standards (standard_name, capacity,img_url, description) VALUES ($1, $2,$3, $4) RETURNING *";
    const result = await pool.query(query, [name, capacity, imgUrl, desc]);
    return result.rows[0];
  },
  async deleteStandard(standard_id) {
    const query = "DELETE FROM standards WHERE standard_id = $1";
    const result = await pool.query(query, [standard_id]);

    // Nếu không xóa được dòng nào, coi đây là một lỗi
    if (result.rowCount === 0) {
      throw new Error("Không tìm thấy chuẩn sạc với ID này");
    }

    return result;
  },

  // --- QUẢN LÝ HÃNG XE (BRANDS) ---
  async getAllBrands() {
    const res = await pool.query(
      "SELECT * FROM brands ORDER BY brand_name ASC",
    );
    return res.rows;
  },
  async createBrand(name, logo) {
    return await pool.query(
      "INSERT INTO brands (brand_name, logo_url) VALUES ($1, $2)",
      [name, logo],
    );
  },
  async deleteBrand(brand_id) {
    const query = "DELETE FROM brands WHERE brand_id = $1";
    return await pool.query(query, [brand_id]);
  },

  // --- QUẢN LÝ XE (VEHICLES) ---
  async getAllVehicles() {
    const query = `
            SELECT v.*, b.brand_name, 
            COALESCE(jsonb_agg(st.standard_name) FILTER (WHERE st.standard_id IS NOT NULL), '[]') as standards
            FROM vehicles v
            JOIN brands b ON v.brand_id = b.brand_id
            LEFT JOIN vehicle_standards vs ON v.vehicle_id = vs.vehicle_id
            LEFT JOIN standards st ON vs.standard_id = st.standard_id
            GROUP BY v.vehicle_id, b.brand_name
        `;
    const res = await pool.query(query);
    return res.rows;
  },
  async createVehicle(brand_id, name, standardIds) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const vRes = await client.query(
        "INSERT INTO vehicles (brand_id, vehicle_name) VALUES ($1, $2) RETURNING vehicle_id",
        [brand_id, name],
      );
      const vId = vRes.rows[0].vehicle_id;
      if (standardIds && standardIds.length > 0) {
        await client.query(
          "INSERT INTO vehicle_standards (vehicle_id, standard_id) SELECT $1, unnest($2::int[])",
          [vId, standardIds],
        );
      }
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  },
  async deleteVehicles(vehicle_id) {
    const query = "DELETE FROM vehicles WHERE vehicle_id = $1";
    return await pool.query(query, [vehicle_id]);
  },

  // --- QUẢN LÝ NGƯỜI DÙNG (USERS) ---
  async getAllUsers() {
    const query = "SELECT * FROM users ORDER BY created_at DESC";
    const result = await pool.query(query);
    return result.rows;
  },

  async updateUserRole(user_id, role) {
    const query = "UPDATE users SET role = $1 WHERE user_id = $2";
    const result = await pool.query(query, [role, user_id]);
    if (result.rowCount === 0) {
      throw new Error("Không tìm thấy người dùng");
    }
    return result;
  },

  async deleteUser(user_id) {
    const query = "DELETE FROM users WHERE user_id = $1";
    const result = await pool.query(query, [user_id]);
    if (result.rowCount === 0) {
      throw new Error("Không tìm thấy người dùng");
    }
    return result;
  },
};

module.exports = AdminModel;
