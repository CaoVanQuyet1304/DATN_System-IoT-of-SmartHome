const { Setting } = require("../models");
const env = require("../config/env");

async function applySystemSettings() {
  const row = await Setting.findOne({
    where: { deviceId: null, settingKey: "systemConfig" },
    order: [["updatedAt", "DESC"]]
  });
  if (!row) return null;

  const settings = JSON.parse(row.settingValue || "{}");
  if (settings.systemName) env.app.name = settings.systemName;
  if (Number.isInteger(Number(settings.wsPort))) env.app.port = Number(settings.wsPort);
  if (settings.timezone) process.env.TZ = settings.timezone;

  if (settings.mqttHost && Number.isInteger(Number(settings.mqttPort))) {
    const broker = new URL(env.mqtt.brokerUrl);
    broker.hostname = settings.mqttHost;
    broker.port = String(settings.mqttPort);
    env.mqtt.brokerUrl = broker.toString();
  }
  if (typeof settings.mqttUsername === "string") env.mqtt.username = settings.mqttUsername;
  if (typeof settings.mqttPassword === "string") env.mqtt.password = settings.mqttPassword;
  if (settings.mqttTopicPrefix) env.mqtt.topicRoot = settings.mqttTopicPrefix.replace(/\/+$/, "");
  if (Number.isInteger(Number(settings.mqttQoS))) env.mqtt.qos = Number(settings.mqttQoS);
  if (Number.isInteger(Number(settings.retentionDays))) {
    env.retention.sensorDataDays = Number(settings.retentionDays);
  }
  if (Number.isInteger(Number(settings.heartbeatInterval))) {
    env.device.heartbeatIntervalSeconds = Number(settings.heartbeatInterval);
  }

  return settings;
}

module.exports = { applySystemSettings };
