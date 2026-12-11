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
    where: { userId: user.id, deviceId },
    attributes: ["permission"]
  });
  if (!permission) {
    throw ErrorTypes.Forbidden();
  }
}

async function getAlertDeviceScope(user) {
  if (user.role === "admin") {
    return null;
  }

  const permissions = await UserDevicePermission.findAll({
    where: { userId: user.id },
    attributes: ["deviceId"]
  });
  return [...new Set(permissions.map(({ deviceId }) => deviceId))];
}

function buildAlertWhere(deviceIds, filters = {}) {
  return {
    ...filters,
    ...(deviceIds === null ? {} : { deviceId: { [Op.in]: deviceIds } })
  };
}

function parseDateStart(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
    ? date
    : null;
}

const getAlerts = asyncHandler(async (req, res) => {
  const requestedPage = Number(req.query.page);
  const requestedLimit = Number(req.query.limit);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit = Number.isSafeInteger(requestedLimit) && requestedLimit > 0
    ? Math.min(requestedLimit, 100)
    : 20;
  const offset = (page - 1) * limit;

  const filters = {};
  for (const field of ["status", "severity", "alertType"]) {
    if (req.query[field] && req.query[field] !== "all") {
      filters[field] = req.query[field];
    }
  }

  if (req.query.deviceId && req.query.deviceId !== "all") {
    filters.deviceId = req.query.deviceId;
  }

  const dateFilters = {};
  if (req.query.dateFrom) {
    const dateFrom = parseDateStart(req.query.dateFrom);
    if (!dateFrom) {
      throw ErrorTypes.BadRequest("Ngày bắt đầu không hợp lệ");
    }
    dateFilters[Op.gte] = dateFrom;
  }
  if (req.query.dateTo) {
    const dateTo = parseDateStart(req.query.dateTo);
    if (!dateTo) {
      throw ErrorTypes.BadRequest("Ngày kết thúc không hợp lệ");
    }
    dateTo.setUTCDate(dateTo.getUTCDate() + 1);
    dateFilters[Op.lt] = dateTo;
  }
  if (dateFilters[Op.gte] || dateFilters[Op.lt]) {
    filters.triggeredAt = dateFilters;
  }

  const deviceIds = await getAlertDeviceScope(req.user);
  const where = buildAlertWhere(deviceIds, filters);
  const search = typeof req.query.search === "string"
    ? req.query.search.trim().slice(0, 100)
    : "";
  if (search) {
    const searchPattern = `%${search}%`;
    where[Op.or] = [
      { message: { [Op.like]: searchPattern } },
      { "$device.name$": { [Op.like]: searchPattern } },
      { "$device.deviceCode$": { [Op.like]: searchPattern } }
    ];
    if (/^\d+$/.test(search)) {
      where[Op.or].push({ id: Number(search) });
    }
  }

  if (filters.deviceId && deviceIds !== null) {
    const hasAccess = deviceIds.some((id) => String(id) === String(filters.deviceId));
    if (!hasAccess) {
      where.deviceId = { [Op.in]: [] };
    } else {
      where.deviceId = filters.deviceId;
    }
  }

  const allowedSortFields = new Set(["triggeredAt", "severity", "status"]);
  const sortField = allowedSortFields.has(req.query.sortField)
    ? req.query.sortField
    : "triggeredAt";
  const sortOrder = String(req.query.sortOrder).toLowerCase() === "asc" ? "ASC" : "DESC";

  const { count, rows: alerts } = await Alert.findAndCountAll({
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
    order: [[sortField, sortOrder]],
    limit,
    offset,
    distinct: true
  });

  res.json({
    success: true,
    data: alerts,
    pagination: {
      page,
      limit,
      total: count,
      totalPages: Math.ceil(count / limit)
    }
  });
});

const getAlertSummary = asyncHandler(async (req, res) => {
  const deviceIds = await getAlertDeviceScope(req.user);
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const weekStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const previousWeekStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

  const count = (filters) => Alert.count({
    where: buildAlertWhere(deviceIds, filters)
  });
  const activeFilters = { status: { [Op.ne]: "resolved" } };
  const todayFilters = {
    triggeredAt: { [Op.gte]: todayStart, [Op.lt]: tomorrowStart }
  };
  const currentWeekFilters = {
    triggeredAt: { [Op.gte]: weekStart }
  };
  const previousWeekFilters = {
    triggeredAt: { [Op.gte]: previousWeekStart, [Op.lt]: weekStart }
  };

  const [
    total,
    newCount,
    pending,
    criticalPending,
    resolvedToday,
    todayTotal,
    todayResolved,
    thisWeek,
    lastWeek
  ] = await Promise.all([
    count({}),
    count({ status: "new" }),
    count(activeFilters),
    count({ ...activeFilters, severity: "critical" }),
    count({
      status: "resolved",
      resolvedAt: { [Op.gte]: todayStart, [Op.lt]: tomorrowStart }
    }),
    count(todayFilters),
    count({ ...todayFilters, status: "resolved" }),
    count(currentWeekFilters),
    count(previousWeekFilters)
  ]);

  res.json({
    success: true,
    data: {
      total,
      new: newCount,
      pending,
      criticalPending,
      resolvedToday,
      todayTotal,
      todayResolved,
      thisWeek,
      lastWeek
    }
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

const getAlertById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const alert = await Alert.findByPk(id, {
    include: [
      { model: Device, as: "device" },
      { model: User, as: "acknowledgedByUser", attributes: ["id", "fullName", "email"] },
      { model: User, as: "resolvedByUser", attributes: ["id", "fullName", "email"] }
    ]
  });

  if (!alert) {
    throw ErrorTypes.NotFound("Cảnh báo");
  }

  await ensureAlertDeviceAccess(req.user, alert.deviceId);

  res.json({ success: true, data: alert });
});

const ackAllAlerts = asyncHandler(async (req, res) => {
  const { note } = req.body || {};

  if (!req.user) {
    throw ErrorTypes.Unauthorized();
  }

  const deviceIds = await getAlertDeviceScope(req.user);
  const where = buildAlertWhere(deviceIds, { status: "new" });

  const [affected] = await Alert.update(
    {
      status: "acknowledged",
      acknowledgedAt: new Date(),
      acknowledgedBy: req.user.id,
      acknowledgedNote: note || "Đánh dấu đã đọc hàng loạt"
    },
    { where }
  );

  if (AuditLog && affected > 0) {
    try {
      await AuditLog.create({
        userId: req.user.id,
        action: "alert_acknowledged_all",
        resourceType: "alert",
        resourceId: "all",
        details: { note, affected },
        ipAddress: req.ip
      });
    } catch (err) {
      console.error("[AuditLog] Error creating alert_acknowledged_all log:", err.message);
    }
  }

  res.json({ success: true, data: { affected } });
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
  getAlertSummary,
  getAlertById,
  ackAllAlerts,
  ackAlert,
  resolveAlert
};
