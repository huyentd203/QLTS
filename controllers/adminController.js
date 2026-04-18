const adminModel = require("../models/admin");
const dataModel = require("../models/data");
const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

exports.renderStationsIndex = async (req, res) => {
  try {
    const stations = await adminModel.getApprovedStations(); // ✅ await
    res.render("admin/stations/index", {
      title: "Danh sách trạm sạc",
      stations,
      activePage: "stations",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderStationsIndex", error);
  }
};

exports.renderPendingStationsIndex = async (req, res) => {
  try {
    const stations = await adminModel.getPendingStations(); // ✅ await
    res.render("admin/pending-stations/index", {
      title: "Trạm chờ duyệt",
      stations,
      activePage: "pending_stations",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderPendingStationsIndex", error);
  }
};

exports.renderCreate = async (req, res) => {
  try {
    const provinces = await adminModel.getProvinces();
    const owners = await adminModel.getOwner();
    const standards = await adminModel.getStandards();

    res.render("admin/stations/create", {
      title: "Thêm trạm sạc",
      owners,
      provinces,
      standards,
      activePage: "stations",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderCreate", error);
  }
};

exports.renderEdit = async (req, res) => {
  try {
    const provinces = await adminModel.getProvinces();
    const owners = await adminModel.getOwner();
    const standards = await adminModel.getStandards();
    const oldData = await dataModel.getStationByID(req.params.station_id);

    res.render("admin/stations/edit", {
      title: "Cập nhật thông tin trạm sạc",
      owners,
      provinces,
      standards,
      station: oldData,
      activePage: "edit-stations",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderEdit", error);
  }
};

exports.editStation = async (req, res) => {
  try {
    const station_id = req.params.station_id;
    const standardIds = req.body.standard_ids || []; // Xử lý trường hợp không có chuẩn sạc nào được chọn
    const portCounts = req.body.port_counts || [];

    const standardsList = standardIds.map((standard_id, index) => ({
      standard_id: standard_id,
      quantity: portCounts[index],
    }));
    const stationData = {
      owner_id: req.body.owner_id,
      station_name: req.body.station_name,
      province_id: req.body.province_id,
      commune_id: req.body.commune_id,
      address: req.body.address,
      longitude: req.body.longitude,
      latitude: req.body.latitude,
      open_time: req.body.open_time,
      close_time: req.body.close_time,
      is_mobile: req.body.is_mobile,
      type: req.body.type,
      sstatus: req.body.sstatus,
      standardsList: standardsList,
      station_id: station_id,
    };

    await adminModel.editStation(stationData);

    return handleResponseSuccess(
      req,
      res,
      "Chỉnh sửa trạm sạc thành công",
      "/admin/stations/index",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Chỉnh sửa trạm sạc thất bại",
      "/admin/stations/index",
    );
  }
};

exports.getCommunesByProvince = async (req, res) => {
  try {
    const provinceId = req.params.provinceId;
    const communes = await adminModel.getCommunesByProvince(provinceId);
    return handleResponseSuccess(
      req,
      res,
      "Lấy dữ liệu xã/phường thành công",
      null,
      communes,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy dữ liệu xã/phường thất bại",
    );
  }
};

exports.getOwners = async (req, res) => {
  try {
    const ownersList = await adminModel.getOwner();
    return handleResponseSuccess(
      req,
      res,
      "Lây danh sách nhà quản lý trạm sạc thành công",
      null,
      ownersList,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy danh sách nhà quản lý trạm sạc thất bại",
    );
  }
};

exports.createStation = async (req, res) => {
  try {
    const thumbnailUrl = req.body.img_url;
    const documentUrls = req.body.documentUrls || [];
    const standardIds = req.body.standard_ids || []; // Xử lý trường hợp không có chuẩn sạc nào được chọn
    const portCounts = req.body.port_counts || []; // Lấy giá trị số lượng tương ứng

    const standardsList = standardIds.map((standard_id, index) => ({
      standard_id: standard_id,
      quantity: portCounts[index],
    }));
    const stationData = {
      user_id: req.body.owner_id,
      station_name: req.body.station_name,
      province_id: req.body.province_id,
      commune_id: req.body.commune_id,
      address: req.body.address,
      longitude: req.body.longitude,
      latitude: req.body.latitude,
      open_time: req.body.open_time,
      close_time: req.body.close_time,
      is_mobile: req.body.is_mobile,
      type: req.body.type,
      sstatus: req.body.sstatus,
      img_url: thumbnailUrl,
      admin_id: req.session.user.user_id,
      standardsList: standardsList,
      documentUrls: documentUrls,
    };

    await adminModel.createStation(stationData);
    return handleResponseSuccess(
      req,
      res,
      "Thêm trạm sạc thành công",
      "/admin/stations/index",
      stationData,
      201,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Thêm trạm sạc thất bại",
      "/admin/stations/index",
    );
  }
};

exports.deleteStation = async (req, res) => {
  try {
    const id = req.params.station_id;
    await adminModel.deleteStation(id);
    return handleResponseSuccess(
      req,
      res,
      "Xóa trạm sạc thành công",
      "/admin/stations/index",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa trạm sạc thất bại",
      "/admin/stations/index",
    );
  }
};

exports.getApprovedDocuments = async (req, res) => {
  try {
    const id = req.params.station_id;
    const documents = await adminModel.getApprovedDocumentsByStationId(id);
    return handleResponseSuccess(
      req,
      res,
      "Lấy danh sách tài liệu trạm sạc thành công",
      null,
      documents,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy danh sách tài liệu trạm sạc thất bại",
    );
  }
};

exports.getPendingDocuments = async (req, res) => {
  try {
    const id = req.params.station_id;
    const documents = await adminModel.getPendingDocumentsByStationId(id);
    return handleResponseSuccess(
      req,
      res,
      "Lấy danh sách tài liệu trạm sạc thành công",
      null,
      documents,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy danh sách tài liệu trạm sạc thất bại",
    );
  }
};

//---Xét duyệt trạm sạc---
exports.approvalStation = async (req, res) => {
  try {
    const station_id = req.params.station_id;
    const admin_id = req.session.user.user_id;
    await adminModel.approvalStation(station_id, admin_id);
    return handleResponseSuccess(
      req,
      res,
      "Duyệt trạm sạc thành công",
      "/admin/pending-stations/index",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Duyệt trạm sạc thất bại",
      "/admin/pending-stations/index",
    );
  }
};

exports.rejectStation = async (req, res) => {
  try {
    const station_id = req.params.station_id;
    const rejectReason = req.body.reject_reason;
    const admin_id = req.session.user.user_id;
    await adminModel.rejectStation(station_id, admin_id, rejectReason);
    return handleResponseSuccess(
      req,
      res,
      "Từ chối trạm sạc thành công",
      "/admin/pending-stations/index",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Từ chối trạm sạc thất bại",
      "/admin/pending-stations/index",
    );
  }
};

// --- CHUẨN SẠC ---
exports.renderStandards = async (req, res) => {
  try {
    const standards = await adminModel.getAllStandards();
    res.render("admin/standards/index", {
      title: "Quản lý chuẩn sạc",
      standards,
      activePage: "standards",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderStandards", error);
  }
};

exports.addStandard = async (req, res) => {
  try {
    const { standard_name, capacity, img_url, description } = req.body;
    await adminModel.createStandard(
      standard_name,
      capacity,
      img_url,
      description,
    );
    return handleResponseSuccess(
      req,
      res,
      "Thêm chuẩn sạc thành công",
      "/admin/standards",
      null,
      201,
    );
  } catch (error) {
    handleResponseError(
      req,
      res,
      error,
      "Thêm chuẩn sạc thất bại",
      "/admin/standards",
    );
  }
};

exports.deleteStandard = async (req, res) => {
  try {
    const standard_id = req.params.standard_id;
    await adminModel.deleteStandard(standard_id);
    return handleResponseSuccess(
      req,
      res,
      "Xóa chuẩn sạc thành công",
      "/admin/standards",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa chuẩn sạc thất bại",
      "/admin/standards",
    );
  }
};

// --- HÃNG XE ---
exports.renderBrands = async (req, res) => {
  try {
    const brands = await adminModel.getAllBrands();
    res.render("admin/brands/index", {
      title: "Quản lý hãng xe",
      brands,
      activePage: "brands",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderStandards", error);
  }
};

exports.addBrand = async (req, res) => {
  try {
    await adminModel.createBrand(req.body.brand_name, req.body.logo_url);
    return handleResponseSuccess(
      req,
      res,
      "Thêm hãng xe thành công",
      "/admin/brands",
      null,
      201,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Thêm hãng xe thất bại",
      "/admin/brands",
    );
  }
};

exports.deleteBrand = async (req, res) => {
  try {
    const brand_id = req.params.brand_id;
    await adminModel.deleteBrand(brand_id);
    return handleResponseSuccess(
      req,
      res,
      "Xóa hãng xe thành công",
      "/admin/brands",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa hãng xe thất bại",
      "/admin/brands",
    );
  }
};

// --- DÒNG XE ---
exports.renderVehicles = async (req, res) => {
  try {
    const [vehicles, brands, standards] = await Promise.all([
      adminModel.getAllVehicles(),
      adminModel.getAllBrands(),
      adminModel.getAllStandards(),
    ]);
    res.render("admin/vehicles/index", {
      title: "Quản lý dòng xe",
      vehicles,
      brands,
      standards,
      activePage: "vehicles",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderVehicles", error);
  }
};

exports.addVehicle = async (req, res) => {
  try {
    const { brand_id, vehicle_name, standard_ids } = req.body;
    // Đảm bảo standard_ids luôn là mảng
    const stdArray = Array.isArray(standard_ids)
      ? standard_ids
      : standard_ids
        ? [standard_ids]
        : [];
    await adminModel.createVehicle(brand_id, vehicle_name, stdArray);
    return handleResponseSuccess(
      req,
      res,
      "Thêm xe thành công",
      "/admin/vehicles",
      null,
      201,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Thêm xe thất bại",
      "/admin/vehicles",
    );
  }
};

exports.deleteVehicle = async (req, res) => {
  try {
    const vehicle_id = req.params.vehicle_id;
    await adminModel.deleteVehicles(vehicle_id);
    return handleResponseSuccess(
      req,
      res,
      "Xóa xe thành công",
      "/admin/vehicles",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa xe thất bại",
      "/admin/vehicles",
    );
  }
};

// --- QUẢN LÝ NGƯỜI DÙNG ---
exports.renderUsersIndex = async (req, res) => {
  try {
    const users = await adminModel.getAllUsers();
    res.render("admin/users/index", {
      title: "Quản lý người dùng",
      users,
      activePage: "users",
      layout: "layouts/admin-layout",
    });
  } catch (error) {
    console.error("error in renderUsersIndex", error);
  }
};

exports.updateUserRole = async (req, res) => {
  try {
    const userId = req.params.user_id;
    const { role } = req.body;
    await adminModel.updateUserRole(userId, role);
    return handleResponseSuccess(
      req,
      res,
      "Cập nhật quyền người dùng thành công",
      "/admin/users",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Cập nhật quyền người dùng thất bại",
      "/admin/users",
    );
  }
};

exports.deleteUser = async (req, res) => {
  try {
    const userId = req.params.user_id;
    await adminModel.deleteUser(userId);
    return handleResponseSuccess(
      req,
      res,
      "Xóa người dùng thành công",
      "/admin/users",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa người dùng thất bại",
      "/admin/users",
    );
  }
};
