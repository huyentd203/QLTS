//app.js
require("dotenv").config();

const express = require("express");
const path = require("path");
const bodyParser = require("body-parser");
const methodOverride = require("method-override");
const session = require("express-session"); // Import express-session
const flash = require("connect-flash");
const expressLayouts = require("express-ejs-layouts");
const auth = require("./middlewares/authMiddleware");
const guestController = require("./controllers/guestController");

const app = express();
const PORT = process.env.PORT || 3000;

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(expressLayouts);
app.use(methodOverride("_method"));
app.use(express.static(path.join(__dirname, "public")));
const adminRoutes = require("./routes/adminRoutes");
const authRoutes = require("./routes/authRoutes");
const cloudinaryRoutes = require("./routes/cloudinaryRoutes");
const ownerRoutes = require("./routes/ownerRoutes");
const dataRoutes = require("./routes/dataRoutes");
const userRoutes = require("./routes/userRoutes");

app.use(
  session({
    secret: "mySecretKey123",
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false }, // Set to true nếu sử dụng HTTPS
  }),
);
app.use(flash());

app.use((req, res, next) => {
  // res.locals giúp biến có thể truy cập trực tiếp ở mọi file EJS
  res.locals.success_msg = req.flash("success_msg") || [];
  res.locals.error_msg = req.flash("error_msg") || [];
  res.locals.MAPBOX_ACCESS_TOKEN = process.env.MAPBOX_ACCESS_TOKEN;
  next();
});
app.set("layout", false);
app.get("/", guestController.renderIndex);
app.use("/admin", auth.authorize("admin"), adminRoutes);
app.use("/auth", authRoutes);
app.use("/data", dataRoutes);
app.use("/cloudinary", cloudinaryRoutes);
app.use("/user", auth.authorize("user"), userRoutes);
app.use("/owner", auth.authorize("owner"), ownerRoutes);
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
