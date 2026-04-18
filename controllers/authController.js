//accountController.js

const authModel = require("../models/auth");
const emailService = require("../services/emailService");
const crypto = require("crypto");
const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

exports.register = async (req, res) => {
  const { first_name, last_name, email, password, role } = req.body;
  try {
    const exist = await authModel.checkExist(email);
    if (exist) {
      return handleResponseError(
        req,
        res,
        null,
        "Email đã được sử dụng!",
        "/auth/register",
      );
    }
    const user = await authModel.createUser(
      first_name,
      last_name,
      email,
      password,
      role,
    );
    const token = crypto.randomBytes(32).toString("hex");
    await authModel.updateVerifyToken(user.user_id, token);
    await emailService.sendVerifyEmail(email, token);
    return handleResponseSuccess(
      req,
      res,
      "Đăng ký thành công, hãy xác thực tài khoản!",
      "/auth/verify-page",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Đăng ký thất bại",
      "/auth/register",
    );
  }
};

exports.verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return handleResponseError(
        req,
        res,
        null,
        "Token không hợp lệ",
        "/auth/login",
      );
    }

    const verified = await authModel.verifyAccount(token);

    if (!verified) {
      return handleResponseError(
        req,
        res,
        null,
        "Link xác thực không hợp lệ hoặc hết hạn",
        "/auth/login",
      );
    }

    return handleResponseSuccess(
      req,
      res,
      "Xác thực tài khoản thành công, vui lòng đăng nhập",
      "/auth/verify-success",
    );
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Xác thực tài khoản thất bại",
      "/auth/login",
    );
  }
};

exports.forgotPassword = async (req, res) => {
  try {
    const email = req.body.email;
    const userId = await authModel.checkExist(email);

    if (!userId) {
      return handleResponseError(
        req,
        res,
        null,
        "Không tìm thấy email!",
        "/auth/forgot-password",
      );
    }
    const token = crypto.randomBytes(32).toString("hex");
    await authModel.updateVerifyToken(userId, token);
    await emailService.sendResetPasswordEmail(email, token);
    return handleResponseSuccess(
      req,
      res,
      null,
      "/auth/verify-forgot-password",
    );
  } catch (err) {
    return handleResponseError(req, res, error, null, "/auth/login");
  }
};

exports.verifyForgotPassword = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return handleResponseError(
        req,
        res,
        null,
        "Link xác thực không hợp lệ hoặc hết hạn",
        "/auth/login",
      );
    }

    const userId = await authModel.verifyAccount(token);

    if (!userId) {
      return handleResponseError(
        req,
        res,
        null,
        "Link xác thực không hợp lệ hoặc hết hạn",
        "/auth/login",
      );
    }

    const password = crypto.randomBytes(6).toString("hex");
    await authModel.updatePassword(userId, password);

    res.render("auth/verify-forgot-password-success", {
      title: "Xác thực thành công",
      password,
    });
  } catch (error) {
    handleResponseError(req, res, error, "Lỗi xác thực", "/auth/login");
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const exist = await authModel.checkExist(email);
    if (!exist) {
      return handleResponseError(
        req,
        res,
        null,
        "Tài khoản không đúng!",
        "/auth/login",
      );
    }
    const user = await authModel.getUserByEmail(email);
    if (user.password !== password) {
      return handleResponseError(
        req,
        res,
        null,
        "Tài khoản không đúng!",
        "/auth/login",
      );
    }
    req.session.user = user;

    const redirects = {
      user: "/user",
      owner: "/owner/my-stations",
      admin: "/admin/stations/index",
    };
    const targetUrl = redirects[user.role] || "/";
    return handleResponseSuccess(req, res, "Đăng nhập thành công", targetUrl);
  } catch (error) {
    return handleResponseError(
      req,
      res,
      error,
      "Đăng nhập thất bại",
      "/auth/login",
    );
  }
};

exports.logout = async (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      console.error("Không thể hủy session:", err);
      return res.status(500).send("Đăng xuất thất bại. Vui lòng thử lại.");
    }
    res.clearCookie("connect.sid");
    res.redirect("/auth/login");
  });
};

exports.renderLogin = async (req, res) => {
  try {
    res.render("auth/login", {
      title: "Đăng nhập",
      layout: "layouts/auth-layout", // Dùng layout dành riêng cho Auth
    });
  } catch (error) {
    console.error("error in renderLogin", error);
  }
};

exports.renderVerify = async (req, res) => {
  try {
    res.render("auth/verify", {
      title: "Xác thực tài khoản",
    });
  } catch (error) {
    console.error("error in renderVerify", error);
  }
};

exports.renderVerifySuccess = async (req, res) => {
  try {
    res.render("auth/verify-success", {
      title: "Xác thực tài khoản thành cống",
    });
  } catch (error) {
    console.error("error in renderVerifySuccess", error);
  }
};

exports.renderVerifyForgotPassword = async (req, res) => {
  try {
    res.render("auth/verify-forgot-password", {
      title: "Xác thực quên mật khẩu",
    });
  } catch (error) {
    console.error("error in renderVerifyForgotPassword", error);
  }
};

exports.renderRegister = async (req, res) => {
  try {
    res.render("auth/register", {
      title: "Đăng ký",
      layout: "layouts/auth-layout", // Dùng layout dành riêng cho Auth
    });
  } catch (error) {
    console.error("error in renderRegister", error);
  }
};

exports.renderForgotPassword = async (req, res) => {
  try {
    res.render("auth/forgot-password", {
      title: "Quên mật khẩu",
      layout: "layouts/auth-layout", // Dùng layout dành riêng cho Auth
    });
  } catch (error) {
    console.error("error in renderForgotPassword", error);
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body;
    const userId = req.session.user?.user_id;

    if (!userId) {
      return handleResponseError(req, res, null, "Bạn cần đăng nhập trước");
    }

    if (!oldPassword || !newPassword || !confirmPassword) {
      return handleResponseError(
        req,
        res,
        null,
        "Vui lòng nhập đầy đủ thông tin!",
      );
    }

    if (newPassword !== confirmPassword) {
      return handleResponseError(req, res, null, "Mật khẩu mới không khớp!");
    }

    const user = await authModel.getUserByEmail(req.session.user.email);
    if (user.password !== oldPassword) {
      return handleResponseError(
        req,
        res,
        null,
        "Mật khẩu cũ không chính xác!",
      );
    }

    await authModel.updatePassword(userId, newPassword);

    req.session.save((err) => {
      if (err) {
        console.error("Error saving session:", err);
      }
      return handleResponseSuccess(req, res, "Đổi mật khẩu thành công!");
    });
  } catch (error) {
    console.error("Error in changePassword:", error);
    return handleResponseError(
      req,
      res,
      error,
      "Đã có lỗi xảy ra khi đổi mật khẩu.",
    );
  }
};
