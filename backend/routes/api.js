const express = require("express");
const Joi = require("joi");
const validate = require("../middlewares/validate");
const auth = require("../middlewares/auth");
const { 
  checkDeviceViewPermission, 
  checkDeviceControlPermission, 
  checkDeviceConfigPermission, 
  verifyDevicePermission,
  loadDevicePermissionScope
} = require("../middlewares/devicePermission");
const { 
  login, 
  register, 
  getProfile, 
  updateProfile, 
  changePassword, 
  logout 
} = require("../controllers/authController");
const { 
  getDevices, 
  getDeviceById, 
  createDevice, 
  updateDevice, 
  deleteDevice, 
  getDeviceHistory, 
  controlDevice,
  toggleDeviceActive,
  toggleDeviceConnection
} = require("../controllers/deviceController");
const { getAlerts, getAlertSummary, getAlertById, ackAllAlerts, ackAlert, resolveAlert } = require("../controllers/alertController");
const { getDashboardSummary } = require("../controllers/dashboardController");
const { getSensorData, getLatestSensorData, getDeviceSensorSummary, createSensorData } = require("../controllers/sensorDataController");
const { getRules, createRule, deleteRule, updateRule } = require("../controllers/ruleController");
const { getSchedules, createSchedule, deleteSchedule, updateSchedule } = require("../controllers/scheduleController");
const { getCommandTemplates } = require("../controllers/commandTemplateController");
const {
  getSettings,
  updateSettings,
  getSystemSettings,
  updateSystemSettings,
  getDeviceThresholds,
  updateDeviceThresholds,
  runStorageCleanup,
  getDeviceSettings,
  updateDeviceSettings
} = require("../controllers/settingController");
const { getHealth, emergencyStop } = require("../controllers/healthController");
const { testTelegram } = require("../controllers/telegramController");
const {
  getMyNotificationSettings,
  updateMyNotificationSettings
} = require("../controllers/notificationSettingsController");
const {
  createUser,
  resetUserPassword,
  deleteUser,
  getUsers,
  getUserDetail,
  updateUserStatus,
  updateUserRole,
  getMyDevicePermissions,
  grantDevicePermission,
  revokeDevicePermission,
  getAuditLogs,
  getAuditLogStats
} = require("../controllers/userController");
const { createDeviceSchema, updateDeviceSchema } = require("../validators/deviceSchemas");
const uploadController = require("../controllers/uploadController");
const { uploadAvatar, uploadImage, uploadErrorHandler } = require("../middlewares/upload");
const {
  getDeviceGroups,
  createDeviceGroup,
  updateDeviceGroup,
  deleteDeviceGroup,
  setDeviceGroupMembers,
  grantDeviceGroupPermission,
  revokeDeviceGroupPermission
} = require("../controllers/deviceGroupController");

const router = express.Router();

// Auth
router.post("/auth/login", login);
router.post("/auth/register", register);
router.get("/auth/profile", auth(), getProfile);
router.put("/auth/profile", auth(), updateProfile);
router.post("/auth/change-password", auth(), changePassword);
router.post("/auth/logout", auth(), logout);

// Public/Shared
router.get("/health", getHealth);
router.post("/test-telegram", auth(), testTelegram);

// Protected routes
router.use(auth());

router.post("/emergency-stop", auth("admin"), emergencyStop);

router.get("/dashboard/summary", loadDevicePermissionScope, getDashboardSummary);
router.get("/devices", loadDevicePermissionScope, getDevices);
router.post("/devices", auth("admin"), validate(createDeviceSchema), createDevice);
router.get("/devices/:id", checkDeviceViewPermission, verifyDevicePermission, getDeviceById);
router.put("/devices/:id", auth("admin"), validate(updateDeviceSchema), updateDevice);
router.delete("/devices/:id", auth("admin"), deleteDevice);
router.get("/devices/:id/history", checkDeviceViewPermission, verifyDevicePermission, getDeviceHistory);
router.get("/devices/:id/sensor-summary", checkDeviceViewPermission, verifyDevicePermission, getDeviceSensorSummary);
router.post("/devices/:id/control", checkDeviceControlPermission, verifyDevicePermission, controlDevice);
router.post("/devices/:id/toggle-active", auth("admin"), toggleDeviceActive);
router.post("/devices/:id/toggle-connection", auth("admin"), toggleDeviceConnection);
router.get("/devices/:id/settings", checkDeviceConfigPermission, verifyDevicePermission, getDeviceSettings);
router.put("/devices/:id/settings", auth("admin"), updateDeviceSettings);
router.get("/devices/:id/thresholds", checkDeviceConfigPermission, verifyDevicePermission, getDeviceThresholds);
router.put("/devices/:id/thresholds", auth("admin"), updateDeviceThresholds);

