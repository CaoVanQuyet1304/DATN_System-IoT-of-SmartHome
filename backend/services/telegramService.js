const { Telegraf } = require("telegraf");
const env = require("../config/env");
const { formatAlertNotification } = require("./alertNotificationFormatter");

let bot;

function isTelegramConfigured() {
  return Boolean(env.telegram.botToken && env.telegram.chatId);
}

function getBot(botToken = env.telegram.botToken) {
  if (!botToken) return null;
  if (botToken !== env.telegram.botToken) return new Telegraf(botToken);
  if (!bot) bot = new Telegraf(botToken);
  return bot;
}

async function sendAlertNotification(alertPayload, destination = env.telegram) {
  const telegramBot = getBot(destination.botToken);
  if (!telegramBot || !destination.chatId) {
    return false;
  }

  try {
    const message = formatAlertNotification(alertPayload);

    if (env.telegram.alertImageUrl) {
      await telegramBot.telegram.sendPhoto(destination.chatId, env.telegram.alertImageUrl, {
        caption: message
      });
    } else {
      await telegramBot.telegram.sendMessage(destination.chatId, message);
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
