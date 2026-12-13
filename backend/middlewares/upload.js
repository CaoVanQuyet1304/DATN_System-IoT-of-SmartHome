const path = require("path");
const fs = require("fs");
const multer = require("multer");

// Thư mục gốc chứa toàn bộ ảnh tải lên (được serve tĩnh tại /uploads)
const UPLOAD_ROOT = path.join(__dirname, "..", "uploads");
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME = /^image\/(jpeg|jpg|png|gif|webp|bmp|svg\+xml)$/;

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Tạo middleware upload một file cho từng thư mục con (avatars, images)
function createSingleUploader(subdir) {
  const destination = path.join(UPLOAD_ROOT, subdir);
  ensureDir(destination);

  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      ensureDir(destination);
      cb(null, destination);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
      cb(null, uniqueName);
    }
  });

  const fileFilter = (req, file, cb) => {
    if (ALLOWED_MIME.test(file.mimetype)) {
      return cb(null, true);
    }
    const error = new Error("Chỉ chấp nhận tệp ảnh (jpg, jpeg, png, gif, webp, bmp, svg)");
    error.statusCode = 400;
    return cb(error);
  };

  return multer({ storage, fileFilter, limits: { fileSize: MAX_FILE_SIZE } }).single("file");
}

const uploadAvatar = createSingleUploader("avatars");
const uploadImage = createSingleUploader("images");

// Bắt lỗi phát sinh từ multer (dung lượng vượt mức, sai định dạng...)
function uploadErrorHandler(err, req, res, next) {
  if (!err) {
    return next();
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE"
      ? "Ảnh vượt quá dung lượng cho phép (tối đa 5MB)"
      : err.message;
    return res.status(400).json({ success: false, code: "UPLOAD_ERROR", message });
  }
  if (err.statusCode === 400 || (err.message && err.message.startsWith("Chỉ chấp nhận"))) {
    return res.status(400).json({ success: false, code: "UPLOAD_ERROR", message: err.message });
  }
  return next(err);
}

module.exports = {
  UPLOAD_ROOT,
  uploadAvatar,
  uploadImage,
  uploadErrorHandler
};
