jest.mock("../models", () => ({
  Device: { findByPk: jest.fn() },
  SensorData: {},
  AuditLog: null,
  UserDevicePermission: {},
  DeviceGroup: {},
  DeviceGroupMember: {},
  sequelize: {}
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));

const { Device } = require("../models");
const { emitEvent } = require("../services/socketService");
const { toggleDeviceConnection } = require("../controllers/deviceController");

describe("toggleDeviceConnection", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("marks a manually disconnected device offline and inactive", async () => {
    const device = {
      id: 4,
      deviceCode: "HVAC-01",
      name: "HVAC",
      isOnline: true,
      isActive: true,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findByPk.mockResolvedValue(device);
    const res = { json: jest.fn() };

    await toggleDeviceConnection({ params: { id: 4 }, body: { connect: false } }, res, jest.fn());

    expect(device.update).toHaveBeenCalledWith(expect.objectContaining({
      isOnline: false,
      isActive: false,
      lastStatus: "offline"
    }));
    expect(emitEvent).toHaveBeenCalledWith("device:status", expect.objectContaining({
      id: 4,
      isOnline: false,
      isActive: false,
      lastStatus: "offline"
    }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: expect.objectContaining({ isOnline: false, isActive: false })
    }));
  });

  test("reactivates a manually reconnected device", async () => {
    const device = {
      id: 4,
      deviceCode: "HVAC-01",
      name: "HVAC",
      isOnline: false,
      isActive: false,
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    Device.findByPk.mockResolvedValue(device);
    const res = { json: jest.fn() };

    await toggleDeviceConnection({ params: { id: 4 }, body: { connect: true } }, res, jest.fn());

    expect(device.update).toHaveBeenCalledWith(expect.objectContaining({
      isOnline: true,
      isActive: true,
      lastStatus: "online"
    }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      data: expect.objectContaining({ isOnline: true, isActive: true })
    }));
  });
});
