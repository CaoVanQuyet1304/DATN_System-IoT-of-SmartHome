jest.mock("../models", () => ({
  Device: {
    findAll: jest.fn(),
    findOrCreate: jest.fn()
  },
  DeviceCommand: { findAll: jest.fn() },
  SensorData: { create: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../services/automationService", () => ({ checkRules: jest.fn() }));
jest.mock("../services/alertService", () => ({ maybeCreateAlert: jest.fn() }));
jest.mock("../services/settingsService", () => ({ getEffectiveSettings: jest.fn() }));

const { Device } = require("../models");
const { emitEvent } = require("../services/socketService");
const { verifyDeviceToken, routeIncomingMessage } = require("../services/mqttService");

describe("MQTT device authentication (chống giả mạo)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("bỏ qua kiểm tra token khi thiết bị chưa cấu hình authToken", () => {
    expect(verifyDeviceToken({}, {})).toBe(true);
    expect(verifyDeviceToken({ authToken: null }, { token: "bat-ky" })).toBe(true);
  });

  test("từ chối khi thiếu token hoặc token sai", () => {
    expect(verifyDeviceToken({ authToken: "secret" }, {})).toBe(false);
    expect(verifyDeviceToken({ authToken: "secret" }, { token: "wrong" })).toBe(false);
  });

  test("chấp nhận khi token khớp chính xác", () => {
    expect(verifyDeviceToken({ authToken: "secret" }, { token: "secret" })).toBe(true);
    expect(verifyDeviceToken({ authToken: "secret" }, { authToken: "secret" })).toBe(true);
    expect(verifyDeviceToken({ authToken: "secret" }, { deviceToken: "secret" })).toBe(true);
  });

  test("loại bỏ status từ thiết bị có token sai", async () => {
    const device = {
      id: 8,
      deviceCode: "HVAC-01",
      isActive: true,
      authToken: "secret",
      update: jest.fn()
    };
    Device.findOrCreate.mockResolvedValue([device]);

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: "bad-token" })),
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
      authToken: "secret",
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findOrCreate.mockResolvedValue([device]);

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/status",
      Buffer.from(JSON.stringify({ status: "online", token: "secret" })),
      { retain: false }
    );

    expect(device.update).toHaveBeenCalled();
    expect(emitEvent).toHaveBeenCalledWith("device:status", expect.objectContaining({ id: 8 }));
  });
});
