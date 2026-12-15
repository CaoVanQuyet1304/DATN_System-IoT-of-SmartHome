const { Op } = require("sequelize");
const { Alert } = require("../models");
const { emitEvent } = require("./socketService");
const { sendAlertNotification } = require("./telegramService");
const { getEffectiveSettings } = require("./settingsService");
const env = require("../config/env");
const { enqueueEmailJobForAlert } = require("./emailQueueService");
const {
  buildDefaultAlertMessage,
  formatAlertNotification,
  formatAlertSubject
} = require("./alertNotificationFormatter");

const pendingAlertSince = new Map();
// Lưu giá trị đỉnh (peak) của từng cảm biến trong suốt một sự kiện cảnh báo,
// để alert ghi nhận đúng đỉnh thay vì chỉ 1 mẫu tức thời tại thời điểm khớp rule.
const peakValueBySensor = new Map();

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

  return buildDefaultAlertMessage({
    deviceName: device.name,
    device: device.toJSON ? device.toJSON() : device,
    sensorType: rule.sensorType,
    sensorValue,
    threshold: rule.threshold,
    operator: rule.operator
  });
}

async function maybeCreateAlert(device, telemetryPayload, receivedAt = new Date()) {
  const settings = await getEffectiveSettings(device.id);
  const rules = settings.effective.alertRules || [];
  const createdAlerts = [];
  let highestSeverity = "normal";

  // Reverse map: normalizedKey → rawKey dùng trong telemetry payload gốc
  const REVERSE_KEY_MAP = { light: "lux" };
  let matchingRules = rules.filter((rule) => {
    const rawKey = REVERSE_KEY_MAP[rule.sensorType] || rule.sensorType;
    const numericValue = toNumber(telemetryPayload[rule.sensorType] ?? telemetryPayload[rawKey]);
    return Number.isFinite(numericValue) &&
      compareValues(numericValue, Number(rule.threshold), rule.operator);
  });
  const alertOptions = settings.effective.alertOptions || {};
  const configuredSensors = [...new Set(rules.map((rule) => rule.sensorType))];
  const availableSensors = configuredSensors.filter((sensorType) => {
    const rawKey = REVERSE_KEY_MAP[sensorType] || sensorType;
    return Number.isFinite(toNumber(telemetryPayload[sensorType] ?? telemetryPayload[rawKey]));
  });
  const currentlyMatchingSensors = new Set(matchingRules.map((rule) => rule.sensorType));
  const logicFailed = alertOptions.logicEngine === "and" &&
    availableSensors.length > 0 &&
    !availableSensors.every((sensorType) => currentlyMatchingSensors.has(sensorType));
  if (alertOptions.logicEngine === "and" && configuredSensors.length > 0) {
    if (!availableSensors.length || logicFailed) {
      matchingRules = [];
    }
  }

  for (const sensorType of availableSensors) {
    const pendingKey = `${device.id}:${sensorType}`;
    if (logicFailed || !currentlyMatchingSensors.has(sensorType)) {
      pendingAlertSince.delete(pendingKey);
    } else if (!pendingAlertSince.has(pendingKey)) {
      pendingAlertSince.set(pendingKey, Date.now());
    }
  }

  for (const rule of matchingRules) {
    if (getSeverityWeight(rule.severity) > getSeverityWeight(highestSeverity)) {
      highestSeverity = rule.severity;
    }
  }

  // Cập nhật đỉnh cho các cảm biến đang vượt ngưỡng; reset đỉnh khi cảm biến
  // không còn vượt ngưỡng để sự kiện kế tiếp bắt đầu lại từ đầu.
  for (const sensorType of configuredSensors) {
    if (!currentlyMatchingSensors.has(sensorType)) {
      peakValueBySensor.delete(`${device.id}:${sensorType}`);
    }
  }
  for (const rule of matchingRules) {
    const peakKey = `${device.id}:${rule.sensorType}`;
    const ruleRawKey = REVERSE_KEY_MAP[rule.sensorType] || rule.sensorType;
    const value = toNumber(telemetryPayload[rule.sensorType] ?? telemetryPayload[ruleRawKey]);
    if (!Number.isFinite(value)) continue;
    const prev = peakValueBySensor.get(peakKey);
    peakValueBySensor.set(peakKey, Number.isFinite(prev) ? Math.max(prev, value) : value);
  }

  const delayMs = Number(alertOptions.triggerDelay) || 0;
  const now = Date.now();
  matchingRules = matchingRules.filter((rule) => {
    const since = pendingAlertSince.get(`${device.id}:${rule.sensorType}`);
    return since !== undefined && now - since >= delayMs;
  });

  const highestSeverityBySensor = new Map();
  for (const rule of matchingRules) {
    const weight = getSeverityWeight(rule.severity);
    if (weight > (highestSeverityBySensor.get(rule.sensorType) || 0)) {
      highestSeverityBySensor.set(rule.sensorType, weight);
    }
  }

  for (const rule of matchingRules) {
    if (getSeverityWeight(rule.severity) < highestSeverityBySensor.get(rule.sensorType)) {
      continue;
    }
    // Thử key chuẩn trước, nếu không có thì thử key thô từ payload gốc
    const rawKey = REVERSE_KEY_MAP[rule.sensorType] || rule.sensorType;
    const rawValue = telemetryPayload[rule.sensorType] ?? telemetryPayload[rawKey];
    const numericValue = toNumber(rawValue);

    // Ưu tiên ghi giá trị đỉnh đã theo dõi trong sự kiện; nếu chưa có thì
    // dùng chính mẫu tức thời hiện tại (đảm bảo không nhỏ hơn giá trị hiện tại).
    const peakKey = `${device.id}:${rule.sensorType}`;
    const trackedPeak = peakValueBySensor.get(peakKey);
    const alertValue = Number.isFinite(trackedPeak)
      ? Math.max(trackedPeak, numericValue)
      : numericValue;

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

    const alertPayload = {
      deviceName: device.name,
      deviceCode: device.deviceCode,
      device,
      location: device.location,
      severity: rule.severity,
      alertType: rule.alertType || rule.sensorType,
      sensorType: rule.sensorType,
      sensorValue: alertValue,
      threshold: Number(rule.threshold),
      operator: rule.operator,
      triggeredAt: receivedAt
    };

    const channelOptions = alertOptions.channels?.[rule.sensorType] || {};
    const alert = await Alert.create({
      deviceId: device.id,
      alertType: rule.sensorType,
      severity: rule.severity,
      message: buildAlertMessage(device, rule, alertValue),
      dataSnapshot: {
        sensorType: rule.sensorType,
        value: alertValue,
        operator: rule.operator,
        threshold: Number(rule.threshold),
        telemetry: telemetryPayload
      },
      triggeredAt: receivedAt
    });

    // Đã ghi nhận đỉnh xong cho sự kiện này → reset để lần cảnh báo sau tính lại
    peakValueBySensor.delete(peakKey);

    let telegramSent = false;
    const shouldNotify = !alertOptions.globalMute || rule.severity === "critical";
    if (settings.effective.telegramEnabled && channelOptions.telegram !== false && shouldNotify) {
      telegramSent = await sendAlertNotification({
        ...alertPayload,
        message: alert.message
      });
    }

    if (telegramSent) {
      await alert.update({ telegramSent: true });
    }

    // Enqueue email (queue + retry/backoff in emailQueueService)
    if (shouldNotify && channelOptions.email !== false && env.email?.to && env.email?.from) {
      await enqueueEmailJobForAlert(alert, {
        toEmail: env.email.to,
        subject: formatAlertSubject(alertPayload),
        body: formatAlertNotification({
          ...alertPayload,
          message: alert.message
        })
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