const dataModel = require("../models/data");
const {
  handleResponseSuccess,
  handleResponseError,
} = require("../helpers/responseHandler");

exports.renderIndex = async (req, res) => {
  try {
    const stations = await dataModel.getStations();
    res.render("guest/index", {
      stations,
      layout: "layouts/map-layout",
    });
  } catch (error) {
    console.error("error in renderIndex", error);
  }
};
