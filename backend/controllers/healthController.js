const asyncHandler = require("../utils/asyncHandler");
const { Device, Alert } = require("../models");
const { publishDeviceCommand, isMqttConnected } = require("../services/mqttService");

const getHealth = asyncHandler(async (req, res) => {
  res.json({
    success: true,
    message: "Máy chủ hoạt động bình thường",
    timestamp: new Date().toISOString(),
    data: { mqttConnected: isMqttConnected() }
  });
});

const emergencyStop = asyncHandler(async (req, res) => {
  // Get all devices with critical alerts
  const criticalAlerts = await Alert.findAll({
    where: {
      severity: 'critical',
      status: 'new'
    },
    attributes: ['deviceId']
  });

  const deviceIds = [...new Set(criticalAlerts.map(a => a.deviceId))];

  if (deviceIds.length === 0) {
    return res.json({
      success: true,
      message: "Không có thiết bị nào đang cảnh báo",
      data: { stoppedDevices: 0 }
    });
  }

  // Send stop command to all devices with critical alerts
  const devices = await Device.findAll({
    where: { id: deviceIds }
  });

  const stopPromises = devices.map(device => {
    return publishDeviceCommand(device, {
      action: 'emergency_stop',
      payload: {},
      timestamp: new Date().toISOString()
    });
  });

  await Promise.allSettled(stopPromises);

  // Mark all critical alerts as acknowledged
  await Alert.update(
    { status: 'acknowledged' },
    {
      where: {
        id: criticalAlerts.map(a => a.id)
      }
    }
  );

  res.json({
    success: true,
    message: `Đã gửi lệnh dừng khẩn cấp đến ${devices.length} thiết bị`,
    data: {
      stoppedDevices: devices.length,
      deviceIds: deviceIds
    }
  });
});

module.exports = {
  getHealth,
  emergencyStop
};
