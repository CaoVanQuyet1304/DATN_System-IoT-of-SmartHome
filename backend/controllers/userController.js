const { User, UserDevicePermission, Device, AuditLog, Alert } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { Op } = require("sequelize");
const { ErrorTypes } = require("../utils/appError");
const { refreshUserAccess } = require("../services/socketService");
const { randomBytes } = require("crypto");

async function refreshConnectedUser(userId) {
  try {
    await refreshUserAccess(userId);
  } catch (error) {
    console.error(`[Socket] Failed to refresh access for user ${userId}:`, error.message);
  }
}

/**
 * Tạo người dùng mới (admin only)
 * POST /api/users
 */
const createUser = asyncHandler(async (req, res) => {
  const { email, password, fullName } = req.body;
  const role = req.body.role || "user";

  if (!email || !password || !fullName) {
    return res.status(400).json({ success: false, message: "Thiếu thông tin bắt buộc" });
  }
  if (password.length < 6) {
    return res.status(400).json({ success: false, message: "Mật khẩu phải ít nhất 6 ký tự" });
  }
  if (!["admin", "user"].includes(role)) {
    return res.status(400).json({ success: false, message: "Role không hợp lệ. Chỉ chấp nhận: admin, user" });
  }
  const existing = await User.findOne({ where: { email } });
  if (existing) {
    return res.status(409).json({ success: false, message: "Email đã tồn tại" });
  }

  const user = await User.create({
    email,
    password,
    fullName,
    role,
    isActive: true
  });

  res.status(201).json({
    success: true,
    message: "Tạo người dùng thành công",
    data: { id: user.id, email: user.email, fullName: user.fullName, role: user.role }
  });
});

/**
 * Cấp lại mật khẩu tạm thời cho người dùng (admin only)
 * POST /api/users/:id/reset-password
 */
const resetUserPassword = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = await User.findByPk(id);
  if (!user) throw ErrorTypes.NotFound("Người dùng");

  const temporaryPassword = randomBytes(18).toString("hex");
  await user.update({ password: temporaryPassword });

  try {
    await AuditLog.create({
      userId: req.user.id,
      action: "user_password_reset",
      resourceType: "user",
      resourceId: String(id),
      details: { targetUserId: Number(id), email: user.email },
      ipAddress: req.ip
    });
  } catch (error) {
    console.error("[AuditLog] Error creating user_password_reset log:", error.message);
  }

  res.json({
    success: true,
    message: "Đã cấp lại mật khẩu tạm thời",
    data: { temporaryPassword }
  });
});

/**
 * Xóa người dùng (admin only)
 * DELETE /api/users/:id
 */
const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Không cho xóa chính mình
  if (parseInt(id) === req.user.id) {
    return res.status(400).json({ success: false, message: "Không thể xóa tài khoản đang đăng nhập" });
  }

  const user = await User.findByPk(id);
  if (!user) throw ErrorTypes.NotFound("Người dùng");

  // Xóa vĩnh viễn khỏi database.
  // Ràng buộc DB: audit_logs.user_id -> SET NULL (giữ lại nhật ký),
  // user_device_permissions & notification_settings -> CASCADE (xóa kèm theo).
  const deleted = { email: user.email, fullName: user.fullName, role: user.role };
  await user.destroy();

  // Ngắt kết nối realtime của người dùng vừa xóa (nếu đang online)
  await refreshConnectedUser(Number(id));

  // Audit log
  try {
    await AuditLog.create({
      userId: req.user.id,
      action: "user_deleted",
      resourceType: "user",
      resourceId: String(id),
      details: deleted,
      ipAddress: req.ip
    });
  } catch (err) {
    console.error("[AuditLog] Error creating user_deleted log:", err.message);
  }

  res.json({ success: true, message: "Đã xóa người dùng" });
});

/**
 * Get all users (admin only)
 */
const getUsers = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const limit = Number(req.query.limit || 20);
  const page = Number(req.query.page || 1);
  const offset = (page - 1) * limit;

  const { count, rows } = await User.findAndCountAll({
    attributes: { exclude: ["password"] },
    limit,
    offset,
    order: [["createdAt", "DESC"]]
  });

  res.json({
    success: true,
    data: rows,
    pagination: { page, limit, total: count }
  });
});

/**
 * Get user detail with permissions
 */
const getUserDetail = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const { id } = req.params;

  const user = await User.findByPk(id, {
    attributes: { exclude: ["password"] },
    include: [
      {
        model: UserDevicePermission,
        as: "devicePermissions",
        include: [{ model: Device, as: "device" }]
      }
    ]
  });

  if (!user) {
    throw ErrorTypes.NotFound("Người dùng");
  }

  res.json({ success: true, data: user });
});

const getMyDevicePermissions = asyncHandler(async (req, res) => {
  const permissions = await UserDevicePermission.findAll({
    where: { userId: req.user.id },
    attributes: ["deviceId", "permission"],
    order: [["deviceId", "ASC"]]
  });

  res.json({ success: true, data: permissions });
});

