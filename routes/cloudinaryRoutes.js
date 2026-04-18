const express = require("express");
const router = express.Router();
const cloudinaryController = require("../controllers/cloudinaryController");

router.get("/cloudinary-sig", cloudinaryController.getCloudinarySignature);
module.exports = router;
