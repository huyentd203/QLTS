const express = require("express");
const router = express.Router();
const ownerController = require("../controllers/ownerController");

router.get("/my-stations", ownerController.renderOwnerStations);
router.get("/pending-stations", ownerController.renderOwnerPendingStations);
router.post("/station", ownerController.createStation);
router.get("/stations/render-create", ownerController.renderCreate);

router.get(
  "/rejected-documents/:station_id",
  ownerController.getRejectedDocuments,
);
router.get(
  "/pending-documents/:station_id",
  ownerController.getPendingDocuments,
);
router.put("/update-status/:station_id", ownerController.updateStatus);
router.post("/update-ports", ownerController.updatePorts);

// Quản lý trạm sạc
router.get("/stations/edit/:station_id", ownerController.renderEdit);
router.put("/station/:station_id", ownerController.editStation); // Dùng cho PUT (method-override)
router.delete("/station/:station_id", ownerController.deleteStation);

// Đánh giá và Phản hồi
router.get("/reviews/:station_id", ownerController.getReviews);
router.post("/reviews/reply/:review_id", ownerController.replyToReview);

module.exports = router;
