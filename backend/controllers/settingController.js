const Joi = require("joi");
const { Device, Setting } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { DEFAULT_ALERT_RULES, getEffectiveSettings, serializeSettingFromMap, invalidateSettingsCache } = require("../services/settingsService");

const alertRuleSchema = Joi.object({
  sensorType: Joi.string().trim().max(50).required(),
  operator: Joi.string().valid(">", "<", "==", ">=", "<=", "!=").required(),
  threshold: Joi.number().required(),
  severity: Joi.string().valid("info", "warning", "critical").required(),
  cooldownSeconds: Joi.number().integer().min(0).max(86400).default(300),
  alertType: Joi.string().trim().max(50).optional(),
  messageTemplate: Joi.string().trim().max(255).allow("", null).optional()
});

const settingsPayloadSchema = Joi.object({
  temperatureWarning: Joi.number().min(-100).max(1000).optional(),
  temperatureCritical: Joi.number().min(-100).max(1000).optional(),
  humidityWarning: Joi.number().min(0).max(100).optional(),
  humidityLow: Joi.number().min(0).max(100).optional(),
  pressureHigh: Joi.number().min(0).max(10000).optional(),
  pressureLow: Joi.number().min(0).max(10000).optional(),
  smokeWarning: Joi.number().min(0).max(1000000).optional(),
  smokeCritical: Joi.number().min(0).max(1000000).optional(),
  gasWarning: Joi.number().min(0).max(1000000).optional(),
  gasCritical: Joi.number().min(0).max(1000000).optional(),
  alertCooldownSeconds: Joi.number().integer().min(0).max(86400).optional(),
  alertRules: Joi.array().items(alertRuleSchema).max(200).optional(),
  telegramEnabled: Joi.boolean().optional(),
  commandTimeoutSeconds: Joi.number().integer().min(1).max(3600).optional()
}).min(1);

function getDefaultSettingsPayload() {
  return {
    temperatureWarning: 50.0,
    temperatureCritical: 70.0,
    humidityWarning: 80.0,
    humidityLow: 20.0,
    pressureHigh: 120.0,
    pressureLow: 80.0,
    smokeWarning: 30.0,
    smokeCritical: 60.0,
    gasWarning: 100.0,
    gasCritical: 200.0,
    alertCooldownSeconds: 300,
    alertRules: DEFAULT_ALERT_RULES,
    telegramEnabled: true,
    commandTimeoutSeconds: 15
  };
}

function validateSettingsPayload(payload) {
  const { error, value } = settingsPayloadSchema.validate(payload, {
    abortEarly: false,
    convert: true,
    stripUnknown: true
  });

  if (error) {
    const validationError = new Error("Dữ liệu cài đặt không hợp lệ");
    validationError.statusCode = 400;
    validationError.errors = error.details.map((item) => ({
      field: item.path.join("."),
      message: item.message,
      type: item.type
    }));
    throw validationError;
  }

  return value;
}

async function upsertSettings(deviceId, payload) {
  const data = validateSettingsPayload(payload);
  const entries = [];

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined) continue;

    if (key === "alertRules") {
      entries.push({
        deviceId,
        settingKey: "alertRules",
        settingType: "json",
        settingValue: JSON.stringify(value ?? [])
      });
      continue;
    }

    if (key === "telegramEnabled") {
      entries.push({
        deviceId,
        settingKey: "telegramEnabled",
        settingType: "boolean",
        settingValue: String(Boolean(value))
      });
      continue;
    }

    if (key === "commandTimeoutSeconds") {
      entries.push({
        deviceId,
        settingKey: "commandTimeoutSeconds",
        settingType: "number",
        settingValue: String(value)
      });
      continue;
    }

    // Legacy numeric keys
    const numericKeys = [
      "temperatureWarning",
      "temperatureCritical",
      "humidityWarning",
      "humidityLow",
      "pressureHigh",
      "pressureLow",
      "smokeWarning",
      "smokeCritical",
      "gasWarning",
      "gasCritical",
      "alertCooldownSeconds"
    ];

    if (numericKeys.includes(key)) {
      entries.push({
        deviceId,
        settingKey: key,
        settingType: "number",
        settingValue: String(value)
      });
    }
  }

  for (const entry of entries) {
    const [row] = await Setting.findOrCreate({
      where: { deviceId: entry.deviceId, settingKey: entry.settingKey },
      defaults: entry
    });

    if (row) {
      await row.update({
        settingType: entry.settingType,
        settingValue: entry.settingValue
      });
    }
  }

  // Xóa cache để lần đọc tiếp theo lấy dữ liệu mới
  invalidateSettingsCache(deviceId);

  return getEffectiveSettings(deviceId);
}

const getSettings = asyncHandler(async (req, res) => {
  const settings = await getEffectiveSettings(null);
  // Trả về effective settings kèm default fallback cho các key chưa được lưu
  const defaults = getDefaultSettingsPayload();
  const globalRaw = settings.global || {};
  res.json({
    success: true,
    data: {
      ...defaults,
      ...globalRaw,
      // Luôn dùng effective.alertRules đã được normalize
      alertRules: settings.effective.alertRules,
      telegramEnabled: settings.effective.telegramEnabled,
      commandTimeoutSeconds: settings.effective.commandTimeoutSeconds
    }
  });
});

const updateSettings = asyncHandler(async (req, res) => {
  await upsertSettings(null, req.body);
  const settings = await getEffectiveSettings(null);

  res.json({
    success: true,
    message: "Đã cập nhật cấu hình hệ thống",
    data: {
      ...getDefaultSettingsPayload(),
      ...(settings.global || {})
    }
  });
});

const getDeviceSettings = asyncHandler(async (req, res) => {
  const device = await Device.findByPk(req.params.id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }

  const settings = await getEffectiveSettings(device.id);
  res.json({
    success: true,
    data: settings
  });
});

const updateDeviceSettings = asyncHandler(async (req, res) => {
  const device = await Device.findByPk(req.params.id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }

  const effective = await getEffectiveSettings(device.id);
  await upsertSettings(device.id, req.body);
  const effectiveAfter = await getEffectiveSettings(device.id);

  res.json({
    success: true,
    message: "Đã cập nhật cấu hình cho thiết bị",
    data: {
      device: {
        id: device.id,
        deviceCode: device.deviceCode,
        name: device.name
      },
      deviceSettings: effectiveAfter.device,
      effective: effectiveAfter.effective
    }
  });
});

module.exports = {
  getSettings,
  updateSettings,
  getDeviceSettings,
  updateDeviceSettings
};
