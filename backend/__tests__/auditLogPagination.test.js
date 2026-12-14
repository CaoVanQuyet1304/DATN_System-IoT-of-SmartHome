jest.mock("../models", () => ({
  User: {},
  UserDevicePermission: {},
  Device: {},
  AuditLog: {
    count: jest.fn(),
    findAll: jest.fn()
  }
}));

jest.mock("../services/socketService", () => ({
  refreshUserAccess: jest.fn()
}));

const { AuditLog } = require("../models");
const { getAuditLogs } = require("../controllers/userController");
const { Op } = require("sequelize");

describe("getAuditLogs pagination", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    AuditLog.count.mockResolvedValue(45);
    AuditLog.findAll.mockResolvedValue([{ id: 21 }]);
  });

  test("loads the requested page with server-side filters and total pages", async () => {
    const req = {
      user: { id: 1, role: "admin" },
      query: {
        page: "2",
        limit: "20",
        action: "device_updated",
        userId: "7",
        dateFrom: "2026-01-01T09:30",
        dateTo: "2026-01-02T18:45"
      }
    };
    const res = { json: jest.fn() };
    const next = jest.fn();

    await getAuditLogs(req, res, next);

    const [where] = AuditLog.count.mock.calls[0];
    expect(where.where.action).toBe("device_updated");
    expect(where.where.userId).toBe(7);
    expect(where.where.createdAt[Op.gte]).toEqual(new Date("2026-01-01T09:30"));
    expect(where.where.createdAt[Op.lte].getSeconds()).toBe(59);

    const [query] = AuditLog.findAll.mock.calls[0];
    expect(query).toEqual(expect.objectContaining({ limit: 20, offset: 20 }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      pagination: { page: 2, limit: 20, total: 45, totalPages: 3 }
    }));
    expect(next).not.toHaveBeenCalled();
  });

  test("caps page size and clamps pages beyond the available history", async () => {
    AuditLog.count.mockResolvedValue(215);
    const req = {
      user: { id: 1, role: "admin" },
      query: { page: "99", limit: "150" }
    };
    const res = { json: jest.fn() };

    await getAuditLogs(req, res, jest.fn());

    expect(AuditLog.findAll).toHaveBeenCalledWith(expect.objectContaining({
      limit: 100,
      offset: 200
    }));
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      pagination: { page: 3, limit: 100, total: 215, totalPages: 3 }
    }));
  });
});
