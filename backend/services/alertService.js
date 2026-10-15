const { Op } = require("sequelize");
const { Alert } = require("../models");
const { emitEvent } = require("./socketService");
const { sendAlertNotification } = require("./telegramService");
const { getEffectiveSettings } = require("./settingsService");
const env = require("../config/env");
const { enqueueEmailJobForAlert } = require("./emailQueueService");

function toNumber(value) {
  return Number(value);
}

function compareValues(value, threshold, operator) {
  switch (operator) {
    case ">":
      return value > threshold;
    case "<":
      return value < threshold;
    case "==":
      return value === threshold;
    case ">=":
      return value >= threshold;
    case "<=":
      return value <= threshold;
    case "!=":
      return value !== threshold;
    default:
      return false;
  }
}

function getSeverityWeight(severity) {
  if (severity === "critical") {
    return 3;
  }

  if (severity === "warning") {
    return 2;
  }

  if (severity === "info") {
    return 1;
  }

  return 0;
}

function buildAlertMessage(device, rule, sensorValue) {
  if (rule.messageTemplate) {
    return rule.messageTemplate
      .replace(/\{deviceName\}/g, device.name)
      .replace(/\{sensorType\}/g, rule.sensorType)
      .replace(/\{value\}/g, String(sensorValue))
      .replace(/\{threshold\}/g, String(rule.threshold))
      .replace(/\{severity\}/g, String(rule.severity));
  }

  return `[${String(rule.severity).toUpperCase()}] ${device.name}: ${rule.sensorType}=${sensorValue} ${rule.operator} ${rule.threshold}`;
}

async function maybeCreateAlert(device, telemetryPayload, receivedAt = new Date()) {
  const settings = await getEffectiveSettings(device.id);
  const rules = settings.effective.alertRules || [];
  const createdAlerts = [];
  let highestSeverity = "normal";

  // Reverse map: normalizedKey → rawKey dùng trong telemetry payload gốc
  const REVERSE_KEY_MAP = { light: "lux" };

  for (const rule of rules) {
    // Thử key chuẩn trước, nếu không có thì thử key thô từ payload gốc
    const rawKey = REVERSE_KEY_MAP[rule.sensorType] || rule.sensorType;
    const rawValue = telemetryPayload[rule.sensorType] ?? telemetryPayload[rawKey];
    const numericValue = toNumber(rawValue);

    if (!Number.isFinite(numericValue)) {
      continue;
    }

    if (!compareValues(numericValue, Number(rule.threshold), rule.operator)) {
      continue;
    }

    if (getSeverityWeight(rule.severity) > getSeverityWeight(highestSeverity)) {
      highestSeverity = rule.severity;
    }

    const cooldownSeconds = Number(rule.cooldownSeconds || 0);
    const cooldownTime = new Date(Date.now() - cooldownSeconds * 1000);
    const recentAlert = await Alert.findOne({
      where: {
        deviceId: device.id,
        alertType: rule.sensorType,
        severity: rule.severity,
        triggeredAt: {
          [Op.gte]: cooldownTime
        }
      },
      order: [["triggeredAt", "DESC"]]
    });

    if (recentAlert) {
      continue;
    }

    const alert = await Alert.create({
      deviceId: device.id,
      alertType: rule.sensorType,
      severity: rule.severity,
      message: buildAlertMessage(device, rule, numericValue),
      dataSnapshot: {
        sensorType: rule.sensorType,
        value: numericValue,
        operator: rule.operator,
        threshold: Number(rule.threshold),
        telemetry: telemetryPayload
      },
      triggeredAt: receivedAt
    });

    let telegramSent = false;
    if (settings.effective.telegramEnabled) {
      telegramSent = await sendAlertNotification({
        deviceName: device.name,
        location: device.location,
        severity: rule.severity,
        alertType: rule.alertType || rule.sensorType,
        sensorType: rule.sensorType,
        sensorValue: numericValue,
        threshold: Number(rule.threshold),
        operator: rule.operator,
        message: alert.message,
        triggeredAt: new Date(receivedAt).toLocaleString("vi-VN")
      });
    }

    if (telegramSent) {
      await alert.update({ telegramSent: true });
    }

    // Enqueue email (queue + retry/backoff in emailQueueService)
    if (env.email?.to && env.email?.from) {
      await enqueueEmailJobForAlert(alert, {
        toEmail: env.email.to,
        subject: `Cảnh báo ${rule.sensorType} (${rule.severity.toUpperCase()}) - ${device.name}`,
        body: `${alert.message}\n\nThiết bị: ${device.name}\nVị trí: ${device.location || "Chưa cập nhật"}\nThời gian: ${receivedAt.toLocaleString("vi-VN")}\n`
      });
    }

    const serializedAlert = alert.toJSON();
    serializedAlert.telegramSent = telegramSent;
    serializedAlert.device = {
      id: device.id,
      deviceCode: device.deviceCode,
      name: device.name,
      location: device.location
    };

    emitEvent("alert:new", serializedAlert);
    // Không emit "alert" legacy nữa – frontend đã dùng "alert:new" chuẩn
    createdAlerts.push(serializedAlert);
  }

  return {
    riskLevel: highestSeverity,
    alerts: createdAlerts
  };
}

module.exports = {
  maybeCreateAlert
};