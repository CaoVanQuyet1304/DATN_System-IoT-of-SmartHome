const { sendAlertNotification } = require("../services/telegramService");
const { Device, NotificationSetting, UserDevicePermission } = require("../models");
const { Op } = require("sequelize");

async function testTelegram(req, res) {
  try {
    const { deviceId, sensorType = "temperature" } = req.body || {};
    const userSettings = await NotificationSetting.findOne({
      where: { userId: req.user.id }
    });
    if (!userSettings?.telegramEnabled || !userSettings.telegramToken || !userSettings.telegramChatId) {
      return res.status(400).json({
        success: false,
        message: "Hãy bật Telegram và nhập Bot Token cùng Chat ID trong cài đặt thông báo cá nhân"
      });
    }

    let deviceInfo = null;
    if (deviceId) {
      if (req.user.role !== "admin") {
        const permission = await UserDevicePermission.findOne({
          where: { userId: req.user.id, deviceId },
          attributes: ["id"]
        });
        if (!permission) {
          return res.status(403).json({
            success: false,
            message: "Bạn không có quyền xem thiết bị này"
          });
        }
      }
      deviceInfo = await Device.findByPk(deviceId);
    } else if (req.user.role === "admin") {
      deviceInfo = await Device.findOne();
    } else {
      const permissions = await UserDevicePermission.findAll({
        where: { userId: req.user.id },
        attributes: ["deviceId"]
      });
      const deviceIds = [...new Set(permissions.map(({ deviceId: id }) => id))];
      if (deviceIds.length) {
        deviceInfo = await Device.findOne({ where: { id: { [Op.in]: deviceIds } } });
      }
    }

    // Nếu vẫn không có thiết bị, báo lỗi
    if (!deviceInfo) {
      return res.status(400).json({
        success: false,
        message: "Không tìm thấy thiết bị nào trong hệ thống để test"
      });
    }

    // Tạo giá trị test dựa trên loại cảm biến
    const testValues = {
      temperature: 55,
      humidity: 85,
      pressure: 130,
      smoke: 45,
      gas: 150,
      light: 1200
    };

    const testThresholds = {
      temperature: 50,
      humidity: 80,
      pressure: 120,
      smoke: 30,
      gas: 100,
      light: 1000
    };

    const sensorValue = testValues[sensorType] || 55;
    const threshold = testThresholds[sensorType] || 50;

    const result = await sendAlertNotification({
      deviceId: deviceInfo.id,
      deviceCode: deviceInfo.deviceCode,
      deviceName: deviceInfo.name,
      device: deviceInfo,
      location: deviceInfo.location || "Chưa cập nhật",
      severity: "warning",
      alertType: sensorType,
      sensorType: sensorType,
      sensorValue: sensorValue,
      threshold: threshold,
      operator: ">=",
      message: "Kiểm tra khả năng gửi thông báo Telegram.",
      triggeredAt: new Date(),
      isTest: true
    }, {
      botToken: userSettings.telegramToken,
      chatId: userSettings.telegramChatId
    });

    if (result) {
      res.json({
        success: true,
        message: `Đã gửi tin nhắn test Telegram thành công cho thiết bị "${deviceInfo.name}" (${sensorType}=${sensorValue})`,
        device: {
          id: deviceInfo.id,
          name: deviceInfo.name,
          deviceCode: deviceInfo.deviceCode
        }
      });
    } else {
      res.json({
        success: false,
        message: "Không thể gửi tin nhắn test. Kiểm tra Bot Token và Chat ID trong cài đặt tài khoản"
      });
    }
  } catch (error) {
    console.error("Test Telegram error:", error);
    res.status(500).json({
      success: false,
      message: error.message
    });
  }
}

module.exports = {
  testTelegram
};
