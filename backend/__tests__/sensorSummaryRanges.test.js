jest.mock("../models", () => ({
  Device: { findByPk: jest.fn() },
  SensorData: { findAll: jest.fn(), findOne: jest.fn() },
  UserDevicePermission: {},
  sequelize: {
    fn: jest.fn(),
    col: jest.fn()
  }
}));

const { Device, SensorData } = require("../models");
const { getDeviceSensorSummary } = require("../controllers/sensorDataController");

describe("getDeviceSensorSummary time ranges", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Device.findByPk.mockResolvedValue({ id: 8 });
    SensorData.findAll.mockResolvedValue([]);
  });

  test.each([0.25, 1, 6, 12, 24, 168])("accepts a %s-hour range", async (hours) => {
    const res = { json: jest.fn() };
    const next = jest.fn();

    await getDeviceSensorSummary({
      params: { id: 8 },
      query: { hours: String(hours) }
    }, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.json).toHaveBeenCalledWith({ success: true, data: [] });
    expect(SensorData.findAll).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        receivedAt: expect.objectContaining({
          [require("sequelize").Op.gte]: expect.any(Date)
        })
      })
    }));
  });

  test.each(["0", "-1", "169", "invalid"])("rejects invalid range %s", async (hours) => {
    const res = { json: jest.fn() };
    const next = jest.fn();

    await getDeviceSensorSummary({
      params: { id: 8 },
      query: { hours }
    }, res, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 400
    }));
    expect(Device.findByPk).not.toHaveBeenCalled();
  });
});
