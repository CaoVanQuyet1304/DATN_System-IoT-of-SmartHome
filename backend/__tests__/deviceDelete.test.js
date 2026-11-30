jest.mock("../models", () => ({
  Device: { findByPk: jest.fn() },
  SensorData: {},
  AuditLog: null,
  DeviceGroup: {},
  DeviceGroupMember: {},
  RevokedDevice: { upsert: jest.fn(), destroy: jest.fn() },
  sequelize: {}
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));

const { Device, RevokedDevice } = require("../models");
const { deleteDevice } = require("../controllers/deviceController");

describe("deleteDevice (chặn zero-touch tự thêm lại)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("ghi thiết bị vào danh sách đã xóa sau khi xóa khỏi hệ thống", async () => {
    const device = {
      id: 8,
      deviceCode: "HVAC-01",
      name: "HVAC",
      destroy: jest.fn().mockResolvedValue(undefined)
    };
    Device.findByPk.mockResolvedValue(device);
    const res = { json: jest.fn() };

    await deleteDevice({ params: { id: 8 }, user: { id: 1 }, ip: "127.0.0.1" }, res, jest.fn());

    expect(device.destroy).toHaveBeenCalled();
    expect(RevokedDevice.upsert).toHaveBeenCalledWith(expect.objectContaining({
      deviceCode: "HVAC-01",
      revokedBy: 1
    }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ success: true }));
  });

  test("báo lỗi 404 và không ghi danh sách đã xóa khi không tìm thấy thiết bị", async () => {
    Device.findByPk.mockResolvedValue(null);
    const res = { status: jest.fn().mockReturnThis(), json: jest.fn() };

    await deleteDevice({ params: { id: 99 }, user: { id: 1 } }, res, jest.fn());

    expect(RevokedDevice.upsert).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
