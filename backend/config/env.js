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
    password: process.env.DB_PASSWORD || "123456",
    poolMax: Number(process.env.DB_POOL_MAX || 20),
    poolMin: Number(process.env.DB_POOL_MIN || 2),
    poolAcquireMs: Number(process.env.DB_POOL_ACQUIRE_MS || 20000),
    poolIdleMs: Number(process.env.DB_POOL_IDLE_MS || 10000)
  },
  mqtt: {
    brokerUrl: process.env.MQTT_BROKER_URL || "mqtt://localhost:1883",
    username: process.env.MQTT_USERNAME || "",
    password: process.env.MQTT_PASSWORD || "",
    clientId: process.env.MQTT_CLIENT_ID || "server-iot-monitor",
    topicRoot: process.env.MQTT_TOPIC_ROOT || "iot-monitor",
    // TLS: đặt MQTT_CA_PATH khi broker dùng chứng chỉ tự ký (mqtts)
    caPath: process.env.MQTT_CA_PATH || "",
    rejectUnauthorized: process.env.MQTT_TLS_REJECT_UNAUTHORIZED !== "false"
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
