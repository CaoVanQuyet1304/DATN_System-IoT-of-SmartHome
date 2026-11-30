jest.mock("../models", () => ({
  Device: {
    findAll: jest.fn(),
    findOne: jest.fn()
  },
  DeviceCommand: {},
  SensorData: { create: jest.fn() },
  RevokedDevice: { findOne: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../services/automationService", () => ({ checkRules: jest.fn() }));
jest.mock("../services/alertService", () => ({ maybeCreateAlert: jest.fn() }));
jest.mock("../services/settingsService", () => ({ getEffectiveSettings: jest.fn() }));

const { Device } = require("../models");
const { SensorData } = require("../models");
const { emitEvent } = require("../services/socketService");
const { checkRules } = require("../services/automationService");
const { Op } = require("sequelize");
const {
  markStaleDevicesOffline,
  routeIncomingMessage
} = require("../services/mqttService");
const DEVICE_TOKEN = "c".repeat(64);

describe("MQTT device status", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("ignores retained online statuses from previous sessions", async () => {
    await routeIncomingMessage(
      "iot-monitor/devices/DEMO-01/status",
      Buffer.from(JSON.stringify({ status: "online" })),
      { retain: true }
    );

    expect(Device.findOne).not.toHaveBeenCalled();
    expect(emitEvent).not.toHaveBeenCalled();
  });

  test("accepts live online status messages and updates device state", async () => {
    const device = {
      id: 8,
      deviceCode: "HVAC-01",
      authToken: DEVICE_TOKEN,
      isActive: true,
      isOnline: false,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findOne.mockResolvedValue(device);

    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/status",
      Buffer.from(JSON.stringify({ status: "online", deviceType: "hybrid", token: DEVICE_TOKEN })),
      { retain: false }
    );

    expect(device.update).toHaveBeenCalledWith(expect.objectContaining({
      isOnline: true,
      lastStatus: "online",
      lastSeenAt: expect.any(Date)
    }));
    expect(emitEvent).toHaveBeenCalledWith("device:status", expect.objectContaining({
      id: 8,
      isOnline: true
    }));
  });

  test("timestamps telemetry with server receive time instead of device clock", async () => {
    const device = {
      id: 8,
      deviceCode: "HVAC-01",
      authToken: DEVICE_TOKEN,
      isActive: true,
      components: null,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findOne.mockResolvedValue(device);
    SensorData.create.mockImplementation(async (values) => values);
    checkRules.mockResolvedValue(undefined);

    const beforeReceive = Date.now();
    await routeIncomingMessage(
      "iot-monitor/devices/HVAC-01/telemetry",
      Buffer.from(JSON.stringify({
        deviceCode: "HVAC-01",
        token: DEVICE_TOKEN,
        timestamp: 1609459200000,
        temperature: 24,
        humidity: 55
      }))
    );

    const afterReceive = Date.now();
    const firstSensor = SensorData.create.mock.calls[0][0];
    expect(firstSensor.receivedAt.getTime()).toBeGreaterThanOrEqual(beforeReceive);
    expect(firstSensor.receivedAt.getTime()).toBeLessThanOrEqual(afterReceive);
    expect(device.update).toHaveBeenCalledWith(expect.objectContaining({
      isOnline: true,
      lastStatus: "online",
      lastSeenAt: firstSensor.receivedAt
    }));
    expect(emitEvent).toHaveBeenCalledWith("telemetry:update", expect.objectContaining({
      sensors: expect.arrayContaining([
        expect.objectContaining({ dataType: "temperature", receivedAt: firstSensor.receivedAt })
      ])
    }));
  });

  test("marks stale online devices offline and emits the status change", async () => {
    const device = {
      id: 8,
      deviceCode: "DEMO-01",
      name: "Demo",
      isOnline: true,
      lastStatus: "online",
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findAll.mockResolvedValue([device]);

    await markStaleDevicesOffline();

    const query = Device.findAll.mock.calls[0][0];
    expect(query.where.isOnline).toBe(true);
    expect(query.where[Op.or]).toEqual(expect.arrayContaining([
      { lastSeenAt: null },
      { lastSeenAt: { [Op.lte]: expect.any(Date) } }
    ]));
    const timeoutMs = Date.now() - query.where[Op.or][1].lastSeenAt[Op.lte].getTime();
    expect(timeoutMs).toBeGreaterThanOrEqual(60_000);
    expect(timeoutMs).toBeLessThan(60_100);
    expect(device.update).toHaveBeenCalledWith({
      isOnline: false,
      lastStatus: "offline"
    });
    expect(emitEvent).toHaveBeenCalledWith("device:status", expect.objectContaining({
      id: 8,
      isOnline: false,
      lastStatus: "offline"
    }));
  });
});
