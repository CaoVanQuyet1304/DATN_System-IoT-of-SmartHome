const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

module.exports = {
  app: {
    port: process.env.PORT || 4001,
    name: process.env.APP_NAME || "IoT Monitoring System",
    jwtSecret: process.env.JWT_SECRET || "iot-monitoring-secret-key-2026"
  },
  db: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    name: process.env.DB_NAME || "system_monitoring",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "123456"
  },
  mqtt: {
    brokerUrl: process.env.MQTT_BROKER_URL || "mqtt://localhost:1883",
    username: process.env.MQTT_USERNAME || "",
    password: process.env.MQTT_PASSWORD || "",
    clientId: process.env.MQTT_CLIENT_ID || "server-iot-monitor",
    topicRoot: process.env.MQTT_TOPIC_ROOT || "iot-monitor"
  },
  telegram: {
    botToken: process.env.TELEGRAM_BOT_TOKEN || "",
    chatId: process.env.TELEGRAM_CHAT_ID || "",
    alertImageUrl: process.env.ALERT_IMAGE_URL || ""
  },
  email: {
    host: process.env.EMAIL_HOST || "",
    port: Number(process.env.EMAIL_PORT || 587),
    user: process.env.EMAIL_USER || "",
    pass: process.env.EMAIL_PASS || "",
    from: process.env.EMAIL_FROM || "",
    to: process.env.EMAIL_TO || "",
    retryMaxRetries: Number(process.env.EMAIL_RETRY_MAX_RETRIES || 5)
  }
};
