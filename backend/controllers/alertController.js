const { Alert, Device, User, AuditLog, UserDevicePermission } = require("../models");
const { Op } = require("sequelize");
const asyncHandler = require("../utils/asyncHandler");
const { emitEvent } = require("../services/socketService");
const { ErrorTypes } = require("../utils/appError");

async function ensureAlertDeviceAccess(user, deviceId) {
  if (user.role === "admin") {
    return;
  }

  const permission = await UserDevicePermission.findOne({
    where: { userId: user.id, deviceId }
  });

  if (!permission) {
    throw ErrorTypes.Forbidden();
  }
}

const getAlerts = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit || 20);
  const status = req.query.status || null;
  const severity = req.query.severity || null;

  const where = {};
  if (status) where.status = status;
  if (severity) where.severity = severity;

  // Admin xem tất cả cảnh báo; Operator chỉ xem cảnh báo thiết bị được cấp quyền
  if (req.user && req.user.role !== 'admin') {
    const permissions = await UserDevicePermission.findAll({
      where: { userId: req.user.id },
      attributes: ['deviceId']
    });

    const allowedDeviceIds = permissions.map(p => p.deviceId);

    if (allowedDeviceIds.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'Bạn chưa được cấp quyền truy cập thiết bị nào'
      });
    }

    where.deviceId = {
      [Op.in]: allowedDeviceIds
    };
  }

  const alerts = await Alert.findAll({
    where,
    include: [
      {
        model: Device,
        as: "device"
      },
      {
        model: User,
        as: "acknowledgedByUser",
        attributes: ["id", "fullName", "email"]
      },
      {
        model: User,
        as: "resolvedByUser",
        attributes: ["id", "fullName", "email"]
      }
    ],
    order: [["triggeredAt", "DESC"]],
    limit
  });

  res.json({
    success: true,
    data: alerts
  });
});

const ackAlert = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { note } = req.body || {};

  const alert = await Alert.findByPk(id, {
    include: [{ model: Device, as: "device" }]
  });

  if (!alert) {
    throw ErrorTypes.NotFound("Cảnh báo");
  }

  if (alert.status === "resolved") {
    throw ErrorTypes.BadRequest("Không thể xác nhận cảnh báo đã được xử lý");
  }

  if (!req.user) {
    throw ErrorTypes.Unauthorized();
  }
  await ensureAlertDeviceAccess(req.user, alert.deviceId);

  await alert.update({
    status: "acknowledged",
    acknowledgedAt: new Date(),
    acknowledgedBy: req.user.id,
    acknowledgedNote: note || null
  });

  if (AuditLog) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "alert_acknowledged",
        resourceType: "alert",
        resourceId: String(id),
        details: { note, deviceId: alert.deviceId },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Alert acknowledged: ${id} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating alert_acknowledged log:", err.message);
    }
  }

  const updated = await Alert.findByPk(id, {
    include: [
      { model: Device, as: "device" },
      { model: User, as: "acknowledgedByUser", attributes: ["id", "fullName", "email"] },
      { model: User, as: "resolvedByUser", attributes: ["id", "fullName", "email"] }
    ]
  });

  const serialized = updated?.toJSON ? updated.toJSON() : updated;
  emitEvent("alert:update", serialized);
  
  res.json({ success: true, data: serialized });
});

const resolveAlert = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { note } = req.body || {};

  const alert = await Alert.findByPk(id, {
    include: [{ model: Device, as: "device" }]
  });

  if (!alert) {
    throw ErrorTypes.NotFound("Cảnh báo");
  }

  if (!req.user) {
    throw ErrorTypes.Unauthorized();
  }
  await ensureAlertDeviceAccess(req.user, alert.deviceId);

  if (alert.status === "resolved") {
    return res.json({ success: true, data: alert });
  }

  await alert.update({
    status: "resolved",
    resolvedAt: new Date(),
    resolvedBy: req.user.id,
    resolvedNote: note || null
  });

  if (AuditLog) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "alert_resolved",
        resourceType: "alert",
        resourceId: String(id),
        details: { note, deviceId: alert.deviceId },
        ipAddress: req.ip
      });
      console.log(`[AuditLog] Alert resolved: ${id} by user ${req.user.id}`);
    } catch (err) {
      console.error("[AuditLog] Error creating alert_resolved log:", err.message);
    }
  }

  const updated = await Alert.findByPk(id, {
    include: [
      { model: Device, as: "device" },
      { model: User, as: "acknowledgedByUser", attributes: ["id", "fullName", "email"] },
      { model: User, as: "resolvedByUser", attributes: ["id", "fullName", "email"] }
    ]
  });

  const serialized = updated?.toJSON ? updated.toJSON() : updated;
  emitEvent("alert:update", serialized);
  
  res.json({ success: true, data: serialized });
});

module.exports = {
  getAlerts,
  ackAlert,
  resolveAlert
};