router.get("/device-groups", loadDevicePermissionScope, getDeviceGroups);
router.post("/device-groups", auth("admin"), createDeviceGroup);
router.put("/device-groups/:id", auth("admin"), updateDeviceGroup);
router.delete("/device-groups/:id", auth("admin"), deleteDeviceGroup);
router.put("/device-groups/:id/members", auth("admin"), setDeviceGroupMembers);
router.post("/permissions/grant-group", auth("admin"), grantDeviceGroupPermission);
router.post("/permissions/revoke-group", auth("admin"), revokeDeviceGroupPermission);

router.get("/alerts", getAlerts);
router.get("/alerts/summary", getAlertSummary);
router.put("/alerts/ack-all", ackAllAlerts);
router.put("/alerts/:id/ack", ackAlert);
router.put("/alerts/:id/resolve", resolveAlert);
router.get("/alerts/:id", getAlertById);
router.get("/sensor-data", loadDevicePermissionScope, checkDeviceViewPermission, verifyDevicePermission, getSensorData);
router.get("/sensor-data/:deviceId/latest", checkDeviceViewPermission, verifyDevicePermission, getLatestSensorData);
router.post("/sensor-data", auth("admin"), createSensorData);

// User Management (admin only)
router.get("/users", auth("admin"), getUsers);
router.post("/users", auth("admin"), createUser);
router.post("/users/:id/reset-password", auth("admin"), resetUserPassword);
router.delete("/users/:id", auth("admin"), deleteUser);
router.get("/users/:id", auth("admin"), getUserDetail);
router.put("/users/:id/status", auth("admin"), updateUserStatus);
router.put("/users/:id/role", auth("admin"), updateUserRole);
router.post("/permissions/grant", auth("admin"), grantDevicePermission);
router.post("/permissions/revoke", auth("admin"), revokeDevicePermission);
router.get("/audit-logs/stats", auth("admin"), getAuditLogStats);
router.get("/audit-logs", auth("admin"), getAuditLogs);

// Get current user's device permissions
router.get("/users/me/permissions", getMyDevicePermissions);
router.get("/users/me/notification-settings", getMyNotificationSettings);
router.put("/users/me/notification-settings", updateMyNotificationSettings);

// Upload ảnh (đại diện người dùng / hình ảnh thiết bị)
router.post("/uploads/avatar", uploadAvatar, uploadErrorHandler, uploadController.saveAvatar);
router.post("/uploads/image", auth("admin"), uploadImage, uploadErrorHandler, uploadController.saveImage);

// Mẫu lệnh điều khiển (thư viện dùng lại cho Rules/Schedules)
router.get("/command-templates", auth(), getCommandTemplates);

// Admin only
router.get("/rules", auth("admin"), getRules);
router.post("/rules", auth("admin"), createRule);
router.put("/rules/:id", auth("admin"), updateRule);
router.delete("/rules/:id", auth("admin"), deleteRule);

router.get("/schedules", auth("admin"), getSchedules);
router.post("/schedules", auth("admin"), createSchedule);
router.put("/schedules/:id", auth("admin"), updateSchedule);
router.delete("/schedules/:id", auth("admin"), deleteSchedule);

router.get("/settings", getSettings);
router.put("/settings", auth("admin"), updateSettings);
router.get("/settings/system", auth("admin"), getSystemSettings);
router.put("/settings/system", auth("admin"), updateSystemSettings);
router.post("/settings/cleanup", auth("admin"), runStorageCleanup);

module.exports = router;
