jest.mock("node-cron", () => ({
  validate: jest.fn(() => true),
  schedule: jest.fn()
}));

jest.mock("../models", () => ({
  Rule: { findAll: jest.fn() },
  Schedule: { findAll: jest.fn() },
  Device: { findByPk: jest.fn() }
}));

jest.mock("../services/mqttService", () => ({
  publishDeviceCommand: jest.fn()
}));

const cron = require("node-cron");
const { Rule, Schedule, Device } = require("../models");
const { publishDeviceCommand } = require("../services/mqttService");
const {
  initializeAutomation,
  registerSchedule,
  removeSchedule,
  checkRules,
  resetRuleState
} = require("../services/automationService");

describe("automationService rule execution", () => {
  const actionDevice = { id: 2, deviceCode: "HVAC-01" };
  let rule;

  beforeEach(() => {
    jest.clearAllMocks();
    resetRuleState(11);
    rule = {
      id: 11,
      name: "Temperature threshold",
      actionDeviceId: actionDevice.id,
      actionPayload: { action: "setOutput", payload: { channel: 2, state: "ON" } },
      conditionOp: ">=",
      threshold: 30,
      executionCount: 0,
      isOneTime: false,
      update: jest.fn().mockResolvedValue(undefined)
    };
    Rule.findAll.mockResolvedValue([rule]);
    Device.findByPk.mockResolvedValue(actionDevice);
    publishDeviceCommand.mockResolvedValue(undefined);
  });

  test("fires once while a condition remains true and rearms when it becomes false", async () => {
    await checkRules(1, "temperature", 29);
    await checkRules(1, "temperature", 31);
    await checkRules(1, "temperature", 32);

    expect(publishDeviceCommand).toHaveBeenCalledTimes(1);
    expect(rule.update).toHaveBeenCalledWith(expect.objectContaining({
      executionCount: 1,
      lastExecutedAt: expect.any(Date)
    }));

    await checkRules(1, "temperature", 29);
    await checkRules(1, "temperature", 31);
    expect(publishDeviceCommand).toHaveBeenCalledTimes(3);
    expect(publishDeviceCommand).toHaveBeenNthCalledWith(2, actionDevice.deviceCode, {
      action: "setOutput",
      payload: { channel: 2, state: "OFF" }
    });
    expect(publishDeviceCommand).toHaveBeenNthCalledWith(3, actionDevice.deviceCode, rule.actionPayload);
  });

  test("does not invent a reverse command for non-binary actions", async () => {
    rule.actionPayload = { action: "setPWM", payload: { channel: 1, value: 70 } };

    await checkRules(1, "temperature", 31);
    await checkRules(1, "temperature", 29);
    await checkRules(1, "temperature", 31);

    expect(publishDeviceCommand).toHaveBeenCalledTimes(2);
    expect(publishDeviceCommand).toHaveBeenLastCalledWith(actionDevice.deviceCode, rule.actionPayload);
  });

  test("does not execute the same rule concurrently for overlapping telemetry", async () => {
    await Promise.all([
      checkRules(1, "temperature", 31),
      checkRules(1, "temperature", 32)
    ]);

    expect(publishDeviceCommand).toHaveBeenCalledTimes(1);
  });

  test("processes a low reading received while the on command is pending", async () => {
    let finishOnCommand;
    publishDeviceCommand
      .mockImplementationOnce(() => new Promise((resolve) => {
        finishOnCommand = resolve;
      }))
      .mockResolvedValue(undefined);

    const highReading = checkRules(1, "temperature", 31);
    await new Promise(setImmediate);
    expect(publishDeviceCommand).toHaveBeenCalledTimes(1);

    await checkRules(1, "temperature", 29);
    finishOnCommand();
    await highReading;

    expect(publishDeviceCommand).toHaveBeenCalledTimes(2);
    expect(publishDeviceCommand).toHaveBeenLastCalledWith(actionDevice.deviceCode, {
      action: "setOutput",
      payload: { channel: 2, state: "OFF" }
    });
  });

  test("deactivates a one-time rule after its first successful command", async () => {
    rule.isOneTime = true;

    await checkRules(1, "temperature", 31);
    await checkRules(1, "temperature", 32);

    expect(publishDeviceCommand).toHaveBeenCalledTimes(1);
    expect(rule.update).toHaveBeenCalledWith(expect.objectContaining({
      isActive: false,
      executionCount: 1
    }));
  });

  test("resets the trigger latch when a rule is edited", async () => {
    await checkRules(1, "temperature", 31);
    resetRuleState(rule.id);
    await checkRules(1, "temperature", 32);

    expect(publishDeviceCommand).toHaveBeenCalledTimes(2);
  });
});

describe("automationService schedules", () => {
  let scheduledTask;

  beforeEach(() => {
    jest.clearAllMocks();
    scheduledTask = { stop: jest.fn() };
    cron.schedule.mockReturnValue(scheduledTask);
  });

  test("registers an active schedule using Vietnam local time", () => {
    expect(registerSchedule({
      id: 4,
      name: "Daily HVAC",
      cronExpression: "0 23 * * *",
      actionDeviceId: 2,
      actionPayload: { action: "turn_on" },
      isActive: true
    })).toBe(true);

    expect(cron.schedule).toHaveBeenCalledWith(
      "0 23 * * *",
      expect.any(Function),
      { timezone: "Asia/Ho_Chi_Minh" }
    );
  });

  test("publishes the configured action when the cron task runs", async () => {
    const device = { id: 2, deviceCode: "HVAC-01" };
    const payload = { action: "turn_on", payload: {} };
    Device.findByPk.mockResolvedValue(device);
    publishDeviceCommand.mockResolvedValue(undefined);

    registerSchedule({
      id: 8,
      name: "Daily HVAC",
      cronExpression: "0 23 * * *",
      actionDeviceId: device.id,
      actionPayload: payload,
      isActive: true
    });

    await cron.schedule.mock.calls[0][1]();
    expect(publishDeviceCommand).toHaveBeenCalledWith(device.deviceCode, payload);
  });

  test("does not register an inactive schedule and stops its previous task", () => {
    const activeSchedule = {
      id: 5,
      name: "Daily HVAC",
      cronExpression: "0 23 * * *",
      actionDeviceId: 2,
      actionPayload: { action: "turn_on" },
      isActive: true
    };
    registerSchedule(activeSchedule);

    expect(registerSchedule({ ...activeSchedule, isActive: false })).toBe(false);
    expect(scheduledTask.stop).toHaveBeenCalledTimes(1);
    expect(cron.schedule).toHaveBeenCalledTimes(1);
  });

  test("removes a schedule when its id is provided as a route string", () => {
    registerSchedule({
      id: 6,
      name: "Daily HVAC",
      cronExpression: "0 23 * * *",
      actionDeviceId: 2,
      actionPayload: { action: "turn_on" },
      isActive: true
    });

    removeSchedule("6");

    expect(scheduledTask.stop).toHaveBeenCalledTimes(1);
  });

  test("reinitializes without leaving duplicate cron tasks", async () => {
    const schedule = {
      id: 7,
      name: "Daily HVAC",
      cronExpression: "0 23 * * *",
      actionDeviceId: 2,
      actionPayload: { action: "turn_on" },
      isActive: true
    };
    Schedule.findAll.mockResolvedValue([schedule]);

    registerSchedule(schedule);
    await initializeAutomation();

    expect(scheduledTask.stop).toHaveBeenCalledTimes(1);
    expect(cron.schedule).toHaveBeenCalledTimes(2);
  });
});