/**
 * Activate/Deactivate user
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const { id } = req.params;
  const { isActive } = req.body;

  const user = await User.findByPk(id);
  if (!user) {
    throw ErrorTypes.NotFound("Người dùng");
  }

  await user.update({ isActive });
  await refreshConnectedUser(user.id);

  // Audit log
  try {
    await AuditLog.create({
      userId: req.user.id,
      action: isActive ? "user_activated" : "user_deactivated",
      resourceType: "user",
      resourceId: String(id),
      details: { targetUserId: id },
      ipAddress: req.ip
    });
    console.log(`[AuditLog] User ${isActive ? 'activated' : 'deactivated'}: ${id} by user ${req.user.id}`);
  } catch (err) {
    console.error("[AuditLog] Error creating user_status log:", err.message);
  }

  res.json({ 
    success: true, 
    data: { ...user.toJSON(), password: undefined } 
  });
});

/**
 * Update user role
 */
const updateUserRole = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const { id } = req.params;
  const { role } = req.body;

  if (!["admin", "user"].includes(role)) {
    throw ErrorTypes.BadRequest("Role không hợp lệ. Chỉ chấp nhận: admin, user");
  }

  const user = await User.findByPk(id);
  if (!user) {
    throw ErrorTypes.NotFound("Người dùng");
  }

  await user.update({ role });
  await refreshConnectedUser(user.id);

  // Audit log
  try {
    await AuditLog.create({
      userId: req.user.id,
      action: "user_role_changed",
      resourceType: "user",
      resourceId: String(id),
      details: { newRole: role },
      ipAddress: req.ip
    });
  } catch (err) {
    console.error("[AuditLog] Error creating user_role log:", err.message);
  }

  res.json({
    success: true,
    data: { ...user.toJSON(), password: undefined }
  });
});

/**
 * Grant device permission to user
 */
const grantDevicePermission = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const { userId, deviceId, permission } = req.body;

  if (!["view", "control"].includes(permission)) {
    throw ErrorTypes.BadRequest("Permission không hợp lệ");
  }

  const user = await User.findByPk(userId);
  if (!user) {
    throw ErrorTypes.NotFound("Người dùng");
  }

  const device = await Device.findByPk(deviceId);
  if (!device) {
    throw ErrorTypes.NotFound("Thiết bị");
  }

  // Remove existing permissions and add new one
  await UserDevicePermission.destroy({
    where: { userId, deviceId }
  });

  const perm = await UserDevicePermission.create({
    userId,
    deviceId,
    permission,
    grantedBy: req.user.id
  });
  await refreshConnectedUser(userId);

  // Audit log
  try {
    await AuditLog.create({
      userId: req.user.id,
      action: "permission_granted",
      resourceType: "device",
      resourceId: String(deviceId),
      details: { targetUserId: userId, permission },
      ipAddress: req.ip
    });
    console.log(`[AuditLog] Permission granted: ${permission} for device ${deviceId} to user ${userId} by ${req.user.id}`);
  } catch (err) {
    console.error("[AuditLog] Error creating permission_granted log:", err.message);
  }

  res.json({ success: true, data: perm });
});

/**
 * Revoke device permission from user
 */
const revokeDevicePermission = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const { userId, deviceId } = req.body;

  const deleted = await UserDevicePermission.destroy({
    where: { userId, deviceId }
  });

  if (deleted === 0) {
    throw ErrorTypes.NotFound("Permission");
  }
  await refreshConnectedUser(userId);

  // Audit log
  try {
    await AuditLog.create({
      userId: req.user.id,
      action: "permission_revoked",
      resourceType: "device",
      resourceId: String(deviceId),
      details: { targetUserId: userId },
      ipAddress: req.ip
    });
    console.log(`[AuditLog] Permission revoked for device ${deviceId} from user ${userId} by ${req.user.id}`);
  } catch (err) {
    console.error("[AuditLog] Error creating permission_revoked log:", err.message);
  }

  res.json({ success: true, message: "Quyền đã được hủy" });
});

/**
 * Get audit logs
 */
