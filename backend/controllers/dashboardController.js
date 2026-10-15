const { Alert, Device, SensorData, sequelize, UserDevicePermission } = require("../models");
const { Op } = require("sequelize");
const asyncHandler = require("../utils/asyncHandler");

const getDashboardSummary = asyncHandler(async (req, res) => {
  // Admin xem tất cả thiết bị; Operator chỉ xem thiết bị được cấp quyền
  let allowedDeviceIds = null;
  if (req.user && req.user.role !== 'admin') {
    const permissions = await UserDevicePermission.findAll({
      where: { userId: req.user.id },
      attributes: ['deviceId']
    });
    allowedDeviceIds = permissions.map(p => p.deviceId);

    if (allowedDeviceIds.length === 0) {
      return res.json({
        success: true,
        data: {
          totalDevices: 0,
          onlineDevices: 0,
          offlineDevices: 0,
          idleDevices: 0,
          criticalAlerts: 0,
          warningAlerts: 0,
          infoAlerts: 0,
          avgUptime: 0,
          sensorStats: [],
          recentAlerts: []
        }
      });
    }
  }

  // Build where clause cho device
  const deviceWhere = allowedDeviceIds ? { id: { [Op.in]: allowedDeviceIds } } : {};
  const alertWhere = allowedDeviceIds ? { deviceId: { [Op.in]: allowedDeviceIds } } : {};

  const [devices, latestAlerts, sensorStats, alertCounts] = await Promise.all([
    Device.findAll({ where: deviceWhere, order: [["name", "ASC"]] }),
    Alert.findAll({
      where: alertWhere,
      include: [{ model: Device, as: "device" }],
      order: [["triggeredAt", "DESC"]],
      limit: 10
    }),
    SensorData.findAll({
      where: allowedDeviceIds ? { deviceId: { [Op.in]: allowedDeviceIds } } : {},
      attributes: [
        "dataType",
        [sequelize.fn("COUNT", sequelize.col("id")), "count"],
        [sequelize.fn("MAX", sequelize.col("received_at")), "latest"]
      ],
      group: ["dataType"],
      raw: true
    }),
    // Đếm chính xác từ DB
    Promise.all([
      Alert.count({ where: { ...alertWhere, severity: "critical", status: { [Op.ne]: "resolved" } } }),
      Alert.count({ where: { ...alertWhere, severity: "warning",  status: { [Op.ne]: "resolved" } } }),
      Alert.count({ where: { ...alertWhere, severity: "info",     status: { [Op.ne]: "resolved" } } })
    ])
  ]);

  const [criticalCount, warningCount, infoCount] = alertCounts;

  const now = new Date();
  const thirtyMinutesAgo = new Date(now - 30 * 60 * 1000);

  // Thiết bị "idle": đang online nhưng không gửi dữ liệu trong 30 phút
  const idleDevices = devices.filter(
    (d) => d.isOnline && d.lastSeenAt && new Date(d.lastSeenAt) < thirtyMinutesAgo
  ).length;

  // Uptime % = tỉ lệ thiết bị online trên tổng
  const onlineDevices = devices.filter((d) => d.isOnline);
  const avgUptime = devices.length > 0
    ? parseFloat(((onlineDevices.length / devices.length) * 100).toFixed(1))
    : 0;

  const summary = {
    totalDevices:  devices.length,
    onlineDevices: onlineDevices.length,
    offlineDevices: devices.filter((d) => !d.isOnline).length,
    idleDevices,
    criticalAlerts: criticalCount,
    warningAlerts:  warningCount,
    infoAlerts:     infoCount,
    avgUptime,
    sensorStats
  };

  res.json({
    success: true,
    data: {
      summary,
      devices,
      latestAlerts
    }
  });
});

module.exports = {
  getDashboardSummary
};
