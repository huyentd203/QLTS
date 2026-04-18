const express = require("express");
const router = express.Router();
const userController = require("../controllers/userController");
const authController = require("../controllers/authController");
const multer = require("multer");
const upload = multer({ dest: "uploads/" });

router.get("/", userController.renderIndex);
router.get("/profile", userController.renderProfifle);
router.post("/add-vehicle", userController.addUserVehicle);
router.post("/delete-vehicle", userController.deleteUserVehicle);
router.post("/set-primary-vehicle", userController.setPrimaryVehicle);
router.post("/stations/post-review", userController.postReview);
router.post(
  "/update-avatar",
  upload.single("avatar"),
  userController.updateAvatar,
);
router.post("/stations/nearest", userController.findNearestStation);
router.post("/stations/toggle-save", userController.toggleSaveStation);
router.get("/stations/saved", userController.getSavedStations);
router.get("/stations/:stationId/save-status", userController.checkSaveStatus);
router.post("/change-password", authController.changePassword);

module.exports = router;
