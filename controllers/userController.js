const userModel = require("../models/user");
const cloudinary = require("../config/cloudinary");
const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

exports.renderIndex = async (req, res) => {
  try {
    const stations = await userModel.getStations();
    res.render("user/index", {
      stations,
      layout: "layouts/map-layout",
      user: req.session.user,
    });
  } catch (error) {
    console.error("error in renderIndex", error);
  }
};

exports.renderProfifle = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const user = await userModel.getUserProfile(userId);
    const allVehicles = await userModel.getAllVehicles();

    const ownedVehicleIds = new Set(user.vehicles.map((v) => v.vehicle_id));
    const availableVehicles = allVehicles.filter(
      (v) => !ownedVehicleIds.has(v.vehicle_id),
    );
    res.render("user/profile", {
      user,
      allVehicles: availableVehicles,
    });
  } catch (error) {
    console.error("error in renderProfifle", error);
  }
};

exports.postReview = async (req, res) => {
  try {
    const reviewData = {
      userId: req.session.user.user_id,
      stationId: req.body.stationId,
      rate: req.body.rate,
      comment: req.body.comment,
    };
    await userModel.postReview(reviewData);
    return handleResponseSuccess(
      req,
      res,
      "Đánh giá thành công",
      null,
      null,
      201,
    );
  } catch (error) {
    return handleResponseError(req, res, error, "Đánh giá thất bại");
  }
};

exports.updateAvatar = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const filePath = req.file.path;
    const result = await cloudinary.uploader.upload(filePath, {
      folder: "avatars",
      public_id: `${userId}`,
      overwrite: true,
      invalidate: true,
      format: "jpg",
    });

    await userModel.updateAvatar(userId, result.secure_url);

    req.session.user.avt_url = result.secure_url;
    return handleResponseSuccess(
      req,
      res,
      null,
      "/user/profile",
      result.secure_url,
    );
  } catch (error) {
    return handleResponseError(req, res, error, "Upload avatar thất bại");
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const userId = req.session.user.user_id;

    const user = await dataModel.getUserProfile(userId);

    return handleResponseSuccess(
      req,
      res,
      "Lấy thông tin user thành công",
      null,
      user,
    );
  } catch (error) {
    return handleResponseError(req, res, error, "Lấy thông tin user thất bại");
  }
};

exports.addUserVehicle = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const vehicleId = req.body.vehicleId;
    await userModel.addUserVehicle(userId, vehicleId);
    return handleResponseSuccess(
      req,
      res,
      "Thêm xe sở hữu thành công",
      "/user/profile",
      null,
      201,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Thêm xe sở hữu thất bại",
      "/user/profile",
    );
  }
};

exports.deleteUserVehicle = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const vehicleId = req.body.vehicleId;
    await userModel.deleteUserVehicle(userId, vehicleId);
    return handleResponseSuccess(
      req,
      res,
      "Xóa xe sở hữu thành công",
      "/user/profile",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xóa xe sở hữu thất bại",
      "/user/profile",
    );
  }
};

exports.setPrimaryVehicle = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const vehicleId = req.body.vehicleId;
    await userModel.setPrimaryVehicle(userId, vehicleId);
    handleResponseSuccess(req, res, "Đặt xe chính thành công", "/user/profile");
  } catch (error) {
    handleResponseError(
      req,
      res,
      error,
      "Đặt xe chính thất bại",
      "/user/profile",
    );
  }
};

exports.findNearestStation = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const { lat, lng } = req.body;

    if (!lat || !lng) {
      return res
        .status(400)
        .json({ success: false, error: "Thiếu tọa độ hiện tại." });
    }

    const result = await userModel.findNearestCompatibleStation(
      userId,
      lat,
      lng,
    );
    res.json(result);
  } catch (err) {
    console.error("Error finding nearest station:", err);
    res
      .status(500)
      .json({ success: false, error: "Đã xảy ra lỗi trên server." });
  }
};

exports.toggleSaveStation = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const { stationId } = req.body;
    const result = await userModel.toggleSaveStation(userId, stationId);
    return handleResponseSuccess(
      req,
      res,
      result.saved ? "Đã lưu trạm sạc" : "Đã bỏ lưu trạm sạc",
      null,
      result,
    );
  } catch (error) {
    return handleResponseError(req, res, error, "Thao tác thất bại");
  }
};

exports.getSavedStations = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const stations = await userModel.getSavedStations(userId);
    return handleResponseSuccess(
      req,
      res,
      "Lấy danh sách trạm đã lưu thành công",
      null,
      stations,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy danh sách trạm đã lưu thất bại",
    );
  }
};

exports.checkSaveStatus = async (req, res) => {
  try {
    const userId = req.session.user.user_id;
    const { stationId } = req.params;
    const isSaved = await userModel.isStationSaved(userId, stationId);
    res.json({ success: true, isSaved });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};


