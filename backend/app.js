const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const apiRoutes = require("./routes/api");
const { errorHandler, notFoundHandler } = require("./middlewares/errorHandler");

const app = express();

app.use(cors());
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan("dev"));
app.use(express.json());

app.use("/api", apiRoutes);

// Serve uploaded images (device images, avatars)
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Serve built SPA from dist folder
app.use(express.static(path.join(__dirname, "../frontend/dist")));

// Serve index.html for all other routes (SPA fallback) - exclude API
app.use((req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/dist/index.html"));
});

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
