jest.mock("../models", () => ({
  Device: {
    findAll: jest.fn(),
    findOne: jest.fn()
  },
  DeviceCommand: { findOne: jest.fn(), findAll: jest.fn() },
  SensorData: { create: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../services/automationService", () => ({ checkRules: jest.fn() }));
jest.mock("../services/alertService", () => ({ maybeCreateAlert: jest.fn() }));
jest.mock("../services/settingsService", () => ({ getEffectiveSettings: jest.fn() }));

const { Device } = require("../models");
const { DeviceCommand } = require("../models");
const { emitEvent } = require("../services/socketService");
const { verifyDeviceToken, routeIncomingMessage } = require("../services/mqttService");
const TOKEN = "a".repeat(64);
const OTHER_TOKEN = "b".repeat(64);

describe("MQTT device authentication (chống giả mạo)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
});
