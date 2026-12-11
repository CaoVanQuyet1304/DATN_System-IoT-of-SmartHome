jest.mock("../models", () => ({
  Alert: { findAndCountAll: jest.fn() },
  Device: {},
  User: {},
  AuditLog: {},
  UserDevicePermission: { findAll: jest.fn() }
}));

jest.mock("../services/socketService", () => ({ emitEvent: jest.fn() }));
jest.mock("../utils/appError", () => ({
  ErrorTypes: {
    Forbidden: () => new Error("Forbidden"),
    NotFound: () => new Error("Not found"),
    BadRequest: (message) => new Error(message || "Bad request"),
    Unauthorized: () => new Error("Unauthorized")
  }
}));

const { Alert, UserDevicePermission } = require("../models");
const { getAlerts } = require("../controllers/alertController");
const { Op } = require("sequelize");

describe("getAlerts pagination", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Alert.findAndCountAll.mockResolvedValue({ count: 0, rows: [] });
  });

  test("returns the requested page and applies list filters and sorting", async () => {
    const alert = { id: 21 };
    Alert.findAndCountAll.mockResolvedValue({ count: 25, rows: [alert] });
    const req = {
      user: { role: "admin" },
      query: {
        page: "3",
        limit: "10",
        status: "new",
        severity: "critical",
        alertType: "temperature",
        deviceId: "8",
        dateFrom: "2025-01-01",
        dateTo: "2025-01-31",
        search: "HVAC-01",
        sortField: "status",
        sortOrder: "asc"
      }
    };
    const res = { json: jest.fn() };

    await getAlerts(req, res, jest.fn());

    const [options] = Alert.findAndCountAll.mock.calls[0];
    expect(options.limit).toBe(10);
    expect(options.offset).toBe(20);
    expect(options.where.status).toBe("new");
    expect(options.where.severity).toBe("critical");
    expect(options.where.alertType).toBe("temperature");
    expect(options.where.deviceId).toBe("8");
    expect(options.where.triggeredAt[Op.gte]).toEqual(new Date("2025-01-01T00:00:00.000Z"));
    expect(options.where.triggeredAt[Op.lt]).toEqual(new Date("2025-02-01T00:00:00.000Z"));
    expect(options.where[Op.or]).toHaveLength(3);
    expect(options.order).toEqual([["status", "ASC"]]);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      data: [alert],
      pagination: { page: 3, limit: 10, total: 25, totalPages: 3 }
    });
  });

  test("does not return alerts for a device outside the user's scope", async () => {
    UserDevicePermission.findAll.mockResolvedValue([{ deviceId: 7 }, { deviceId: 9 }]);
    const req = {
      user: { id: 4, role: "user" },
      query: { page: "1", limit: "500", deviceId: "8" }
    };
    const res = { json: jest.fn() };

    await getAlerts(req, res, jest.fn());

    const [options] = Alert.findAndCountAll.mock.calls[0];
    expect(options.limit).toBe(100);
    expect(options.where.deviceId[Op.in]).toEqual([]);
    expect(options.offset).toBe(0);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
      pagination: { page: 1, limit: 100, total: 0, totalPages: 0 }
    }));
  });

  test("allows filtering alerts to an assigned device", async () => {
    UserDevicePermission.findAll.mockResolvedValue([{ deviceId: 7 }, { deviceId: 9 }]);
    const req = {
      user: { id: 4, role: "user" },
      query: { deviceId: "7" }
    };
    const res = { json: jest.fn() };

    await getAlerts(req, res, jest.fn());

    const [options] = Alert.findAndCountAll.mock.calls[0];
    expect(options.where.deviceId).toBe("7");
  });
});
