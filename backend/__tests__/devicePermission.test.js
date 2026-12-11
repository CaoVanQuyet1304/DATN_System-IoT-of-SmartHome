jest.mock("../models", () => ({
  UserDevicePermission: { findAll: jest.fn() }
}));

const { UserDevicePermission } = require("../models");
const {
  checkDeviceViewPermission,
  checkDeviceControlPermission,
  verifyDevicePermission,
  loadDevicePermissionScope
} = require("../middlewares/devicePermission");

describe("device permission middleware", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  function makeResponse() {
    return {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    };
  }

  test("allows a control grant to view a device", async () => {
    UserDevicePermission.findAll.mockResolvedValue([{ permission: "control" }]);
    const req = { user: { id: 3, role: "user" }, params: { id: "8" } };
    const res = makeResponse();
    const next = jest.fn();

    checkDeviceViewPermission(req, res, next);
    await verifyDevicePermission(req, res, next);

    expect(next).toHaveBeenCalledTimes(2);
    expect(res.status).not.toHaveBeenCalled();
  });

  test("does not allow a view-only grant to control a device", async () => {
    UserDevicePermission.findAll.mockResolvedValue([{ permission: "view" }]);
    const req = { user: { id: 3, role: "user" }, params: { id: "8" } };
    const res = makeResponse();
    const next = jest.fn();

    checkDeviceControlPermission(req, res, next);
    await verifyDevicePermission(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(403);
  });

  test("allows admins without querying device grants", async () => {
    const req = { user: { id: 1, role: "admin" }, params: { id: "8" } };
    const res = makeResponse();
    const next = jest.fn();

    await verifyDevicePermission(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(UserDevicePermission.findAll).not.toHaveBeenCalled();
  });

  test("loads only the user's assigned device ids for collection endpoints", async () => {
    UserDevicePermission.findAll.mockResolvedValue([{ deviceId: 8 }, { deviceId: 8 }, { deviceId: 12 }]);
    const req = { user: { id: 3, role: "user" } };
    const res = makeResponse();
    const next = jest.fn();

    await loadDevicePermissionScope(req, res, next);

    expect(req.accessibleDeviceIds).toEqual([8, 12]);
    expect(next).toHaveBeenCalledTimes(1);
  });
});
