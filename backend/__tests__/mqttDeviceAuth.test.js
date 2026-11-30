jest.mock("../models", () => ({
  Device: {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn()
  },
  DeviceCommand: { findOne: jest.fn(), findAll: jest.fn() },
  SensorData: { create: jest.fn() },
  RevokedDevice: { findOne: jest.fn(), destroy: jest.fn(), upsert: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../services/automationService", () => ({ checkRules: jest.fn() }));
jest.mock("../services/alertService", () => ({ maybeCreateAlert: jest.fn() }));
jest.mock("../services/settingsService", () => ({ getEffectiveSettings: jest.fn() }));

const { Device } = require("../models");
const { DeviceCommand } = require("../models");
const { RevokedDevice } = require("../models");
const { emitEvent } = require("../services/socketService");
const { verifyDeviceToken, routeIncomingMessage } = require("../services/mqttService");
const { deriveDeviceToken } = require("../utils/deviceEnrollment");
const TOKEN = "a".repeat(64);
const OTHER_TOKEN = "b".repeat(64);
const FACTORY_CODE = "ENV-01";
const FACTORY_TOKEN = deriveDeviceToken(FACTORY_CODE);

describe("MQTT device authentication (chống giả mạo)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Mặc định: chưa có thiết bị nào bị xóa.
    RevokedDevice.findOne.mockResolvedValue(null);
  });

  test("từ chối thiết bị chưa đăng ký hoặc chưa được cấp token", () => {
    expect(verifyDeviceToken(null, { token: TOKEN })).toBe(false);
    expect(verifyDeviceToken({}, { token: TOKEN })).toBe(false);
    expect(verifyDeviceToken({ authToken: null }, { token: TOKEN })).toBe(false);
  });

  test("từ chối khi thiếu token hoặc token sai", () => {
    expect(verifyDeviceToken({ authToken: TOKEN }, {})).toBe(false);
    expect(verifyDeviceToken({ authToken: TOKEN }, { token: OTHER_TOKEN })).toBe(false);
    expect(verifyDeviceToken({ authToken: "weak" }, { token: "weak" })).toBe(false);
  });

  test("chấp nhận khi token khớp chính xác", () => {
    expect(verifyDeviceToken({ authToken: TOKEN }, { token: TOKEN })).toBe(true);
    expect(verifyDeviceToken({ authToken: TOKEN }, { authToken: TOKEN })).toBe(true);
    expect(verifyDeviceToken({ authToken: TOKEN }, { deviceToken: TOKEN })).toBe(true);
  });

  test("không tự đăng ký thiết bị lạ nhận status", async () => {
    Device.findOne.mockResolvedValue(null);

    await routeIncomingMessage(
      "iot-monitor/devices/UNKNOWN-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: TOKEN })),
      { retain: false }
    );

    expect(Device.findOne).toHaveBeenCalledWith({ where: { deviceCode: "UNKNOWN-01" } });
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("không lưu telemetry từ thiết bị lạ", async () => {
    Device.findOne.mockResolvedValue(null);

    await routeIncomingMessage(
      "iot-monitor/devices/UNKNOWN-01/telemetry",
      Buffer.from(JSON.stringify({
        deviceCode: "UNKNOWN-01",
        token: TOKEN,
        timestamp: Date.now(),
        temperature: 24
      }))
    );

    const { SensorData } = require("../models");
    expect(SensorData.create).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("từ chối telemetry nếu mã thiết bị trong payload khác topic", async () => {
    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/telemetry",
      Buffer.from(JSON.stringify({
        deviceCode: "OTHER-01",
        token: TOKEN,
        timestamp: Date.now(),
        temperature: 24
      }))
    );

    expect(Device.findOne).not.toHaveBeenCalled();
  });

  test("từ chối thiết bị đã đăng ký nhưng chưa được cấp token", async () => {
    Device.findOne.mockResolvedValue({
      id: 8,
      deviceCode: "HVAC-01",
      authToken: null,
      update: jest.fn()
    });

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: "secret" })),
      { retain: false }
    );

    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("loại bỏ status từ thiết bị có token sai", async () => {
    const device = {
      id: 8,
      deviceCode: "HVAC-01",
      isActive: true,
      authToken: TOKEN,
      update: jest.fn()
    };
    Device.findOne.mockResolvedValue(device);

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: OTHER_TOKEN })),
      { retain: false }
    );

    expect(device.update).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("chấp nhận status từ thiết bị có token đúng", async () => {
    const device = {
      id: 8,
      deviceCode: "HVAC-01",
      isActive: true,
      authToken: TOKEN,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findOne.mockResolvedValue(device);

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: TOKEN })),
      { retain: false }
    );

    expect(device.update).toHaveBeenCalled();
    expect(emitEvent).toHaveBeenCalledWith("device:status", expect.objectContaining({ id: 8 }));
  });

  test("không cho thiết bị xác nhận lệnh thuộc thiết bị khác", async () => {
    Device.findOne.mockResolvedValue({
      id: 8,
      deviceCode: "HVAC-01",
      authToken: TOKEN,
      isActive: true
    });
    const command = {
      device: { id: 9, deviceCode: "AIR-01" },
      update: jest.fn()
    };
    DeviceCommand.findOne.mockResolvedValue(command);

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/acks",
      Buffer.from(JSON.stringify({
        commandId: "command-for-air",
        status: "acked",
        token: TOKEN
      }))
    );

    expect(DeviceCommand.findOne).toHaveBeenCalled();
    expect(command.update).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("tự đăng ký thiết bị chính hãng (token nhà máy) khi nhận status lần đầu", async () => {
    const created = {
      id: 21,
      deviceCode: FACTORY_CODE,
      name: `Thiết bị ${FACTORY_CODE}`,
      authToken: FACTORY_TOKEN,
      isActive: true,
      isOnline: false,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findOne.mockResolvedValue(null);
    Device.create.mockResolvedValue(created);

    await routeIncomingMessage(
      `iot-monitor/devices/${FACTORY_CODE}/status`,
      Buffer.from(JSON.stringify({ status: "online", token: FACTORY_TOKEN })),
      { retain: false }
    );

    expect(Device.create).toHaveBeenCalledWith(expect.objectContaining({
      deviceCode: FACTORY_CODE,
      authToken: FACTORY_TOKEN
    }));
    expect(created.update).toHaveBeenCalled();
    expect(emitEvent).toHaveBeenCalledWith("device:status", expect.objectContaining({ id: 21 }));
  });

  test("tự đăng ký thiết bị chính hãng khi nhận telemetry lần đầu", async () => {
    const created = {
      id: 22,
      deviceCode: FACTORY_CODE,
      authToken: FACTORY_TOKEN,
      isActive: true,
      components: null,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findOne.mockResolvedValue(null);
    Device.create.mockResolvedValue(created);
    const { SensorData } = require("../models");
    SensorData.create.mockImplementation(async (values) => values);

    await routeIncomingMessage(
      `iot-monitor/devices/${FACTORY_CODE}/telemetry`,
      Buffer.from(JSON.stringify({
        deviceCode: FACTORY_CODE,
        token: FACTORY_TOKEN,
        timestamp: Date.now(),
        temperature: 24
      }))
    );

    expect(Device.create).toHaveBeenCalledWith(expect.objectContaining({
      deviceCode: FACTORY_CODE,
      authToken: FACTORY_TOKEN
    }));
    expect(SensorData.create).toHaveBeenCalled();
    expect(emitEvent).toHaveBeenCalledWith("telemetry:update", expect.any(Object));
  });

  test("không tự đăng ký thiết bị lạ dù có token tuỳ ý", async () => {
    Device.findOne.mockResolvedValue(null);

    await routeIncomingMessage(
      "iot-monitor/devices/UNKNOWN-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: OTHER_TOKEN })),
      { retain: false }
    );

    expect(Device.create).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("không tự thêm lại thiết bị đã bị xóa khỏi hệ thống", async () => {
    Device.findOne.mockResolvedValue(null);
    RevokedDevice.findOne.mockResolvedValue({ deviceCode: FACTORY_CODE });

    await routeIncomingMessage(
      `iot-monitor/devices/${FACTORY_CODE}/status`,
      Buffer.from(JSON.stringify({ status: "online", token: FACTORY_TOKEN })),
      { retain: false }
    );

    expect(RevokedDevice.findOne).toHaveBeenCalledWith({ where: { deviceCode: FACTORY_CODE } });
    expect(Device.create).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("không lưu telemetry của thiết bị đã bị xóa", async () => {
    Device.findOne.mockResolvedValue(null);
    RevokedDevice.findOne.mockResolvedValue({ deviceCode: FACTORY_CODE });
    const { SensorData } = require("../models");

    await routeIncomingMessage(
      `iot-monitor/devices/${FACTORY_CODE}/telemetry`,
      Buffer.from(JSON.stringify({
        deviceCode: FACTORY_CODE,
        token: FACTORY_TOKEN,
        timestamp: Date.now(),
        temperature: 24
      }))
    );

    expect(Device.create).not.toHaveBeenCalled();
    expect(SensorData.create).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });
});
