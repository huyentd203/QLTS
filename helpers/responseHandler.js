const handleResponseSuccess = (
  req,
  res,
  message,
  redirectUrl,
  data = null,
  statusCode = 200,
) => {
  if (req.xhr || req.headers.accept?.includes("json")) {
    const response = { success: true };
    if (message) response.message = message;
    if (data) response.data = data;
    return res.status(statusCode).json(response);
  }

  if (message) req.flash("success_msg", message);
  return redirectUrl
    ? res.redirect(redirectUrl)
    : res.status(statusCode).send(message);
};

const handleResponseError = (
  req,
  res,
  error,
  message,
  redirectUrl,
  statusCode = 500,
) => {
  // 1. Tự động xác định statusCode dựa trên loại lỗi nếu không được truyền vào
  let finalStatusCode = statusCode;

  if (error) {
    // Lỗi từ PostgreSQL (ví dụ: lỗi ràng buộc dữ liệu)
    if (error.code === "23505") finalStatusCode = 409; // Conflict (Trùng dữ liệu)
    if (error.code === "23503") finalStatusCode = 400; // Foreign key violation

    // Lỗi xác thực JWT
    if (error.name === "JsonWebTokenError") finalStatusCode = 401;
    if (error.name === "TokenExpiredError") finalStatusCode = 401;

    // Nếu error object đã có sẵn status (ví dụ từ custom error)
    if (error.status) finalStatusCode = error.status;
  }

  // 2. Log lỗi chi tiết ra console để dev kiểm tra
  console.error(
    `[Error Log] Message: ${message} | Code: ${error?.code || "N/A"}`,
  );
  if (error) console.error(error);

  // 3. Phản hồi JSON
  if (req.xhr || req.headers.accept?.includes("json")) {
    return res.status(finalStatusCode).json({
      success: false,
      message: message || "Đã xảy ra lỗi hệ thống",
      error: error?.message || null,
    });
  }

  // 4. Phản hồi Redirect (cho Server Side Rendering)
  if (message) req.flash("error_msg", message);
  return redirectUrl
    ? res.redirect(redirectUrl)
    : res.status(finalStatusCode).send(message);
};

module.exports = { handleResponseSuccess, handleResponseError };
