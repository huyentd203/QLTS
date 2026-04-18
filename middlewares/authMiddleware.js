const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

const isAuth = (req, res, next) => {
  if (req.session.user) {
    return next();
  }
  return handleResponseError(
    req,
    res,
    null,
    "Bạn cần đăng nhập trước",
    "/auth/login",
    403,
  );
};

// Middleware kiểm tra Role cụ thể
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    // 1. Kiểm tra user đã đăng nhập chưa
    if (!req.session.user) {
      return handleResponseError(
        req,
        res,
        null,
        "Bạn cần đăng nhập trước",
        "/auth/login",
        403,
      );
    }

    // 2. Kiểm tra role có nằm trong danh sách được phép không
    if (allowedRoles.includes(req.session.user.role)) {
      return next(); // Quyền hợp lệ, cho đi tiếp
    }

    return handleResponseError(
      req,
      res,
      null,
      "Bạn không có quyền truy cập khu vực này",
      "/auth/login",
      403,
    );
  };
};

module.exports = { isAuth, authorize };
