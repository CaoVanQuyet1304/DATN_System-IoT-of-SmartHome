const { Telegraf } = require("telegraf");
const env = require("../config/env");
const { formatAlertNotification } = require("./alertNotificationFormatter");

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
    const message = formatAlertNotification(alertPayload);

    if (env.telegram.alertImageUrl) {
      await telegramBot.telegram.sendPhoto(env.telegram.chatId, env.telegram.alertImageUrl, {
        caption: message
      });
    } else {
      await telegramBot.telegram.sendMessage(env.telegram.chatId, message);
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
