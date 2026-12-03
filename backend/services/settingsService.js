const { Setting, AlertThreshold } = require("../models");

// Cache đơn giản để tránh gọi DB nhiều lần trong chu kỳ telemetry dày (~5s)
const _settingsCache = new Map();
const SETTINGS_CACHE_TTL_MS = 15_000; // 15 giây

function _cacheGet(key) {
  const entry = _settingsCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) { _settingsCache.delete(key); return null; }
  return entry.value;
}
function _cacheSet(key, value) {
  _settingsCache.set(key, { value, expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS });
}
function invalidateSettingsCache(deviceId = null) {
  _settingsCache.clear(); // xóa hết để chắc ăn khi admin update
}

const DEFAULT_ALERT_RULES = [
  {
    sensorType: "temperature",
    operator: ">=",
    threshold: 50,
    severity: "warning",
    cooldownSeconds: 120,
    alertType: "temperature"
  },
  {
    sensorType: "temperature",
    operator: ">=",
    threshold: 70,
    severity: "critical",
    cooldownSeconds: 120,
    alertType: "temperature"
  },
  {
    sensorType: "smoke",
    operator: ">=",
    threshold: 30,
    severity: "warning",
    cooldownSeconds: 120,
    alertType: "smoke"
  },
  {
    sensorType: "smoke",
    operator: ">=",
    threshold: 60,
    severity: "critical",
    cooldownSeconds: 120,
    alertType: "smoke"
  }
];

const DEFAULT_ALERT_OPTIONS = {
  globalMute: false,
  triggerDelay: 500,
  logicEngine: "or"
};

function toNumber(value, fallback = null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function parseBoolean(value) {
  if (typeof value === "boolean") return value;
  const str = String(value).trim().toLowerCase();
  return str === "true" || str === "1" || str === "yes" || str === "on";
}

function safeJsonParse(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(String(value));
  } catch (e) {
    return null;
  }
}

function normalizeRule(rule, fallbackCooldownSeconds) {
  if (!rule || typeof rule !== "object") {
    return null;
  }

  const sensorType = String(rule.sensorType || rule.sensor_type || "").trim();
  const operator = String(rule.operator || "").trim();
  const severity = String(rule.severity || "").trim();
  const threshold = toNumber(rule.threshold);
  const cooldownSeconds = toNumber(
    rule.cooldownSeconds ?? rule.cooldown ?? fallbackCooldownSeconds,
    fallbackCooldownSeconds
  );

  if (!sensorType || !operator || !severity || threshold === null) {
    return null;
  }

  return {
    sensorType,
    operator,
    threshold,
    severity,
    cooldownSeconds,
    alertType: String(rule.alertType || sensorType),
    messageTemplate: rule.messageTemplate || null
  };
}

function buildLegacyRules(settingLike = {}) {
  const cooldownSeconds = toNumber(settingLike.alertCooldownSeconds, 120) ?? 120;
  const rules = [
    {
      sensorType: "temperature",
      operator: ">=",
      threshold: toNumber(settingLike.temperatureWarning, 50),
      severity: "warning",
      cooldownSeconds,
      alertType: "temperature"
    },
    {
      sensorType: "temperature",
      operator: ">=",
      threshold: toNumber(settingLike.temperatureCritical, 70),
      severity: "critical",
      cooldownSeconds,
      alertType: "temperature"
    },
    {
      sensorType: "smoke",
      operator: ">=",
      threshold: toNumber(settingLike.smokeWarning, 30),
      severity: "warning",
      cooldownSeconds,
      alertType: "smoke"
    },
    {
      sensorType: "smoke",
      operator: ">=",
      threshold: toNumber(settingLike.smokeCritical, 60),
      severity: "critical",
      cooldownSeconds,
      alertType: "smoke"
    }
  ];

  return rules.filter((rule) => rule.threshold !== null);
}

function getRulesFromSetting(settingLike = {}) {
  const hasAlertRulesKey = Object.prototype.hasOwnProperty.call(settingLike, "alertRules");

  if (hasAlertRulesKey) {
    const alertRules = settingLike.alertRules;
    if (!Array.isArray(alertRules)) {
      return [];
    }

    return alertRules
      .map((rule) => normalizeRule(rule, toNumber(settingLike.alertCooldownSeconds, 120) ?? 120))
      .filter(Boolean);
  }

  const legacyRules = buildLegacyRules(settingLike);
  return legacyRules.length > 0 ? legacyRules : DEFAULT_ALERT_RULES;
}

