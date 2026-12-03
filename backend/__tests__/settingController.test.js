jest.mock("../models", () => ({
  Device: { findByPk: jest.fn() },
  Setting: { findOrCreate: jest.fn(), findOne: jest.fn(), create: jest.fn() },
  AlertThreshold: { findAll: jest.fn(), destroy: jest.fn(), bulkCreate: jest.fn() },
  sequelize: { transaction: jest.fn() }
}));

jest.mock("../services/settingsService", () => ({
  DEFAULT_ALERT_RULES: [],
  getEffectiveSettings: jest.fn(),
  serializeSettingFromMap: jest.fn(),
  invalidateSettingsCache: jest.fn()
}));

jest.mock("../services/retentionPolicyService", () => ({
  manualCleanup: jest.fn()
}));

const { Device, Setting, AlertThreshold, sequelize } = require("../models");
const { Op } = require("sequelize");
const {
  getDeviceThresholds,
  updateDeviceThresholds,
  updateSystemSettings
} = require("../controllers/settingController");
const { invalidateSettingsCache } = require("../services/settingsService");

describe("device alert threshold settings", () => {
  let transaction;

  beforeEach(() => {
    jest.clearAllMocks();
    transaction = { commit: jest.fn(), rollback: jest.fn() };
    sequelize.transaction.mockResolvedValue(transaction);
    Device.findByPk.mockResolvedValue({ id: 8 });
    AlertThreshold.destroy.mockResolvedValue(0);
    AlertThreshold.bulkCreate.mockResolvedValue([]);
    Setting.findOrCreate.mockResolvedValue([{
      update: jest.fn().mockResolvedValue(undefined)
    }, true]);
  });

  test("stores increasing warning and critical thresholds per sensor", async () => {
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();
    const sensors = [{
      type: "temperature",
      warningThreshold: 36,
      criticalThreshold: 40
    }];
    const options = { globalMute: true, triggerDelay: 1000, logicEngine: "or" };

    await updateDeviceThresholds({
      params: { id: "8" },
      body: { sensors, options }
    }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(AlertThreshold.bulkCreate).toHaveBeenCalledWith([
      expect.objectContaining({ conditionOp: ">=", thresholdValue: 36, severity: "warning" }),
      expect.objectContaining({ conditionOp: ">", thresholdValue: 40, severity: "critical" })
    ], { transaction });
    expect(AlertThreshold.destroy).toHaveBeenCalledWith({
      where: { deviceId: 8, dataType: { [Op.in]: ["temperature"] } },
      transaction
    });
    expect(Setting.findOrCreate).toHaveBeenCalledWith(expect.objectContaining({
      where: { deviceId: 8, settingKey: "alertOptions" },
      transaction
    }));
    expect(transaction.commit).toHaveBeenCalledTimes(1);
    expect(invalidateSettingsCache).toHaveBeenCalledWith(8);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: { deviceId: 8, sensors, options }
    }));
  });

  test("rejects warning thresholds that are not below critical thresholds", async () => {
    const next = jest.fn();

    await updateDeviceThresholds({
      params: { id: "8" },
      body: {
        sensors: [{
          type: "temperature",
          warningThreshold: 40,
          criticalThreshold: 40
        }]
      }
    }, { json: jest.fn() }, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
    expect(AlertThreshold.destroy).not.toHaveBeenCalled();
    expect(transaction.commit).not.toHaveBeenCalled();
  });

  test("reads warning and critical limits in increasing order", async () => {
    AlertThreshold.findAll.mockResolvedValue([
      { dataType: "temperature", conditionOp: ">=", thresholdValue: "36", severity: "warning" },
      { dataType: "temperature", conditionOp: ">", thresholdValue: "40", severity: "critical" }
    ]);
    Setting.findOne.mockResolvedValue(null);
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await getDeviceThresholds({ params: { id: "8" } }, res, jest.fn());

    const sensors = res.json.mock.calls[0][0].data.sensors;
    expect(sensors.find((sensor) => sensor.type === "temperature")).toEqual({
      type: "temperature",
      warningThreshold: 36,
      criticalThreshold: 40
    });
  });

  test("stores system settings while never returning the MQTT password", async () => {
    const stored = {
      settingValue: JSON.stringify({ mqttPassword: "old-secret" }),
      update: jest.fn().mockImplementation(function update(values) {
        this.settingValue = values.settingValue;
        return Promise.resolve();
      })
    };
    Setting.findOne.mockResolvedValue(stored);
    const body = {
      systemName: "Smart Home",
      timezone: "Asia/Ho_Chi_Minh",
      language: "vi",
      retentionDays: 45,
      backupFrequency: "daily",
      backupPath: "/backups",
      mqttHost: "localhost",
      mqttPort: 1883,
      mqttUsername: "broker-user",
      mqttTopicPrefix: "iot-monitor",
      mqttQoS: 1,
      wsPort: 4001,
      heartbeatInterval: 60,
      wsSSL: false
    };
    const res = { json: jest.fn() };
    const next = jest.fn();

    await updateSystemSettings({ body }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(stored.update).toHaveBeenCalledTimes(1);
    expect(JSON.parse(stored.settingValue)).toEqual(expect.objectContaining({
      systemName: "Smart Home",
      retentionDays: 45,
      mqttPassword: "old-secret"
    }));
    const responseData = res.json.mock.calls[0][0].data;
    expect(responseData.mqttPasswordConfigured).toBe(true);
    expect(responseData).not.toHaveProperty("mqttPassword");
  });
});
