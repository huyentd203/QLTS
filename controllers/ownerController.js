const ownerModel = require("../models/owner");
const adminModel = require("../models/admin");
const dataModel = require("../models/data");
const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

exports.renderOwnerStations = async (req, res) => {
  try {
    const stations = await ownerModel.getOwnerStations(
      req.session.user.user_id,
    );
    console.log(stations);
    res.render("owner/stations/index", {
      title: "Trạm sạc của tôi",
      stations,
      activePage: "stations",
      layout: "layouts/owner-layout",
    });
  } catch (error) {
    console.error("error in renderOwnerStations", error);
  }
};

exports.renderOwnerPendingStations = async (req, res) => {
  try {
    const pendingStations = await ownerModel.getOwnerPendingStations(
      req.session.user.user_id,
    );
    const rejectedStations = await ownerModel.getOwnerRejectedStations(
      req.session.user.user_id,
    );
    res.render("owner/pending-stations/index", {
      title: "Trạm sạc chờ duyệt",
      pendingStations,
      rejectedStations,
      activePage: "pending_stations",
      layout: "layouts/owner-layout",
    });
  } catch (error) {
    console.error("error in renderOwnerPendingStations", error);
  }
};

exports.renderCreate = async (req, res) => {
  const provinces = await adminModel.getProvinces();
  const standards = await adminModel.getStandards();

  try {
    res.render("owner/pending-stations/create", {
      title: "Thêm trạm sạc",
      provinces,
      standards,
      activePage: "pending-stations",
      layout: "layouts/owner-layout",
    });
  } catch (error) {
    console.error("error in renderCreate", error);
  }
};

exports.createStation = async (req, res) => {
  try {
    const thumbnailUrl = req.body.img_url;
    const documentUrls = req.body.documentUrls || [];
    const stationData = {
      user_id: req.session.user.user_id,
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
    };

    const standardIds = req.body.standard_ids || []; // Xử lý trường hợp không có chuẩn sạc nào được chọn
    const portCounts = req.body.port_counts || []; // Lấy giá trị số lượng tương ứng

    const standardsList = standardIds.map((standard_id, index) => ({
      standard_id: standard_id,
      quantity: portCounts[index],
    }));

    await ownerModel.createStation(stationData, standardsList, documentUrls);

    handleResponseSuccess(
      req,
      res,
      "Thêm trạm sạc thành công",
      "/owner/pending-stations",
    );
  } catch (error) {
    handleResponseError(
      req,
      res,
      error,
      "Thêm trạm sạc thất bại",
      "/owner/pending-stations",
    );
  }
};

exports.getPendingDocuments = async (req, res) => {
  try {
    const id = req.params.station_id;
    const documents = await ownerModel.getPendingDocumentsByStationId(id);
    handleResponseSuccess(
      req,
      res,
      "Lấy tài liệu trạm sạc thành công",
      null,
      documents,
    );
  } catch (error) {
    handleResponseError(
      req,
      res,
      error,
      "Lấy tài liệu trạm sạc thất bại",
      null,
    );
  }
};

exports.getRejectedDocuments = async (req, res) => {
  try {
    const id = req.params.station_id;
    const documents = await ownerModel.getRejectedDocumentsByStationId(id);
    handleResponseSuccess(
      req,
      res,
      "Lấy tài liệu trạm sạc thành công",
      null,
      documents,
    );
  } catch (error) {
    handleResponseError(
      req,
      res,
      error,
      "Lấy tài liệu trạm sạc thất bại",
      null,
    );
  }
};

exports.updateStatus = async (req, res) => {
  try {
    const { station_id } = req.params;
    const { status } = req.body;
    const user_id = req.session.user.user_id;

    const updated = await ownerModel.updateStationStatus(
      station_id,
      status,
      user_id,
    );
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Trạm không tồn tại hoặc không có quyền",
      });
    }

    return res.json({
      success: true,
      message: "Cập nhật thành công",
      data: updated,
    });
  } catch (error) {
    console.error("error in updateStatus", error);
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ cập nhật trạng thái" });
  }
};

exports.updatePorts = async (req, res) => {
  try {
    const { station_id, standard_id, used_quantity } = req.body;
    const user_id = req.session.user.user_id;

    const updated = await ownerModel.updateStationPorts(
      station_id,
      standard_id,
      used_quantity,
      user_id,
    );

    return res.json({
      success: true,
      message: "Cập nhật số cổng sạc thành công",
      data: updated,
    });
  } catch (error) {
    console.error("error in updatePorts", error);
    return res
      .status(500)
      .json({ success: false, message: "Lỗi máy chủ cập nhật cổng sạc" });
  }
};

exports.renderEdit = async (req, res) => {
  try {
    const station_id = req.params.station_id;
    const user_id = req.session.user.user_id;

    const provinces = await adminModel.getProvinces();
    const standards = await adminModel.getStandards();

    // Lấy thông tin trạm sạc (kiểm tra quyền sở hữu)
    // Tạm thời dùng dataModel.getStationByID nếu nó thuộc về owner
    const station = await dataModel.getStationByID(station_id);

    if (!station || station.owner_id != user_id) {
      return res.status(403).send("Bạn không có quyền chỉnh sửa trạm sạc này hoặc trạm sạc chưa được duyệt.");
    }

    res.render("owner/stations/edit", {
      title: "Cập nhật thông tin trạm sạc",
      provinces,
      standards,
      station,
      activePage: "stations",
      layout: "layouts/owner-layout",
    });
  } catch (error) {
    console.error("error in renderEdit", error);
    res.status(500).send("Lỗi hệ thống");
  }
};

exports.editStation = async (req, res) => {
  try {
    const station_id = req.params.station_id;
    const user_id = req.session.user.user_id;

    const standardIds = req.body.standard_ids || [];
    const portCounts = req.body.port_counts || [];

    const standardsList = standardIds.map((standard_id, index) => ({
      standard_id: standard_id,
      quantity: portCounts[index],
    }));

    const stationData = {
      station_id: station_id,
      owner_id: user_id,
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
    };

    await ownerModel.editStation(stationData);

    return handleResponseSuccess(
      req,
      res,
      "Chỉnh sửa trạm sạc thành công",
      "/owner/my-stations",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Chỉnh sửa trạm sạc thất bại",
      "/owner/my-stations",
    );
  }
};

exports.deleteStation = async (req, res) => {
  try {
    const station_id = req.params.station_id;
    const user_id = req.session.user.user_id;

    await ownerModel.deleteStation(station_id, user_id);

    return handleResponseSuccess(
      req,
      res,
      "Xóa trạm sạc thành công",
      "/owner/my-stations",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa trạm sạc thất bại",
      "/owner/my-stations",
    );
  }
};

exports.getReviews = async (req, res) => {
  try {
    const { station_id } = req.params;
    const reviews = await dataModel.getReviewByStationId(station_id);
    return handleResponseSuccess(
      req,
      res,
      "Lấy danh sách đánh giá thành công",
      null,
      reviews,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy danh sách đánh giá thất bại",
    );
  }
};

exports.replyToReview = async (req, res) => {
  try {
    const { review_id } = req.params;
    const { reply } = req.body;
    const updatedReview = await ownerModel.updateReviewReply(review_id, reply);
    return handleResponseSuccess(
      req,
      res,
      "Phản hồi đánh giá thành công",
      null,
      updatedReview,
    );
  } catch (error) {
    return handleResponseError(req, res, error, "Phản hồi đánh giá thất bại");
  }
};
