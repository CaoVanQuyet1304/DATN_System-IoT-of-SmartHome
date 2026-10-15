const { sendAlertNotification } = require("../services/telegramService");
const { Device } = require("../models");

async function testTelegram(req, res) {
  try {
    // Lấy deviceId từ request body (nếu có)
    const { deviceId, sensorType = "temperature" } = req.body || {};

    let deviceInfo = null;

    // Nếu có deviceId, lấy thông tin thiết bị từ database
    if (deviceId) {
      deviceInfo = await Device.findByPk(deviceId);
    }

    // Nếu không có deviceId hoặc không tìm thấy, lấy thiết bị đầu tiên
    if (!deviceInfo) {
      deviceInfo = await Device.findOne();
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
      location: deviceInfo.location || "Chưa cập nhật",
      severity: "warning",
      alertType: sensorType,
      sensorType: sensorType,
      sensorValue: sensorValue,
      threshold: threshold,
      operator: ">=",
      message: `Cảnh báo TEST: ${sensorType} vượt ngưỡng (${sensorValue}/${threshold})`,
      triggeredAt: new Date().toLocaleString("vi-VN")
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
        message: "Không thể gửi tin nhắn test Telegram. Kiểm tra cấu hình TELEGRAM_BOT_TOKEN và TELEGRAM_CHAT_ID trong file .env"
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
