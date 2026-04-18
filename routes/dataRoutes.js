const express = require("express");
const router = express.Router();
const dataController = require("../controllers/dataController");

router.get("/communes/:provinceId", dataController.getCommunesByProvince);
router.get("/stations", dataController.getAllStations);
router.get("/stations/:station_id", dataController.getStationById);
router.get(
  "/stations/reviews/:station_id",
  dataController.getReviewByStationId,
);

router.put("/stations/:station_id/click", dataController.incrementClick);
router.put("/stations/:station_id/navigate", dataController.incrementNavigate);
router.put("/stations/:station_id/arrive", dataController.incrementArrival);

module.exports = router;
