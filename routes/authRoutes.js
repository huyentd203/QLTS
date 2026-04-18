const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");

router.get("/login", authController.renderLogin);
router.get("/register", authController.renderRegister);
router.get("/forgot-password", authController.renderForgotPassword);
router.get("/logout", authController.logout);
router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/verify", authController.verifyEmail);
router.post("/forgot-password", authController.forgotPassword);
router.get("/reset-password", authController.verifyForgotPassword);
router.get("/verify-page", authController.renderVerify);
router.get("/verify-success", authController.renderVerifySuccess);
router.get(
  "/verify-forgot-password",
  authController.renderVerifyForgotPassword,
);

module.exports = router;
