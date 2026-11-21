jest.mock("../models", () => ({
  Rule: { create: jest.fn(), findByPk: jest.fn() },
  Device: { findByPk: jest.fn() },
  SensorData: { findOne: jest.fn() },
  AuditLog: null
}));

jest.mock("../services/automationService", () => ({
  resetRuleState: jest.fn()
}));

const { Rule, Device, SensorData } = require("../models");
const { createRule, updateRule } = require("../controllers/ruleController");

describe("ruleController device compatibility", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("creates a rule using a real sensor and a compatible actuator", async () => {
    const sensorDevice = {
      id: 1,
      deviceType: "sensor_node",
      components: { sensors: { smoke: {} } }
    };
    const actuatorDevice = { id: 2, deviceType: "actuator", components: {} };
    const createdRule = { id: 9 };
    Device.findByPk
      .mockResolvedValueOnce(sensorDevice)
      .mockResolvedValueOnce(actuatorDevice);
    Rule.create.mockResolvedValue(createdRule);
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    const next = jest.fn();

    await createRule({
      body: {
        triggerDeviceId: 1,
        triggerDataType: "smoke",
        actionDeviceId: 2
      }
    }, res, next);

    expect(SensorData.findOne).not.toHaveBeenCalled();
    expect(Rule.create).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(next).not.toHaveBeenCalled();
  });

  test("rejects a rule when the selected trigger sensor is not on that device", async () => {
    Device.findByPk
      .mockResolvedValueOnce({ id: 1, deviceType: "sensor_node", components: { sensors: { smoke: {} } } })
      .mockResolvedValueOnce({ id: 2, deviceType: "actuator", components: {} });
    SensorData.findOne.mockResolvedValue(null);
    const next = jest.fn();

    await createRule({
      body: {
        triggerDeviceId: 1,
        triggerDataType: "temperature",
        actionDeviceId: 2
      }
    }, { status: jest.fn().mockReturnThis(), json: jest.fn() }, next);

    expect(Rule.create).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  test("rejects a sensor-only device as the rule action target", async () => {
    Device.findByPk
      .mockResolvedValueOnce({ id: 1, deviceType: "sensor_node", components: { sensors: { smoke: {} } } })
      .mockResolvedValueOnce({ id: 2, deviceType: "sensor_node", components: {} });
    const next = jest.fn();

    await createRule({
      body: {
        triggerDeviceId: 1,
        triggerDataType: "smoke",
        actionDeviceId: 2
      }
    }, { status: jest.fn().mockReturnThis(), json: jest.fn() }, next);

    expect(Rule.create).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
  });

  test("validates the resulting device pair when partially updating a rule", async () => {
    const rule = {
      id: 7,
      triggerDeviceId: 1,
      triggerDataType: "temperature",
      actionDeviceId: 2,
      name: "Existing",
      update: jest.fn()
    };
    Rule.findByPk.mockResolvedValue(rule);
    Device.findByPk
      .mockResolvedValueOnce({ id: 1, deviceType: "sensor_node", components: { sensors: { temperature: {} } } })
      .mockResolvedValueOnce({ id: 2, deviceType: "actuator", components: {} });
    const res = { json: jest.fn() };
    const next = jest.fn();

    await updateRule({ params: { id: 7 }, body: { isActive: false } }, res, next);

    expect(rule.update).toHaveBeenCalledWith({ isActive: false });
    expect(next).not.toHaveBeenCalled();
  });
});
