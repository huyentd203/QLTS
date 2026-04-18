const express = require("express");
const router = express.Router();
const adminController = require("../controllers/adminController");

router.get("/stations/index", adminController.renderStationsIndex);
router.get(
  "/pending-stations/index",
  adminController.renderPendingStationsIndex,
);
router.get("/stations/render-create", adminController.renderCreate);
router.get("/stations/render-edit/:station_id", adminController.renderEdit);
router.get("/communes/:provinceId", adminController.getCommunesByProvince);
router.get("/owners", adminController.getOwners);
router.post("/station", adminController.createStation);
router.delete("/station/:station_id", adminController.deleteStation);
router.put("/station/:station_id", adminController.editStation);
router.put("/reject-station/:station_id", adminController.rejectStation);

router.get(
  "/approved-documents/:station_id",
  adminController.getApprovedDocuments,
);
router.get(
  "/pending-documents/:station_id",
  adminController.getPendingDocuments,
);
router.put("/approval-station/:station_id", adminController.approvalStation);

// Chuẩn sạc
router.get("/standards", adminController.renderStandards);
router.post("/standards", adminController.addStandard);
router.delete("/standards/:standard_id", adminController.deleteStandard);

// Hãng xe
router.get("/brands", adminController.renderBrands);
router.post("/brands", adminController.addBrand);
router.delete("/brands/:brand_id", adminController.deleteBrand);

// Dòng xe
router.get("/vehicles", adminController.renderVehicles);
router.post("/vehicles", adminController.addVehicle);
router.delete("/vehicles/:vehicle_id", adminController.deleteVehicle);

// Người dùng
router.get("/users", adminController.renderUsersIndex);
router.put("/users/role/:user_id", adminController.updateUserRole);
router.delete("/users/:user_id", adminController.deleteUser);

module.exports = router;