const getAuditLogs = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const requestedPage = Number(req.query.page || 1);
  const requestedLimit = Number(req.query.limit || 50);
  if (!Number.isSafeInteger(requestedPage) || requestedPage < 1) {
    throw ErrorTypes.BadRequest("Số trang không hợp lệ");
  }
  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
    throw ErrorTypes.BadRequest("Số bản ghi mỗi trang không hợp lệ");
  }

  const limit = Math.min(requestedLimit, 100);

  const where = {};
  if (typeof req.query.action === "string" && req.query.action.trim()) {
    where.action = req.query.action.trim();
  }
  if (req.query.userId !== undefined && req.query.userId !== "") {
    const userId = Number(req.query.userId);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw ErrorTypes.BadRequest("Người dùng không hợp lệ");
    }
    where.userId = userId;
  }

  const createdAt = {};
  for (const [queryKey, operator, roundEndOfMinute] of [
    ["dateFrom", Op.gte, false],
    ["dateTo", Op.lte, true]
  ]) {
    const value = req.query[queryKey];
    if (value === undefined || value === "") continue;
    if (typeof value !== "string") {
      throw ErrorTypes.BadRequest("Khoảng thời gian không hợp lệ");
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw ErrorTypes.BadRequest("Khoảng thời gian không hợp lệ");
    }
    if (roundEndOfMinute && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
      date.setSeconds(59, 999);
    }
    createdAt[operator] = date;
  }
  if (createdAt[Op.gte] && createdAt[Op.lte] && createdAt[Op.gte] > createdAt[Op.lte]) {
    throw ErrorTypes.BadRequest("Ngày bắt đầu phải trước ngày kết thúc");
  }
  if (createdAt[Op.gte] || createdAt[Op.lte]) {
    where.createdAt = createdAt;
  }

  const count = await AuditLog.count({ where });
  const totalPages = Math.ceil(count / limit);
  const page = totalPages === 0 ? 1 : Math.min(requestedPage, totalPages);
  const offset = (page - 1) * limit;

  const rows = await AuditLog.findAll({
    where,
    include: [{ model: User, as: "user", attributes: { exclude: ["password"] } }],
    limit,
    offset,
    order: [["createdAt", "DESC"], ["id", "DESC"]]
  });

  res.json({
    success: true,
    data: rows,
    pagination: { page, limit, total: count, totalPages }
  });
});

// Các hành động được coi là sự kiện bảo mật trong nhật ký kiểm tra
const SECURITY_ACTIONS = [
  "login",
  "logout",
  "password_changed",
  "permission_granted",
  "permission_revoked",
  "user_role_changed",
  "user_deactivated"
];
// Hành động xác thực (không tính là hành động tác động hệ thống)
const AUTH_ACTIONS = ["login", "logout"];

function percentChange(current, previous) {
  if (previous === 0) {
    return current === 0 ? 0 : 100;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

/**
 * Thống kê nhật ký kiểm tra (admin only)
 * GET /api/audit-logs/stats
 * Đếm trực tiếp trên toàn bộ DB (không phụ thuộc trang hiện tại),
 * so sánh hôm nay với hôm qua; "Cảnh báo hôm nay" lấy từ bảng alerts.
 */
const getAuditLogStats = asyncHandler(async (req, res) => {
  if (req.user.role !== "admin") {
    throw ErrorTypes.Forbidden();
  }

  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(yesterdayStart.getDate() - 1);

  const countAudits = (from, to, extraWhere = {}) =>
    AuditLog.count({
      where: { ...extraWhere, createdAt: { [Op.gte]: from, [Op.lt]: to } }
    });

  const [
    totalEvents,
    todayCount,
    yesterdayCount,
    securityToday,
    securityYesterday,
    userActionsToday,
    userActionsYesterday,
    alertsToday,
    alertsCritical,
    alertsWarning
  ] = await Promise.all([
    AuditLog.count(),
    countAudits(todayStart, tomorrowStart),
    countAudits(yesterdayStart, todayStart),
    countAudits(todayStart, tomorrowStart, { action: { [Op.in]: SECURITY_ACTIONS } }),
    countAudits(yesterdayStart, todayStart, { action: { [Op.in]: SECURITY_ACTIONS } }),
    countAudits(todayStart, tomorrowStart, { action: { [Op.notIn]: AUTH_ACTIONS } }),
    countAudits(yesterdayStart, todayStart, { action: { [Op.notIn]: AUTH_ACTIONS } }),
    Alert.count({ where: { triggeredAt: { [Op.gte]: todayStart, [Op.lt]: tomorrowStart } } }),
    Alert.count({
      where: { triggeredAt: { [Op.gte]: todayStart, [Op.lt]: tomorrowStart }, severity: "critical" }
    }),
    Alert.count({
      where: { triggeredAt: { [Op.gte]: todayStart, [Op.lt]: tomorrowStart }, severity: "warning" }
    })
  ]);

  res.json({
    success: true,
    data: {
      totalEvents,
      eventsChange: percentChange(todayCount, yesterdayCount),
      securityEvents: securityToday,
      securityChange: percentChange(securityToday, securityYesterday),
      userActions: userActionsToday,
      userActionsChange: percentChange(userActionsToday, userActionsYesterday),
      alertsToday,
      alertsCritical,
      alertsWarning
    }
  });
});

module.exports = {
  createUser,
  resetUserPassword,
  deleteUser,
  getUsers,
  getUserDetail,
  getMyDevicePermissions,
  updateUserStatus,
  updateUserRole,
  grantDevicePermission,
  revokeDevicePermission,
  getAuditLogs,
  getAuditLogStats
};
