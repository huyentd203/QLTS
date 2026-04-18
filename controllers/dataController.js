const dataModel = require("../models/data");
const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

exports.getCommunesByProvince = async (req, res) => {
  try {
    const provinceId = req.params.provinceId;
    const communes = await dataModel.getCommunesByProvince(provinceId);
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

exports.getAllStations = async (req, res) => {
  try {
    const stations = await dataModel.getAllStations();
    return handleResponseSuccess(
      req,
      res,
      "Lấy dữ liệu trạm sạc thành công",
      null,
      stations,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy dữ liệu trạm sạc thất bại",
    );
  }
};

exports.getStationById = async (req, res) => {
  try {
    const stationId = req.params.station_id;
    const station = await dataModel.getStationByID(stationId);
    return handleResponseSuccess(
      req,
      res,
      "Lấy dữ liệu trạm sạc thành công",
      null,
      station,
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Lấy dữ liệu trạm sạc thất bại",
    );
  }
};

exports.getReviewByStationId = async (req, res) => {
  try {
    const stationId = req.params.station_id;
    const reviewList = await dataModel.getReviewByStationId(stationId);
    return handleResponseSuccess(
      req,
      res,
      "Lấy đánh giá thành công",
      null,
      reviewList,
    );
  } catch (error) {
    return handleResponseError(req, res, error, "Lấy đánh giá thất bại");
  }
};

exports.incrementClick = async (req, res) => {
  try {
    const { station_id } = req.params;
    const updated = await dataModel.incrementClickCount(station_id);
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false });
  }
};

exports.incrementNavigate = async (req, res) => {
  try {
    const { station_id } = req.params;
    const updated = await dataModel.incrementNavigateCount(station_id);
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false });
  }
};

exports.incrementArrival = async (req, res) => {
  try {
    const { station_id } = req.params;
    const updated = await dataModel.incrementArrivalCount(station_id);
    return res.json({ success: true, data: updated });
  } catch (error) {
    return res.status(500).json({ success: false });
  }
};
