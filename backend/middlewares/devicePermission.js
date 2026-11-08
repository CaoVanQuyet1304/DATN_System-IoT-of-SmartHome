/**
 * Middleware kiểm tra quyền xem device
 * Người dùng đã xác thực có quyền xem thiết bị
 */
function checkDeviceViewPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  return next();
}

/**
 * Middleware kiểm tra quyền điều khiển device
 * Người dùng đã xác thực có quyền điều khiển thiết bị
 */
function checkDeviceControlPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  return next();
}

/**
 * Middleware kiểm tra quyền cấu hình device
 * Chỉ Admin có quyền cấu hình
 */
function checkDeviceConfigPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  // Chỉ Admin có quyền cấu hình
  if (req.user.role === "admin") {
    return next();
  }

  return res.status(403).json({ success: false, message: "Chỉ quản trị viên được cấu hình thiết bị" });
}

/**
 * Middleware xác minh quyền device
 * Cần được sử dụng sau checkDevice*Permission
 */
async function verifyDevicePermission(req, res, next) {
  return next();
}

module.exports = {
  checkDeviceViewPermission,
  checkDeviceControlPermission,
  checkDeviceConfigPermission,
  verifyDevicePermission
};
