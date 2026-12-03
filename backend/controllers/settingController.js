const Joi = require("joi");
const { Op } = require("sequelize");
const { Device, Setting, AlertThreshold, sequelize } = require("../models");
const asyncHandler = require("../utils/asyncHandler");
const { DEFAULT_ALERT_RULES, getEffectiveSettings, serializeSettingFromMap, invalidateSettingsCache } = require("../services/settingsService");
const { manualCleanup } = require("../services/retentionPolicyService");
const env = require("../config/env");

const defaultBrokerUrl = new URL(env.mqtt.brokerUrl);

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

const systemSettingsSchema = Joi.object({
  systemName: Joi.string().trim().min(1).max(100).required(),
  timezone: Joi.string().valid("Asia/Ho_Chi_Minh", "Asia/Bangkok", "Asia/Singapore").required(),
  language: Joi.string().valid("vi", "en").required(),
  retentionDays: Joi.number().integer().min(1).max(365).required(),
  backupFrequency: Joi.string().valid("hourly", "daily", "weekly").required(),
  backupPath: Joi.string().trim().min(1).max(255).required(),
  mqttHost: Joi.string().trim().hostname().max(255).required(),
  mqttPort: Joi.number().integer().min(1).max(65535).required(),
  mqttUsername: Joi.string().allow("").max(255).required(),
  mqttPassword: Joi.string().allow("").max(255).optional(),
  mqttTopicPrefix: Joi.string().trim().pattern(/^[a-zA-Z0-9/_-]+$/).max(100).required(),
  mqttQoS: Joi.number().integer().min(0).max(2).required(),
  wsPort: Joi.number().integer().min(1).max(65535).required(),
  heartbeatInterval: Joi.number().integer().min(1).max(3600).required(),
  wsSSL: Joi.boolean().valid(false).required()
}).unknown(false);

const thresholdSensorSchema = Joi.object({
  type: Joi.string().valid("temperature", "pressure", "humidity", "voltage", "smoke", "gas").required(),
  warningThreshold: Joi.number().required(),
  criticalThreshold: Joi.number().required()
}).custom((sensor, helpers) => {
  const limits = {
    temperature: [-100, 1000],
    pressure: [0, 10000],
    humidity: [0, 100],
    voltage: [0, 1000],
    smoke: [-1, 1000000],
    gas: [-1, 1000000]
  }[sensor.type];
  if ([sensor.warningThreshold, sensor.criticalThreshold]
    .some((value) => value < limits[0] || value > limits[1])) {
    return helpers.error("any.invalid");
  }
  if (sensor.warningThreshold >= sensor.criticalThreshold) {
    return helpers.error("any.invalid");
  }
  return sensor;
});

const thresholdsPayloadSchema = Joi.object({
  sensors: Joi.array().items(thresholdSensorSchema).min(1).max(20)
    .unique("type")
    .required(),
  options: Joi.object({
    globalMute: Joi.boolean().required(),
    triggerDelay: Joi.number().integer().min(0).max(5000).required(),
    logicEngine: Joi.string().valid("or", "and").required(),
    channels: Joi.object().pattern(
      Joi.string().valid("temperature", "pressure", "humidity", "voltage", "smoke", "gas"),
      Joi.object({
        email: Joi.boolean().required(),
        telegram: Joi.boolean().required()
      }).unknown(false)
    ).optional()
  }).optional()
}).unknown(false);

const DEFAULT_THRESHOLD_CONFIGS = [
  { type: "temperature", warningThreshold: 36, criticalThreshold: 40 },
  { type: "pressure", warningThreshold: 120, criticalThreshold: 150 },
  { type: "humidity", warningThreshold: 60, criticalThreshold: 80 },
  { type: "voltage", warningThreshold: 240, criticalThreshold: 260 },
  { type: "smoke", warningThreshold: 30, criticalThreshold: 60 },
  { type: "gas", warningThreshold: 100, criticalThreshold: 200 }
];

const DEFAULT_SYSTEM_SETTINGS = {
  systemName: env.app.name,
  timezone: "Asia/Ho_Chi_Minh",
  language: "vi",
  retentionDays: 30,
  backupFrequency: "daily",
  backupPath: "/backups",
  mqttHost: defaultBrokerUrl.hostname,
  mqttPort: Number(defaultBrokerUrl.port || (defaultBrokerUrl.protocol === "mqtts:" ? 8883 : 1883)),
  mqttUsername: env.mqtt.username || "",
  mqttTopicPrefix: env.mqtt.topicRoot,
  mqttQoS: env.mqtt.qos,
  wsPort: env.app.port,
  heartbeatInterval: env.device.heartbeatIntervalSeconds,
  wsSSL: false
};

const DEFAULT_ALERT_OPTIONS = {
  globalMute: false,
  triggerDelay: 500,
  logicEngine: "or"
};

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

