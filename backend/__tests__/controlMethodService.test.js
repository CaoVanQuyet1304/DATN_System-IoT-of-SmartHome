jest.mock("../models", () => ({
  Device: {
    findAll: jest.fn()
  },
  ControlMethod: {
    destroy: jest.fn(),
    bulkCreate: jest.fn(),
    findAll: jest.fn()
  }
}));

const { Device, ControlMethod } = require("../models");
const {
  backfillControlMethods,
  getControlConfigs,
  syncControlMethods
} = require("../services/controlMethodService");
const { updateDeviceSchema } = require("../validators/deviceSchemas");

describe("control method persistence", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("stores added and configured controls as rows with their complete configuration", async () => {
    const controls = [
      {
        type: "fan",
        actuatorCount: 2,
        pwmCount: 1,
        features: { speed: true },
        actuators: [{ channel: 1 }, { channel: 2 }],
        pwmChannels: [{ channel: 1 }]
      }
    ];
    const transaction = {};

    await syncControlMethods(7, { controls }, transaction);

    expect(ControlMethod.destroy).toHaveBeenCalledWith({
      where: { deviceId: 7 },
      transaction
    });
    expect(ControlMethod.bulkCreate).toHaveBeenCalledWith([{
      deviceId: 7,
      controlType: "fan",
      actuatorCount: 2,
      pwmChannelCount: 1,
      configuration: controls[0],
      isActive: true
    }], { transaction });
  });

  test("clears removed controls and leaves the table untouched when control settings are omitted", async () => {
    await syncControlMethods(7, { controls: [] }, {});
    expect(ControlMethod.destroy).toHaveBeenCalledTimes(1);
    expect(ControlMethod.bulkCreate).not.toHaveBeenCalled();

    jest.clearAllMocks();
    await syncControlMethods(7, { sensors: {} }, {});
    expect(ControlMethod.destroy).not.toHaveBeenCalled();
  });

  test("supports the legacy single controlType setting", () => {
    expect(getControlConfigs({ controlType: "light" })).toEqual([{ type: "light" }]);
  });

  test("validates control configurations sent by the control page", () => {
    const valid = updateDeviceSchema.validate({
      components: {
        controls: [{ type: "fan", actuatorCount: 2, pwmCount: 1, features: { speed: true } }]
      }
    });
    const invalid = updateDeviceSchema.validate({
      components: { controls: [{ actuatorCount: 2 }] }
    });

    expect(valid.error).toBeUndefined();
    expect(invalid.error).toBeDefined();
  });

  test("backfills existing device configurations without duplicating stored methods", async () => {
    Device.findAll.mockResolvedValue([
      { id: 1, components: { controls: [{ type: "fan", actuatorCount: 2 }] } },
      { id: 2, components: { controlType: "light" } },
      { id: 3, components: { controls: [{ type: "pump" }] } }
    ]);
    ControlMethod.findAll.mockResolvedValue([{ deviceId: 3 }]);

    const createdCount = await backfillControlMethods();

    expect(createdCount).toBe(2);
    expect(ControlMethod.bulkCreate).toHaveBeenCalledWith([
      {
        deviceId: 1,
        controlType: "fan",
        actuatorCount: 2,
        pwmChannelCount: 0,
        configuration: { type: "fan", actuatorCount: 2 },
        isActive: true
      },
      {
        deviceId: 2,
        controlType: "light",
        actuatorCount: 0,
        pwmChannelCount: 0,
        configuration: { type: "light" },
        isActive: true
      }
    ]);
  });
});
