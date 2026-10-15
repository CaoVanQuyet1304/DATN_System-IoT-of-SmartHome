const { UserDevicePermission } = require("../models");

/**
 * Middleware kiểm tra quyền xem device
 * Admin có tất cả quyền, Operator phải được cấp quyền cụ thể
 */
function checkDeviceViewPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  // Admin có tất cả quyền xem
  if (req.user.role === "admin") {
    return next();
  }

  // Operator phải được cấp quyền
  const deviceId = req.params.deviceId || req.params.id;
  if (!deviceId) {
    return res.status(400).json({ success: false, message: "Device ID không hợp lệ" });
  }

  req.requiredPermission = "view";
  next();
}

/**
 * Middleware kiểm tra quyền điều khiển device
 * Admin có quyền điều khiển tất cả, Operator phải được cấp quyền cụ thể
 */
function checkDeviceControlPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  // Admin có quyền điều khiển tất cả
  if (req.user.role === "admin") {
    return next();
  }

  // Operator phải được cấp quyền điều khiển
  req.requiredPermission = "control";
  next();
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
  if (!req.requiredPermission) {
    return next();
  }

  // Admin đã được xác thực ở checkDevice*Permission, cho phép pass qua
  if (req.user.role === "admin") {
    return next();
  }

  const deviceId = req.params.deviceId || req.params.id;
  if (!deviceId) {
    return res.status(400).json({ success: false, message: "Device ID không hợp lệ" });
  }

  try {
    // Operator must have an explicit permission for the device
    const permission = await UserDevicePermission.findOne({
      where: {
        userId: req.user.id,
        deviceId
      }
    });

    if (!permission) {
      return res.status(403).json({ success: false, message: "Không có quyền truy cập device này" });
    }

    // Check permission level
    const levels = { view: 1, control: 2 };
    if (levels[permission.permission] < levels[req.requiredPermission]) {
      return res.status(403).json({ success: false, message: `Chỉ có quyền ${permission.permission}, cần quyền ${req.requiredPermission}` });
    }

    next();
  } catch (error) {
    return res.status(500).json({ success: false, message: "Lỗi kiểm tra quyền" });
  }
}

module.exports = {
  checkDeviceViewPermission,
  checkDeviceControlPermission,
  checkDeviceConfigPermission,
  verifyDevicePermission
};