function serializeSettingFromMap(settingLike = {}) {
  const raw = settingLike || {};
  return {
    ...raw,
    alertRules: getRulesFromSetting(raw),
    telegramEnabled: raw.telegramEnabled ?? true,
    commandTimeoutSeconds: toNumber(raw.commandTimeoutSeconds, 15) ?? 15
  };
}

function parseSettingValue(row) {
  if (!row) return undefined;

  if (row.settingType === "number") {
    return toNumber(row.settingValue, null);
  }

  if (row.settingType === "boolean") {
    return parseBoolean(row.settingValue);
  }

  if (row.settingType === "json") {
    return safeJsonParse(row.settingValue);
  }

  return row.settingValue;
}

async function getSettingsMap(deviceId = null) {
  const cacheKey = deviceId === null ? "global" : `device:${deviceId}`;
  const cached = _cacheGet(cacheKey);
  if (cached) return cached;

  const rows = await Setting.findAll({
    where: deviceId === null ? { deviceId: null } : { deviceId }
  });

  const map = {};
  for (const row of rows) {
    map[row.settingKey] = parseSettingValue(row);
  }

  _cacheSet(cacheKey, map);
  return map;
}

async function getEffectiveSettings(deviceId = null) {
  const cacheKey = `effective:${deviceId}`;
  const cached = _cacheGet(cacheKey);
  if (cached) return cached;

  const [globalMap, deviceMap, thresholdRows] = await Promise.all([
    getSettingsMap(null),
    deviceId !== null ? getSettingsMap(deviceId) : Promise.resolve({}),
    deviceId !== null && AlertThreshold
      ? AlertThreshold.findAll({ where: { deviceId, isActive: true } })
      : Promise.resolve([])
  ]);

  const hasDeviceTelegramKey = Object.prototype.hasOwnProperty.call(deviceMap, "telegramEnabled");
  const hasDeviceCommandTimeoutKey = Object.prototype.hasOwnProperty.call(deviceMap, "commandTimeoutSeconds");
  const hasDeviceAlertRulesKey = Object.prototype.hasOwnProperty.call(deviceMap, "alertRules");
  const hasDeviceAlertOptionsKey = Object.prototype.hasOwnProperty.call(deviceMap, "alertOptions");
  const hasDeviceThresholds = thresholdRows.length > 0;

  const globalSerialized = serializeSettingFromMap(globalMap);
  const deviceSerialized = serializeSettingFromMap(deviceMap);

  const deviceThresholdRules = thresholdRows
    .filter((row) => row.conditionOp === ">=" && row.severity === "warning" ||
      [">", ">="].includes(row.conditionOp) && row.severity === "critical")
    .map((row) => ({
    sensorType: row.dataType,
    operator: row.conditionOp,
    threshold: toNumber(row.thresholdValue),
    severity: row.severity,
    cooldownSeconds: toNumber(globalMap.alertCooldownSeconds, 120) ?? 120,
    alertType: row.dataType
    }));
  const effectiveAlertRules = hasDeviceThresholds
    ? deviceThresholdRules
    : hasDeviceAlertRulesKey
      ? getRulesFromSetting(deviceMap)
      : getRulesFromSetting(globalMap);

  const result = {
    scope: hasDeviceTelegramKey || hasDeviceCommandTimeoutKey || hasDeviceAlertRulesKey || hasDeviceAlertOptionsKey || hasDeviceThresholds ? "device" : "global",
    global: globalSerialized,
    device: hasDeviceTelegramKey || hasDeviceCommandTimeoutKey || hasDeviceAlertRulesKey || hasDeviceAlertOptionsKey || hasDeviceThresholds ? deviceSerialized : null,
    effective: {
      telegramEnabled: hasDeviceTelegramKey ? deviceMap.telegramEnabled : globalMap.telegramEnabled ?? true,
      commandTimeoutSeconds: hasDeviceCommandTimeoutKey ? deviceMap.commandTimeoutSeconds : globalMap.commandTimeoutSeconds ?? 15,
      alertOptions: {
        ...DEFAULT_ALERT_OPTIONS,
        ...(hasDeviceAlertOptionsKey ? deviceMap.alertOptions : globalMap.alertOptions || {})
      },
      alertRules: effectiveAlertRules && effectiveAlertRules.length > 0 ? effectiveAlertRules : DEFAULT_ALERT_RULES
    }
  };

  _cacheSet(cacheKey, result);
  return result;
}

module.exports = {
  DEFAULT_ALERT_RULES,
  buildLegacyRules,
  getRulesFromSetting,
  serializeSettingFromMap,
  getEffectiveSettings,
  invalidateSettingsCache
};