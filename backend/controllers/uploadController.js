const path = require("path");
const asyncHandler = require("../utils/asyncHandler");
const { UPLOAD_ROOT } = require("../middlewares/upload");

// Chuyển đường dẫn tệp tuyệt đối thành URL công khai (vd: /uploads/avatars/xxx.jpg)
function buildPublicUrl(filePath) {
  const relative = path.relative(UPLOAD_ROOT, filePath).split(path.sep).join("/");
  return `/uploads/${relative}`;
}

function createUploadHandler(successMessage) {
  return asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Chưa chọn tệp ảnh để tải lên"
      });
    }

    return res.json({
      success: true,
      message: successMessage,
      data: {
        url: buildPublicUrl(req.file.path),
        filename: req.file.filename,
        size: req.file.size,
        mimetype: req.file.mimetype
      }
    });
  });
}

module.exports = {
  saveAvatar: createUploadHandler("Tải ảnh đại diện thành công"),
  saveImage: createUploadHandler("Tải hình ảnh thành công")
};
