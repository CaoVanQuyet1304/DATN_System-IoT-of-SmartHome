const { UserDevicePermission } = require("../models");

const DEVICE_ROOM_PREFIX = "device:";

function isAdmin(req) {
  return req.user?.role === "admin";
}

function checkDeviceViewPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  req.requiredDevicePermission = "view";
  return next();
}

function checkDeviceControlPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  req.requiredDevicePermission = "control";
  return next();
}

function checkDeviceConfigPermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }

  if (isAdmin(req)) {
    return next();
  }

  return res.status(403).json({ success: false, message: "Chỉ quản trị viên được cấu hình thiết bị" });
}

async function verifyDevicePermission(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }
  if (isAdmin(req)) {
    return next();
  }

  const deviceId = req.params.id
    || req.params.deviceId
    || req.query.deviceId
    || req.body?.deviceId;

  // Collection endpoints enforce their complete accessible-device scope in the controller.
  if (deviceId === undefined || deviceId === null || deviceId === "") {
    return next();
  }

  try {
    const permissions = await UserDevicePermission.findAll({
      where: { userId: req.user.id, deviceId },
      attributes: ["permission"]
    });
    const requiredPermission = req.requiredDevicePermission || "view";
    const permitted = permissions.some(({ permission }) => (
      requiredPermission === "control"
        ? permission === "control"
        : permission === "view" || permission === "control"
    ));

    if (!permitted) {
      return res.status(403).json({ success: false, message: "Bạn không có quyền truy cập thiết bị này" });
    }

    return next();
  } catch (error) {
    return next(error);
  }
}

async function loadDevicePermissionScope(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Chưa xác thực" });
  }
  if (isAdmin(req)) {
    req.accessibleDeviceIds = null;
    return next();
  }

  try {
    const permissions = await UserDevicePermission.findAll({
      where: { userId: req.user.id },
      attributes: ["deviceId"]
    });
    req.accessibleDeviceIds = [...new Set(permissions.map(({ deviceId }) => deviceId))];
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  checkDeviceViewPermission,
  checkDeviceControlPermission,
  checkDeviceConfigPermission,
  verifyDevicePermission,
  loadDevicePermissionScope,
  DEVICE_ROOM_PREFIX
};
