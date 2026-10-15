const { Telegraf } = require("telegraf");
const env = require("../config/env");

let bot;

function isTelegramConfigured() {
  return Boolean(env.telegram.botToken && env.telegram.chatId);
}

function getBot() {
  if (!isTelegramConfigured()) {
    return null;
  }

  if (!bot) {
    bot = new Telegraf(env.telegram.botToken);
  }

  return bot;
}

async function sendAlertNotification(alertPayload) {
  const telegramBot = getBot();

  if (!telegramBot) {
    return false;
  }

  try {
    const measurementLabel = alertPayload.sensorType || alertPayload.alertType || "sensor";
    const measurementValue =
      alertPayload.sensorValue !== undefined ? alertPayload.sensorValue : alertPayload.temperature;
    const caption = [
      "🚨 CẢNH BÁO THIẾT BỊ",
      `📟 Thiết bị: ${alertPayload.deviceName}`,
      `📍 Vị trí: ${alertPayload.location || "Chưa cập nhật"}`,
      `⚠️ Mức độ: ${alertPayload.severity.toUpperCase()}`,
      `📈 ${measurementLabel}: ${measurementValue}`,
      `🎯 Điều kiện: ${alertPayload.operator || ">="} ${alertPayload.threshold ?? "N/A"}`,
      `📝 ${alertPayload.message || "Không có mô tả"}`,
      `⏰ Thời gian: ${alertPayload.triggeredAt}`
    ].join("\n");

    if (env.telegram.alertImageUrl) {
      await telegramBot.telegram.sendPhoto(env.telegram.chatId, env.telegram.alertImageUrl, {
        caption
      });
    } else {
      await telegramBot.telegram.sendMessage(env.telegram.chatId, caption);
    }

    console.log("[Telegram] Đã gửi thông báo cảnh báo");
    return true;
  } catch (error) {
    console.error("[Telegram] Lỗi gửi thông báo:", error.message);
    return false;
  }
}

module.exports = {
  isTelegramConfigured,
  sendAlertNotification
};