function validatePayload(schema, payload, message) {
  const { error, value } = schema.validate(payload, {
    abortEarly: false,
    convert: true
  });
  if (error) {
    const validationError = new Error(message);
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

async function getSystemSettings(req, res) {
  const row = await Setting.findOne({
    where: { deviceId: null, settingKey: "systemConfig" },
    order: [["updatedAt", "DESC"]]
  });
  const stored = row ? JSON.parse(row.settingValue) : {};
  const data = { ...DEFAULT_SYSTEM_SETTINGS, ...stored };
  data.wsSSL = false;
  const mqttPasswordConfigured = Boolean(data.mqttPassword || env.mqtt.password);
  delete data.mqttPassword;
  res.json({
    success: true,
    data: { ...data, mqttPasswordConfigured }
  });
}

async function updateSystemSettings(req, res) {
  const value = validatePayload(systemSettingsSchema, req.body, "Cấu hình hệ thống không hợp lệ");
  let row = await Setting.findOne({
    where: { deviceId: null, settingKey: "systemConfig" },
    order: [["updatedAt", "DESC"]]
  });
  const previous = row ? JSON.parse(row.settingValue || "{}") : {};
  const merged = {
    ...DEFAULT_SYSTEM_SETTINGS,
    ...previous,
    ...value,
    mqttPassword: value.mqttPassword || previous.mqttPassword || env.mqtt.password || ""
  };
  const serialized = {
    settingType: "json",
    settingValue: JSON.stringify(merged)
  };
  if (row) {
    await row.update(serialized);
  } else {
    row = await Setting.create({
      deviceId: null,
      settingKey: "systemConfig",
      ...serialized
    });
  }
  invalidateSettingsCache();

  const data = { ...merged };
  const mqttPasswordConfigured = Boolean(data.mqttPassword || env.mqtt.password);
  delete data.mqttPassword;
  res.json({
    success: true,
    message: "Đã lưu cấu hình hệ thống. Một số thay đổi kết nối cần khởi động lại backend.",
    data: { ...data, mqttPasswordConfigured }
  });
}

async function getDeviceThresholds(req, res) {
  const device = await Device.findByPk(req.params.id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }

  const rows = await AlertThreshold.findAll({
    where: { deviceId: device.id, isActive: true }
  });
  const optionsRow = await Setting.findOne({
    where: { deviceId: device.id, settingKey: "alertOptions" }
  });
  const options = optionsRow ? JSON.parse(optionsRow.settingValue) : DEFAULT_ALERT_OPTIONS;
  const configs = DEFAULT_THRESHOLD_CONFIGS.map((defaults) => {
    const config = { ...defaults };
    for (const row of rows) {
      if (row.dataType !== config.type) continue;
      const value = Number(row.thresholdValue);
      if (row.conditionOp === ">=" && row.severity === "warning") config.warningThreshold = value;
      if ([">", ">="].includes(row.conditionOp) && row.severity === "critical") {
        config.criticalThreshold = value;
      }
    }
    return config;
  });

  res.json({ success: true, data: { deviceId: device.id, sensors: configs, options } });
}

async function updateDeviceThresholds(req, res) {
  const device = await Device.findByPk(req.params.id);
  if (!device) {
    return res.status(404).json({ success: false, message: "Không tìm thấy thiết bị" });
  }
  const { sensors, options: requestedOptions } = validatePayload(
    thresholdsPayloadSchema,
    req.body,
    "Dữ liệu ngưỡng cảnh báo không hợp lệ"
  );
  const records = sensors.flatMap((sensor) => [
    { deviceId: device.id, dataType: sensor.type, conditionOp: ">=", thresholdValue: sensor.warningThreshold, severity: "warning", isActive: true },
    { deviceId: device.id, dataType: sensor.type, conditionOp: ">", thresholdValue: sensor.criticalThreshold, severity: "critical", isActive: true }
  ]);
  let effectiveOptions;
  const transaction = await sequelize.transaction();
  try {
    await AlertThreshold.destroy({
      where: {
        deviceId: device.id,
        dataType: { [Op.in]: sensors.map((sensor) => sensor.type) }
      },
      transaction
    });
    await AlertThreshold.bulkCreate(records, { transaction });
    const [optionsRow] = await Setting.findOrCreate({
      where: { deviceId: device.id, settingKey: "alertOptions" },
      defaults: {
        deviceId: device.id,
        settingKey: "alertOptions",
        settingType: "json",
        settingValue: JSON.stringify(DEFAULT_ALERT_OPTIONS)
      },
      transaction
    });
    effectiveOptions = {
      ...DEFAULT_ALERT_OPTIONS,
      ...JSON.parse(optionsRow.settingValue || "{}"),
      ...(requestedOptions || {})
    };
    await optionsRow.update({
      settingType: "json",
      settingValue: JSON.stringify(effectiveOptions)
    }, { transaction });
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }

  invalidateSettingsCache(device.id);
  res.json({
    success: true,
    message: "Đã lưu ngưỡng cảnh báo cho thiết bị",
    data: { deviceId: device.id, sensors, options: effectiveOptions }
  });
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

const runStorageCleanup = asyncHandler(async (req, res) => {
  const data = await manualCleanup();
  res.json({
    success: true,
    message: "Đã dọn dẹp dữ liệu quá thời hạn lưu trữ",
    data
  });
});

module.exports = {
  getSettings,
  updateSettings,
  getSystemSettings: asyncHandler(getSystemSettings),
  updateSystemSettings: asyncHandler(updateSystemSettings),
  getDeviceThresholds: asyncHandler(getDeviceThresholds),
  updateDeviceThresholds: asyncHandler(updateDeviceThresholds),
  runStorageCleanup,
  getDeviceSettings,
  updateDeviceSettings
};
