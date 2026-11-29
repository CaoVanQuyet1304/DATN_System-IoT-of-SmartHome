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

const { Op } = require("sequelize");
const { DeviceCommand } = require("../models");
const { emitEvent } = require("../services/socketService");
const { markTimedOutCommands } = require("../services/mqttService");

describe("Vòng đời lệnh - quét timeout", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("chuyển lệnh quá hạn (pending/sent) sang timeout và phát sự kiện", async () => {
    const command = {
      commandId: "cmd-1",
      status: "sent",
      errorMessage: null,
      device: { deviceCode: "HVAC-01", name: "HVAC" },
      update: jest.fn(async function (values) {
        Object.assign(this, values);
      })
    };
    DeviceCommand.findAll.mockResolvedValue([command]);

    await markTimedOutCommands();

    const query = DeviceCommand.findAll.mock.calls[0][0];
    expect(query.where.status[Op.in]).toEqual(["pending", "sent"]);
    expect(query.where.expiresAt[Op.lte]).toBeInstanceOf(Date);
    expect(command.update).toHaveBeenCalledWith(expect.objectContaining({
      status: "timeout",
      failedAt: expect.any(Date)
    }));
    expect(emitEvent).toHaveBeenCalledWith("device-command:update", expect.objectContaining({
      commandId: "cmd-1",
      status: "timeout"
    }));
  });

  test("không làm gì khi không có lệnh quá hạn", async () => {
    DeviceCommand.findAll.mockResolvedValue([]);

    await markTimedOutCommands();

    expect(emitEvent).not.toHaveBeenCalled();
  });
});
